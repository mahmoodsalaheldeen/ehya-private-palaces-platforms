"""Create a fingerprinted hosted V4 build from an explicit, read-only source.

Usage:
  python build-hosted.py --source ./src --output ./dist

The source must include its approved build-standalone.py Bundle implementation.
This script does not depend on the analysis workspace, Git, a package manager,
network access, or the previous standalone output. It never removes files.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import importlib.util
import json
import mimetypes
import re
import sys
from pathlib import Path


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def compact(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', required=True, type=Path, help='Approved V4 editable source directory.')
    parser.add_argument('--output', required=True, type=Path, help='Hosted staging output directory.')
    parser.add_argument('--base-path', default='/', help='URL prefix for a project site, with leading/trailing slash.')
    args = parser.parse_args()
    base_path = args.base_path
    if not re.fullmatch(r'/(?:[A-Za-z0-9_-]+/)*', base_path):
        raise ValueError('Invalid base path.')
    project, output = args.source.resolve(), args.output.resolve()
    if output == project or output.is_relative_to(project):
        raise ValueError('Output must be outside the source directory; sources are read-only.')
    helper = project / 'build-standalone.py'
    if not helper.is_file():
        raise FileNotFoundError(f'Missing approved Bundle helper: {helper}')
    spec = importlib.util.spec_from_file_location('approved_v4_bundle', helper)
    standalone = importlib.util.module_from_spec(spec)
    # Import only the class/functions. The standalone main() is not invoked.
    previous_bytecode = sys.dont_write_bytecode
    try:
        sys.dont_write_bytecode = True
        spec.loader.exec_module(standalone)
    finally:
        sys.dont_write_bytecode = previous_bytecode
    b = standalone.Bundle()
    index_source = b.read(project / 'index.html').decode('utf-8-sig')
    data = json.loads(b.read(project / 'data/platform-data.json'))
    source_data = json.loads(b.read(project / 'source-data.json'))
    photos = json.loads(b.read(project / 'assets/photography-v3/catalog.json'))
    if len(photos) != 21 or sum(bool(p.get('heroEligible')) for p in photos) != 4:
        raise ValueError('The approved V4 catalog must contain 21 photos and 4 hero photos.')
    excluded_ids = {'acpv-staircase-wide', 'acpv-staircase-detail'}
    if excluded_ids.intersection(p['id'] for p in photos):
        raise ValueError('A removed piano/staircase photograph remains in the catalog.')
    ny = next((p for p in photos if p['id'] == 'aman-new-york-living'), None)
    if not ny or ny['local'] != 'assets/photography-v4/aman-new-york-window-edited.webp':
        raise ValueError('The approved edited New York image is not selected.')
    b.module(project / 'app.js')
    b.collect_data_assets(data)
    b.collect_data_assets(source_data)
    for photo in photos:
        b.asset(project / photo['local'])

    styles = []
    stylesheet_re = re.compile(r'<link\b(?=[^>]*\brel=["\x27]stylesheet["\x27])[^>]*>', re.IGNORECASE)

    def discover_stylesheet(match):
        href = re.search(r'\bhref=["\x27]([^"\x27]+)', match.group(0))
        if not href:
            raise ValueError('A stylesheet link has no href.')
        path = b.local_path(href.group(1), project)
        if not path or not path.is_file():
            raise FileNotFoundError(f'Nonlocal/missing stylesheet: {href.group(1)}')
        # Use the approved Bundle resolver to discover every font/image.
        css = b.inline_css_urls(b.read(path).decode('utf-8-sig'), path.parent)
        styles.append({'source': b.relative(path), 'path': path, 'css': css})
        return '<style>' + css.replace('</style', '<\\/style') + '</style>'

    discovered_html = stylesheet_re.sub(discover_stylesheet, index_source)
    discovered_html = re.sub(r'<script\b[^>]*\bsrc=["\x27]app\.js["\x27][^>]*>\s*</script>', "<script type=\"module\">import 'pp/app.js';</script>", discovered_html, flags=re.IGNORECASE)
    guide_raw = b.read(project / 'guide.html')
    b.asset(project / 'guide.html')
    discovered_html = b.inline_attributes(discovered_html, project)
    b.inline_css_urls(discovered_html, project)
    b.asset_keys.pop('guide.html', None)
    b.source_hashes['build-standalone.py'] = sha(helper.read_bytes())
    if len(b.modules) != 24:
        raise ValueError(f'Expected the approved 24-module graph, found {len(b.modules)}.')
    if len(set(b.data_urls.values())) != 93:
        raise ValueError(f'Expected the approved 93 asset payloads, found {len(set(b.data_urls.values()))}.')

    output.mkdir(parents=True, exist_ok=True)
    resources = {}

    def emit(raw: bytes, ext: str, kind: str, source: str | None = None, mime: str | None = None):
        digest = sha(raw)
        ext = ext.lower().lstrip('.')
        filename = f'v4-{digest[:20]}.{ext}'
        existing = resources.get(filename)
        if existing:
            if source and source not in existing['sourcePaths']:
                existing['sourcePaths'].append(source)
            return existing
        target = output / filename
        # Same-name content mismatch is a collision; never silently overwrite it.
        if target.exists() and target.read_bytes() != raw:
            raise ValueError(f'Fingerprint collision or modified staged file: {filename}')
        if not target.exists():
            target.write_bytes(raw)
        record = {'file': filename, 'url': base_path + filename, 'kind': kind,
                  'mimeType': mime or standalone.MIME.get('.' + ext) or mimetypes.guess_type(filename)[0] or 'application/octet-stream',
                  'bytes': len(raw), 'sha256': digest, 'sourcePaths': [source] if source else []}
        resources[filename] = record
        return record

    urls_by_path, urls_by_data_uri = {}, {}
    for path, uri in b.data_urls.items():
        # Bundle embeds a native SVG's raster/font subreferences before this
        # decode. Non-SVG payloads remain their exact approved source bytes.
        raw = base64.b64decode(uri.split(',', 1)[1])
        if path.suffix.lower() != '.svg' and raw != path.read_bytes():
            raise ValueError(f'Non-SVG asset was changed: {path}')
        kind = 'guide' if path == project / 'guide.html' else 'asset'
        record = emit(raw, path.suffix, kind, b.relative(path))
        urls_by_path[path] = record['url']
        urls_by_data_uri[uri] = record['url']
    assets = {key: urls_by_path[path] for key, path in sorted(b.asset_keys.items())}

    def rewrite_css(css):
        def replace(match):
            url = match.group(2)
            return 'url("' + urls_by_data_uri.get(url, url) + '")'
        return standalone.CSS_URL_RE.sub(replace, css)

    styles_out = []
    for item in styles:
        record = emit(rewrite_css(item['css']).encode('utf-8'), '.css', 'stylesheet', item['source'])
        styles_out.append({**record, 'source': item['source']})
    style_index = 0

    def hosted_stylesheet(match):
        nonlocal style_index
        record = styles_out[style_index]
        style_index += 1
        return '<link rel="stylesheet" href="' + record['url'] + '">'

    html = stylesheet_re.sub(hosted_stylesheet, index_source)
    modules, imports = [], {}
    for path, code in b.modules.items():
        for match in standalone.IMPORT_RE.finditer(code):
            if match['path'] not in b.module_urls:
                raise ValueError(f'Unexpected unresolved import in {b.relative(path)}: {match["path"]}')
        record = emit(code.encode('utf-8'), '.mjs', 'module', b.relative(path), 'text/javascript')
        key = b.module_key(path)
        imports[key] = record['url']
        modules.append({'specifier': key, **record, 'source': b.relative(path), 'sourceSha256': b.source_hashes[b.relative(path)]})

    bootstrap_code = '(()=>{globalThis.__ASSETS=' + compact(assets) + ';globalThis.__PLATFORM_DATA=' + compact(data) + ';globalThis.__SOURCE_DATA=' + compact(source_data) + ';globalThis.__PHOTO_CATALOG=' + compact(photos) + ';globalThis.__HOSTED_BUILD=true;})();\n'
    bootstrap = emit(bootstrap_code.encode('utf-8'), '.js', 'bootstrap', None, 'text/javascript')

    def rewrite_attribute(match):
        path = b.local_path(match['url'], project)
        if path is None:
            return match.group(0)
        if path not in urls_by_path:
            raise ValueError(f'Uncollected document resource: {match["url"]}')
        return f'{match["attr"]}={match["quote"]}{urls_by_path[path]}{match["quote"]}'

    # Handle the app entry before generic resource attributes: it is a module,
    # not an asset and is already reachable through the hosted importmap.
    html, entry_count = re.subn(r'<script\b[^>]*\bsrc=["\x27]app\.js["\x27][^>]*>\s*</script>', "<script type=\"module\">import 'pp/app.js';</script>", html, flags=re.IGNORECASE)
    if entry_count != 1:
        raise ValueError('The source app module entry was not replaced exactly once.')
    # Fingerprinted stylesheets have already been resolved; do not re-resolve
    # them as paths in the editable source directory.
    hosted_urls = {record['url'] for record in resources.values()}
    html = standalone.ATTR_RE.sub(lambda m: m.group(0) if m['url'] in hosted_urls else rewrite_attribute(m), html)
    # Inline styles may also refer to a source-local asset.
    def rewrite_inline_css(match):
        url = match.group(2)
        path = b.local_path(url, project)
        if path is None:
            return match.group(0)
        if path not in urls_by_path:
            raise ValueError(f'Uncollected inline CSS resource: {url}')
        return 'url("' + urls_by_path[path] + '")'
    html = standalone.CSS_URL_RE.sub(rewrite_inline_css, html)
    iframe_match = re.search(r'<iframe\b(?=[^>]*\bid=["\x27]guide-frame["\x27])[^>]*>', html, flags=re.IGNORECASE)
    if not iframe_match or 'srcdoc=' in iframe_match.group(0) or 'loading="lazy"' not in iframe_match.group(0):
        raise ValueError('The guide must remain a lazy hosted iframe, without srcdoc.')
    head = '<script src="' + bootstrap['url'] + '"></script><script type="importmap">' + compact({'imports': imports}) + '</script>'
    html = html.replace('</head>', head + '</head>', 1).replace('<html ', '<html data-hosted="true" ', 1)
    # Independent, pinned entries share immutable media but never sessions or a switcher.
    platforms = []
    entries = [('sales','sales','مستشارو المبيعات','SALES ATELIER','عناية بكل اختيار.'),('public','public','الموقع العام','THE MASTERPLAN','هنا تبدأ حكاية قصرك.'),('petroleum','kfupm','جامعة الملك فهد للبترول والمعادن','KFUPM COMMUNITY','مساحة لك، بين زملائك.'),('imam','iau','جامعة الإمام عبدالرحمن بن فيصل','IAU COMMUNITY','مجتمع يليق بحياتك.')]
    crown = '<svg viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="m7 16 11 10L32 5l14 21 11-10-7 23H14L7 16Z M17 44h30"/></svg>'
    cards=[]
    for platform_id,slug,label,en,description in entries:
        entry=html.replace('<title>القصور الخاصة | قصر يحمل توقيعك</title>','<title>'+label+' | القصور الخاصة</title>')
        entry=entry.replace('<html data-hosted="true" ','<html data-hosted="true" data-platform="'+platform_id+'" ')
        entry=entry.replace('<head>','<head><script>globalThis.__FIXED_PLATFORM='+compact(platform_id)+';</script>',1)
        entry=re.sub(r'<button class="platform-trigger"[\s\S]*?</button>','<div class="platform-trigger platform-identity" aria-label="'+label+'"><span id="current-platform-small">'+label+'</span></div>',entry,count=1)
        entry=entry.replace('<button class="button outline-light" data-open-platforms>استعراض المنصات</button>','<button class="button outline-light" data-page="land">استكشف المخطط</button>')
        entry=entry.replace('<button class="text-button" data-open-platforms>استعراض المنصات</button>','')
        entry=entry.replace('نسخة محلية للمراجعة وتجربة المنصات الأربع',label+' · تجربة القصور الخاصة')
        raw=entry.encode('utf-8');filename=slug+'/index.html';(output/slug).mkdir(exist_ok=True);(output/filename).write_bytes(raw)
        platforms.append({'id':platform_id,'slug':slug,'label':label,'file':filename,'url':base_path+slug+'/','bytes':len(raw),'sha256':sha(raw)})
        cards.append('<a class="gateway-card" href="'+base_path+slug+'/">'+crown+'<small lang="en">'+en+'</small><h2>'+label+'</h2><p>'+description+'</p><span>ادخل منصتك</span></a>')
    gateway=b.read(project/'platform-gateway.html').decode('utf-8-sig')
    for key,value in {'STYLE':styles_out[0]['url'],'PALACES':assets['assets/private-palaces-logo-white.svg'],'EHYA':assets['assets/brand/ehya-white.svg'],'RAKHA':assets['assets/brand/alrakha-white.png'],'CARDS':''.join(cards)}.items():gateway=gateway.replace('{{'+key+'}}',value)
    index_raw = gateway.encode('utf-8')
    (output / 'index.html').write_bytes(index_raw)
    guide_file = Path(urls_by_path[project / 'guide.html']).name
    guide = {**resources[guide_file], 'source': 'guide.html', 'sourceSha256': sha(guide_raw), 'preservedBytes': True, 'loading': 'lazy'}
    if (output / guide_file).read_bytes() != guide_raw:
        raise ValueError('The hosted guide bytes differ from the approved standalone guide.')
    resource_list = sorted(resources.values(), key=lambda item: item['file'])
    expected_files = {'index.html', 'build-manifest.json', *resources}
    stale = sorted(p.name for p in output.iterdir() if p.is_file() and p.name not in expected_files)
    manifest = {
        'schemaVersion': 1, 'basePath': base_path, 'buildKind': 'hosted-v4', 'entry': 'index.html', 'platforms': platforms, 'applicationIndex': platforms[0],
        'index': {'file': 'index.html', 'bytes': len(index_raw), 'sha256': sha(index_raw)},
        'bootstrap': bootstrap, 'importMap': {'imports': imports},
        'moduleCount': len(modules), 'modules': sorted(modules, key=lambda item: item['specifier']),
        'assetPayloadCount': len(set(b.data_urls.values())), 'assetAliasCount': len(assets), 'assets': assets,
        'stylesheets': styles_out, 'guide': guide,
        'photoCount': len(photos), 'heroPhotoCount': sum(bool(p.get('heroEligible')) for p in photos), 'designFilmSceneCount': 11,
        'editedNewYorkImage': {'source': ny['local'], 'url': assets[ny['local']], 'sha256': b.source_hashes[ny['local']]},
        'resources': resource_list, 'resourceCount': len(resource_list),
        'totalResourceBytes': sum(item['bytes'] for item in resource_list),
        'totalBytes': len(index_raw) + sum(item['bytes'] for item in resource_list) + sum(item['bytes'] for item in platforms),
        'totalBytesDefinition': 'Index plus every unique fingerprinted resource; excludes this manifest to avoid self-referential hashing.',
        'sourceHashes': dict(sorted(b.source_hashes.items())),
        'moduleAliasResolutions': b.alias_resolutions, 'staleOutputFiles': stale,
        'guarantees': {'sourceModified': False, 'guidePreservedExactly': True, 'nonSvgAssetBytesPreserved': True, 'standaloneFlagSet': False, 'generatedPhotoAssetsAdded': False},
        'validationLimit': 'Static packaging checks. Runtime, interaction and browser rendering are verified separately.'
    }
    (output / 'build-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'output': str(output), 'indexBytes': len(index_raw), 'indexSha256': sha(index_raw), 'modules': len(modules),
                      'assetPayloads': manifest['assetPayloadCount'], 'resources': len(resource_list), 'totalBytesExcludingManifest': manifest['totalBytes'],
                      'sourceFiles': len(b.source_hashes), 'staleOutputFiles': stale}, ensure_ascii=False))


if __name__ == '__main__':
    main()
