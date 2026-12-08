/** Production checks: node tests.mjs [--dist ./dist]. Uses only the checkout's dist and sibling runtime helper. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const arg=process.argv.indexOf('--dist');
const dist=path.resolve(arg>=0?process.argv[arg+1]:path.join(process.cwd(),'dist'));
const BASE='https://hosted-test.invalid/';
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const read=file=>fs.readFileSync(path.join(dist,file));
const manifest=JSON.parse(read('build-manifest.json'));
const html=read(manifest.applicationIndex.file).toString('utf8');
const gateway=read('index.html').toString('utf8');
const checks=[];
const check=(name,fn)=>{const result=fn();checks.push({name,passed:true,result});return result;};
const decode=value=>value.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
function resolveResource(url,base=BASE){
 const parsed=new URL(decode(url),base);assert.equal(parsed.origin,new URL(BASE).origin,`External production resource ${url}`);
 assert.ok(!parsed.search&&!parsed.hash,`Unexpected query/fragment on fingerprinted resource ${url}`);
 assert.ok(parsed.pathname.startsWith(manifest.basePath||'/'),'Resource escaped project URL prefix');const target=path.resolve(dist,decodeURIComponent(parsed.pathname).slice((manifest.basePath||'/').length));assert.ok(target.startsWith(dist+path.sep),`Resource escapes dist: ${url}`);
 assert.ok(fs.statSync(target).isFile(),`Resource is not a file: ${url}`);return target;
}
function dimensions(bytes){
 if(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return{format:'png',width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
 if(bytes[0]===255&&bytes[1]===216){for(let p=2;p<bytes.length;){if(bytes[p++]!==255)continue;while(bytes[p]===255)p++;const m=bytes[p++];if(m===217||m===218)break;if(m===1||m>=208&&m<=215)continue;const n=bytes.readUInt16BE(p);if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m))return{format:'jpeg',width:bytes.readUInt16BE(p+5),height:bytes.readUInt16BE(p+3)};p+=n;}}
 if(bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'){for(let p=12;p+8<=bytes.length;){const type=bytes.toString('ascii',p,p+4),n=bytes.readUInt32LE(p+4),s=p+8;if(type==='VP8X')return{format:'webp',width:1+bytes.readUIntLE(s+4,3),height:1+bytes.readUIntLE(s+7,3)};if(type==='VP8 ')return{format:'webp',width:bytes.readUInt16LE(s+6)&16383,height:bytes.readUInt16LE(s+8)&16383};if(type==='VP8L'){const bits=bytes.readUInt32LE(s+1);return{format:'webp',width:1+(bits&16383),height:1+((bits>>>14)&16383)};}p=s+n+n%2;}}
 throw Error('Unsupported or invalid reference image');
}
const PINNED={
 data:'3df0806891f5139629afc1a004ef0608275a0f65f69008acfbfb3915df499cb7',
 source:'6973ba7e43ed8cb42a5d7e7a88e4e4a49652bca44774df688440c2a4b1d02c91',
 sourceCanonical:'9598a1856f9c65a0342d01bb9c138022b253ff9cc01891b5f0a17a7fd817ecab',
 prices:'64b39dea610405cf4b712c5f34ae64665441378b5a5ac4011aca238eb2d33009',
 guide:'e447c175e80ad620d341237b2fc6bd08c518487366ec387953866e30c9930882',
 rejectedPhotos:new Set(['c0961f72da2cb0cfa659d6bc7f7399a88bc5adb0680281f89b057f2114596e50','8fec9078b38ed28199a80da99edf66746da6909387c83b02d02d3aede2b07bd7','3b47c6dd74154bc102839c9a4de6a59148071936191c0cb6ce1b0230bb840823'])
};

check('fingerprinted index, bootstrap, modules and every emitted resource match the manifest',()=>{
 assert.equal(manifest.schemaVersion,1);assert.equal(manifest.buildKind,'hosted-v4');assert.equal(manifest.entry,'index.html');
 assert.equal(sha(read('index.html')),manifest.index.sha256);assert.equal(read('index.html').length,manifest.index.bytes);assert.ok(manifest.index.bytes<100000);
 assert.ok(manifest.resources.length>100);assert.equal(new Set(manifest.resources.map(r=>r.file)).size,manifest.resources.length);
 for(const r of manifest.resources){const bytes=read(r.file);assert.equal(bytes.length,r.bytes,r.file);assert.equal(sha(bytes),r.sha256,r.file);assert.match(r.file,/^v4-[a-f0-9]{20}\.[a-z0-9]+$/);assert.equal(r.file.slice(3,23),r.sha256.slice(0,20));assert.equal(resolveResource(r.url),path.join(dist,r.file));assert.ok(!PINNED.rejectedPhotos.has(r.sha256),`Rejected piano image retained as ${r.file}`);}
 assert.equal(manifest.moduleCount,24);assert.equal(manifest.modules.length,24);
 const known=new Map(manifest.resources.map(row=>[row.file,row]));
 for(const module of manifest.modules){assert.equal(module.sha256,known.get(module.file)?.sha256);assert.equal(module.sourceSha256,manifest.sourceHashes[module.source]);}
 assert.equal(manifest.bootstrap.sha256,known.get(manifest.bootstrap.file)?.sha256);
 return{resources:manifest.resources.length,modules:24,indexBytes:manifest.index.bytes,indexSha256:manifest.index.sha256};
});

const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)].map(m=>({attrs:m[1],code:m[2],offset:m.index}));
const type=s=>(s.attrs.match(/\btype=["']([^"']+)/i)?.[1]||'classic').toLowerCase();
const importScript=scripts.find(s=>type(s)==='importmap'),imports=JSON.parse(importScript.code).imports;
const bootstrap=scripts.find(s=>type(s)==='classic'&&/\bsrc=/.test(s.attrs));
const bootUrl=bootstrap.attrs.match(/\bsrc=["']([^"']+)/)[1];
const globals=vm.createContext({console});
vm.runInContext(fs.readFileSync(resolveResource(bootUrl),'utf8'),globals,{timeout:15000});
const D=globals.__PLATFORM_DATA,S=globals.__SOURCE_DATA,photos=globals.__PHOTO_CATALOG,assets=globals.__ASSETS;
const codes=Object.fromEntries(Object.entries(imports).map(([key,url])=>[key,fs.readFileSync(resolveResource(url),'utf8')]));

check('blocking bootstrap precedes importmap and the complete local ESM entry graph',()=>{
 assert.ok(bootstrap.offset<importScript.offset);assert.ok(!/\b(?:defer|async)\b/.test(bootstrap.attrs));assert.equal(bootUrl,manifest.bootstrap.url);
 assert.deepEqual(imports,manifest.importMap.imports);assert.equal(Object.keys(imports).length,24);
 assert.ok(scripts.some(s=>type(s)==='module'&&/import\s*["']pp\/app\.js["']/.test(s.code)));
 for(const [specifier,url]of Object.entries(imports)){assert.ok(manifest.modules.some(row=>row.specifier===specifier&&row.url===url));assert.ok(!url.startsWith('data:'));}
 assert.ok(!imports['pp/booking.js']);assert.ok(!imports['pp/modules/handbook-v19.mjs']);assert.ok(imports['pp/modules/handbook-catalog.mjs']);
 assert.deepEqual(JSON.parse(JSON.stringify(assets)),manifest.assets);
 for(const url of Object.values(assets))resolveResource(url);
 return{bootstrapBeforeImports:true,blocking:true,moduleEntry:'pp/app.js',assetAliases:Object.keys(assets).length};
});

check('approved D/S geometry, all 77 exact prices, reservations and parcel 843 are preserved',()=>{
 assert.equal(manifest.sourceHashes['data/platform-data.json'],PINNED.data);assert.equal(manifest.sourceHashes['source-data.json'],PINNED.source);
 assert.equal(sha(JSON.stringify(D)),PINNED.data);assert.equal(sha(JSON.stringify(S)),PINNED.sourceCanonical);
 assert.equal(D.palaceParents.length,140);assert.equal(D.units.length,38);
 const prices=[...D.palaceParents,...D.units].filter(row=>Number.isFinite(row.priceSar)).map(row=>[row.id,row.priceSar]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
 assert.equal(prices.length,77);assert.equal(sha(JSON.stringify(prices)),PINNED.prices);
 assert.deepEqual([...D.reservedParents],[436,437,438,439,440,441,442,443,686,687,688,689,690,832,833,834,849]);
 assert.equal(D.palaceParents.find(row=>row.id==='843').status,'available');
 for(const id of [...D.allocation.petroleum,...D.allocation.imam])assert.equal(D.palaceParents.find(row=>row.id===String(id)).priceSar,null);
 return{parents:140,childUnits:38,approvedPrices:77,reservations:17,plot843:'available',noWholeUniversityPrices:true};
});

check('21 photos have exact hosted raster bytes, dimensions and four eligible architectural covers',()=>{
 assert.equal(photos.length,21);assert.equal(new Set(photos.map(row=>row.id)).size,21);assert.equal(new Set(photos.map(row=>row.referenceNumber)).size,21);
 assert.deepEqual([...photos].map(p=>p.referenceNumber).sort((a,b)=>a-b),Array.from({length:23},(_,i)=>i+2).filter(n=>![5,24].includes(n)));
 assert.equal(photos.filter(row=>row.heroEligible).length,4);
 for(const row of photos){assert.ok(row.sourceUrl);assert.ok(!row.id.startsWith('acpv-staircase'));const bytes=fs.readFileSync(resolveResource(assets[row.local]));assert.equal(sha(bytes),row.sha256,row.id);const size=dimensions(bytes);assert.equal(size.width,row.width,row.id);assert.equal(size.height,row.height,row.id);assert.ok(!PINNED.rejectedPhotos.has(sha(bytes)));if(row.heroEligible){assert.equal(row.category,'architecture');assert.ok(['original','edited-original'].includes(row.quality));assert.ok(row.width>=1600);}}
 for(const alias of Object.keys(assets))assert.ok(!/reference-arrival|DSCF7958|DSCF7914/.test(alias),alias);
 for(const [name,code]of Object.entries(codes)){assert.ok(!/acpv-staircase-wide|acpv-staircase-detail|reference-arrival|hero-progress/.test(code),name);}
 assert.ok(!html.includes('hero-progress'));
 return{photos:21,heroEligible:4,pianoPayloads:0};
});

check('shared header and footer carry both original partner logo variants',()=>{
 const header=html.match(/<header\b[\s\S]*?<\/header>/)[0],footer=html.match(/<footer\b[^>]*class="site-footer"[\s\S]*?<\/footer>/)[0];
 assert.match(header,/header-brand-group/);assert.match(header,/header-partners/);assert.match(footer,/footer-brands/);assert.ok(!footer.includes('تطوير إحياء والرخاء'));
 for(const color of ['green','white']){const ehya=assets[`assets/brand/ehya-${color}.svg`],alrakha=assets[`assets/brand/alrakha-${color}.png`];assert.ok(ehya&&alrakha);assert.equal((fs.readFileSync(resolveResource(ehya),'utf8').match(/<path\b/g)||[]).length,13);const size=dimensions(fs.readFileSync(resolveResource(alrakha)));assert.equal(size.width,590);assert.equal(size.height,236);if(color==='green')assert.ok(header.includes(ehya)&&header.includes(alrakha));if(color==='white')assert.ok(footer.includes(ehya)&&footer.includes(alrakha));}
 return{partnerBrands:2,colorVariants:4,ehyaVectorPaths:13,alrakhaDimensions:[590,236]};
});

check('cached guide remains byte-exact and lazy, with its own preserved PDF and bridge',()=>{
 const frame=html.match(/<iframe\b(?=[^>]*\bid=["']guide-frame["'])[^>]*>/)[0],url=frame.match(/\bsrc=["']([^"']+)/)[1];
 assert.match(frame,/\bloading=["']lazy["']/);assert.ok(!frame.includes('srcdoc='));assert.equal(url,manifest.guide.url);assert.equal(manifest.guide.preservedBytes,true);
 const bytes=fs.readFileSync(resolveResource(url)),guide=bytes.toString('utf8');assert.equal(bytes.length,manifest.guide.bytes);assert.equal(sha(bytes),PINNED.guide);assert.equal(manifest.guide.sha256,PINNED.guide);assert.equal(manifest.guide.sourceSha256,PINNED.guide);
 for(const message of ['private-palaces-guide-ready','private-palaces-guide-restored','private-palaces-guide-snapshot','private-palaces-guide-summary'])assert.ok(guide.includes(message)&&codes['pp/app.js'].includes(message));
 assert.ok(guide.includes('data:application/pdf;base64,'));
 return{preservedBytes:true,lazyExternal:true,bytes:bytes.length,sha256:PINNED.guide};
});

check('all local HTML, CSS and SVG resource references resolve inside dist',()=>{
 let count=0;
 const verify=(url,base)=>{if(!url||url.startsWith('#')||url.startsWith('data:'))return;resolveResource(url,base);count++;};
 for(const m of html.matchAll(/<(?:img|script|iframe|link)\b[^>]*(?:\bsrc|\bhref)=["']([^"']+)["'][^>]*>/g)){if(m[0].startsWith('<link')&&!/rel=["'](?:stylesheet|preload|icon)/.test(m[0]))continue;verify(m[1],BASE);}
 for(const r of manifest.resources.filter(row=>/\.(?:css|svg)$/.test(row.file))){const text=read(r.file).toString('utf8'),base=new URL(r.url,BASE).href;for(const m of text.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/g))verify(m[1],base);if(r.file.endsWith('.svg'))for(const m of text.matchAll(/\b(?:href|xlink:href)=["']([^"']+)["']/g))verify(m[1],base);}
 assert.ok(!/\bfetch\s*\(|\blocalStorage\s*\./.test(codes['pp/demo-request.js']));
 return{resolvedLocalReferences:count,demoHasNoNetworkOrStorageAPI:true};
});

const helper=path.join(path.dirname(fileURLToPath(import.meta.url)),'hosted-runtime.mjs');
const runtimes=manifest.platforms.map(p=>{const result=JSON.parse(execFileSync(process.execPath,['--no-warnings','--experimental-vm-modules',helper,dist,p.id],{encoding:'utf8',maxBuffer:8*1024*1024}));assert.equal(result.pass,true);return result;});
checks.push({name:'all four actual pinned entries, isolated storage, fixed query and role enforcement, real app and demo submission',passed:true,result:runtimes});
check('gateway and independent platform URLs are complete, byte-exact, and contain no switcher',()=>{
 assert.ok(codes['pp/app.js'].includes("const platform=e.target.closest('button[data-platform]');"),'Platform dispatch must not intercept every click through the root entry marker');
 assert.equal(manifest.platforms.length,4);assert.equal(new Set(manifest.platforms.map(p=>p.id)).size,4);
 assert.ok(!gateway.includes('pp/app.js'));
 for(const p of manifest.platforms){const page=read(p.file).toString('utf8');assert.equal(sha(read(p.file)),p.sha256);assert.equal(read(p.file).length,p.bytes);assert.ok(gateway.includes('href="'+p.url+'"'));assert.ok(page.includes('globalThis.__FIXED_PLATFORM="'+p.id+'"'));assert.ok(!page.includes('data-open-platforms'));assert.ok(!page.includes('<base'));assert.ok(page.includes('data-platform="'+p.id+'"'));}
 return{routes:manifest.platforms.map(p=>p.url),isolatedSessions:4};
});
const report={passed:true,dist,indexSha256:manifest.index.sha256,checkCount:checks.length,checks,usesOnlyDistAndSiblingHelper:true};
const reportArg=process.argv.indexOf('--report');if(reportArg>=0)fs.writeFileSync(path.resolve(process.argv[reportArg+1]),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
