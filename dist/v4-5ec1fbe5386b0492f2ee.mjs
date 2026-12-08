import {Planner11} from 'pp/modules/land-planner-v11.mjs';
import {Planner12} from 'pp/modules/land-planner-v12.mjs';
import {Planner13} from 'pp/modules/land-planner-v13.mjs';
import {Planner16} from 'pp/modules/land-planner-v16.mjs';
import {Planner18} from 'pp/modules/land-planner-v18.mjs';
import {sceneMarkup,sceneProjection,sceneBounds} from 'pp/modules/planning-scene-v16.mjs';
import {createMapDetails} from 'pp/map-details.js';

const key = value => String(value && typeof value === 'object' ? value.id ?? value.lot ?? value.unitId : value ?? '').trim().toUpperCase().replace(/\s/g,'');
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = value => JSON.parse(JSON.stringify(value));
const oldModels = new Set(['A','B','C','M700','M500A','M500B']);
const newModels = new Set(['NA','NB','NC']);
const allowedDivisions = new Set(['palace','one-villa','two-villas','villas-only','vacant']);
const length = vector => Math.hypot(...vector);
const minus = (a,b) => [a[0]-b[0],a[1]-b[1]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1];
const round = n => Number(n.toFixed(6));

export function createPlanner(data,source = {}) {
  if (!data?.rawPlannerPlots) throw new TypeError('The enriched raw planner plots are required');
  const whole = copy(data.rawPlannerPlots.whole || []), children = copy(data.rawPlannerPlots.children || []);
  const mapDetails=createMapDetails(data,source);
  const parents = new Map(whole.map(p=>[String(p.parentLot ?? p.lot),p]));
  // JSON repeats sourceParent objects. Restore sibling identity so A+B reuses
  // its exact unchanged parent outline during the original merge algorithm.
  for (const plot of whole) { plot.lot=key(plot.lot);plot.id=plot.lot;plot.parentLot=Number(plot.parentLot ?? plot.lot);plot.section=null;plot.unitKind='whole'; }
  for (const plot of children) {
    plot.lot=key(plot.lot);plot.id=plot.lot;plot.parentLot=Number(plot.parentLot ?? plot.lot.replace(/[AB]$/,''));
    plot.sourceParent=parents.get(String(plot.parentLot)) || plot.sourceParent;
    plot.section=plot.section || plot.lot.slice(-1);plot.unitKind=plot.section;
  }
  const all=[...whole,...children],byId=new Map(all.map(p=>[key(p.lot),p]));
  const deeds=source.deeds?.parcels || source.deeds || [];
  const adjacency={};
  if (Array.isArray(data.adjacency)) for (const edge of data.adjacency) {
    const [a,b]=(edge.ids || edge.lots || []).map(key);if(!a || !b)continue;
    (adjacency[a] ||= []).push(b);(adjacency[b] ||= []).push(a);
  }
  else Object.assign(adjacency,data.adjacency?.neighbors || data.adjacency || {});
  const siteCache=new Map(),planCache=new Map();
  const idsOf = ids => [...new Set((ids || []).map(key).filter(id=>byId.has(id)))];
  const sourceRows = ids => idsOf(ids).map(id=>byId.get(id));
  function single(id) {
    id=key(id);if(!byId.has(id))return null;
    if(!siteCache.has(id)) {
      const plot=byId.get(id),site=Planner18.singleSite(plot,all,deeds);
      site.title='القطعة '+id;site.adapterUnitIds=[id];siteCache.set(id,site);
    }
    return siteCache.get(id);
  }
  function merge(ids) {
    const selected=idsOf(ids);
    if(selected.length<2)return null;
    // A complete parent and either child represent overlapping land, not a merge.
    if(selected.some((id,i)=>selected.slice(i+1).some(other=>id.replace(/[AB]$/,'')===other.replace(/[AB]$/,'')&&(!/[AB]$/.test(id)||!/[AB]$/.test(other)))))return null;
    const sorted=[...selected].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})),cacheId='merge-'+sorted.join('-');
    if(siteCache.has(cacheId))return siteCache.get(cacheId);
    const result=Planner18.mergedSite(sorted,all,deeds,adjacency);
    if(!result)return null;
    result.id=cacheId;result.title='القطع '+sorted.join(' + ');result.adapterUnitIds=sorted;
    siteCache.set(cacheId,result);return result;
  }
  function sites(ids,mergeGroups=[]) {
    const selected=idsOf(ids),used=new Set(),out=[],warnings=[];
    for(const group of mergeGroups || []) {
      const groupIds=idsOf(Array.isArray(group)?group:group.lots || group.ids || group.unitIds || []);
      if(groupIds.length<2 || groupIds.some(id=>!selected.includes(id)||used.has(id))) { warnings.push({code:'invalid-merge-selection',ids:groupIds});continue; }
      const joined=merge(groupIds);
      if(!joined) { warnings.push({code:'disconnected-merge',ids:groupIds,messageAr:'الدمج متاح للقطع المتجاورة بحد مشترك فقط.'});continue; }
      const site={...joined,id:Array.isArray(group)?joined.id:group.id || joined.id};
      out.push(site);groupIds.forEach(id=>used.add(id));
    }
    for(const id of selected)if(!used.has(id))out.push(single(id));
    out.warnings=warnings;return out;
  }
  function plan(site,config={}) {
    if(!site?.parcel?.points?.length)throw new TypeError('A planning site is required');
    const division=allowedDivisions.has(config.division)?config.division:config.division==='villa-only'?'villas-only':'palace';
    const requestedModel=config.palaceModel || config.model || (site.section?'M500B':'C');
    const model=oldModels.has(requestedModel)||newModels.has(requestedModel)?requestedModel:'C';
    const cfg={...config,division,palaceModel:model,rotation:[0,90,180,270].includes(Number(config.rotation))?Number(config.rotation):0};
    const cacheId=JSON.stringify([site.id,site.lots,site.areaSqm,cfg]);
    if(planCache.has(cacheId))return planCache.get(cacheId);
    let result;
    if(division==='vacant') result=Planner13.plan(site,{...cfg,division:'vacant'});
    else if(division==='villas-only') result=Planner12.plan(site,cfg);
    else if(newModels.has(model)) {
      // The original new models are schematic envelope previews. Adapt only
      // their historical family gate; preserve the actual parcel and unit IDs.
      const previewSite={...site,unitKind:division==='palace'?'A':'whole',section:division==='palace'?'A':null};
      result=Planner16.plan(previewSite,cfg);
      result={...result,site,unitKind:site.unitKind,originalUnitKind:site.unitKind};
    }
    else if(site.merged&&division==='palace'&&['A','B','C'].includes(model)) result=Planner13.plan(site,{...cfg,mergedPalace:true});
    else result=Planner12.plan(site,cfg);
    result={...result,site,adapterVersion:1,originalPlansUnchanged:true,approved:false,requiresProjectApproval:true};
    result.displayNoteAr=result.schematicVisual
      ? 'توزيع تصوري ضمن حدود البناء؛ المخططات الأصلية لا تتغير وتُراجع الملاءمة عند تطوير التصميم.'
      : result.modelFitStatus==='not-fit'
        ? 'النموذج المرجعي لا يلائم حدود البناء الحالية بمقاسه الكامل. يحتاج الموقع إلى مراجعة تصميمية؛ لم يتم تصغير المبنى.'
        : result.expandedMassing
          ? 'قصر مدمج بتوسع كتلي تصوري متناسب؛ يحتاج إلى مخططات ومساحات بناء خاصة معتمدة.'
          : division==='vacant'||division==='villas-only'
            ? 'توزيع الأراضي تصوري، دون افتراض مبانٍ إضافية.'
            : 'أبعاد النموذج المرجعي محفوظة دون تصغير؛ حدود الأرض والارتدادات معروضة للمراجعة التصميمية.';
    if(planCache.size>250)planCache.clear();planCache.set(cacheId,result);return result;
  }
  function displayPlots(ids,provided) {
    if(Array.isArray(provided)) {
      const normalized=provided.map(p=>({...p,lot:key(p.lot ?? p.id),parentLot:p.parentLot ?? p.parentId ?? Number(key(p.lot ?? p.id).replace(/[AB]$/,''))}));
      const selectedChildren=new Set(sourceRows(ids).filter(p=>p.section).map(p=>String(p.parentLot)));
      const represented=new Map();for(const plot of normalized){const id=String(plot.parentLot);if(!represented.has(id))represented.set(id,{whole:false,children:false});represented.get(id)[plot.section?'children':'whole']=true;}
      // A raw mixed context must never draw a whole parcel over its children.
      // Prefer the explicitly selected representation, otherwise the whole
      // parcel. Role-filtered records already contain exactly one form.
      return normalized.filter(plot=>{const group=represented.get(String(plot.parentLot));if(!group.whole||!group.children)return true;return selectedChildren.has(String(plot.parentLot))?!!plot.section:!plot.section});
    }
    const divided=new Set(sourceRows(ids).filter(p=>p.section).map(p=>String(p.parentLot)));
    return [...whole.filter(p=>!divided.has(String(p.parentLot))),...children.filter(p=>divided.has(String(p.parentLot)))];
  }
  function localRoadLabels(sceneSites,allPlots,box) {
    const labels=[];
    for(const site of sceneSites) {
      const parcel=site.plan?.parcel || site.parcel,projection=sceneProjection(site,allPlots);
      if(!projection || !parcel?.points?.length)continue;
      const center=projection.map(Planner12.center(parcel.points));
      const mapped=parcel.points.map(projection.map),xs=mapped.map(p=>p[0]),ys=mapped.map(p=>p[1]);
      const short=Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));
      const font=Math.max(.19,Math.min(short*.068,box.width/155));
      const edges=(parcel.edgeRules || Planner11.rulesFor(parcel.points,parcel)).filter(rule=>rule.kind==='street'&&Number(rule.width)>0).map(rule=>{
        const a=projection.map(rule.a),b=projection.map(rule.b),v=minus(b,a),span=length(v);if(span<font*.8)return null;
        return{a,b,width:Number(rule.width),u:v.map(n=>n/span),span,label:rule.label || '',index:rule.index};
      }).filter(Boolean);
      // One label for each continuous nearly straight frontage. No road band
      // or extended line is created, including when parcels are far apart.
      const groups=[];
      for(const edge of edges) {
        const group=groups.find(group=>group.width===edge.width&&Math.abs(dot(group.u,edge.u))>.97&&group.edges.some(other=>[length(minus(other.a,edge.a)),length(minus(other.a,edge.b)),length(minus(other.b,edge.a)),length(minus(other.b,edge.b))].some(n=>n<.03)));
        if(group)group.edges.push(edge);else groups.push({...edge,edges:[edge]});
      }
      for(const group of groups) {
        const edge=[...group.edges].sort((a,b)=>b.span-a.span)[0],mid=[(edge.a[0]+edge.b[0])/2,(edge.a[1]+edge.b[1])/2];
        let normal=[-edge.u[1],edge.u[0]];if(dot(normal,minus(center,mid))>0)normal=normal.map(n=>-n);
        const point=[mid[0]+normal[0]*font*1.6,mid[1]+normal[1]*font*1.6];
        let angle=Math.atan2(edge.u[1],edge.u[0])*180/Math.PI;if(angle>90)angle-=180;if(angle< -90)angle+=180;
        const text=`شارع ${group.width} م`;
        labels.push(`<g class="pp-local-street-label" data-site-id="${escapeHTML(site.id)}" data-street-width="${group.width}" transform="translate(${round(point[0])} ${round(point[1])}) rotate(${round(angle)})" pointer-events="none"><title>${escapeHTML(group.label || text)}</title><text text-anchor="middle" dominant-baseline="central" font-size="${round(font)}" fill="#375a4c" stroke="#fbfcfa" stroke-width="${round(font*.38)}" paint-order="stroke" font-family="Plex,Tahoma,Arial,sans-serif" direction="rtl">${escapeHTML(text)}</text></g>`);
      }
    }
    return labels.join('');
  }
  function scene(options={}) {
    let sceneSites=options.sites || sites(options.ids || []),ids=idsOf(options.ids?.length?options.ids:sceneSites.flatMap(site=>site.lots));
    const allPlots=displayPlots(ids,options.allPlots);
    if(Array.isArray(options.allPlots)) {
      const visibleIds=new Set(allPlots.map(plot=>key(plot.lot)));
      ids=ids.filter(id=>visibleIds.has(id));
      sceneSites=sceneSites.filter(site=>(site.lots||[]).every(id=>visibleIds.has(key(id))));
    }
    const plots=sourceRows(ids),selectedIds=new Set(ids);
    const planned=sceneSites.map(site=>site.plan?site:{...site,plan:plan(site,site.config || {})});
    const explicitSymbols=options.serviceSymbols===undefined?null:new Set((Array.isArray(options.serviceSymbols)?options.serviceSymbols:options.serviceSymbols?.symbols||[]).map(symbol=>symbol.sourceId||symbol.id));
    // Ownership follows the positive-area intersection of the actual selected
    // source shape with the service symbol. A shared parent is insufficient:
    // E12 belongs to852B/853B andE16 to876B/877B after subdivision.
    const electricity=mapDetails.electricityAssignments(allPlots).filter(room=>room.ownerIds.some(id=>selectedIds.has(id))&&(!explicitSymbols||explicitSymbols.has(room.sourceId)));
    const services=electricity.map(room=>({...room,id:room.sourceId,neighborLots:[...new Set(room.ownerIds.map(id=>Number(id.replace(/[AB]$/,''))))],displayLabel:room.displayLabel}));
    let markup=sceneMarkup({plots,allPlots,sites:planned,activeSite:options.activeSite,mode:options.mode || 'edit',serviceSymbols:services,backgroundHref:options.backgroundHref || null,id:options.id || 'unified-planning-scene',showLabels:options.showLabels!==false,showPlotNumbers:options.showPlotNumbers!==false});
    if(!plots.length)return markup;
    const box=sceneBounds(plots,.12),labels=localRoadLabels(planned,allPlots,box);
    for(const room of electricity)markup=markup.replace(`data-service-symbol="${escapeHTML(room.sourceId)}"`,`data-service-symbol="${escapeHTML(room.sourceId)}" data-electric-code="${room.code}" data-electric-owner-ids="${escapeHTML(room.ownerIds.join(','))}"`);
    const shortest=plots.map(plot=>{const xs=plot.points.map(p=>p[0]),ys=plot.points.map(p=>p[1]);return Math.min(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))}).sort((a,b)=>a-b);
    const font=Math.max(.25,Math.min(1.2,(shortest[Math.floor(shortest.length/2)]||box.width/20)*.15));
    const electricLabels=options.showElectricLabels===false||options.showLabels===false?'':electricity.map(room=>`<text class="pp-scene-electricity-label" data-electric-label="${room.code}" data-electric-source-id="${escapeHTML(room.sourceId)}" x="${room.center[0]}" y="${room.center[1]}" text-anchor="middle" dominant-baseline="central" direction="ltr" font-family="Plex,Tahoma,Arial,sans-serif" font-size="${round(font)}" font-weight="600" fill="#ffffff" stroke="#344d43" stroke-width="${round(font*.1)}" paint-order="stroke" pointer-events="none">${room.code}</text>`).join('');
    markup=markup.replace('</svg>',`<g class="pp-local-street-widths">${labels}</g><g class="pp-scene-electricity-labels" pointer-events="none">${electricLabels}</g></svg>`);
    return markup;
  }
  function modelsFor(site,{platform='sales'}={}) {
    const models=data.models || source.catalog?.models || [];
    if(platform!=='sales')return models.filter(model=>model.id===(site?.section || site?.unitKind==='A' || site?.unitKind==='B'?'M500B':'C'));
    return models;
  }
  return {sites,plan,scene,merge,canMerge:ids=>!!merge(ids),modelsFor,rawPlots:all,byId,adjacency,sceneProjection};
}
