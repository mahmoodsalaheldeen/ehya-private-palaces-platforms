import {royalIcon} from 'pp/royal-icons.js';
import {mountDesignFilm} from 'pp/design-film.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy={sales:['مستشارو المبيعات','عناية بكل اختيار.','SALES ATELIER'],public:['الموقع العام','هنا تبدأ حكاية قصرك.','THE MASTERPLAN'],petroleum:['جامعة البترول','مساحةٌ لك، بين زملائك.','KFUPM COMMUNITY'],imam:['جامعة الإمام عبدالرحمن بن فيصل','مجتمع يليق بحياتك.','IAU COMMUNITY']};
export function platformCardMarkup(p,current){
 const [title,description,en]=copy[p.id];
 return `<button class="platform-card unified-platform ${p.id===current?'active':''}" data-platform="${p.id}" aria-pressed="${p.id===current}"><span class="platform-card-top"><span class="platform-symbol">${royalIcon('crown')}</span>${p.id===current?'<b class="platform-current">منصتك الحالية</b>':'<span class="platform-enter">ادخل التجربة ←</span>'}</span><span class="platform-card-copy"><small lang="en">${en}</small>${p.university?'<span class="platform-members">أعضاء هيئة التدريس</span>':''}<h3>${title}</h3><p>${description}</p></span><span class="platform-card-line" aria-hidden="true"></span></button>`;
}

export function mountExperience({asset}){
 const $=s=>document.querySelector(s),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const catalog=globalThis.__PHOTO_CATALOG||[];
 let slides=catalog.filter(p=>p.heroEligible);
 const priorities=['core-private-room','aman-tokyo-lounge','aman-new-york-living','oliver-burns-interior'];
 slides.sort((a,b)=>(priorities.includes(a.id)?priorities.indexOf(a.id):99)-(priorities.includes(b.id)?priorities.indexOf(b.id):99));
 slides=slides.slice(0,6);
 const counters=(i,n)=>`${String(i+1).padStart(2,'0')} / ${String(n).padStart(2,'0')}`;
 function slideshow({host,items,interval,counter,pauseButton,dots,hero=false}){
  let index=0,paused=reduced.matches,timer,visible=true,transition=0;
  const buffers=[new Image(),new Image()];let front=0;
  host.querySelectorAll('img').forEach(i=>i.remove());
  for(const [i,img] of buffers.entries()){img.className='rotating-photo'+(i===0?' current':'');img.decoding='async';img.alt='';host.prepend(img);}
  buffers[0].src=asset(items[0].local);buffers[0].alt=items[0].title;buffers[0].fetchPriority=hero?'high':'auto';
  if(dots)dots.innerHTML=items.map((p,i)=>`<button data-slide-index="${i}" aria-label="المشهد ${i+1}: ${esc(p.title)}" aria-pressed="${i===0}" class="${i===0?'active':''}"><span></span></button>`).join('');
  function update(){counter.textContent=counters(index,items.length);pauseButton.setAttribute('aria-pressed',String(paused));pauseButton.setAttribute('aria-label',(paused?'تشغيل':'إيقاف')+' تقليب صور '+(hero?'الغلاف':'العائلة'));pauseButton.innerHTML=hero?(paused?'▷':'Ⅱ'):(paused?'تشغيل الحركة ▷':'إيقاف الحركة Ⅱ');if(hero)$('#hero-credit').textContent=items[index].brand+' · '+items[index].title;if(dots)dots.querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('active',i===index);b.setAttribute('aria-pressed',String(i===index));});}
  function schedule(){clearTimeout(timer);if(!paused&&visible&&!document.hidden&&items.length>1)timer=setTimeout(()=>go((index+1)%items.length),interval);}
  function go(nextIndex){
   if(nextIndex===index){schedule();return;}const token=++transition,next=new Image();next.decoding='async';
   next.onload=()=>{if(token!==transition)return;const back=1-front;buffers[back].src=next.src;buffers[back].alt=items[nextIndex].title;buffers[back].classList.add('current');buffers[front].classList.remove('current');front=back;index=nextIndex;update();schedule();};
   next.onerror=()=>{if(token===transition)schedule();};next.src=asset(items[nextIndex].local);
  }
  pauseButton.addEventListener('click',()=>{paused=!paused;update();schedule();});
  dots?.addEventListener('click',e=>{const b=e.target.closest('[data-slide-index]');if(b)go(Number(b.dataset.slideIndex));});
  document.addEventListener('visibilitychange',()=>{update();schedule();});
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;update();schedule();},{threshold:.1}).observe(host.parentElement);
  reduced.addEventListener('change',()=>{paused=reduced.matches;update();schedule();});
  update();schedule();return {pause:()=>{paused=true;update();schedule();},go};
 }
 const heroPlayer=slideshow({host:$('.hero-visual'),items:slides,interval:8000,counter:$('#hero-counter'),pauseButton:$('[data-hero-pause]'),dots:$('#hero-scenes'),hero:true});
 const familyItems=[{title:'مساحة لذكريات الغد',local:'assets/photography/family-atelier.jpg'},{title:'مائدة تجمعنا',local:'assets/photography/family-table.jpg'},...(catalog.filter(p=>p.id.startsWith('aman-tokyo')).slice(0,1))];
 slideshow({host:$('#family-slides'),items:familyItems,interval:12000,counter:$('#family-counter'),pauseButton:$('[data-family-pause]')});
 const designFilm=mountDesignFilm({host:$('#design-image-story'),catalog,asset});
 const categories=[['all','كل الإلهام'],['architecture','العمارة والمساحات'],['craft','الخامة والحرفية'],['service','فن العناية'],['lifestyle','لحظات الحياة']];
 $('.inspiration-filter').innerHTML=categories.filter(([id])=>id==='all'||catalog.some(p=>p.category===id)).map(([id,label])=>`<button data-gallery-filter="${id}" aria-pressed="${id==='all'}" class="${id==='all'?'active':''}">${label}</button>`).join('');
 $('#inspiration-grid').innerHTML=catalog.map((p,i)=>`<article class="inspiration-card ${i%5===0?'wide':''}" data-gallery-category="${p.category}" data-gallery-index="${i}"><img src="${asset(p.local)}" alt="${esc(p.title)}" loading="lazy" decoding="async"><div class="inspiration-shade"></div><div class="inspiration-caption"><span class="inspiration-number" dir="ltr">${String(i+1).padStart(2,'0')}</span><small lang="en">${esc(p.brand)}</small><h4>${esc(p.title)}</h4><button data-image="${asset(p.local)}" data-image-title="${esc(p.title)} — ${esc(p.brand)}" aria-label="تكبير ${esc(p.title)}">استكشف الصورة <span aria-hidden="true">↗</span></button></div></article>`).join('');
 let filter='all',limit=21;function updateGallery(){let count=0;$('#inspiration-grid').querySelectorAll('article').forEach(card=>{const matches=filter==='all'||card.dataset.galleryCategory===filter;card.hidden=!matches||++count>limit;});$('#inspiration-more').hidden=count<=limit;$('.inspiration-filter').querySelectorAll('button').forEach(b=>{const active=b.dataset.galleryFilter===filter;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});}
 $('.inspiration-filter').addEventListener('click',e=>{const b=e.target.closest('[data-gallery-filter]');if(b){filter=b.dataset.galleryFilter;limit=21;updateGallery();}});
 $('#inspiration-more').onclick=()=>{limit+=6;updateGallery();};updateGallery();
 $('#photo-credits-content').innerHTML=`<p class="gallery-reference-note">الصور التالية مراجع بصرية من الجهات المذكورة، ولا تعني ارتباط هذه الجهات بالمشروع.</p>`+catalog.map(p=>`<article><h3>${esc(p.title)}</h3><p lang="en">${esc(p.brand)}</p><span>${p.width.toLocaleString('en')} × ${p.height.toLocaleString('en')} px</span><a href="${esc(p.sourceUrl)}" target="_blank" rel="noopener noreferrer">المصدر الأصلي ↗</a></article>`).join('')+`<article><h3>لحظات العائلة</h3><p>Ketut Subiyanto · Thirdman / Pexels</p><a href="https://www.pexels.com/photo/father-and-daughter-drawing-and-painting-together-at-home-4814873/" target="_blank" rel="noopener noreferrer">مصدر صورة العائلة</a><a href="https://www.pexels.com/photo/man-and-woman-in-headscarves-eating-at-a-table-decorated-for-ramadan-7956570/" target="_blank" rel="noopener noreferrer">مصدر صورة المائدة</a></article>`;
 document.addEventListener('click',e=>{if(e.target.closest('[data-photo-credits]'))$('#credits-dialog').showModal();if(e.target.closest('[data-open-inspiration]'))$('#inspiration-dialog').showModal();});
 function updateHeader(){const cover=window.scrollY<Math.max(50,$('#home').offsetHeight-96),dark=['summary','design'].includes(document.body.dataset.page)&&!cover;document.body.classList.toggle('at-cover',cover);const img=$('.brand img'),src=asset(`assets/private-palaces-logo-${cover||dark?'white':'green'}.svg`);if(img.getAttribute('src')!==src)img.src=src;}
 window.addEventListener('scroll',updateHeader,{passive:true});new MutationObserver(updateHeader).observe(document.body,{attributes:true,attributeFilter:['data-page']});updateHeader();
 document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}));
 return {hero:heroPlayer,catalogCount:catalog.length,designFilm};
}
