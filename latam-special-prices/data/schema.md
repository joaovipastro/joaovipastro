# Data schema

## `data/YYYY-MM/sailings.json` (Commercial Manager)
```json
{
  "month": "2026-12",
  "validUntil": "2026-12-31",
  "currency": "USD",
  "priceBasis": "per person, double occupancy, cruise only",
  "showBrochurePrice": true,
  "sailings": [
    {
      "sourceRow": 5,
      "region": "Danube",
      "itinerary": "Enchanting Danube",
      "ship": "AmaMagna",
      "embark": "Vilshofen",
      "disembark": "Budapest",
      "departure": "2027-04-12",
      "nights": 7,
      "category": "Category A",
      "brochure": 5299,
      "special": 3999,
      "notes": ""
    }
  ]
}
```
- `region` groups the PDF. Use English keys (Danube, Rhine, Seine, Douro, Mekong, Nile…). The template translates them.
- Prices are whole numbers in `currency`. `brochure` may be `null` when only the special price is published.
- Sort order in the PDF: region (in the order regions first appear in the file), then departure date.

## `data/YYYY-MM/copy.json` (Marketing Manager)
```json
{
  "es": {
    "title": "Tarifas Especiales",
    "subtitle": "Diciembre 2026 · Latinoamérica",
    "intro": "…",
    "terms": "…",
    "contactName": "João Miranda",
    "contactLine": "…"
  },
  "pt": { "…": "same keys" },
  "campaign": { "theme": "…", "keyMessage": "…", "heroSourceRows": [5, 12, 18] }
}
```
