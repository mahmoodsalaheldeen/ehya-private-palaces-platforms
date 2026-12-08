# القصور الخاصة — المنصات المستقلة

مستودع مستقل تمامًا عن مستودع المنصة الموحدة ونطاق marina-palace.ehya.sa.

| المنصة | رابط العرض والمشاركة | صفحة المنصة |
| --- | --- | --- |
| مستشارو المبيعات | https://mahmoodsalaheldeen.github.io/ehya-private-palaces-platforms/sales/ | [dist/sales/index.html](dist/sales/index.html) |
| الموقع العام | https://mahmoodsalaheldeen.github.io/ehya-private-palaces-platforms/public/ | [dist/public/index.html](dist/public/index.html) |
| جامعة الملك فهد للبترول والمعادن | https://mahmoodsalaheldeen.github.io/ehya-private-palaces-platforms/kfupm/ | [dist/kfupm/index.html](dist/kfupm/index.html) |
| جامعة الإمام عبدالرحمن بن فيصل | https://mahmoodsalaheldeen.github.io/ehya-private-palaces-platforms/iau/ | [dist/iau/index.html](dist/iau/index.html) |

كل منصة ثابتة على هويتها وخياراتها المحفوظة، دون تبديل بين المنصات من داخلها. الصور والخطوط والخرائط والمخططات ودليل المواصفات محفوظة داخل المستودع؛ لا تعتمد على النطاق الموحد.

## التعديل والفحص والنشر

المصدر في `src/`، والحزمة المنشورة في `dist/`. يلزم Python 3.10+ وNode.js 22+.

```sh
python scripts/build-pages.py
node tests.mjs
```

ينشر مسار GitHub Actions الحزمة الموجودة في `dist/` فقط، بعد فحصها. أسماء الموارد مبنية على SHA-256، ويُحافظ المولد على المسار `/ehya-private-palaces-platforms/` اللازم لمواقع مشاريع GitHub Pages.

نموذج التواصل تجريبي: يعرض رسالة فقط ولا يحجز أراضي أو يرسل بيانات. مصادر الصور محفوظة في `src/assets/photography-v3/catalog.json`. الملف المرجعي للمواصفات محفوظ ببايتاته الأصلية.
