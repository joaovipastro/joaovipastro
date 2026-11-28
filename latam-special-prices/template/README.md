# Template

- `fonts/licensed/` (git-ignored): GT Alpina, the official AmaWaterways headline font. Licensed from Grilli Type, so it's embedded into PDFs but never committed.
- `fonts/`: Inter (body, open source) and Cormorant Garamond (open-source fallback, used only if GT Alpina is missing).
- `assets/` (create when provided): official AmaWaterways logo and brand fonts. When they arrive, the "AmaWaterways" text wordmark on the cover is replaced with the logo file.
- The layout lives in `scripts/build.mjs`: A4 portrait. A header with the logo and title, then the tier price cards, then a strip with the promo code, how to apply, validity and update date. One continuous sailings table follows, divided by month, with Semana Santa (and other notes) tagged. Terms come last, and a page-number footer runs on every page. The target is 2 pages.

Build: `node scripts/build.mjs <YYYY-MM> <es|pt|en>`. The output goes to `output/<YYYY-MM>/` (git-ignored).
