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
| 3d | `sales-engagement-manager` | `output/YYYY-MM/deck/` → partner deck artifact (PowerPoint download) |
| 4 | `commercial-manager` | numbers sign-off across everything in 3a–3d |

Steps 3a–3d run in parallel. If step 4 finds a mismatch, it goes back to the owner of that asset, and nothing is delivered until it's clean.

## The promo code rule
The promo code (e.g. BCALAC-2027) and other trade jargon such as "BCA" appear **only in the PDF rate sheet**. Never in emails, social images or captions, in any language. João's rule, 28 Nov 2026.

## Delivery
- Publish the PDF preview and the email as private Artifacts so João can check them on his phone or his MacBook. Send the PDF files themselves too.
- Commit to the session branch and push.
- Close with a short summary: how many sailings, the hero sailings and why, anything dropped by validation, and the open questions.

## Brand
**Official AmaWaterways palette only: `brand/amawaterways-brand.md`** (Vivace `#B34F3D`, Ivory `#E8E6D8`, Bassoon `#231A11`, Allegretto `#A48E7E`, Silenzio `#F5F5F5`, plus the rest of the primary and secondary palettes). Never invent colours outside it. Headlines are set in **GT Alpina** (official, licensed: kept in git-ignored `template/fonts/licensed/`, never committed or published). All other text is set in **PP Neue Montreal** (official, licensed from Pangram Pangram; same rules as GT Alpina). Design principles are in `.claude/agents/graphic-designer.md`. If the build prints the GT Alpina warning, ask João to upload the fonts again before delivering anything.

## Languages
The trade sheet is published in Spanish. Portuguese and English are available in the build (`es|pt|en`) when João asks for them.

## Reference
The format we replace is the one João publishes on Widen (for example "Tarifa-Especial-LATAM-2027.pdf", BCALAC-2027). It's a one-page Excel export for travel advisors: promo code, offer tiers, how to apply, terms, then the list of sailings. Our version keeps that content and order, and presents it properly.
