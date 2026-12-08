// Original illustrations from the supplied East Coast villa handbook.
// Every asset path is literal so the offline builder can include all nine.
export const COASTAL_STORY_ASSETS = Object.freeze([
  'assets/coastal-story/coastal-house.png',
  'assets/coastal-story/villa-memory.webp',
  'assets/coastal-story/villa-continuity.webp',
  'assets/coastal-story/villa-today.webp',
  'assets/coastal-story/wooden-mashrabiya.webp',
  'assets/coastal-story/carved-door.png',
  'assets/coastal-story/pattern-flower.webp',
  'assets/coastal-story/pattern-geometry.webp',
  'assets/coastal-story/pattern-leaf.webp'
]);

const chapters = [
  {
    id: 'memory', label: 'ذاكرة البيت', eyebrow: 'من المكان، تبدأ الحكاية',
    title: ['بيتٌ،', 'له ذاكرة.'],
    text: 'في مشربيةٍ من خشب، وبابٍ تعرفه الذاكرة، وبياضٍ يحتضن الضوء… ملامح من الساحل الشرقي، نألفها كما نألف بيوتنا.',
    connection: 'نستلهم روح المكان، لتبدأ حكاية تخصّكم.',
    pages: 'ص 4',
    images: [{ path: COASTAL_STORY_ASSETS[0], label: 'البيت الساحلي', caption: 'ملامح نعرفها، وحكايات تبقى.', alt: 'رسم أصلي لبيت من عمارة الساحل الشرقي، بمشربية خشبية وأبواب مزخرفة' }]
  },
  {
    id: 'living', label: 'روح تتجدّد', eyebrow: 'صلةٌ بالمكان، وتعبيرٌ يخصّك',
    title: ['تبقى الروح.', 'ويتجدّد البيت.'],
    text: 'تتغيّر البيوت، وتبقى صلتها بالمكان. في رسومات الدليل، وجوهٌ مختلفة لروح واحدة؛ وفي قصرك، تتشكّل هذه الروح حول حياتكم وذوقكم.',
    connection: 'ليس للبيت حكاية واحدة؛ لكل عائلة توقيعها.',
    pages: 'ص 5–7',
    images: [
      { path: COASTAL_STORY_ASSETS[1], label: 'ملامح متوارثة', caption: 'ذاكرة المكان، في تفاصيل البيت.', alt: 'رسم الفيلا الأصلي من دليل الساحل الشرقي، بملامح متوارثة' },
      { path: COASTAL_STORY_ASSETS[2], label: 'روح متصلة', caption: 'صلةٌ هادئة، بين الأمس واليوم.', alt: 'رسم الفيلا الأصلي من دليل الساحل الشرقي، بروح متصلة' },
      { path: COASTAL_STORY_ASSETS[3], label: 'تعبير معاصر', caption: 'روح المكان، بلغة اليوم.', alt: 'رسم الفيلا الأصلي من دليل الساحل الشرقي، بتعبير معاصر' }
    ]
  },
  {
    id: 'shade', label: 'ضوء وستر', eyebrow: 'للحياة في الداخل، طمأنينتها',
    title: ['ضوءٌ يمرّ.', 'وخصوصيةٌ تبقى.'],
    text: 'تمرّ أشعة الشمس برفق، وتحتفظ الحياة في الداخل بخصوصيتها. بين المشربية والباب، تفاصيل تعرف معنى الستر ودفء الاستقبال.',
    connection: 'وفي قصرك، يكون للضوء نصيبه… وللعائلة سكينتها.',
    pages: 'ص 4، 9',
    images: [
      { path: COASTAL_STORY_ASSETS[4], label: 'المشربية', caption: 'للظل حضورٌ، وللبيت سكينته.', alt: 'المشربية الخشبية كما وردت في رسومات دليل عمارة الساحل الشرقي' },
      { path: COASTAL_STORY_ASSETS[5], label: 'الباب', caption: 'عتبةٌ ترحّب، وتحفظ حكاية الداخل.', alt: 'الباب المزخرف كما ورد في الرسوم الأصلية لدليل عمارة الساحل الشرقي' }
    ]
  },
  {
    id: 'craft', label: 'أثر الحرفة', eyebrow: 'من اليد، إلى ذاكرة البيت',
    title: ['تفصيلٌ صغير.', 'وأثرٌ يبقى.'],
    text: 'وردةٌ في باب، وإيقاعٌ يتكرّر، وأثرٌ من الطبيعة. هنا، تصبح الحِرفة لغةً يعرفها المكان، وتمنح البيت إحساسه الخاص.',
    connection: 'نأخذ من الذاكرة إلهامها، ونترك لتفاصيلكم أن تتكلم.',
    pages: 'ص 13',
    images: [
      { path: COASTAL_STORY_ASSETS[6], label: 'الوردة', caption: 'وردةٌ، تحمل أثر اليد.', alt: 'زخرفة الوردة الأصلية من دليل عمارة الساحل الشرقي' },
      { path: COASTAL_STORY_ASSETS[7], label: 'الإيقاع', caption: 'إيقاعٌ يتصل، كما تتصل الحكايات.', alt: 'زخرفة هندسية أصلية من دليل عمارة الساحل الشرقي' },
      { path: COASTAL_STORY_ASSETS[8], label: 'الطبيعة', caption: 'من الطبيعة، إلى تفاصيل البيت.', alt: 'زخرفة نباتية أصلية من دليل عمارة الساحل الشرقي' }
    ]
  }
];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const instances = new WeakMap();
let sequence = 0;

export function mountCoastalStory({ host, asset = path => globalThis.__ASSETS?.[path] || path } = {}) {
  if (!host || typeof host.replaceChildren !== 'function') throw new TypeError('A host element is required');
  instances.get(host)?.destroy();
  const uid = 'coastal-v4-' + (++sequence), events = new AbortController();
  const state = { chapter: 0, variants: [0, 0, 0, 0], zoom: 1, x: 0, y: 0 };
  const $ = selector => host.querySelector(selector);
  const $$ = selector => [...host.querySelectorAll(selector)];
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pointers = new Map();
  let destroyed = false, drag = null, pinch = null, returnFocus = null;
  const currentChapter = () => chapters[state.chapter];
  const currentImage = () => currentChapter().images[state.variants[state.chapter]];
  const resolve = path => asset(path);

  host.innerHTML = `<section class="coastal-v4" aria-label="حكاية عمارة الساحل الشرقي">
    <div class="cv4-stage" data-cv4-stage>
      <div class="cv4-art-field">
        <span class="cv4-art-kicker">من الرسوم الأصلية لعمارة الساحل الشرقي</span>
        <div class="cv4-illustration-space">
          <button type="button" class="cv4-illustration" data-cv4-open aria-label="تأمّل الرسم الأصلي بحجم أكبر"><img class="cv4-main-image" alt="" decoding="async"><span class="cv4-inspect"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg><span>تأمّل التفاصيل</span></span></button>
        </div>
        <div class="cv4-art-foot"><p class="cv4-art-caption" aria-live="polite"></p><div class="cv4-variants" aria-label="وجوه الحكاية"></div></div>
      </div>
      <div class="cv4-story" id="${uid}-panel" role="tabpanel" aria-labelledby="${uid}-memory">
        <div class="cv4-story-heading"><span class="cv4-brand-line">من روح الساحل الشرقي</span><span class="cv4-eyebrow"></span><h3 class="cv4-title"></h3></div>
        <div class="cv4-narrative"><p class="cv4-text"></p><p class="cv4-connection"></p></div>
        <div class="cv4-story-foot"><span class="cv4-source"></span><div class="cv4-turn"><button type="button" data-cv4-step="-1">الفصل السابق</button><button type="button" data-cv4-step="1">الفصل التالي</button></div></div>
      </div>
    </div>
    <nav class="cv4-chapters" role="tablist" aria-label="فصول الحكاية">${chapters.map((c, i) => `<button type="button" role="tab" id="${uid}-${c.id}" aria-controls="${uid}-panel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-cv4-chapter="${i}"><span class="cv4-chapter-line" aria-hidden="true"></span><span>${c.label}</span></button>`).join('')}</nav>
    <p class="cv4-colophon">نستلهم هذه الرسوم من «الموجهات التصميمية لعمارة الساحل الشرقي — الدليل التطبيقي للفلل السكنية».</p>
    <dialog class="cv4-dialog" aria-label="تأمّل الرسم الأصلي"><div class="cv4-dialog-head"><div><span>من روح الساحل الشرقي</span><h4 class="cv4-dialog-title"></h4></div><div class="cv4-tools"><button type="button" data-cv4-zoom="out" aria-label="تصغير الرسم">−</button><output class="cv4-zoom-level" aria-live="polite">100%</output><button type="button" data-cv4-zoom="in" aria-label="تكبير الرسم">+</button><button type="button" data-cv4-zoom="reset" class="cv4-fit">إظهار كامل</button><button type="button" data-cv4-close aria-label="إغلاق الرسم" class="cv4-close">×</button></div></div><div class="cv4-zoom-canvas" tabindex="0" aria-label="الرسم الأصلي؛ يمكنك التكبير والتحريك"><img class="cv4-zoom-image" alt=""></div><div class="cv4-dialog-foot"><span class="cv4-dialog-source"></span><span>تأمّل التفاصيل على مهل.</span></div></dialog>
  </section>`;

  function animateReading() {
    if (reduced) return;
    $('.cv4-main-image').animate?.([{ opacity: .12, transform: 'translateY(14px) scale(.985)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 620, easing: 'cubic-bezier(.2,.7,.2,1)' });
    $('.cv4-narrative').animate?.([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 500, easing: 'ease-out' });
    $('.cv4-story-heading').animate?.([{ opacity: .2 }, { opacity: 1 }], { duration: 500 });
  }
  function render({ animate = true } = {}) {
    const chapter = currentChapter(), image = currentImage();
    const stage = $('[data-cv4-stage]');
    stage.dataset.chapter = chapter.id;
    $('[role="tabpanel"]').setAttribute('aria-labelledby', uid + '-' + chapter.id);
    $('.cv4-eyebrow').textContent = chapter.eyebrow;
    $('.cv4-title').innerHTML = chapter.title.map(escape).join('<br>');
    $('.cv4-text').textContent = chapter.text;
    $('.cv4-connection').textContent = chapter.connection;
    $('.cv4-source').textContent = 'من الدليل الأصلي · ' + chapter.pages;
    $('.cv4-main-image').src = resolve(image.path);
    $('.cv4-main-image').alt = image.alt;
    $('.cv4-illustration').setAttribute('aria-label', 'تأمّل: ' + image.label);
    $('.cv4-art-caption').textContent = image.caption;
    $('.cv4-variants').innerHTML = chapter.images.length > 1 ? chapter.images.map((item, i) => `<button type="button" data-cv4-variant="${i}" aria-pressed="${i === state.variants[state.chapter]}">${escape(item.label)}</button>`).join('') : '';
    $('.cv4-variants').hidden = chapter.images.length < 2;
    $$('[data-cv4-chapter]').forEach(button => {
      const active = Number(button.dataset.cv4Chapter) === state.chapter;
      button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1;
    });
    $('[data-cv4-step="-1"]').disabled = state.chapter === 0;
    $('[data-cv4-step="1"]').disabled = state.chapter === chapters.length - 1;
    if (animate) animateReading();
  }
  function setChapter(index) {
    const next = Math.max(0, Math.min(chapters.length - 1, Number(index)));
    if (!Number.isInteger(next) || next === state.chapter) return;
    state.chapter = next; render();
  }
  function setVariant(index) {
    const next = Number(index);
    if (!Number.isInteger(next) || next < 0 || next >= currentChapter().images.length || next === state.variants[state.chapter]) return;
    state.variants[state.chapter] = next; render();
  }
  function transform() {
    const canvas = $('.cv4-zoom-canvas');
    const bx = Math.max(0, canvas.clientWidth * (state.zoom - 1) * .5), by = Math.max(0, canvas.clientHeight * (state.zoom - 1) * .5);
    state.x = Math.max(-bx, Math.min(bx, state.x)); state.y = Math.max(-by, Math.min(by, state.y));
    $('.cv4-zoom-image').style.transform = `translate(${state.x}px,${state.y}px) scale(${state.zoom})`;
    $('.cv4-zoom-level').textContent = Math.round(state.zoom * 100) + '%';
    canvas.classList.toggle('cv4-is-zoomed', state.zoom > 1);
    $('[data-cv4-zoom="out"]').disabled = state.zoom <= 1;
    $('[data-cv4-zoom="in"]').disabled = state.zoom >= 4;
  }
  function setZoom(value) { state.zoom = Math.max(1, Math.min(4, Number(value) || 1)); if (state.zoom === 1) state.x = state.y = 0; transform(); }
  function openImage() {
    const image = currentImage(), chapter = currentChapter(), dialog = $('.cv4-dialog');
    returnFocus = document.activeElement;
    state.zoom = 1; state.x = state.y = 0;
    $('.cv4-zoom-image').src = resolve(image.path); $('.cv4-zoom-image').alt = image.alt;
    $('.cv4-dialog-title').textContent = image.label;
    $('.cv4-dialog-source').textContent = 'دليل عمارة الساحل الشرقي · ' + chapter.pages;
    transform(); if (!dialog.open) dialog.showModal();
  }
  function closeImage() { $('.cv4-dialog').close(); }
  host.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button || !host.contains(button)) return;
    if (button.dataset.cv4Chapter !== undefined) setChapter(button.dataset.cv4Chapter);
    if (button.dataset.cv4Variant !== undefined) setVariant(button.dataset.cv4Variant);
    if (button.dataset.cv4Step !== undefined) setChapter(state.chapter + Number(button.dataset.cv4Step));
    if (button.hasAttribute('data-cv4-open')) openImage();
    if (button.hasAttribute('data-cv4-close')) closeImage();
    if (button.dataset.cv4Zoom) setZoom(button.dataset.cv4Zoom === 'reset' ? 1 : state.zoom + (button.dataset.cv4Zoom === 'in' ? .3 : -.3));
  }, { signal: events.signal });
  host.addEventListener('keydown', event => {
    const tab = event.target.closest('[data-cv4-chapter]');
    if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? chapters.length - 1 : (state.chapter + (event.key === 'ArrowLeft' ? 1 : -1) + chapters.length) % chapters.length;
    setChapter(next); $(`[data-cv4-chapter="${next}"]`).focus();
  }, { signal: events.signal });
  const canvas = $('.cv4-zoom-canvas');
  canvas.addEventListener('wheel', event => { event.preventDefault(); setZoom(state.zoom * Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * .002)); }, { passive: false, signal: events.signal });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 && event.pointerType !== 'touch') return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); canvas.setPointerCapture(event.pointerId);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: state.zoom }; drag = null; }
    else if (state.zoom > 1) drag = { id: event.pointerId, x: event.clientX, y: event.clientY, px: state.x, py: state.y };
  }, { signal: events.signal });
  canvas.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2 && pinch) { const [a, b] = [...pointers.values()]; setZoom(pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, pinch.distance)); return; }
    if (!drag || drag.id !== event.pointerId) return;
    state.x = drag.px + event.clientX - drag.x; state.y = drag.py + event.clientY - drag.y; transform();
  }, { signal: events.signal });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, event => {
    pointers.delete(event.pointerId); drag = null; pinch = null;
    if (pointers.size === 1) { const [id, point] = [...pointers.entries()][0]; drag = { id, x: point.x, y: point.y, px: state.x, py: state.y }; }
  }, { signal: events.signal });
  canvas.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') { event.preventDefault(); setZoom(state.zoom + .3); return; }
    if (event.key === '-') { event.preventDefault(); setZoom(state.zoom - .3); return; }
    if (event.key === '0') { event.preventDefault(); setZoom(1); return; }
    if (state.zoom <= 1 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); if (event.key === 'ArrowLeft') state.x -= 40; if (event.key === 'ArrowRight') state.x += 40; if (event.key === 'ArrowUp') state.y -= 40; if (event.key === 'ArrowDown') state.y += 40; transform();
  }, { signal: events.signal });
  $('.cv4-dialog').addEventListener('click', event => { if (event.target === $('.cv4-dialog')) closeImage(); }, { signal: events.signal });
  $('.cv4-dialog').addEventListener('close', () => { pointers.clear(); drag = pinch = null; returnFocus?.focus?.({ preventScroll: true }); }, { signal: events.signal });
  render({ animate: false });
  const api = { setChapter, setVariant, openImage, closeImage, setZoom,
    getState: () => ({ chapter: state.chapter, chapterId: currentChapter().id, variant: state.variants[state.chapter], image: currentImage().path, zoom: state.zoom }),
    destroy() { if (destroyed) return; destroyed = true; if ($('.cv4-dialog')?.open) closeImage(); events.abort(); pointers.clear(); host.replaceChildren(); instances.delete(host); }
  };
  instances.set(host, api); return api;
}
