# Independent platform repository

- This repository is separate from creotn/ehya-marina-palace. Never push these routes or settings to that repository.
- Keep sales, public, kfupm and iau pinned to their own platform and storage key; do not reintroduce an in-platform switcher.
- Editable files live in src/. Rebuild with python scripts/build-pages.py and run node tests.mjs before publishing.
- GitHub Pages deploys dist/ through .github/workflows/pages.yml. Preserve the project URL prefix and fingerprinted resources.
- Never commit credentials, runtime metadata or personal enquiry data. The enquiry form remains a browser-only demo.
