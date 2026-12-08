import { HANDBOOK_CATALOG } from 'pp/modules/handbook-catalog.mjs';

// The handbook remains the sole source of specification, foundation and room text.
const list = value => Array.isArray(value) ? value : [];
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
const family = code => String(code).replace(/\d+$/, '');
const compareCodes = new Intl.Collator('en', { numeric: true });
const categoryNames = { general: 'عام', floors: 'الأرضيات', walls: 'الجدران', ceilings: 'الأسقف', foundations: 'التأسيسات' };
const floorRanges = [['الدور الأرضي', 'R01', 'R16'], ['الدور الأول', 'R17', 'R22'], ['الملحق العلوي', 'R23', 'R28']];
const roomColumns = [
  ['الأرضيات والوزرات', ['F', 'B']], ['الجدران', ['W']], ['الأسقف', ['C']],
  ['الإنارة', ['L']], ['الأبواب والنوافذ', ['D', 'N']], ['الصحية والأسطح', ['S', 'K', 'BA']],
  ['التكييف والارتفاع', ['AC', 'HT']], ['تجهيزات أخرى', null],
];
const knownRoomFamilies = new Set(roomColumns.flatMap(([, families]) => families || []));
const bindings = new WeakMap();

export function summaryBookMatches(value, query = '') {
  const normalize = text => String(text ?? '').toLocaleLowerCase('ar').normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي');
  const haystack = normalize(value);
  return normalize(query).trim().split(/\s+/).filter(Boolean).every(part => haystack.includes(part));
}

export function getSummaryBookModel(snapshot = {}) {
  const catalog = HANDBOOK_CATALOG;
  const specifications = catalog.categories.flatMap(category => list(category.groups).flatMap(group =>
    list(group.items).map(item => ({ ...item, categoryId: category.id, categoryTitle: category.title, groupId: group.id, groupTitle: group.title }))));
  const foundations = list(catalog.foundations);
  const selectedCodes = new Set(list(snapshot?.selected).map(value => {
    const key = typeof value === 'string' ? value : value?.code || value?.id;
    return foundations.find(item => item.code === key || item.id === key || (!key && item.title === value?.title))?.code;
  }).filter(Boolean));
  const selected = foundations.filter(item => selectedCodes.has(item.code));
  const notes = list(snapshot?.notes).filter(note => typeof note?.text === 'string' && note.text.trim())
    .map(note => ({ category: typeof note.category === 'string' ? note.category : 'general', text: note.text }));
  const allCodes = [...specifications, ...foundations];
  const groups = list(catalog.codebook?.prefixDefinitions).map(definition => ({
    ...definition,
    items: allCodes.filter(item => family(item.code) === definition.prefix).sort((a, b) => compareCodes.compare(a.code, b.code)),
  })).filter(group => group.items.length);
  const assignedCodes = new Set(groups.flatMap(group => group.items.map(item => item.code)));
  const additional = allCodes.filter(item => !assignedCodes.has(item.code));
  if (additional.length) groups.push({ prefix: '', title: 'بنود إضافية', description: '', items: additional });
  const rooms = list(catalog.rooms).map(room => ({
    ...room,
    columns: roomColumns.map(([, families]) => list(room.specCodes).filter(code => families ? families.includes(family(code)) : !knownRoomFamilies.has(family(code)))),
  }));
  const floors = floorRanges.map(([title, first, last]) => ({ title, rooms: rooms.filter(room => compareCodes.compare(room.id, first) >= 0 && compareCodes.compare(room.id, last) <= 0) }));
  const assignedRooms = new Set(floors.flatMap(floor => floor.rooms.map(room => room.id)));
  const otherRooms = rooms.filter(room => !assignedRooms.has(room.id));
  if (otherRooms.length) floors.push({ title: 'فراغات إضافية', rooms: otherRooms });
  return { catalog, specifications, foundations, selected, selectedCodes, notes, groups, floors, rooms, allCodes };
}

/** HTML is returned so the host can append this book after its selected-site summary. */
export function renderSummaryBook(options = {}) {
  const snapshot = options.snapshot ?? options.aggregate?.guide ?? options.state?.guide ?? {};
  const model = getSummaryBookModel(snapshot);
  const { catalog, specifications, foundations, selected, selectedCodes, notes, groups, floors } = model;
  const prefix = String(options.idPrefix || 'summary-book').replace(/[^a-zA-Z0-9_-]/g, '-') || 'summary-book';
  const target = suffix => `${prefix}-${suffix}`;
  const definitionByCode = new Map(model.allCodes.map(item => [item.code, item]));
  const searchText = value => typeof value === 'string' ? value : JSON.stringify(value);
  const filterAttributes = (key, value) => `data-sbk-filter="${escape(searchText(value))}" data-sbk-result="${escape(key)}"`;
  const chip = (code, link = true) => {
    const item = definitionByCode.get(code);
    return link && item ? `<a class="sbk-code" dir="ltr" href="#${target('code-' + code)}" data-sbk-code="${escape(code)}" title="${escape(item.title)}">${escape(code)}</a>`
      : `<span class="sbk-code" dir="ltr">${escape(code)}</span>`;
  };
  const bullets = values => list(values).length ? `<ul class="sbk-list">${values.map(value => `<li>${escape(value)}</li>`).join('')}</ul>` : '<span class="sbk-dash">—</span>';
  const region = (label, body, type = '') => `<div class="sbk-table-scroll ${type}" tabindex="0" role="region" aria-label="${escape(label)}">${body}</div>`;
  const sectionHeader = (number, id, title, copy = '') => `<header class="sbk-section-head"><span class="sbk-section-number" aria-hidden="true">${number}</span><div><h3 id="${target(id + '-title')}">${escape(title)}</h3>${copy ? `<p>${escape(copy)}</p>` : ''}</div></header>`;
  const detailRow = (item, foundation = false) => `<tr id="${target('code-' + item.code)}" tabindex="-1" ${filterAttributes('code:' + item.code, item)} class="${selectedCodes.has(item.code) ? 'sbk-selected-row' : ''}">
    <th scope="row">${chip(item.code, false)}</th><td class="sbk-item-title"><strong>${escape(item.title)}</strong><p>${escape(item.summary)}</p><div class="sbk-tags">${foundation ? `<span class="sbk-scope">تأسيس إضافي</span>${selectedCodes.has(item.code) ? '<span class="sbk-selected-badge">ضمن اختياراتك</span>' : ''}` : list(item.tags).map(tag => `<span class="sbk-scope">${escape(tag)}</span>`).join('')}</div></td>
    <td>${bullets(item.details)}</td><td>${list(item.where).length ? `<ul class="sbk-where">${item.where.map(where => `<li>${escape(where)}</li>`).join('')}</ul>` : ''}${item.boundary ? `<p class="sbk-boundary">${escape(item.boundary)}</p>` : !list(item.where).length ? '<span class="sbk-dash">—</span>' : ''}</td></tr>`;
  const detailTable = (label, rows) => region(label, `<table class="sbk-table sbk-detail-table"><caption>${escape(label)}</caption><colgroup><col class="sbk-col-code"><col class="sbk-col-title"><col class="sbk-col-details"><col class="sbk-col-where"></colgroup><thead><tr><th scope="col">الرمز</th><th scope="col">المواصفة ونطاقها</th><th scope="col">التفاصيل الكاملة</th><th scope="col">مواضع الاستخدام وحدود البند</th></tr></thead>${rows}</table>`);
  const specificationsMarkup = catalog.categories.filter(category => list(category.groups).some(group => list(group.items).length)).map(category => `<details class="sbk-category" data-sbk-group open>
    <summary><span class="sbk-category-title">${escape(category.title)}<small>${escape(category.subtitle)}</small></span><span class="sbk-category-meta">${category.groups.reduce((count, group) => count + group.items.length, 0)} بندًا <i aria-hidden="true">+</i></span></summary>
    ${detailTable(category.title, category.groups.map(group => `<tbody data-sbk-group><tr class="sbk-group-row"><th colspan="4" scope="rowgroup"><strong>${escape(group.title)}</strong><span>${escape(group.description)}</span></th></tr>${group.items.map(item => detailRow(item)).join('')}</tbody>`).join(''))}</details>`).join('');
  const foundationMarkup = `<details class="sbk-category" data-sbk-group open><summary><span class="sbk-category-title">التأسيسات الإضافية<small>${escape(catalog.categories.find(category => category.id === 'foundations')?.subtitle || '')}</small></span><span class="sbk-category-meta">${foundations.length} تأسيسًا <i aria-hidden="true">+</i></span></summary>${detailTable('تفاصيل التأسيسات الإضافية', `<tbody>${foundations.map(item => detailRow(item, true)).join('')}</tbody>`)}</details>`;
  const index = region('فهرس أكواد المواصفات والتأسيسات', `<table class="sbk-table sbk-index-table"><caption>فهرس أكواد المواصفات والتأسيسات</caption><colgroup><col class="sbk-col-code"><col style="width:29%"><col></colgroup><thead><tr><th scope="col">الرمز</th><th scope="col">المواصفة</th><th scope="col">الوصف المختصر</th></tr></thead>${groups.map(group => `<tbody data-sbk-group><tr class="sbk-group-row"><th colspan="3" scope="rowgroup"><strong>${escape(group.title)} ${group.prefix ? `<bdi>${escape(group.prefix)}</bdi>` : ''}</strong><span>${escape(group.description || '')}</span></th></tr>${group.items.map(item => `<tr ${filterAttributes('code:' + item.code, item)}><th scope="row">${chip(item.code)}</th><td><strong>${escape(item.title)}</strong>${selectedCodes.has(item.code) ? '<span class="sbk-selected-badge">اخترته</span>' : ''}</td><td>${escape(item.summary)}</td></tr>`).join('')}</tbody>`).join('')}</table>`);
  const roomCards = floors.filter(floor => floor.rooms.length).map((floor, floorIndex) => `<section class="sbk-room-floor" data-sbk-group aria-labelledby="${target('floor-' + floorIndex)}"><header class="sbk-floor-heading"><span class="sbk-floor-number" aria-hidden="true">${String(floorIndex + 1).padStart(2, '0')}</span><div><h4 id="${target('floor-' + floorIndex)}">${escape(floor.title)}</h4><p>${floor.rooms.length} فراغًا مرجعيًا</p></div></header><div class="sbk-room-grid">${floor.rooms.map(room => {
    const searchable = { ...room, specifications: room.specCodes.map(code => definitionByCode.get(code)).filter(Boolean).map(item => ({ code: item.code, title: item.title, summary: item.summary })) };
    return `<article class="sbk-room-card" data-sbk-room="${escape(room.id)}" ${filterAttributes('room:' + room.id, searchable)}><details class="sbk-room-detail"><summary><span class="sbk-room-identity"><span class="sbk-room-reference" dir="ltr">${escape(room.id)}</span><strong>${escape(room.title)}</strong><small>${escape(room.location)}</small></span><span class="sbk-room-toggle"><span>تفاصيل المواصفات</span><i aria-hidden="true">+</i></span></summary><div class="sbk-room-content"><dl class="sbk-room-families">${room.columns.map((codes, index) => `<div class="sbk-room-family"><dt>${escape(roomColumns[index][0])}</dt><dd><div class="sbk-code-stack">${codes.length ? codes.map(code => chip(code)).join('') : '<span class="sbk-dash">—</span>'}</div></dd></div>`).join('')}</dl><p class="sbk-room-footnote">اختر الرمز لقراءة تفاصيل المواصفة وحدودها.</p></div></details></article>`;
  }).join('')}</div></section>`).join('');
  const selectedMarkup = selected.length ? `<div class="sbk-selected-grid">${selected.map(item => `<article class="sbk-selected-card" ${filterAttributes('code:' + item.code, item)}><div>${chip(item.code)}<span class="sbk-selected-badge">ضمن اختياراتك</span></div><h4>${escape(item.title)}</h4><p>${escape(item.summary)}</p>${bullets(item.details)}<p class="sbk-boundary">${escape(item.boundary)}</p></article>`).join('')}</div>` : '<p class="sbk-empty">لم تختر تأسيسات إضافية حتى الآن. يمكنك تحديدها من دليل المواصفات.</p>';
  const notesMarkup = notes.length ? `<ol class="sbk-notes">${notes.map((note, index) => `<li ${filterAttributes('note:' + index, { ...note, categoryTitle: categoryNames[note.category] || note.category })}><span class="sbk-note-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><div><span class="sbk-note-category">${escape(categoryNames[note.category] || note.category || 'عام')}</span><p>${escape(note.text)}</p></div></li>`).join('')}</ol>` : '<p class="sbk-empty">لم تسجل ملاحظات حتى الآن. يمكنك إضافة احتياجاتك من دليل المواصفات.</p>';
  const delivery = catalog.delivery || {};
  const deliveryMarkup = `<p class="sbk-delivery-intro">${escape(delivery.intro || '')}</p><div class="sbk-delivery-grid">${[['included', 'ضمن الباقة الأساسية', delivery.included], ['independent', 'اختيارات مستقلة', delivery.independent]].map(([key, label, items]) => `<section data-sbk-group><h4>${label}</h4><ul>${list(items).map((item, index) => `<li ${filterAttributes('delivery:' + key + ':' + index, item)}>${escape(item)}</li>`).join('')}</ul></section>`).join('')}</div><p class="sbk-contract-note">${escape(delivery.closing || '')} يُثبت نطاق التسليم النهائي في ملخص النموذج والعقد.</p>`;
  const nav = [['index', 'فهرس الأكواد'], ['details', 'المواصفات التفصيلية'], ['rooms', 'الفراغات حسب الدور'], ['selected', 'تأسيساتك'], ['notes', 'ملاحظاتك'], ['delivery', 'نطاق التسليم']];
  return `<section class="pp-summary-book" id="${prefix}" dir="rtl" aria-labelledby="${target('title')}" data-sbk-prefix="${prefix}">
    <header class="sbk-masthead"><div><span class="sbk-eyebrow">القصور الخاصة · تفاصيل تجربتك</span><h2 id="${target('title')}">مواصفات قصرك.<br><em>كل تفصيل، في مكانه.</em></h2><p>${escape(catalog.intro)}</p></div><div class="sbk-seal" aria-label="ملف المواصفات الكامل"><span>ملف قصرك</span><strong>PP</strong><span>PRIVATE PALACES</span></div></header>
    <div class="sbk-facts"><div><strong>${specifications.length}</strong><span>مواصفة تفصيلية</span></div><div><strong>${foundations.length}</strong><span>تأسيسًا إضافيًا</span></div><div><strong>${model.rooms.length}</strong><span>فراغًا مرجعيًا</span></div><div><strong>${selected.length}</strong><span>تأسيسًا اخترته</span></div></div>
    <nav class="sbk-nav" aria-label="التنقل في ملف المواصفات">${nav.map(([id, label]) => `<a href="#${target(id)}" data-sbk-nav="${id}">${label}</a>`).join('')}</nav>
    <div class="sbk-tools"><label class="sbk-search" for="${target('search')}"><span>ابحث في ملفك</span><input id="${target('search')}" type="search" data-sbk-search placeholder="اسم المواصفة، رمزها، الفراغ أو الملاحظة…" autocomplete="off"><span class="sbk-search-hint">مثل F1 أو المطبخ</span></label><div class="sbk-tool-actions"><button type="button" data-sbk-action="expand">إظهار جميع التفاصيل</button><button type="button" data-sbk-action="print">طباعة ملف المواصفات</button></div><p class="sbk-search-status" data-sbk-status role="status" aria-live="polite">${model.allCodes.length} رمزًا للمواصفات والتأسيسات، مع تفاصيل الفراغات حسب الدور.</p></div>
    <p class="sbk-no-results" data-sbk-no-results hidden>لم نجد نتيجة مطابقة. جرّب رمزًا أو اسمًا آخر.</p>
    <section class="sbk-chapter" id="${target('index')}" aria-labelledby="${target('index-title')}" data-sbk-group>${sectionHeader('01', 'index', 'فهرس أكواد المواصفات', 'اضغط أي رمز للوصول إلى تفاصيله الكاملة. يشمل الفهرس جميع المواصفات والتأسيسات الإضافية.')}${index}</section>
    <section class="sbk-chapter" id="${target('details')}" aria-labelledby="${target('details-title')}" data-sbk-group>${sectionHeader('02', 'details', 'المواصفات التفصيلية', 'الخامات والتجهيزات وتفاصيل كل بند ومواضع استخدامه وحدود نطاقه.')}${specificationsMarkup}${foundationMarkup}</section>
    <section class="sbk-chapter" id="${target('rooms')}" aria-labelledby="${target('rooms-title')}" data-sbk-group>${sectionHeader('03', 'rooms', 'مواصفات الفراغات حسب الدور', catalog.roomNote)}<p class="sbk-room-guide">افتح بطاقة الفراغ لاستعراض مواصفاته، ثم اختر أي رمز لقراءة تفاصيله.</p>${roomCards}</section>
    <section class="sbk-chapter" id="${target('selected')}" aria-labelledby="${target('selected-title')}" data-sbk-group>${sectionHeader('04', 'selected', 'تأسيساتك المختارة', 'اختياراتك الحالية من دليل المواصفات، مع تفاصيل ما يشمله كل تأسيس وحدوده.')}${selectedMarkup}<button type="button" class="sbk-guide-link" data-page="guide">مراجعة التأسيسات في دليل المواصفات <span aria-hidden="true">←</span></button></section>
    <section class="sbk-chapter" id="${target('notes')}" aria-labelledby="${target('notes-title')}" data-sbk-group>${sectionHeader('05', 'notes', 'ملاحظاتك', 'احتياجاتك وتفاصيلك الخاصة كما سجلتها خلال رحلتك.')}${notesMarkup}<button type="button" class="sbk-guide-link" data-page="guide">إضافة ملاحظات أو مراجعتها <span aria-hidden="true">←</span></button></section>
    <section class="sbk-chapter" id="${target('delivery')}" aria-labelledby="${target('delivery-title')}" data-sbk-group>${sectionHeader('06', 'delivery', delivery.title || 'نطاق التسليم')}${deliveryMarkup}</section>
    <footer class="sbk-footer"><span>القصور الخاصة</span><p>مواصفات واضحة، واختيارات تحمل توقيعك.</p><a href="#${prefix}" data-sbk-nav="top">العودة إلى بداية الملف ↑</a></footer></section>`;
}

/** Rebinding the same host removes earlier listeners, including after host.innerHTML changes. */
export function bindSummaryBook(container) {
  bindings.get(container)?.destroy();
  const book = container?.matches?.('.pp-summary-book') ? container : container?.querySelector?.('.pp-summary-book');
  if (!book) return { destroy() {} };
  const abort = new AbortController();
  const input = book.querySelector('[data-sbk-search]');
  const status = book.querySelector('[data-sbk-status]');
  const prefix = book.dataset.sbkPrefix;
  let highlightTimer;
  let printState;
  const search = () => {
    const query = input.value.trim();
    const hits = new Set();
    for (const node of book.querySelectorAll('[data-sbk-filter]')) {
      node.hidden = !summaryBookMatches(node.dataset.sbkFilter, query);
      if (!node.hidden) hits.add(node.dataset.sbkResult);
      if (query && !node.hidden) node.querySelectorAll?.('.sbk-room-detail').forEach(detail => { detail.open = true; });
    }
    for (const group of [...book.querySelectorAll('[data-sbk-group]')].reverse()) {
      group.hidden = !!query && ![...group.querySelectorAll('[data-sbk-filter]')].some(node => !node.hidden);
      if (query && !group.hidden && group.tagName === 'DETAILS') group.open = true;
    }
    book.querySelector('[data-sbk-no-results]').hidden = !query || hits.size > 0;
    status.textContent = query ? `${hits.size} نتيجة في ملفك.` : 'جميع المواصفات والتأسيسات والفراغات معروضة.';
  };
  input.addEventListener('input', search, { signal: abort.signal });
  // The host's whole-summary button uses window.print(). Always print the complete
  // book, including currently collapsed or filtered items, then restore browsing.
  const view = book.ownerDocument?.defaultView;
  view?.addEventListener('beforeprint', () => {
    if (printState) return;
    printState = { query: input.value, opened: [...book.querySelectorAll('details')].map(element => [element, element.open]) };
    input.value = '';
    search();
    printState.opened.forEach(([element]) => { element.open = true; });
  }, { signal: abort.signal });
  view?.addEventListener('afterprint', () => {
    if (!printState) return;
    input.value = printState.query;
    search();
    printState.opened.forEach(([element, open]) => { element.open = open; });
    printState = null;
  }, { signal: abort.signal });
  const focusTarget = target => {
    if (!target || !book.contains(target)) return;
    for (let parent = target.parentElement; parent && parent !== book; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
    book.querySelectorAll('.sbk-highlight').forEach(node => node.classList.remove('sbk-highlight'));
    target.classList.add('sbk-highlight');
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    clearTimeout(highlightTimer);
    highlightTimer = setTimeout(() => target.classList.remove('sbk-highlight'), 2400);
  };
  book.addEventListener('click', event => {
    const code = event.target.closest('[data-sbk-code]');
    const navigation = event.target.closest('[data-sbk-nav]');
    if (code || navigation) {
      event.preventDefault();
      if (input.value) { input.value = ''; search(); }
      const id = code ? `${prefix}-code-${code.dataset.sbkCode}` : navigation.dataset.sbkNav === 'top' ? prefix : `${prefix}-${navigation.dataset.sbkNav}`;
      focusTarget(book.ownerDocument.getElementById(id));
      return;
    }
    const action = event.target.closest('[data-sbk-action]')?.dataset.sbkAction;
    if (action === 'expand') { input.value = ''; search(); book.querySelectorAll('details').forEach(element => { element.open = true; }); }
    if (action === 'print') printBook(book, status);
  }, { signal: abort.signal });
  const api = { destroy() { abort.abort(); clearTimeout(highlightTimer); if (bindings.get(container) === api) bindings.delete(container); }, search };
  bindings.set(container, api);
  return api;
}

function printBook(book, status) {
  const document = book.ownerDocument;
  const printWindow = document.defaultView.open('', '_blank');
  if (!printWindow) { status.textContent = 'تعذّر فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة لهذا الملف ثم أعد المحاولة.'; return; }
  const copy = book.cloneNode(true);
  copy.querySelectorAll('[data-sbk-filter],[data-sbk-group]').forEach(element => { element.hidden = false; });
  copy.querySelectorAll('details').forEach(element => { element.open = true; });
  copy.querySelectorAll('.sbk-tools,.sbk-nav,.sbk-guide-link,[data-sbk-no-results],.sbk-footer a').forEach(element => element.remove());
  copy.querySelectorAll('.sbk-highlight').forEach(element => element.classList.remove('sbk-highlight'));
  const styles = [...document.querySelectorAll('style,link[rel="stylesheet"]')].map(element => {
    const clone = element.cloneNode(true);
    if (element.tagName === 'LINK') clone.setAttribute('href', element.href);
    return clone.outerHTML;
  }).join('');
  printWindow.document.open();
  printWindow.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>القصور الخاصة — ملف المواصفات</title>${styles}<style>html,body{margin:0!important;background:#fff!important}.pp-summary-book{margin:0!important}</style></head><body>${copy.outerHTML}</body></html>`);
  printWindow.document.close();
  printWindow.opener = null;
  const ready = () => Promise.resolve(printWindow.document.fonts?.ready).then(() => { printWindow.focus(); printWindow.print(); });
  if (printWindow.document.readyState === 'complete') ready();
  else printWindow.addEventListener('load', ready, { once: true });
}
