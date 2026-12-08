/** Sales workspace only. Linear quantities become an accounting equivalent,
 * never a claim that linear metres are a measured physical floor area. */
const DEFAULT_COEFFICIENTS = Object.freeze({ wallCoefficient: 1, parapetCoefficient: 0.5, tankCoefficient: 1 });
const FIELD_LABELS = Object.freeze({ baseBuiltAreaSqm: 'مسطح البناء الأساسي', wallsLm: 'طول السور', parapetsLm: 'طول الوارش', tanksSqm: 'مسطح الخزانات', wallCoefficient: 'معامل الأسوار', parapetCoefficient: 'معامل الوارش', tankCoefficient: 'معامل الخزانات' });

function numeric(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'string') {
    const normalized = value.trim().replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x6f0)).replace(/٫/g, '.').replace(/٬/g, '');
    if (!normalized) return null;
    value = Number(normalized);
  }
  return typeof value === 'number' && Number.isFinite(value) ? value : NaN;
}

/** Missing inputs stay unavailable; an explicitly entered zero is valid. */
export function computeQuantities(input = {}) {
  const values = {}, missing = [], errors = [];
  for (const key of Object.keys(FIELD_LABELS)) {
    const source = Object.hasOwn(input, key) ? input[key] : DEFAULT_COEFFICIENTS[key];
    const value = numeric(source);
    values[key] = value;
    if (value === null) missing.push(key);
    else if (!Number.isFinite(value) || value < 0) errors.push({ field: key, message: `${FIELD_LABELS[key]}: أدخل رقمًا غير سالب.` });
  }
  const usable = key => Number.isFinite(values[key]) && values[key] >= 0;
  const component = (quantity, coefficient) => usable(quantity) && usable(coefficient) ? values[quantity] * values[coefficient] : null;
  const components = { wallsEquivalentSqm: component('wallsLm', 'wallCoefficient'), parapetsEquivalentSqm: component('parapetsLm', 'parapetCoefficient'), tanksEquivalentSqm: component('tanksSqm', 'tankCoefficient') };
  const complete = missing.length === 0 && errors.length === 0;
  const additionalEquivalentSqm = complete ? Object.values(components).reduce((sum, value) => sum + value, 0) : null;
  const reference = numeric(input.referenceBuiltAreaSqm);
  return {
    complete, valid: errors.length === 0, missing, errors, values, components,
    baseBuiltAreaSqm: usable('baseBuiltAreaSqm') ? values.baseBuiltAreaSqm : null,
    additionalEquivalentSqm,
    totalEquivalentSqm: complete ? values.baseBuiltAreaSqm + additionalEquivalentSqm : null,
    referenceBuiltAreaSqm: Number.isFinite(reference) && reference >= 0 ? reference : null,
    calculationLabelAr: 'مسطح مكافئ لأغراض الحصر',
    physicalFloorArea: false
  };
}

function perimeter(points) {
  if (!Array.isArray(points) || points.length < 3 || points.some(p => !Array.isArray(p) || p.length < 2 || !p.every(Number.isFinite))) return null;
  return points.reduce((sum, p, i) => sum + Math.hypot(p[0] - points[(i + 1) % points.length][0], p[1] - points[(i + 1) % points.length][1]), 0);
}

function quantitySuggestions(record, model) {
  let wallsLm = numeric(record.additionalQuantities?.boundaryPerimeterLm);
  let wallSource = 'مقترح من مجموع أطوال حدود الأرض في المصدر، قبل خصم البوابات والفتحات.';
  let wallApproximate = false;
  if (wallsLm === null || !Number.isFinite(wallsLm)) {
    const metric = record.sourcePlot?.metricParcel || record.metricParcel;
    if (record.section && metric?.points) {
      wallsLm = perimeter(metric.points);
      wallApproximate = wallsLm !== null;
      wallSource = 'طول تقريبي مقترح من محيط رسم القطعة التقسيمي؛ يُراجع بالحصر قبل اعتماده.';
    }
  }
  // A conservative building footprint does not establish the roof/parapet
  // outline. Only an explicitly dimensioned actual roof outline can prefill it.
  const roof = model?.roofOutline;
  const parapetsLm = roof?.dimensioned === true && roof?.actualArchitecturalOutline === true && roof?.units === 'm' ? perimeter(roof.points) : null;
  return { wallsLm: Number.isFinite(wallsLm) ? Math.round(wallsLm * 100) / 100 : null, wallSource, wallApproximate, parapetsLm: Number.isFinite(parapetsLm) ? Math.round(parapetsLm * 100) / 100 : null };
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function storageAdapter(store, id) {
  const key = `ehya-private-palaces-unified:quantities:v1:${id}`;
  if (!store) {
    try { store = globalThis.localStorage; } catch { /* Private browsing can deny storage. */ }
  }
  return {
    read() {
      try {
        const value = typeof store?.getItem === 'function' ? store.getItem(key) : typeof store?.get === 'function' ? store.get(key) : store?.[id];
        return typeof value === 'string' ? JSON.parse(value) : value || null;
      } catch { return null; }
    },
    write(value) {
      try {
        if (typeof store?.setItem === 'function') store.setItem(key, JSON.stringify(value));
        else if (typeof store?.set === 'function') store.set(key, { ...value });
        else if (store && typeof store === 'object') store[id] = { ...value };
      } catch { /* Calculation remains available when local persistence is denied. */ }
    }
  };
}

const CSS = `
.pp-qc{direction:rtl;color:#123f38;border:1px solid #d8e5df;border-radius:14px;padding:1.25rem;background:#fbfcfa;font:inherit}
.pp-qc *{box-sizing:border-box}.pp-qc h3{margin:0 0 .45rem;font-size:1.2rem}.pp-qc p{margin:.4rem 0;font-size:.9rem;line-height:1.8}
.pp-qc .qc-intro{color:#536c64}.pp-qc .qc-scope{display:flex;flex-wrap:wrap;gap:.6rem 1.5rem;margin:1rem 0;padding:.85rem;background:#eef4f0;border-radius:8px;font-size:.95rem}
.pp-qc .qc-table{display:grid;gap:.7rem}.pp-qc .qc-row{display:grid;grid-template-columns:minmax(145px,1fr) minmax(105px,.65fr) minmax(110px,.65fr);gap:.75rem;padding:.8rem;border:1px solid #e0e9e3;border-radius:8px;background:white}
.pp-qc label{display:grid;gap:.35rem;font-size:.9rem}.pp-qc input{font:inherit;font-size:1rem;min-width:0;width:100%;min-height:44px;padding:.55rem .65rem;border:1px solid #b7cdc2;border-radius:6px;color:#123f38;background:#fff;text-align:right;direction:ltr}
.pp-qc input:focus{outline:2px solid #bb9145;outline-offset:2px}.pp-qc input[aria-invalid=true]{border-color:#b3423e}.pp-qc .qc-help{grid-column:1/-1;color:#5a7169;font-size:.85rem;line-height:1.7}
.pp-qc .qc-row-name{font-weight:700;align-self:center}.pp-qc .qc-formula{margin:1rem 0;padding:.8rem 1rem;border-right:3px solid #ba964f;background:#f7f3e9;color:#596653;font-size:.9rem;line-height:1.9}
.pp-qc .qc-result{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.7rem;margin-top:1rem}.pp-qc .qc-result div{background:#edf4ef;padding:.85rem;border-radius:8px}.pp-qc .qc-result span{display:block;font-size:.85rem;margin-bottom:.35rem;line-height:1.6}.pp-qc .qc-result strong{display:block;font-size:1.25rem;font-variant-numeric:tabular-nums;line-height:1.6}
.pp-qc .qc-message{min-height:1.6em;color:#766344}.pp-qc .qc-error{color:#a43a36}.pp-qc .qc-actions{display:flex;align-items:center;gap:1rem;flex-wrap:wrap;margin-top:1rem}.pp-qc button{font:inherit;font-size:.9rem;border:1px solid #a9c2b5;padding:.55rem .85rem;border-radius:6px;background:#fff;color:#194b3e;min-height:44px;cursor:pointer}.pp-qc .qc-note{color:#5a7169;font-size:.85rem}
@media(max-width:620px){.pp-qc{padding:.9rem}.pp-qc .qc-row{grid-template-columns:1fr 1fr}.pp-qc .qc-row-name{grid-column:1/-1}.pp-qc .qc-result{grid-template-columns:1fr}.pp-qc .qc-result div{display:flex;justify-content:space-between;gap:1rem;align-items:center}.pp-qc .qc-result span{margin:0}.pp-qc .qc-result strong{white-space:nowrap}}
`;

/**
 * store accepts Storage, Map/get+set, or a plain per-unit object; otherwise a
 * separate browser-local key is used. The caller must mount this sales tool
 * only in its consultant layout. An explicit other platform clears the mount.
 */
export function renderQuantityCalculator(container, { record, model, onChange, store, platform = 'sales' } = {}) {
  if (!container || typeof container.replaceChildren !== 'function') throw new TypeError('A DOM container is required');
  if (platform !== 'sales') {
    container.replaceChildren();
    return { destroy() {}, getState: () => null, recalculate: () => null };
  }
  if (!record?.id) throw new TypeError('A unit record is required');
  const id = String(record.id), storage = storageAdapter(store, id), suggestion = quantitySuggestions(record, model);
  const base = numeric(record.baseBuiltAreaSqm) ?? (record.section === 'A' ? 800 : record.section === 'B' ? 500 : 1030);
  const benchmark = record.section ? null : 1280;
  const defaults = { wallsLm: suggestion.wallsLm ?? '', parapetsLm: suggestion.parapetsLm ?? '', tanksSqm: '', ...DEFAULT_COEFFICIENTS, wallsSource: 'suggested' };
  const saved = storage.read();
  let state = { ...defaults, ...(saved && typeof saved === 'object' ? saved : {}) };
  const el = container.ownerDocument.createElement('section');
  el.className = 'pp-qc';
  el.setAttribute('aria-label', `حاسبة الأعمال المساندة للقطعة ${id}`);
  const field = (name, label, step = '.01') => `<label>${label}<input name="${name}" type="number" min="0" step="${step}" inputmode="decimal" value="${escapeHtml(state[name])}" autocomplete="off"></label>`;
  el.innerHTML = `<style>${CSS}</style>
    <h3>حاسبة الأعمال المساندة</h3>
    <p class="qc-intro">القطعة رقم ${escapeHtml(id)}. أدخل الكميات المحتسبة لكل بند؛ يمكن إدخال صفر إذا كان البند غير مطلوب.</p>
    <div class="qc-scope"><span>مسطح البناء الأساسي في جدول الأسعار: <strong>${base.toLocaleString('en-US')} م²</strong></span>${benchmark === null ? '' : '<span>مرجع عرض القصر الكامل: <strong>1,280 م²</strong></span>'}</div>
    <div class="qc-table">
      <div class="qc-row"><div class="qc-row-name">الأسوار</div>${field('wallsLm', 'الطول المحتسب (م ط)')}${field('wallCoefficient', 'معامل الاحتساب', '.05')}<div class="qc-help" data-wall-help></div></div>
      <div class="qc-row"><div class="qc-row-name">الوارش</div>${field('parapetsLm', 'الطول المحتسب (م ط)')}${field('parapetCoefficient', 'معامل الاحتساب', '.05')}<div class="qc-help">${suggestion.parapetsLm === null ? 'أدخل طول الوارش من مخطط السقف. أبعاد غلاف النموذج لا تثبت محيط الوارش الفعلي.' : 'القيمة المقترحة من محيط السقف المرسوم بأبعاد صريحة؛ راجع نطاق الوارش المطلوب.'}</div></div>
      <div class="qc-row"><div class="qc-row-name">الخزانات</div>${field('tanksSqm', 'المسطح المحتسب (م²)')}${field('tankCoefficient', 'معامل الاحتساب', '.05')}<div class="qc-help">أدخل المسطح من الحصر التفصيلي للخزانات. لا توجد أبعاد معتمدة مسبقًا في جدول الأسعار.</div></div>
    </div>
    <div class="qc-formula">الإضافات المكافئة = (طول الأسوار × معاملها) + (طول الوارش × معاملها) + (مسطح الخزانات × معاملها). المعاملات الابتدائية: 1، 0.5، 1، وقابلة للتعديل.</div>
    <div class="qc-result" aria-live="polite"><div><span>مسطح البناء الأساسي</span><strong data-base></strong></div><div><span>إضافات مكافئة للحصر</span><strong data-extra></strong></div><div><span>مسطح مكافئ لأغراض الحصر</span><strong data-total></strong></div></div>
    <p class="qc-message" data-message></p>
    <div class="qc-actions"><button type="button" data-reset>إعادة القيم المقترحة</button><span class="qc-note">تحفظ المدخلات لهذه القطعة على هذا الجهاز.</span></div>
    <p class="qc-note">الناتج مسطح مكافئ لأغراض الحصر، ولا يغيّر مسطح الأدوار المعماري أو السعر المعتمد. ${benchmark === null ? 'يبقى مسطح الوحدة الأساسي حسب صفها في جدول الأسعار.' : 'مرجع 1,280 م² مستقل عن ناتج الحصر؛ لا تُستكمل المدخلات للوصول إليه تلقائيًا.'}</p>`;
  container.replaceChildren(el);
  const inputs = [...el.querySelectorAll('input[name]')];
  const display = value => value === null ? 'بانتظار الكميات' : `${value.toLocaleString('en-US', { maximumFractionDigits: 2 })} م²`;
  let result;
  function recalculate(reason = 'input') {
    result = computeQuantities({ ...state, baseBuiltAreaSqm: base, referenceBuiltAreaSqm: benchmark });
    for (const input of inputs) input.setAttribute('aria-invalid', String(result.errors.some(error => error.field === input.name)));
    el.querySelector('[data-base]').textContent = display(result.baseBuiltAreaSqm);
    el.querySelector('[data-extra]').textContent = display(result.additionalEquivalentSqm);
    el.querySelector('[data-total]').textContent = display(result.totalEquivalentSqm);
    el.querySelector('[data-wall-help]').textContent = state.wallsSource === 'suggested' ? suggestion.wallSource : 'قيمة أدخلها المستشار؛ تُراجع مع الحصر التفصيلي.';
    const message = el.querySelector('[data-message]');
    message.classList.toggle('qc-error', result.errors.length > 0);
    message.textContent = result.errors.length ? result.errors.map(error => error.message).join(' ') : result.missing.length ? `أكمل: ${result.missing.map(key => FIELD_LABELS[key]).join('، ')}. الحقول الفارغة لا تُحتسب صفرًا.` : 'اكتمل الاحتساب وفق الكميات والمعاملات المدخلة.';
    storage.write(state);
    if (typeof onChange === 'function') onChange({ ...result, unitId: id, wallsSuggested: state.wallsSource === 'suggested', wallApproximate: state.wallsSource === 'suggested' && suggestion.wallApproximate, reason }, { ...state });
    return result;
  }
  function onInput(event) {
    const input = event.target;
    if (!input?.name || !Object.hasOwn(FIELD_LABELS, input.name)) return;
    state[input.name] = input.value;
    if (input.name === 'wallsLm') state.wallsSource = 'manual';
    recalculate();
  }
  function onReset() {
    state = { ...defaults };
    for (const input of inputs) input.value = String(state[input.name]);
    recalculate('reset');
  }
  el.addEventListener('input', onInput);
  el.querySelector('[data-reset]').addEventListener('click', onReset);
  recalculate('initial');
  return {
    destroy() { el.removeEventListener('input', onInput); el.querySelector('[data-reset]')?.removeEventListener('click', onReset); el.remove(); },
    getState: () => ({ ...state }),
    recalculate: () => recalculate('manual')
  };
}
