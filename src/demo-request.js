// A presentation-only enquiry: this module has no inventory or booking API.
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function validateEnquiry(name, phone) {
  const normalized = String(phone).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[\s()+-]/g,'');
  return {name: String(name).trim().length >= 3, phone: /^(?:05\d{8}|9665\d{8})$/.test(normalized)};
}
export function mountDemoRequest(host, {getSelection, getPlatform}) {
  host.innerHTML = `<div class="enquiry-layout"><aside class="enquiry-aside"><span class="eyebrow">نلتقي على التفاصيل</span><h3>كل حكاية عظيمة،<br>تبدأ بلقاء.</h3><p>اترك بياناتك لتجربة خطوة التواصل مع مستشارك.</p><div id="enquiry-selection"></div><span class="enquiry-demo">نسخة تجريبية · إرسال توضيحي</span></aside><form id="enquiry-form" novalidate><span class="eyebrow">خطوتك الأولى، باسمك</span><h3>لنبدأ حوارًا عن قصرك.</h3><div class="enquiry-fields"><label>الاسم الكامل<input name="name" autocomplete="name" required minlength="3" placeholder="اسمك الكريم"><small id="enquiry-name-error" hidden>يرجى كتابة الاسم الكامل.</small></label><label>رقم الجوال<input name="phone" type="tel" inputmode="tel" autocomplete="tel" dir="ltr" required placeholder="05xxxxxxxx"><small id="enquiry-phone-error" hidden>يرجى إدخال رقم جوال سعودي صحيح.</small></label></div><label class="enquiry-message">ما الذي تتطلع إليه؟ <span>اختياري</span><textarea name="message" rows="3" placeholder="أخبرنا عن المساحات والتفاصيل التي تهمك."></textarea></label><p class="enquiry-note">إرسال تجريبي للتعرف على التجربة؛ يبقى توفر الأراضي كما هو في جميع المنصات.</p><button class="button yellow" type="submit">إرسال طلب التواصل <span aria-hidden="true">←</span></button><div class="enquiry-success" role="status" aria-live="polite" tabindex="-1" hidden><span class="success-seal" aria-hidden="true">✓</span><div><strong>تم إرسال طلبك — رسالة تجريبية.</strong><p>شكرًا لك. تم استلام طلبك التجريبي، وسيتم التواصل معك مباشرة.</p><small>هذا العرض لا يرسل بياناتك فعليًا ولا يحجز أي قطعة.</small></div></div></form></div>`;
  const form=host.querySelector('form'), success=host.querySelector('.enquiry-success');
  let previousContext='';
  function refresh(){
    const selection=getSelection(), context=getPlatform()+':'+selection.map(r=>r.id).join(',');
    host.querySelector('#enquiry-selection').innerHTML=selection.length?`<small>مواقعك المختارة</small><p>${selection.map(r=>`<bdi>${escape(r.id.replace(/([AB])$/,' $1'))}</bdi>`).join(' · ')}</p>`:'<small>يمكنك التعرف على التجربة قبل اختيار موقعك.</small>';
    if(context!==previousContext)success.hidden=true;
    previousContext=context;
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const valid=validateEnquiry(form.elements.name.value,form.elements.phone.value);
    for(const field of ['name','phone']){
      form.elements[field].setAttribute('aria-invalid',String(!valid[field]));
      form.elements[field].setAttribute('aria-describedby',`enquiry-${field}-error`);
      host.querySelector(`#enquiry-${field}-error`).hidden=valid[field];
    }
    if(!valid.name||!valid.phone){form.elements[!valid.name?'name':'phone'].focus();return;}
    success.hidden=false;success.focus({preventScroll:true});
    success.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest'});
    // Deliberately no fetch, localStorage, callback, inventory update, or hold.
  });
  refresh(); return {refresh};
}
