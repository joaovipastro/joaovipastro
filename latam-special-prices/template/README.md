# Template

- `fonts/licensed/` (git-ignored): GT Alpina, the official AmaWaterways headline font. Licensed from Grilli Type, so it's embedded into PDFs but never committed.
- `fonts/`: Hanken Grotesk (body, open source) and Cormorant Garamond (open-source fallback, used only if GT Alpina is missing).
- `assets/` (create when provided): official AmaWaterways logo and brand fonts. When they arrive, the "AmaWaterways" text wordmark on the cover is replaced with the logo file.
- The layout lives in `scripts/build.mjs`: an editorial rate card. A wordmark and rule at the top, then a headline with the rate list beside it, then the code, how to book and validity. The sailings table follows, with months hanging in the margin and merged dates. Terms come last. The target is 2 A4 pages.

Build: `node scripts/build.mjs <YYYY-MM> <es|pt|en>`. The output goes to `output/<YYYY-MM>/` (git-ignored).
