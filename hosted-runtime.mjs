/**
 * Evaluate the actual hosted files in dist, including the external bootstrap,
 * fingerprinted ESM graph, recording-DOM app initialization and preserved guide.
 *
 * node --experimental-vm-modules hosted-runtime.mjs [dist-directory]
 */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';

const dist=path.resolve(process.argv[2]||path.join(process.cwd(),'dist'));
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'build-manifest.json')));
const platformId=process.argv[3]||'sales',platformEntry=manifest.platforms.find(p=>p.id===platformId);assert.ok(platformEntry);
const filename=path.join(dist,platformEntry.file),BASE='https://hosted-test.invalid/';
const expectBroken=false;
if (typeof vm.SourceTextModule !== 'function') throw new Error('Run Node with --experimental-vm-modules.');
const bytes = fs.readFileSync(filename);
const html = bytes.toString('utf8');
const report = { file: filename, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, expected: expectBroken ? 'broken' : 'fixed' };
const scriptsOf = text => [...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].map(m => ({ attrs: m[1], code: m[2] }));
const scriptType = s => (s.attrs.match(/\btype\s*=\s*["']([^"']+)/i)?.[1] || '').toLowerCase();
function resourcePath(url){
  const parsed=new URL(decodeAttribute(url),BASE);assert.equal(parsed.origin,new URL(BASE).origin,'Unexpected external resource '+url);
  assert.ok(parsed.pathname.startsWith(manifest.basePath||'/'),'Resource escaped project URL prefix');const target=path.resolve(dist,decodeURIComponent(parsed.pathname).slice((manifest.basePath||'/').length));
  assert.ok(target===dist||target.startsWith(dist+path.sep),'Resource escaped dist');return target;
}
function resourceBytes(url){return url.startsWith('data:')?Buffer.from(url.slice(url.indexOf(',')+1),'base64'):fs.readFileSync(resourcePath(url));}
function moduleCode(url){return resourceBytes(url).toString('utf8');}
const decodeData = url => {
  assert.match(url, /^data:(?:text|application)\/javascript(?:;charset=[^;,]+)?;base64,/, 'Module must have an embedded JavaScript data URL.');
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8');
};
function context() {
  const storage = new Map([['ehya-private-palaces-unified-session-v1',JSON.stringify({platform:'imam',selected:['871A']})]]),activity={storageReads:0,storageWrites:0,networkRequests:0};
  const safe = { console, URL, URLSearchParams, TextEncoder, TextDecoder, AbortController, structuredClone, crypto: crypto.webcrypto,
    localStorage: { getItem: k => (activity.storageReads++,storage.get(k) ?? null), setItem: (k, v) => (activity.storageWrites++,storage.set(k, String(v))), removeItem: k => (activity.storageWrites++,storage.delete(k)) },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    addEventListener() {}, removeEventListener() {},
    fetch() { activity.networkRequests++;throw new Error('A hosted module unexpectedly attempted a network request during the isolated runtime test.'); },
    __TEST_ACTIVITY:activity,__TEST_STORAGE:storage,
  };
  safe.window = safe;
  return vm.createContext(safe);
}
function evaluateClassics(scripts, ctx) {
  const classics = scripts.filter(s => !scriptType(s));
  assert.ok(classics.length, 'No bootstrap script found.');
  for (const [i, s] of classics.entries()) {
    const src=s.attrs.match(/\bsrc\s*=\s*["']([^"']+)/i)?.[1];
    vm.runInContext(src?moduleCode(src):s.code, ctx, { filename: src||'bootstrap-' + i + '.js', timeout: 15000 });
  }
  return classics.length;
}
function makeModule(code, key, url, ctx) {
  return new vm.SourceTextModule(code, { context: ctx, identifier: key, initializeImportMeta(meta) { meta.url = url.startsWith('data:')?url:new URL(url,BASE).href; } });
}
function decodeAttribute(text) {
  return text.replace(/&#x([0-9a-f]+);|&#([0-9]+);|&(amp|lt|gt|quot|apos);/gi, (_, hex, dec, name) => hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name.toLowerCase()]));
}

// A deliberately small DOM adapter for initialization only. It records rendered
// HTML and timers; it cannot verify layout, image decoding, or user interaction.
function installInitializationDOM(ctx) {
  const nodes = new Map(), selectors = new Map(), missing = [], timers = [], raf = [];
  let lookup;
  class Element {
    constructor(id = '') {
      this.id = id; this.attrs = {}; this.dataset = {}; this._html = '';
      this.listeners=new Map();
      this.style = { setProperty() {} };
      this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
      this.value = ['plot-search', 'price-search'].includes(id) ? '' : 'all';
      this.hidden = false; this.offsetWidth = this.clientWidth = 1200;
      this.offsetHeight = this.clientHeight = 700; this.parentElement = this;
      this.contentWindow = { postMessage() {} };
      if(id==='enquiry-form')this.elements={name:new Element('test-name'),phone:new Element('test-phone'),message:new Element('test-message')};
    }
    set innerHTML(value) {
      this._html = String(value);
      for (const m of this._html.matchAll(/\bid=["']([^"']+)/g)) if (!nodes.has(m[1])) nodes.set(m[1], new Element(m[1]));
    }
    get innerHTML() { return this._html; }
    get ownerDocument() { return document; }
    querySelector(selector) { return lookup(selector); }
    querySelectorAll() { return []; }
    addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);} removeEventListener() {}
    setAttribute(key, value) { this.attrs[key] = value; }
    getAttribute(key) { return this.attrs[key] ?? null; }
    getBoundingClientRect() { return { x: 0, y: 0, width: 1200, height: 700, left: 0, top: 0, right: 1200, bottom: 700 }; }
    closest() { return null; } prepend() {} append() {} appendChild() {}
    replaceChildren() { this._html = ''; } remove() {} showModal() {} close() {}
    scrollIntoView() {} focus() {} contains() { return false; } setPointerCapture() {}
  }
  for (const m of html.matchAll(/\bid=["']([^"']+)/g)) if (!nodes.has(m[1])) nodes.set(m[1], new Element(m[1]));
  lookup = selector => {
    if(selector==='form'&&nodes.has('enquiry-form'))return nodes.get('enquiry-form');
    if (/^#[\w-]+$/.test(selector)) {
      if (!nodes.has(selector.slice(1))) { missing.push(selector); return null; }
      return nodes.get(selector.slice(1));
    }
    if (!selectors.has(selector)) selectors.set(selector, new Element(selector));
    return selectors.get(selector);
  };
  class Observer { observe() {} disconnect() {} }
  class Image extends Element { set src(value) { this.attrs.src = value; } get src() { return this.attrs.src || ''; } }
  const document = { querySelector: lookup, querySelectorAll: () => [], createElement: () => new Element(), createElementNS: () => new Element(),
    addEventListener() {}, removeEventListener() {}, body: new Element('body'), documentElement: new Element('html'), hidden: false };
  Object.assign(ctx, { document, Image, ResizeObserver: Observer, IntersectionObserver: Observer, MutationObserver: Observer,
    location: { search: '?platform=sales', pathname:platformEntry.url, href: BASE+platformEntry.url.slice(1)+'?platform=sales' }, navigator: {}, scrollY: 0,
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    requestAnimationFrame: fn => (raf.push(fn), raf.length), cancelAnimationFrame() {},
    setTimeout: (fn, delay) => (timers.push({ type: 'timeout', delay }), timers.length),
    setInterval: (fn, delay) => (timers.push({ type: 'interval', delay }), timers.length), print() {} });
  return { nodes, missing, timers, raf };
}

async function auditGuide() {
  const frame=html.match(/<iframe\b(?=[^>]*\bid=["']guide-frame["'])[^>]*>/i)?.[0];assert.ok(frame,'Guide iframe missing');
  const source=frame.match(/\bsrc\s*=\s*["']([^"']+)/i)?.[1];assert.ok(source,'Hosted guide must use an external cached HTML file');assert.match(frame,/\bloading=["']lazy["']/);
  const guideBytes=resourceBytes(source),guide=guideBytes.toString('utf8');
  const manifest=JSON.parse(fs.readFileSync(path.join(dist,'build-manifest.json'),'utf8'));
  assert.equal(crypto.createHash('sha256').update(guideBytes).digest('hex'),manifest.guide.sourceSha256);assert.equal(manifest.guide.preservedBytes,true);
  const scripts = scriptsOf(guide), ctx = context();
  evaluateClassics(scripts, ctx);
  const assets = ctx.__ASSETS || {};
  for (const name of ['logos-green.png', 'logos-white.png', 'marina-specifications-interactive.pdf']) {
    const key = 'assets/handbook/' + name;
    assert.ok(assets[key]?.startsWith('data:'), 'Guide is missing ' + key);
  }
  const moduleScript = scripts.find(s => scriptType(s) === 'module');
  assert.ok(moduleScript, 'The guide module entry point is missing.');
  const inlineImport = moduleScript.code.match(/\bimport\(\s*(["'])(data:(?:text|application)\/javascript[^"']*)\1\s*\)/);
  assert.ok(inlineImport, 'The preserved guide no longer imports an embedded module.');
  const url = inlineImport[2], m = makeModule(decodeData(url), 'preserved-guide/handbook-v19.mjs', url, ctx);
  await m.link(specifier => { throw new Error('Unexpected guide dependency: ' + specifier); });
  await m.evaluate({ timeout: 15000 });
  assert.ok(m.namespace.HANDBOOK_CATALOG?.categories?.length, 'The guide catalog did not evaluate.');
  return { bytes: Buffer.byteLength(guide), assetCount: Object.keys(assets).length, preservedBytes:true,lazyExternal:true,requiredMediaEmbedded: true, handbookEvaluated: true, categories: m.namespace.HANDBOOK_CATALOG.categories.length };
}

async function main() {
  const scripts = scriptsOf(html), ctx = context();
  report.topLevelScripts = scripts.map(s => ({ type: scriptType(s) || 'classic', bytes: Buffer.byteLength(s.code) }));
  report.classicScriptsEvaluated = evaluateClassics(scripts, ctx);
  assert.ok(ctx.__ASSETS && ctx.__PLATFORM_DATA && ctx.__SOURCE_DATA && ctx.__PHOTO_CATALOG, 'Required bootstrap globals are missing.');
  assert.ok(ctx.__PLATFORM_DATA.palaceParents?.length && ctx.__PLATFORM_DATA.units?.length, 'Inventory data is missing.');
  assert.ok(ctx.__ASSETS['original-assets/assets/masterplan-neutral-v13.svg'],'The masterplan alias is missing');
  assert.ok(resourceBytes(ctx.__ASSETS['original-assets/assets/masterplan-neutral-v13.svg']).includes(Buffer.from('<svg')),'The hosted masterplan SVG is absent');
  const importmap = scripts.find(s => scriptType(s) === 'importmap');
  assert.ok(importmap, 'The importmap is missing.');
  const imports = JSON.parse(importmap.code).imports;
  const dataContext=vm.createContext({Intl,console});
  const dataModules=new Map(['pp/modules/handbook-catalog.mjs','pp/summary-book.js'].map(key=>[key,makeModule(moduleCode(imports[key]),key,imports[key],dataContext)]));
  await dataModules.get('pp/summary-book.js').link(key=>{assert.ok(dataModules.has(key),'Summary acquired a UI/media dependency '+key);return dataModules.get(key);});
  await dataModules.get('pp/summary-book.js').evaluate({timeout:15000});
  const summaryModel=dataModules.get('pp/summary-book.js').namespace.getSummaryBookModel({});
  assert.equal(summaryModel.specifications.length,42);assert.equal(summaryModel.foundations.length,15);assert.equal(summaryModel.rooms.length,28);
  assert.equal(dataContext.__ASSETS,undefined);assert.equal(dataContext.document,undefined);
  report.dataOnlyCatalog={specifications:42,foundations:15,rooms:28,mediaGlobalsRequired:false};
  const modules = new Map(Object.entries(imports).map(([key, url]) => [key, makeModule(moduleCode(url), key, url, ctx)]));
  const entry = modules.get('pp/app.js');
  assert.ok(entry, 'The application entry is absent from the importmap.');
  await entry.link(key => {
    assert.ok(modules.has(key), 'Unresolved bundled import: ' + key);
    return modules.get(key);
  });
  report.modulesLinked = modules.size;
  report.modulesEvaluated = [];
  let failure = null;
  for (const [key, m] of modules) {
    if (key === 'pp/app.js') continue; // App initialization requires a real DOM.
    try { await m.evaluate({ timeout: 15000 }); report.modulesEvaluated.push(key); }
    catch (error) { failure = { module: key, name: error.name, message: error.message, stack: error.stack }; break; }
  }
  if (expectBroken) {
    assert.ok(failure, 'Expected the original bundle to fail during module evaluation.');
    assert.equal(failure.module, 'pp/modules/handbook-v19.mjs');
    assert.equal(failure.name, 'TypeError');
    assert.match(failure.message, /Invalid URL/i);
    assert.ok(!ctx.__ASSETS['assets/handbook/logos-green.png'], 'Expected the original missing-logo asset condition.');
    report.reproducedOriginalFailure = failure;
  } else {
    if (failure) throw Object.assign(new Error('Bundled module evaluation failed: ' + JSON.stringify(failure)), { cause: failure });
    assert.equal(report.modulesEvaluated.length, modules.size - 1);
    assert.ok(modules.has('pp/modules/handbook-catalog.mjs'), 'Expected a catalog-only dependency for the parent summary.');
    assert.ok(!modules.has('pp/modules/handbook-v19.mjs'), 'The parent still imports the handbook module with media side effects.');
    report.inventoryRows = ctx.__PLATFORM_DATA.palaceParents.length + ctx.__PLATFORM_DATA.units.length;
    report.assetAliases = Object.keys(ctx.__ASSETS).length;
    report.photoCount = ctx.__PHOTO_CATALOG.length;
    assert.equal(report.photoCount,21,'Expected the two piano images to be removed from the catalog.');
    assert.equal(new Set(ctx.__PHOTO_CATALOG.map(photo=>photo.id)).size,21);
    for(const id of ['acpv-staircase-wide','acpv-staircase-detail'])assert.ok(!ctx.__PHOTO_CATALOG.some(photo=>photo.id===id));
    assert.ok(!Object.keys(ctx.__ASSETS).some(name=>/reference-arrival|DSCF7958|DSCF7914/.test(name)),'A rejected piano asset is still embedded.');
    const dom = installInitializationDOM(ctx);
    await entry.evaluate({ timeout: 15000 });
    assert.ok(ctx.__PP_APP, 'Application initialization did not finish.');
    assert.ok(ctx.__PP_COASTAL_STORY, 'Coastal story initialization did not finish.');
    assert.ok(ctx.__PP_EXPERIENCE, 'Slideshow/gallery initialization did not finish.');
    for (const fn of dom.raf.splice(0)) fn();
    assert.deepEqual(dom.missing, [], 'Application queried an absent static/dynamic ID.');
    const paths = (dom.nodes.get('map-polygons').innerHTML.match(/<path\b/g) || []).length;
    const scenes = (dom.nodes.get('hero-scenes').innerHTML.match(/data-slide-index=/g) || []).length;
    const gallery = (dom.nodes.get('inspiration-grid').innerHTML.match(/data-gallery-index=/g) || []).length;
    assert.equal(paths, ctx.__PP_APP.rows().length, 'Map paths do not match the active platform records.');
    assert.ok(paths > 100, 'Map geometry was not rendered.');
    assert.equal(scenes, 4, 'Expected four remaining architectural hero scene controls.');
    assert.equal(gallery, 21, 'Expected 21 remaining reference gallery images.');
    const film=(dom.nodes.get('design-image-story').innerHTML.match(/data-film-scene=/g)||[]).length;
    const rooms=(dom.nodes.get('summary-content').innerHTML.match(/data-sbk-room=/g)||[]).length;
    assert.equal(film,11,'Expected 11 film scenes after removing both piano references.');
    assert.equal(ctx.__PP_EXPERIENCE.designFilm.count,11);
    assert.equal(rooms,28,'Expected all 28 original room selectors in the summary book.');
    assert.ok(!dom.nodes.has('hero-progress'),'Hero progress DOM returned.');
    assert.ok(dom.timers.some(t => t.type === 'timeout' && t.delay === 8000), 'Hero slideshow timer was not scheduled.');
    assert.ok(dom.timers.some(t => t.type === 'timeout' && t.delay === 12000), 'Family slideshow timer was not scheduled.');
    report.applicationInitialization = { finished: true, mapPaths: paths, heroScenes: scenes, galleryCards: gallery, filmScenes:film,summaryRooms:rooms,coastalStoryMounted: true,
      heroTimerMs: 8000, familyTimerMs: 12000, missingIds: dom.missing, geometryView: ctx.__PP_APP.getView() };
    const policy=modules.get('pp/policy.js').namespace,data=ctx.__PLATFORM_DATA,allocations=[...data.allocation.petroleum,...data.allocation.imam];
    const consultantWhole=policy.visibleRecords(data,{platform:'sales',mapMode:'whole'});
    assert.equal(allocations.length,19);
    for(const id of allocations){const row=consultantWhole.find(row=>row.id===String(id));assert.equal(row.selectable,true);assert.equal(row.priceSar,null);assert.equal(row.priceVisible,false);}
    for(const id of allocations)for(const suffix of ['A','B']){
      const rows=policy.visibleRecords(data,{platform:'sales',mapMode:'whole'},{availability:unit=>unit===`${id}${suffix}`?'reserved':policy.baseAvailability(data,unit)});
      const row=rows.find(row=>row.id===String(id));assert.equal(row.selectable,false);assert.equal(row.displayStatus,'reserved');
    }
    const app=ctx.__PP_APP;
    assert.equal(app.state.platform,platformId);assert.equal(ctx.__FIXED_PLATFORM,platformId);assert.equal(app.state.selected.length,0,'Legacy unified selection leaked');
    for(const id of ['sales','public','petroleum','imam']){app.switchPlatform(id);assert.equal(app.state.platform,platformId,'Pinned entry switched audiences');}
    assert.ok(ctx.__TEST_STORAGE.has('ehya-private-palaces-platform-'+platformId+'-v1'));
    if(platformId==='sales'){
    app.state.mapMode='whole';app.state.multi=true;app.state.selected=[];app.render();app.select('850');app.select('871');
    assert.deepEqual([...app.state.selected],['850','871']);assert.equal(app.summary().priceSar,null);assert.equal(app.summary().baseBuiltAreaSqm,2560);
    assert.ok(dom.nodes.get('plot-information').innerHTML.includes('تحدد قيمة التخصيص مع المستشار'));
    assert.ok(dom.nodes.get('enquiry-selection').innerHTML.includes('850')&&dom.nodes.get('enquiry-selection').innerHTML.includes('871'));
    app.state.mapMode='both';app.render();assert.equal(app.state.selected.length,0);
    app.select('850A');app.select('871A');assert.deepEqual([...app.state.selected],['850A','871A']);
    app.state.mapMode='whole';app.render();assert.equal(app.state.selected.length,0);
    }else{const own=app.rows().find(r=>r.selectable);assert.ok(own);app.select(own.id);assert.ok(app.state.selected.includes(own.id));}
    const audiences=[];
    for(const platform of ['sales','public','petroleum','imam']){
      const rows=policy.visibleRecords(data,{platform,mapMode:'both',universityFilter:true}),children=rows.filter(row=>row.section).length;
      assert.equal(children,platform==='sales'?38:platform==='petroleum'?18:platform==='imam'?20:0);
      if(platform!=='sales')assert.ok(rows.filter(row=>row.allocatedWhole).every(row=>!row.selectable&&row.displayStatus==='reserved'));
      audiences.push({platform,rows:rows.length,children,selectable:rows.filter(row=>row.selectable).length});
    }
    assert.equal(policy.baseAvailability(data,'843'),'available');
    assert.equal([...data.palaceParents,...data.units].filter(row=>Number.isFinite(row.priceSar)).length,77);
    report.pinnedPlatform={id:platformId,queryCannotOverride:true,switchBlocked:true,storageKey:'ehya-private-palaces-platform-'+platformId+'-v1',legacySelectionNotImported:true};
    report.selectionPolicy={wholeUniversityParcels:19,blockedOnEitherChildReservation:true,whole850And871SummaryReference:2560,parentAndChildrenCannotCoexist:true,approvedPrices:77,plot843:'available',audiences};
    const inventoryBefore=JSON.stringify(data),activityBefore={...ctx.__TEST_ACTIVITY},form=dom.nodes.get('enquiry-form');
    assert.ok(form?.listeners.get('submit')?.length,'The actual enquiry submit handler was not mounted');
    form.elements.name.value='اختبار المراجعة';form.elements.phone.value='0501234567';
    let prevented=false;for(const listener of form.listeners.get('submit'))listener({preventDefault(){prevented=true;}});
    assert.equal(prevented,true);assert.equal(JSON.stringify(data),inventoryBefore);
    assert.deepEqual(ctx.__TEST_ACTIVITY,activityBefore,'Demo submission accessed storage or a network endpoint');
    assert.equal(policy.baseAvailability(data,'843'),'available');
    report.demo={actualSubmitHandler:true,inventoryUnchanged:true,submissionStorageReads:0,submissionStorageWrites:0,networkRequests:0,plot843:'available'};
    assert.deepEqual(dom.missing,[],'A role/selection transition queried an absent DOM hook.');
  }
  report.guide = await auditGuide();
  report.pass = true;
  report.limits = 'Reads only dist. Evaluates the hosted bootstrap and all hosted modules, then initializes the real app in a minimal recording DOM and tests role/selection transitions and the actual demo submit handler. Evaluates the exact preserved guide with its own embedded asset table. Does not verify visual layout or real browser interaction.';
  console.log(JSON.stringify(report, null, 2));
}
main().catch(error => { const failure={...report,pass:false,error:error.stack};console.error(JSON.stringify(failure,null,2));process.exitCode=1; });
