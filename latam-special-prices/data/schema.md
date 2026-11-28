# Data schema

## `data/YYYY-MM/sailings.json` (Commercial Manager)
```json
{
  "month": "2026-11",
  "updated": "2026-11-02",
  "updatedBy": "JM/JR",
  "currency": "USD",
  "offer": {
    "code": "BCALAC-2027",
    "category": "BCA",
    "tiers": [
      { "key": "ventana", "price": 2199 },
      { "key": "balcon_frances", "price": 2799 },
      { "key": "doble_balcon", "price": 3199 }
    ],
    "extras": { "year": 2027, "gratuities": 245, "taxes": 280 },
    "commission": "standard", "fit": true, "groups": false, "singleSupplementPct": 50
  },
  "sailings": [
    {
      "sourceRow": 1, "ship": "AmaVenita", "itinerary": "City Escapes: The Rhine",
      "embark": "Basel", "disembark": "Amsterdam",
      "departure": "2027-01-28", "return": "2027-02-04", "nights": 7, "sheetDays": 7,
      "notes": "",
      "prices": { "ventana": 2199, "balcon_frances": 2799, "doble_balcon": 3199 }
    }
  ]
}
```
The PDF sorts by departure date and groups by month.

## `data/YYYY-MM/copy.json` (Marketing Manager)
One block per language (`es`, plus `pt`/`en` on request) with: `title`, `subtitle`, `tierLabels`, `perPerson`, `extrasLine`, `howToApply`, `validity`, `facts` (label/value pairs), and `terms` (a list).

### `campaign` block (Marketing Manager → Social and Email)
```json
"campaign": {
  "heroSourceRows": [29, 63, 62, 54],
  "es": {
    "theme": "…", "keyMessage": "…",
    "social": { "opening": { "headline": "…", "line": "…" },
                "heroes": [ { "sourceRow": 29, "headline": "…", "line": "…" } ],
                "closing": { "line": "…" } },
    "captionAngle": "…",
    "email": { "subjectOptions": ["…"], "preheader": "…", "opening": "…", "closing": "…" }
  },
  "pt": { "…": "same keys" }
}
```
Social text must never contain João's name or contact, AmaWaterways contact, the promo code, commission or booking steps.
