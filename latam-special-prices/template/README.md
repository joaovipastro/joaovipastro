# Template

- `fonts/licensed/` (git-ignored): GT Alpina, the official AmaWaterways headline font. Licensed from Grilli Type, so it's embedded into PDFs but never committed.
- `fonts/`: Inter (body, open source) and Cormorant Garamond (open-source fallback, used only if GT Alpina is missing).
- `assets/` (create when provided): official AmaWaterways logo and brand fonts. When they arrive, the "AmaWaterways" text wordmark on the cover is replaced with the logo file.
- The layout lives in `scripts/build.mjs`: A4 portrait, a navy cover band, one table per river region on a fixed column grid, terms and contact on the last page, and a page-number footer.

Build: `node scripts/build.mjs <YYYY-MM> <es|pt|en> [--screens]`. The output goes to `output/<YYYY-MM>/`.
`data/sample/` is test data. It renders with a red "SAMPLE" watermark and is never published.
