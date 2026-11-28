# Template

- `fonts/licensed/` (git-ignored): GT Alpina, the official AmaWaterways headline font. Licensed from Grilli Type, so it's embedded into PDFs but never committed.
- `fonts/licensed/` also holds PP Neue Montreal (Pangram Pangram), the official body font. Licensed and git-ignored.
- `fonts/`: open-source fallbacks only, Cormorant Garamond and Hanken Grotesk. They're used only if the licensed fonts are missing, and the build warns when that happens.
- `assets/` (git-ignored): `logo.png` (official Vivace), `logo-ivory.png` (official Ivory) and `logo-silenzio.png` (official Silenzio). Ivory or Silenzio go on coloured backgrounds. The PDF puts the logo top left and bottom right on every page.
- The layout lives in `scripts/build.mjs`: an editorial rate card. A wordmark and rule at the top, then a headline with the rate list beside it, then the code, how to book and validity. The sailings table follows, with months hanging in the margin and merged dates. Terms come last. The target is 2 A4 pages.

Build: `node scripts/build.mjs <YYYY-MM> <es|pt|en>`. The output goes to `output/<YYYY-MM>/` (git-ignored).
