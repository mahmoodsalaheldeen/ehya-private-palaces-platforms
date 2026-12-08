import {royalIcon} from 'pp/royal-icons.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const SCENES=[
 ['core-private-room','مساحةٌ لك.','بكل ما يُشبهك.','نبدأ من إحساسك بالمكان؛ ثم نصوغ المساحات حول إيقاع حياتك.','right','#152e28'],
 ['aman-new-york-living','للّقاء اتّساعه.','وللبيت دفؤه.','تفاصيل تتآلف بهدوء، لتمنح لحظاتكم اليومية مكانها الأجمل.','left','#2e382d'],
 ['family-atelier','أكبر من مساحة.','أقرب إلى حكايتكم.','للرسم على الطاولة، وللضحكات الصغيرة، وللذكريات التي تكبر معكم.','right','#15382c'],
 ['aman-tokyo-lounge','حين تجتمعون،','تكتمل المساحة.','مائدة تمتد للحوار، ومجلس يتّسع للضيافة، وتفاصيل تصل بينهما.','left','#3d3b2a'],
 ['darglobal-tierra-viva-dining','لذوقك حضور.','في كل زاوية.','من أول لون إلى آخر تفصيل؛ مساحة تحمل شخصيتك وتنسجم مع يومك.','right','#28372e'],
 ['family-table','أجمل التفاصيل،','هي التي تعيشها.','لقاء يطول، ومائدة تجمع، وبيت يمنح اللحظة كامل معناها.','left','#3a2f24'],
 ['oliver-burns-interior','رفاهيةٌ هادئة.','تلمسها كل يوم.','ملمس دافئ، وضوء رقيق، وركن تجد فيه راحتك.','right','#303a2e'],
 ['emirates-nbd-materials','للخامة لغة.','وللتناسق إحساس.','لون يكمل لونًا، وملمس يثري آخر؛ عناية تُرى وتُحس.','left','#1b3435'],
 ['retal-nobu-bath','هدوءٌ تبدأ به.','وتعود إليه.','مساحة تمنحك وقتك الخاص، وتدع ليومك أن يبدأ على مهل.','right','#123f35'],
 ['dolce-gabbana-miami','رؤيةٌ تتّسع.','وتفاصيل تتفرّد.','نستلهم ما يلهمك، ونترك لشخصيتك أن تمنح التصميم تعبيره.','left','#223e33'],
 ['elie-saab-terrace','حين يهدأ اليوم،','تبدأ لحظتك.','مساحة للهواء والضوء؛ ووقت تستعيد فيه هدوءك.','right','#233b2c']
];
export function mountDesignFilm({host,catalog,asset}){
 const photos=new Map(catalog.map(p=>[p.id,p]));
 photos.set('family-atelier',{id:'family-atelier',local:'assets/photography/family-atelier.jpg',title:'مساحة لذكريات الغد',brand:'Ketut Subiyanto / Pexels',kind:'photograph'});
 photos.set('family-table',{id:'family-table',local:'assets/photography/family-table.jpg',title:'مائدة تجمع',brand:'Thirdman / Pexels',kind:'photograph'});
 const scenes=SCENES.filter(s=>photos.has(s[0]));
 host.innerHTML=scenes.map(([id,title,accent,description,side,tint],i)=>{
  const p=photos.get(id),render=p.kind==='architectural-visualization'||p.kind==='render';
  return `<article class="film-scene film-copy-${side}" data-film-scene="${id}" style="--film-tint:${tint}"><div class="film-visual"><img src="${asset(p.local)}" alt="${esc(p.title)}" loading="lazy" decoding="async"><div class="film-shade"></div></div><div class="film-copy"><span class="film-kicker">${royalIcon('crown')}<span>قصر يحمل توقيعك</span></span><h3>${title}<br><em>${accent}</em></h3><p>${description}</p></div><footer class="film-scene-footer"><span dir="ltr">${String(i+1).padStart(2,'0')} / ${String(scenes.length).padStart(2,'0')}</span><small>${esc(p.brand)} · ${render?'تصور معماري مرجعي':'مرجع بصري للإلهام'}</small><button data-film-next="${i}" aria-label="انتقل إلى المشهد التالي">${royalIcon('arrow')}</button></footer></article>`;
 }).join('');
 host.addEventListener('click',event=>{const b=event.target.closest('[data-film-next]');if(!b)return;const i=Number(b.dataset.filmNext),next=host.querySelectorAll('.film-scene')[i+1]||document.querySelector('#coastal-atlas-host');next?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});});
 const observer=new IntersectionObserver(entries=>{for(const entry of entries)entry.target.classList.toggle('in-view',entry.isIntersecting);},{threshold:.18});
 host.querySelectorAll('.film-scene').forEach(el=>observer.observe(el));
 return {count:scenes.length,destroy(){observer.disconnect();}};
}
