# AmaWaterways colour palette (official)

Source: "Colour Palette Overview" (`ama_brand_colors_2025 September`), supplied by João on 2026-11-28. **This is the only palette for AmaWaterways work. Don't invent colours, and don't create new accents outside it.**

> "Our colors help distinguish us in the category and consistency is essential. The primary palette leans into warmth, romance and flow — core elements of our brand."

## Primary palette
| Name | Pantone (Coated) | CMYK | RGB | HEX |
|---|---|---|---|---|
| **Vivace** (logo red) | 8901 | 22 80 80 11 | 179 79 61 | `#B34F3D` |
| **Ivory** | 9225 | 7 7 14 0 | 232 229 216 | `#E8E6D8` |
| **Allegretto** | 7530 | 36 41 49 4 | 164 142 126 | `#A48E7E` |
| **Bassoon** | Black 4 | 64 67 71 79 | 35 26 20 | `#231A11` ¹ |
| **Blue Danube** | 291 ² | 25 2 1 0 | 186 224 246 | `#BAE0F6` |
| **Baroque** | 7609 | 37 89 79 56 | 91 28 28 | `#5B1C1C` |
| **Brass** | 871 | 38 41 83 10 | 156 134 71 | `#9C8647` |
| **Nocturne** | Black 6 | 73 67 66 82 | 18 18 18 | `#121212` |
| **Silenzio** | — | 0 0 0 4 | 245 245 245 | `#F5F5F5` |

## Secondary palette (evokes the regions; Blue Danube and Baroque bridge both palettes)
| Name | Pantone (Coated) | CMYK | RGB | HEX |
|---|---|---|---|---|
| **Riverbed** | 5395 | 87 68 57 62 | 21 41 50 | `#1B2932` ¹ |
| **Timbre** | 5255 | 79 78 49 53 | 47 41 61 | `#2F293D` |
| **Sonata** | 7586 | 36 78 89 44 | 109 53 31 | `#6D351F` |
| **Celesta** | 2073 | 24 31 0 0 | 195 174 246 | `#C3AEF6` |
| **Aria** | 7410 | 0 31 49 4 | 245 170 125 | `#F5AA7E` |
| **Overture** | 1365 | 3 36 76 0 | 243 173 85 | `#F3AD55` |
| **Andante** | 627 | 73 59 69 66 | 37 45 39 | `#252D27` |
| **Dolce** | 1765 | 0 48 30 0 | 251 157 152 | `#FB9D98` |
| **Fermata** | 600 | 5 5 43 0 | 243 230 164 | `#F3E6A4` |
| **Capriccio** | 7486 | 24 0 46 0 | 198 243 164 | `#C6F3A4` |

¹ Inconsistent in the source sheet. Bassoon's RGB works out to `#231A14` and Riverbed's to `#152932`. We use the printed HEX until João confirms.
² Page 2 lists Blue Danube as Pantone 544, CMYK 24 9 0 4.

## How the LATAM rate sheet uses it
| Role | Colour |
|---|---|
| Accent: rules, promo code, month labels, tags | Vivace `#B34F3D` |
| Body text and headings | Bassoon `#231A11` |
| Secondary text | Bassoon at 70% (a tint of a brand colour, never a new grey) |
| Price cards, tag fill, zebra | Ivory `#E8E6D8` (cards), Silenzio `#F5F5F5` |
| Hairlines | Ivory `#E8E6D8` |
| Column labels | Allegretto `#A48E7E`, used only at small-caps label size |

# Typography (official)
- **Headline font: GT Alpina** (Grilli Type, by Reto Moser). João supplied it on 2026-11-28. The styles we have: Standard Regular, Standard Medium, Standard Regular Italic, Standard Light Italic, Condensed Regular.
- **Licensed font.** The files live in `latam-special-prices/template/fonts/licensed/`, which is git-ignored on purpose. Embedding them in PDFs is permitted (fsType 8). Never commit them, never put them in a public page or Artifact, and never send the font files anywhere.
- How the rate sheet uses it: Standard Regular for the headline, rate list, month names and itinerary names; Regular Italic for labels and the kicker. Medium is for emphasis only.
- **Body font: PP Neue Montreal** (Pangram Pangram). João supplied it on 2026-11-28 for all other text in every AmaWaterways document: Regular, Bold, Italic, Bold Italic. It's licensed, so the same rules as GT Alpina apply: the files sit in `template/fonts/licensed/`, embedding in PDFs is permitted (fsType 0), and they're never committed, published or shared. Use the natural figures, not tabular ones, which open gaps around the 1s.
- Fresh session or new computer: the font files must be uploaded again (or the project moved to a private repository). Until then the build falls back to Cormorant Garamond and Hanken Grotesk and prints warnings. That output is not brand-final.

# Logo (official)
- **Combination logo, horizontal, Vivace** (`AMA_COMBOHORIZONTAL_VIVACE.png`, 2048×272, transparent). João supplied it on 2026-11-28. Saved as `latam-special-prices/template/assets/logo.png`, git-ignored like the fonts.
- **Rate sheet PDF:** top left in the header, and small at the bottom right of every page (João's placement).
- **Official versions** (all horizontal combination, 2048×272, transparent): Vivace (`logo.png`), **Ivory** (`logo-ivory.png`) and **Silenzio** (`logo-silenzio.png`). João supplied all three on 2026-11-28. João's rule: Ivory or Silenzio logos may be used on any coloured background.
- **Social:** Vivace on light Ivory cards. On dark grounds (Riverbed, Baroque) the build uses the official Ivory logo, which matches the Ivory headlines. Silenzio is the alternative when a design calls for a cooler white.
- **Email:** still a typed wordmark. Email clients need the logo hosted at a public URL; once there is one, the email uses it.
