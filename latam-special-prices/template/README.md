# Template

- `fonts/`: Cormorant Garamond (display) and Inter (text), embedded into every PDF so the output never depends on installed fonts. Both are open-source Google Fonts.
- `assets/` (create when provided): official AmaWaterways logo and brand fonts. When they arrive, the "AmaWaterways" text wordmark on the cover is replaced with the logo file.
- The layout lives in `scripts/build.mjs`: A4 portrait, a navy cover band, one table per river region on a fixed column grid, terms and contact on the last page, and a page-number footer.

Build: `node scripts/build.mjs <YYYY-MM> <es|pt|en> [--screens]`. The output goes to `output/<YYYY-MM>/`.
`data/sample/` is test data. It renders with a red "SAMPLE" watermark and is never published.
