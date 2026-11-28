# AmaWaterways LATAM — Monthly Special-Price List

This repository is also João's public GitHub profile (`README.md` is the profile page, so leave it alone). The project lives in `latam-special-prices/`.

**Privacy:** the repository is public. Don't commit João's raw Excel files or anything internal (commissions, agency names, net rates). Only commit the clean, publishable sailing data and the finished assets. Raw uploads stay in `latam-special-prices/data/raw/`, which is git-ignored.

## The monthly run
Once a month João uploads the Excel with that month's special prices. Claude owns the project end to end and runs the whole sequence without asking for each step. Ask João only what an agent marks as "ask João".

| Step | Agent (`.claude/agents/`) | Output (`latam-special-prices/`) |
|---|---|---|
| 1 | `commercial-manager` | `data/YYYY-MM/sailings.json`, `commercial-brief.md` |
| 2 | `marketing-manager` | `data/YYYY-MM/copy.json` |
| 3a | `graphic-designer` | `output/YYYY-MM/*.pdf` (es, pt) |
| 3b | `social-media-manager` | `output/YYYY-MM/social/` |
| 3c | `email-marketing-expert` | `output/YYYY-MM/email/` |
| 4 | `commercial-manager` | numbers sign-off across everything in 3a–3c |

Steps 3a–3c run in parallel. If step 4 finds a mismatch, it goes back to the owner of that asset, and nothing is delivered until it's clean.

## Delivery
- Publish the PDF preview and the email as private Artifacts so João can check them on his phone or his MacBook. Send the PDF files themselves too.
- Commit to the session branch and push.
- Close with a short summary: how many sailings, the hero sailings and why, anything dropped by validation, and the open questions.

## Brand
Brand red `#B3503D` (sampled from the logo in João's published PDF; replace it with the official value when we get it), ink `#1C2B39`, warm paper `#F8F5F0`, muted `#6B7480`, hairlines `#E6E0D6`. Cormorant Garamond for display, Inter for text, both embedded from `latam-special-prices/template/fonts/`. If official AmaWaterways logo or font files are provided, they replace these. See `template/README.md`.

## Languages
The trade sheet is published in Spanish. Portuguese and English are available in the build (`es|pt|en`) when João asks for them.

## Reference
The format we replace is the one João publishes on Widen (for example "Tarifa-Especial-LATAM-2027.pdf", BCALAC-2027). It's a one-page Excel export for travel advisors: promo code, offer tiers, how to apply, terms, then the list of sailings. Our version keeps that content and order, and presents it properly.
