"""Build the isolated, offline file-open version without changing application sources.

Usage: <bundled-python> build-standalone.py [--output <absolute-html-path>]
The main app reads __PLATFORM_DATA, __SOURCE_DATA and __ASSETS when bundled.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import mimetypes
import re
from html import escape as html_escape
from pathlib import Path
from urllib.parse import unquote, urlsplit

PROJECT=Path(__file__).resolve().parent
WORKSPACE=PROJECT.parent.parent
MIME={'.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml',
      '.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf',
      '.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg',
      '.pdf':'application/pdf','.json':'application/json','.html':'text/html','.css':'text/css'}
REQUIRED_MEDIA=('photography/family-atelier.jpg','photography/family-table.jpg')
IMPORT_RE=re.compile(
    r'(?P<prefix>\b(?:import|export)\s*'
    r'(?:(?:\{[^}]*\}|\*\s*(?:as\s+[\w$]+)?|[\w$]+)'
    r'(?:\s*,\s*(?:\{[^}]*\}|\*\s+as\s+[\w$]+))?)\s*from\s*'
    r'|\bimport\s*(?:\(\s*)?)'
    r'(?P<quote>[\"\x27])(?P<path>[^\"\x27\n]+)(?P=quote)',re.MULTILINE)
ASSET_LITERAL_RE=re.compile(r'[\"\x27]((?:\.?\.?/)*(?:original-assets/)?assets/[^\"\x27\n<>${}]+)[\"\x27]')
ATTR_RE=re.compile(r'(?P<attr>\b(?:src|href|poster|xlink:href))\s*=\s*(?P<quote>[\"\x27])(?P<url>[^\"\x27]+)(?P=quote)',re.IGNORECASE)
CSS_URL_RE=re.compile(r'url\(\s*([\"\x27]?)(.*?)\1\s*\)',re.IGNORECASE)

def compact(value):
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029')

def sha(data):return hashlib.sha256(data).hexdigest()

class Bundle:
    def __init__(self):
        self.data_urls={}
        self.asset_keys={}
        self.modules={}
        self.module_urls={}
        self.explicit_assets=set()
        self.source_hashes={}
        self.alias_resolutions=[]

    def relative(self,path):return path.resolve().relative_to(PROJECT).as_posix()

    def read(self,path):
        path=path.resolve()
        if not path.is_relative_to(PROJECT):raise ValueError(f'Reference escapes project: {path}')
        data=path.read_bytes();self.source_hashes[self.relative(path)]=sha(data)
        return data

    def local_path(self,url,base):
        if not url or url.startswith(('#','data:','blob:','javascript:','mailto:','tel:')):return None
        parts=urlsplit(url)
        if parts.scheme or parts.netloc:return None
        path=(base/unquote(parts.path)).resolve()
        if not path.is_relative_to(PROJECT):raise ValueError(f'Reference escapes project: {url}')
        return path

    def asset(self,path):
        path=path.resolve()
        if path in self.data_urls:return self.data_urls[path]
        raw=self.read(path);ext=path.suffix.lower()
        if ext=='.svg':
            text=raw.decode('utf-8-sig')
            # Native source plan SVGs may themselves contain raster/font references.
            text=self.inline_attributes(text,path.parent)
            text=self.inline_css_urls(text,path.parent)
            raw=text.encode('utf-8')
        mime=MIME.get(ext,mimetypes.guess_type(path.name)[0] or 'application/octet-stream')
        uri=f'data:{mime};base64,'+base64.b64encode(raw).decode('ascii')
        self.data_urls[path]=uri
        key=self.relative(path)
        self.asset_keys[key]=path
        if key.startswith('original-assets/'):
            alias=key[len('original-assets/'):]
            # Original catalog names remain valid; new assets retain priority.
            if not (PROJECT/alias).is_file():self.asset_keys[alias]=path
        return uri

    def find_asset(self,key,base=PROJECT):
        if not re.match(r'^(?:\.?\.?/)*(?:original-assets/)?assets/',key):return None
        path=self.local_path(key,base)
        if path and path.is_file():return path
        if key.startswith('assets/'):
            original=PROJECT/'original-assets'/key
            if original.is_file():return original
        return None

    def inline_attributes(self,text,base):
        def replace(match):
            url=match['url'];path=self.local_path(url,base)
            if not path:return match.group(0)
            # Links to another page are handled explicitly; pure anchors stay links.
            if path.is_dir():return match.group(0)
            if not path.is_file():raise FileNotFoundError(f'Missing HTML/SVG asset: {url} from {base}')
            self.explicit_assets.add(path)
            return f'{match["attr"]}={match["quote"]}{self.asset(path)}{match["quote"]}'
        return ATTR_RE.sub(replace,text)

    def inline_css_urls(self,text,base):
        def replace(match):
            url=match.group(2);path=self.local_path(url,base)
            if not path:return match.group(0)
            if not path.is_file():raise FileNotFoundError(f'Missing CSS asset: {url} from {base}')
            self.explicit_assets.add(path)
            return 'url("'+self.asset(path)+'")'
        return CSS_URL_RE.sub(replace,text)

    def collect_literals(self,text,base=PROJECT):
        for match in ASSET_LITERAL_RE.finditer(text):
            path=self.find_asset(match.group(1),base)
            if path:self.asset(path)

    def collect_data_assets(self,value):
        if isinstance(value,dict):
            for item in value.values():self.collect_data_assets(item)
        elif isinstance(value,list):
            for item in value:self.collect_data_assets(item)
        elif isinstance(value,str):
            path=self.find_asset(value)
            if path:
                # Catalog keeps obsolete journey/style/form references as source data.
                # Embed them only if application code or the document references them.
                rel=self.relative(path)
                obsolete=any('/'+folder+'/' in '/'+rel for folder in ('journey','styles','contracts','brand','pricing'))
                if not obsolete:self.asset(path)

    def module_key(self,path):return 'pp/'+self.relative(path)

    def resolve_module(self,specifier,parent):
        if specifier.startswith('pp/'):path=PROJECT/specifier[3:]
        elif specifier.startswith(('./','../')):path=(parent.parent/specifier).resolve()
        else:raise ValueError(f'Unsupported external module {specifier} in {parent.name}')
        if not path.is_file() and '/vendor/' in path.as_posix():
            alternative=PROJECT/'modules'/path.name
            if alternative.is_file():
                self.alias_resolutions.append({'from':specifier,'parent':self.relative(parent),'to':self.relative(alternative)})
                path=alternative
        if not path.is_file():raise FileNotFoundError(f'Missing imported module {specifier} in {parent}')
        if not path.is_relative_to(PROJECT):raise ValueError(f'Imported module escapes project: {path}')
        return path

    def module(self,path):
        path=path.resolve()
        if path in self.modules:return
        source=self.read(path).decode('utf-8-sig')
        # Mark before walking dependencies to support module cycles.
        self.modules[path]=''
        def replace(match):
            dependency=self.resolve_module(match['path'],path)
            self.module(dependency)
            return match['prefix']+match['quote']+self.module_key(dependency)+match['quote']
        rewritten=IMPORT_RE.sub(replace,source)
        self.collect_literals(rewritten,path.parent)
        self.modules[path]=rewritten
        self.module_urls[self.module_key(path)]='data:text/javascript;base64,'+base64.b64encode(rewritten.encode('utf-8')).decode('ascii')

    def globals_script(self,data,source_data):
        # Deduplicate URLs: old catalog aliases and new path names share each payload.
        unique=[];indices={};keys={}
        for key,path in sorted(self.asset_keys.items()):
            uri=self.data_urls[path]
            if uri not in indices:indices[uri]=len(unique);unique.append(uri)
            keys[key]=indices[uri]
        photos=json.loads((PROJECT/'assets/photography-v3/catalog.json').read_text(encoding='utf-8-sig'))
        return '<script>(()=>{const u='+compact(unique)+';const k='+compact(keys)+';globalThis.__ASSETS=Object.fromEntries(Object.entries(k).map(([n,i])=>[n,u[i]]));globalThis.__PLATFORM_DATA='+compact(data)+';globalThis.__SOURCE_DATA='+compact(source_data)+';globalThis.__PHOTO_CATALOG='+compact(photos)+';globalThis.__STANDALONE_BUILD=true;})();</script>'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=WORKSPACE/'output'/'Private-Palaces-Unified-v4.html')
    args=parser.parse_args()
    output=args.output.resolve()
    for media in REQUIRED_MEDIA:
        if not (PROJECT/'assets'/media).is_file():raise FileNotFoundError(f'Required final marketing image is missing: assets/{media}')
    for required in ('app.js','demo-request.js','index.html','style.css','guide.html','source-data.json','data/platform-data.json','assets/photography-v3/catalog.json'):
        if not (PROJECT/required).is_file():raise FileNotFoundError(f'Application source is not ready: {required}')
    b=Bundle()
    html=b.read(PROJECT/'index.html').decode('utf-8-sig')
    css=b.read(PROJECT/'style.css').decode('utf-8-sig')
    data=json.loads(b.read(PROJECT/'data/platform-data.json'))
    source_data=json.loads(b.read(PROJECT/'source-data.json'))
    b.module(PROJECT/'app.js')
    b.collect_data_assets(data);b.collect_data_assets(source_data)
    photos=json.loads(b.read(PROJECT/'assets/photography-v3/catalog.json'))
    if len(photos)!=21:raise ValueError(f'Expected 21 retained reference images, got {len(photos)}')
    for photo in photos:
        path=PROJECT/photo['local']
        if not path.is_file():raise FileNotFoundError(f"Missing requested photo {photo['id']}: {path}")
        b.asset(path)
    # Architectural studies are module-native vectors; no obsolete icon assets.
    def embed_stylesheet(match):
        href=re.search(r'\bhref=["\x27]([^"\x27]+)',match.group(0))
        if not href:return match.group(0)
        path=b.local_path(href.group(1),PROJECT)
        if not path:return match.group(0)
        content=b.inline_css_urls(b.read(path).decode('utf-8-sig'),path.parent).replace('</style','<\\/style')
        return '<style>'+content+'</style>'
    html=re.sub(r'<link\b(?=[^>]*\brel=["\x27]stylesheet["\x27])[^>]*>',embed_stylesheet,html,flags=re.IGNORECASE)
    html=re.sub(r'<script\b[^>]*\bsrc=[\"\x27]app\.js[\"\x27][^>]*>\s*</script>',"<script type=\"module\">import 'pp/app.js';</script>",html,flags=re.IGNORECASE)
    guide_raw=b.read(PROJECT/'guide.html')
    # The preserved guide is already standalone. This keeps its bytes intact.
    guide_text=guide_raw.decode('utf-8-sig')
    external_refs=[u for _,u in re.findall(r'\b(src|href)=[\"\x27]([^\"\x27]+)',guide_text) if not u.startswith(('data:','#','blob:','mailto:','tel:'))]
    if external_refs:raise ValueError(f'Guide has unresolved external references: {external_refs[:5]}')
    b.asset(PROJECT/'guide.html')
    html=b.inline_attributes(html,PROJECT)
    # Image paths embedded in inline styles are also covered.
    html=b.inline_css_urls(html,PROJECT)
    # A multi-megabyte data: URL can be rejected by embedded-browser URL limits.
    # srcdoc preserves the original document after normal HTML attribute decoding
    # and does not require a navigation to that oversized URL.
    iframe_pattern=re.compile(r'(<iframe\b(?=[^>]*\bid=["\x27]guide-frame["\x27])[^>]*?)\bsrc=["\x27][^"\x27]*["\x27]',re.IGNORECASE)
    html,count=iframe_pattern.subn(lambda m:m.group(1)+'srcdoc="'+html_escape(guide_text,quote=True)+'"',html)
    if count!=1:raise ValueError('Preserved guide iframe was not inlined exactly once')
    # The iframe already contains this URL; avoid duplicating the full 4.8MB guide
    # inside the general asset map as well.
    b.asset_keys.pop('guide.html',None)
    globals_script=b.globals_script(data,source_data)
    imports='<script type="importmap">'+compact({'imports':b.module_urls})+'</script>'
    html=html.replace('</head>',globals_script+imports+'</head>',1)
    html=html.replace('<html ','<html data-standalone="true" ',1)
    dangling=[m.group(0)[:150] for m in ATTR_RE.finditer(html) if b.local_path(m['url'],PROJECT)]
    if dangling:raise ValueError(f'Unbundled local references remain: {dangling[:5]}')
    for key,code in b.modules.items():
        if any(m['path'].startswith(('./','../')) for m in IMPORT_RE.finditer(code)):
            raise ValueError(f'Relative module import remains: {key}')
    if 'src="app.js"' in html or 'href="style.css"' in html:raise ValueError('Entry point was not inlined')
    output.parent.mkdir(parents=True,exist_ok=True)
    payload=html.encode('utf-8');output.write_bytes(payload)
    audit={
        'output':str(output),'outputBytes':len(payload),'outputSha256':sha(payload),
        'sourceProject':str(PROJECT),'moduleCount':len(b.modules),'modules':sorted(b.module_urls),
        'uniqueAssetPayloads':len(set(b.data_urls.values())),'assetAliases':len(b.asset_keys),
        'assets':sorted(b.asset_keys),'sourceHashes':b.source_hashes,
        'guideSourceSha256':sha(guide_raw),'guideEmbeddedWithoutContentChanges':True,
        'guideEmbedding':'srcdoc',
        'requiredMarketingImages':list(REQUIRED_MEDIA),'moduleAliasResolutions':b.alias_resolutions,
        'networkDependencies':[],'verification':'All local document references and reachable module imports bundled; browser QA remains a separate check.'
    }
    audit_path=output.with_suffix('.build.json');audit_path.write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'output':str(output),'bytes':len(payload),'sha256':sha(payload),'modules':len(b.modules),'assetPayloads':audit['uniqueAssetPayloads'],'audit':str(audit_path)},ensure_ascii=False))

if __name__=='__main__':main()
