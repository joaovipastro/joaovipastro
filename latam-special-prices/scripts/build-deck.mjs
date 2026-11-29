// Builds the partner presentation (Slides artifact files) from the month's data.
// Usage: node scripts/build-deck.mjs <YYYY-MM> [es|pt|en]   (default es)
// Writes output/<YYYY-MM>/deck/<lang>/project/{deck.json,deck.css,slides/*.html}; publish that folder
// to that language's deck artifact (deckUrls in template/deck-assets.json; see
// .claude/agents/sales-engagement-manager.md).
// Text: fixed deck wording in template/deck-strings.json; the month's offer copy (tier labels,
// headline, kicker, facts, terms, validity, notice) in data/<YYYY-MM>/copy.json under <lang>.
// Maps: Natural Earth borders (world-atlas) and rivers (sane-topojson), routes traced
// through river waypoints. Colours only from brand/amawaterways-brand.md. No promo code.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoMercator, geoPath } from 'd3-geo';
import { feature, mesh } from 'topojson-client';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const month = process.argv[2];
const lang = process.argv[3] || 'es';
if (!month) { console.error('Usage: node scripts/build-deck.mjs <YYYY-MM> [es|pt|en]'); process.exit(1); }
const data = JSON.parse(readFileSync(join(ROOT, 'data', month, 'sailings.json'), 'utf8'));
const copy = JSON.parse(readFileSync(join(ROOT, 'data', month, 'copy.json'), 'utf8'));
const DECKS = JSON.parse(readFileSync(join(ROOT, 'template', 'deck-assets.json'), 'utf8'));
const STRINGS = JSON.parse(readFileSync(join(ROOT, 'template', 'deck-strings.json'), 'utf8'));
const T = STRINGS[lang];
const es = copy[lang];
if (!T) { console.error(`No deck strings for "${lang}" in template/deck-strings.json`); process.exit(1); }
// Each language is its own deck artifact, with its own uploaded logos and fonts (/_blob urls are per artifact).
const deckCfg = DECKS[lang];
if (!deckCfg) { console.error(`No "${lang}" deck in template/deck-assets.json: create the deck, upload logos and fonts, add their urls`); process.exit(1); }
const COPY_KEYS = ['tierLabels', 'kicker', 'headline', 'facts', 'terms', 'validity'];
const missingCopy = !es ? COPY_KEYS : COPY_KEYS.filter((k) => es[k] == null);
if (missingCopy.length) { console.error(`copy.json needs "${lang}" with: ${missingCopy.join(', ')}`); process.exit(1); }
// "{key}" placeholders → values
const f = (tpl, v = {}) => tpl.replace(/\{(\w+)\}/g, (_, k) => (k in v ? v[k] : `{${k}}`));
const plural = (n, pair) => `${n} ${n === 1 ? pair[0] : pair[1]}`;
const { offer, sailings } = data;
if (JSON.stringify({ es: copy.campaign?.es, sailings }).includes(offer.code)) { /* code never rendered below */ }

// ---------- palette (official) ----------
const C = { vivace: '#B34F3D', ivory: '#E8E6D8', allegretto: '#A48E7E', bassoon: '#231A11', danube: '#BAE0F6',
  baroque: '#5B1C1C', riverbed: '#1B2932', silenzio: '#F5F5F5' };

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MON = T.monthsShort;
const MONTHS = T.months;
const ymd = (iso) => iso.split('-').map(Number);
const dm = (iso) => { const [, m, d] = ymd(iso); return `${d} ${MON[m - 1]}`; };
const range = (a, b) => `${dm(a)} – ${dm(b)}`;
const money = (v) => `${T.money.prefix}${v.toLocaleString(T.money.locale)}`;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const sorted = [...sailings].sort((a, b) => a.departure.localeCompare(b.departure) || a.ship.localeCompare(b.ship));
const N = sailings.length;
const nights = [...new Set(sailings.map((s) => s.nights))];
const first = ymd(sorted[0].departure), last = ymd(sorted.at(-1).departure);
const span = f(T.span, { from: MONTHS[first[1] - 1], to: MONTHS[last[1] - 1], year: last[0] });
const ex = offer.extras;

// ---------- geography ----------
const W = {
  Nuremberg:[11.08,49.45], Regensburg:[12.10,49.02], Deggendorf:[12.96,48.84], Vilshofen:[13.18,48.63], Passau:[13.46,48.57],
  Linz:[14.29,48.31], Melk:[15.33,48.23], Durnstein:[15.52,48.39], Vienna:[16.37,48.21], Bratislava:[17.11,48.15],
  Esztergom:[18.74,47.79], Budapest:[19.04,47.50], Mohacs:[18.68,45.99], Vukovar:[19.00,45.35], NoviSad:[19.84,45.25],
  Belgrade:[20.46,44.82], IronGates:[22.53,44.67], Vidin:[22.88,43.99], Giurgiu:[25.97,43.90],
  Basel:[7.59,47.56], Breisach:[7.58,48.03], Strasbourg:[7.75,48.58], Speyer:[8.43,49.32], Mannheim:[8.47,49.49],
  Mainz:[8.27,50.00], Rudesheim:[7.93,49.98], Koblenz:[7.59,50.36], Cologne:[6.96,50.94], Dusseldorf:[6.77,51.23],
  Nijmegen:[5.85,51.84], Arnhem:[5.90,51.98], Amsterdam:[4.90,52.37], Rotterdam:[4.48,51.92], Antwerp:[4.40,51.22], Ghent:[3.72,51.05],
  Frankfurt:[8.68,50.11], Wertheim:[9.52,49.76], Wurzburg:[9.93,49.79], Bamberg:[10.89,49.89],
  Cochem:[7.17,50.15], Bernkastel:[7.07,49.92], Trier:[6.64,49.75], Remich:[6.37,49.54], Luxembourg:[6.13,49.61],
  Paris:[2.35,48.86], Vernon:[1.48,49.09], LesAndelys:[1.41,49.25], Rouen:[1.10,49.44], Caudebec:[0.73,49.53], LeHavre:[0.11,49.49],
  Arles:[4.63,43.68], Avignon:[4.81,43.95], Viviers:[4.69,44.48], Tournon:[4.83,45.07], Vienne:[4.87,45.52], Lyon:[4.84,45.76],
  Macon:[4.83,46.31], Chalon:[4.85,46.78], SJdL:[5.26,47.10],
  Bordeaux:[-0.58,44.84], Cadillac:[-0.32,44.64], Libourne:[-0.24,44.92], Bourg:[-0.56,45.04], Blaye:[-0.66,45.13], Pauillac:[-0.75,45.20],
  Porto:[-8.61,41.15], Regua:[-7.79,41.16], Pinhao:[-7.55,41.19], VegaTerron:[-6.93,41.03],
};
const NAME = T.places;
const PORT = { 'Basel':'Basel','Amsterdam':'Amsterdam','Budapest':'Budapest','Vilshofen':'Vilshofen','Nuremberg':'Nuremberg',
  'Giurgiu':'Giurgiu','Luxembourg':'Luxembourg','Paris':'Paris','Le Havre':'LeHavre','Arles':'Arles','Lyon':'Lyon',
  'Saint-Jean-de-Losne':'SJdL','Bordeaux':'Bordeaux','Porto':'Porto','Vega Terron':'VegaTerron' };
const portName = (p) => NAME[PORT[p]] || p;

const REGIONS = [
  { key:'danube', itins:['Best of the Danube','City Escapes: The Danube','Romantic Danube','Romantic Danube Wine Cruise','Melodies of the Danube','Melodies of the Danube Loyalty Cruise','Legendary Danube','Gems of Southeast Europe'],
    routes:[['Nuremberg','Regensburg','Deggendorf','Vilshofen','Passau','Linz','Melk','Durnstein','Vienna','Bratislava','Esztergom','Budapest'],['Budapest','Mohacs','Vukovar','NoviSad','Belgrade','IronGates','Vidin','Giurgiu']],
    labels:['Nuremberg','Vilshofen','Vienna','Budapest','Belgrade','Giurgiu<'], minSpan:[6,4] },
  { key:'rhine', itins:['City Escapes: The Rhine','City Escapes: Dutch & Belgian Waterways','Captivating Rhine','Enchanting Rhine','Swiss Alps & Rhine Castles','Rhine Castles & Swiss Alps'],
    routes:[['Basel','Breisach','Strasbourg','Speyer','Mannheim','Mainz','Rudesheim','Koblenz','Cologne','Dusseldorf','Nijmegen','Arnhem','Amsterdam'],['Amsterdam','Rotterdam','Antwerp','Ghent']],
    labels:['Basel','Strasbourg','Mainz<','Koblenz','Cologne','Amsterdam','Antwerp<'], minSpan:[5,5] },
  { key:'mainmoselle', itins:['Medieval Treasures','Medieval Treasures Wine Cruise',"Europe's Rivers & Castles Wine Cruise"],
    routes:[['Basel','Breisach','Strasbourg','Speyer','Mannheim','Mainz'],['Mainz','Frankfurt','Wertheim','Wurzburg','Bamberg','Nuremberg'],['Mainz','Rudesheim','Koblenz'],['Koblenz','Cochem','Bernkastel','Trier','Remich','Luxembourg']],
    labels:['Basel','Mainz<','Wurzburg','Nuremberg','Koblenz<','Luxembourg<'], minSpan:[5,3.5] },
  { key:'seine', itins:['City Escapes: The Seine','Paris & Normandy','Impressions of the Seine & Paris'],
    routes:[['Paris','Vernon','LesAndelys','Rouen','Caudebec','LeHavre']],
    labels:['Paris','Vernon','Rouen','LeHavre'], minSpan:[3.2,1.6] },
  { key:'rhone', itins:['Colors of Provence','Flavors of Burgundy Wine Cruise','Essence of Burgundy & Provence'],
    routes:[['Arles','Avignon','Viviers','Tournon','Vienne','Lyon','Macon','Chalon','SJdL']],
    labels:['Arles','Avignon','Lyon','SJdL'], minSpan:[3,3.8] },
  { key:'bordeaux', itins:['Taste of Bordeaux'],
    routes:[['Pauillac','Blaye','Bourg','Bordeaux','Cadillac'],['Bordeaux','Libourne']],
    labels:['Bordeaux<','Pauillac','Blaye','Libourne','Cadillac'], minSpan:[1.6,1.0] },
  { key:'douro', itins:['Flavors of Portugal & Spain'],
    routes:[['VegaTerron','Pinhao','Regua','Porto']],
    labels:['Porto','Pinhao','VegaTerron'], minSpan:[2.6,1.3] },
];
REGIONS.forEach((r) => Object.assign(r, T.regions[r.key]));
const regionOf = Object.fromEntries(REGIONS.flatMap((r) => r.itins.map((i) => [i, r.key])));
const unmapped = sailings.filter((s) => !regionOf[s.itinerary]);
if (unmapped.length) { console.error('Unmapped itineraries (add them to REGIONS):', [...new Set(unmapped.map((s) => s.itinerary))]); process.exit(1); }
REGIONS.forEach((r) => { r.rows = sorted.filter((s) => regionOf[s.itinerary] === r.key); });
const regions = REGIONS.filter((r) => r.rows.length);

// ---------- maps ----------
const world = JSON.parse(readFileSync(join(ROOT, 'node_modules/world-atlas/countries-50m.json'), 'utf8'));
const eu = JSON.parse(readFileSync(join(ROOT, 'node_modules/sane-topojson/dist/europe_50m.json'), 'utf8'));
const world110 = JSON.parse(readFileSync(join(ROOT, 'node_modules/world-atlas/countries-110m.json'), 'utf8'));
const eu110 = JSON.parse(readFileSync(join(ROOT, 'node_modules/sane-topojson/dist/europe_110m.json'), 'utf8'));
const GEO = {
  fine: { land: feature(world, world.objects.countries), borders: mesh(world, world.objects.countries, (a, b) => a !== b), rivers: feature(eu, eu.objects.rivers), lakes: feature(eu, eu.objects.lakes) },
  coarse: { land: feature(world110, world110.objects.countries), borders: mesh(world110, world110.objects.countries, (a, b) => a !== b), rivers: feature(eu, eu.objects.rivers), lakes: feature(eu110, eu110.objects.lakes) },
};

function map({ w, h, routes, labels, minSpan, pad = 70, labelSize = 26, tags = [], detail = 'fine', digits = 1 }) {
  const { land, borders, rivers, lakes } = GEO[detail];
  const side = Object.fromEntries(labels.map((l) => [l.replace('<', ''), l.endsWith('<') ? 'left' : 'right']));
  labels = labels.map((l) => l.replace('<', ''));
  const pts = routes.flat().map((k) => W[k]);
  let [x0, y0, x1, y1] = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (x1 - x0 < minSpan[0]) { x0 = cx - minSpan[0] / 2; x1 = cx + minSpan[0] / 2; }
  if (y1 - y0 < minSpan[1]) { y0 = cy - minSpan[1] / 2; y1 = cy + minSpan[1] / 2; }
  const box = { type: 'MultiPoint', coordinates: [[x0, y0], [x1, y1]] };
  const proj = geoMercator().fitExtent([[pad, pad], [w - pad, h - pad]], box).clipExtent([[0, 0], [w, h]]);
  const path = geoPath(proj).digits(digits);
  const line = (ks) => path({ type: 'LineString', coordinates: ks.map((k) => W[k]) });
  const dot = (k, r, fill, stroke) => { const [x, y] = proj(W[k]); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="3"` : ''}/>`; };
  const svg = `<svg aria-label="${esc(T.mapAria)}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" style="position:absolute;left:0;top:0;width:${w}px;height:${h}px">`
    + `<rect width="${w}" height="${h}" fill="${C.silenzio}"/>`
    + `<path d="${path(land)}" fill="${C.ivory}"/>`
    + `<path d="${path(borders)}" fill="none" stroke="${C.allegretto}" stroke-width="1.2" stroke-opacity="0.55"/>`
    + `<path d="${path(lakes)}" fill="${C.danube}"/>`
    + `<path d="${path(rivers)}" fill="none" stroke="${C.danube}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
    + routes.map((r) => `<path d="${line(r)}" fill="none" stroke="${C.vivace}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join('')
    + labels.map((k) => dot(k, 9, C.silenzio, C.vivace)).join('')
    + `</svg>`;
  const lab = [...labels.map((k) => ({ k, text: NAME[k] || k, size: labelSize })), ...tags].map(({ k, text, size, bold }) => {
    const [x, y] = proj(W[k]); const lw = 300; const right = (side[k] === 'left' && x - 18 - lw >= 4) || x > w - 300;
    const left = right ? x - 18 - lw : x + 18;
    return `<p class="mlab${bold ? ' mlab-b' : ''}" style="left:${Math.round(Math.max(4, Math.min(w - lw - 4, left)))}px;top:${Math.round(y - size * 0.68)}px;width:${lw}px;font-size:${size}px;${right ? 'text-align:right;' : ''}">${esc(text)}</p>`;
  }).join('');
  if (Buffer.byteLength(svg) > 52000) console.warn(`WARNING: map svg ${Buffer.byteLength(svg)} bytes (> 52 KB)`);
  return `<div class="map" style="width:${w}px;height:${h}px">${svg}${lab}</div>`;
}

// ---------- slide parts ----------
const LOGO = deckCfg.logo, LOGO_IV = deckCfg.logoIvory;
// João, 28 Nov 2026: the AmaWaterways logo sits top left on every slide (cover and closing carry the large version).
const footer = () => `<div class="foot"><p class="foot-t">${esc(f(T.footer, { span: cap(span) }))}</p></div>`;
const section = (id, cls, inner, notes) => {
  const dark = /riverbed|baroque/.test(cls);
  const logo = /\bcover\b/.test(cls) ? '' : `<img class="top-logo" src="${dark ? LOGO_IV : LOGO}" alt="AmaWaterways">`;
  return `<section id="${id}" class="${cls}">\n${logo}${inner}\n${notes ? `<aside>${esc(notes)}</aside>\n` : ''}</section>\n`;
};
// João, 28 Nov 2026: every itinerary slide ends with the three promo prices on one line, conditions just below.
const priceBand = () => `<div class="pband"><p class="pline">${offer.tiers.map((t) => `<span class="pt"><span class="pn">${esc(es.tierLabels[t.key])}</span> <span class="pp">${money(t.price)}</span></span>`).join('<span class="psep">·</span>')}<span class="pper">${esc(es.perPerson)}</span></p><p class="pcond">${esc(es.extrasLine)}</p></div>`;
const rateList = (dark) => `<div class="rates${dark ? ' dark' : ''}">${offer.tiers.map((t) => `<div class="rate"><p class="rname">${esc(es.tierLabels[t.key])}</p><div class="leader"></div><p class="rprice">${money(t.price)}</p></div>`).join('')}</div>`;
const basis = f(T.basis, { taxes: money(ex.taxes), gratuities: money(ex.gratuities), year: ex.year });
// Sailing notes come from the Spanish rate sheet; T.notes translates them (e.g. Semana Santa → Holy Week).
const note = (n) => (T.notes || {})[n] || n;
const ships = (rows) => [...new Set(rows.map((s) => s.ship))].sort().join(', ');
const table = (rows, dark) => `<table class="dep${dark ? ' dark' : ''}"><tr><th style="width:21%">${esc(T.table.dates)}</th><th style="width:15%">${esc(T.table.ship)}</th><th style="width:36%">${esc(T.table.itinerary)}</th><th style="width:28%">${esc(T.table.route)}</th></tr>${rows.map((s) => `<tr><td>${range(s.departure, s.return)}</td><td>${esc(s.ship)}</td><td>${esc(s.itinerary)}${s.notes ? ` · ${esc(note(s.notes))}` : ''}</td><td>${esc(portName(s.embark))} – ${esc(portName(s.disembark))}</td></tr>`).join('')}</table>`;
const chunk = (arr, n) => { const k = Math.ceil(arr.length / n); const per = Math.ceil(arr.length / k); return Array.from({ length: k }, (_, i) => arr.slice(i * per, (i + 1) * per)); };

const slides = [];
const add = (id, html) => slides.push({ id, html });

// 1. Cover
add('cover', section('cover', 'slide riverbed cover', `<img class="cover-logo" src="${LOGO_IV}" alt="AmaWaterways">
<div class="cover-body"><p class="eyebrow">${esc(f(T.cover.eyebrow, { n: N }))}</p>
<h1 class="cover-h">${f(T.cover.headline, { year: last[0] })}</h1>
<p class="lead light">${esc(f(T.cover.lead, { onboard: nights.length === 1 && nights[0] === 7 ? T.sevenNightsOnboard : T.riverCruises, span }))}</p></div>`,
T.cover.notes));

// 2. The offer
add('offer', section('offer', 'slide ivory', `<div class="two">
<div class="col"><p class="eyebrow">${esc(es.kicker)}</p><h2>${esc(es.headline)}</h2><p class="body">${esc(f(T.offer.body, { n: N, length: nights.length === 1 ? f(T.nights, { n: nights[0] }) : T.variousLengths, span }))}</p></div>
<div class="col"><p class="label">${esc(T.offer.ratesLabel)}</p>${rateList(false)}<p class="small">${esc(f(T.offer.small, { taxes: money(ex.taxes), gratuities: money(ex.gratuities), year: ex.year }))}</p></div>
</div>${footer(false)}`, T.offer.notes));

// 3. Overview map
const ovRoutes = regions.flatMap((r) => r.routes);
const TAG_AT = { danube: 'Budapest', rhine: 'Cologne', mainmoselle: 'Bamberg', seine: 'Rouen', rhone: 'Avignon', bordeaux: 'Bordeaux', douro: 'Pinhao' };
const ovTags = regions.map((r) => ({ k: TAG_AT[r.key], text: r.tag, size: 30, bold: true }));
add('map', section('map', 'slide ivory', `<div class="two map-two">
<div class="col narrow"><p class="eyebrow">${esc(T.map.eyebrow)}</p><h2>${esc(T.map.headline)}</h2>
<div class="reglist">${regions.map((r) => `<div class="reg"><p class="reg-n">${r.rows.length}</p><p class="reg-t">${esc(r.title)}</p></div>`).join('')}</div></div>
${map({ w: 1040, h: 792, routes: ovRoutes, labels: [], minSpan: [10, 8], pad: 40, tags: ovTags, detail: 'coarse', digits: 0 })}
</div>`, T.map.notes));

// 4. Calendar
const byMonth = {}; sorted.forEach((s) => { const k = s.departure.slice(0, 7); (byMonth[k] ||= { n: 0, ss: 0 }); byMonth[k].n++; if (s.notes) byMonth[k].ss++; });
const maxN = Math.max(...Object.values(byMonth).map((v) => v.n));
const ssRows = sorted.filter((s) => new RegExp(T.semanaSantaPattern, 'i').test(s.notes));
add('calendar', section('calendar', 'slide ivory', `<p class="eyebrow">${esc(T.calendar.eyebrow)}</p><h2>${esc(f(T.calendar.headline, { from: MONTHS[first[1] - 1], to: MONTHS[last[1] - 1] }))}</h2>
<div class="bars">${Object.entries(byMonth).map(([k, v]) => { const m = +k.slice(5); const H = 400; const h = Math.max(10, Math.round(v.n / maxN * H)); const hs = Math.round(v.ss / maxN * H);
  return `<div class="bar"><p class="bar-n">${v.n}</p><div class="bar-col" style="height:${h}px">${hs ? `<div class="bar-ss" style="height:${hs}px"></div>` : ''}</div><p class="bar-m">${cap(MONTHS[m - 1])}</p></div>`; }).join('')}</div>
${ssRows.length ? `<p class="small legend"><span class="vv">■</span> ${esc(f(T.calendar.legend, { n: ssRows.length }))}</p>` : ''}${footer(false)}`, ''));

// 5. Regions: an opener per region, then one slide per itinerary with its route map
// Route maps are João's files: template/route-maps.json maps an itinerary name to an uploaded /_blob/… url.
// route-maps.json holds the Spanish deck's urls; another language's deck maps them to its own copies via deck-assets.json mapBlobs.
// Until a map is set, the slide carries an empty, sized image frame (alt text names the itinerary).
const ROUTE_MAPS = JSON.parse(readFileSync(join(ROOT, 'template', 'route-maps.json'), 'utf8'));
const slug = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 56);
const missingMaps = [];
for (const r of regions) {
  const its = [...new Set(r.rows.map((s) => s.itinerary))]
    .sort((a, b) => r.rows.find((s) => s.itinerary === a).departure.localeCompare(r.rows.find((s) => s.itinerary === b).departure));
  const itRows = its.map((it) => ({ it, rows: r.rows.filter((s) => s.itinerary === it) }));
  add(`r-${r.key}`, section(`r-${r.key}`, 'slide riverbed opener', `<p class="eyebrow">${plural(r.rows.length, T.sailing)} · ${plural(its.length, T.itinerary)}</p>
<h2 class="op-h">${esc(r.title)}</h2><p class="body light op-lead">${esc(r.lead)}</p>
<div class="op-list${itRows.length > 4 ? ' cols' : ''}">${itRows.map(({ it, rows }) => `<div class="op-it"><p class="op-n">${rows.length}</p><p class="op-t">${esc(it)}</p></div>`).join('')}</div>${footer(true)}`,
    f(T.regionsNotes, { ships: ships(r.rows) })));
  for (const { it, rows } of itRows) {
    const id = `i-${slug(it)}`;
    const dirs = [...new Set(rows.map((s) => `${portName(s.embark)} – ${portName(s.disembark)}`))];
    const src = ROUTE_MAPS[it] && ((deckCfg.mapBlobs || {})[ROUTE_MAPS[it]] || ROUTE_MAPS[it]);
    if (!src) missingMaps.push(it);
    const mapEl = src
      ? `<img class="route-map" src="${src}" alt="${esc(f(T.routeMapAlt, { name: it }))}">`
      : `<img class="route-map" alt="${esc(f(T.routeMapPendingAlt, { name: it }))}">`;
    add(id, section(id, 'slide ivory route', `<div class="rt">${mapEl}
<div class="rt-col"><p class="eyebrow">${esc(r.title)} · ${plural(rows.length, T.sailing)}</p>
<h2 class="rt-h">${esc(it)}</h2>
<p class="rt-route">${dirs.map(esc).join('<br>')}</p>
<p class="rt-ships">${nights.length === 1 ? `${f(T.nights, { n: nights[0] })} · ` : ''}${esc(ships(rows))}</p>
<div class="dlist${rows.length > 7 ? ' two-c' : ''}">${rows.map((s) => `<div class="drow"><p class="dd">${range(s.departure, s.return)}</p><p class="ds">${esc(s.ship)}${dirs.length > 1 ? ` · ${esc(portName(s.embark))} – ${esc(portName(s.disembark))}` : ''}${s.notes ? ` · <i>${esc(note(s.notes))}</i>` : ''}</p></div>`).join('')}</div>
</div></div>${priceBand()}${footer(false)}`, ''));
  }
}

// 6. Semana Santa
if (ssRows.length) add('semana-santa', section('semana-santa', 'slide baroque', `<p class="eyebrow light">${esc(f(T.semanaSanta.eyebrow, { year: last[0] }))}</p><h2 class="light">${esc(f(T.semanaSanta.headline, { n: ssRows.length }))}</h2><div class="sslist">${Object.values(ssRows.reduce((g, s) => { const k = s.departure + s.return; (g[k] = g[k] || []).push(s); return g; }, {})).map((g) => `<div class="ss-g"><p class="ss-d">${range(g[0].departure, g[0].return)}</p><div class="ss-its">${g.map((s) => `<p class="ss-i">${esc(s.itinerary)}<span class="ss-s">${esc(s.ship)} · ${esc(portName(s.embark))} – ${esc(portName(s.disembark))}</span></p>`).join('')}</div></div>`).join('')}</div>${footer(true)}`,
  T.semanaSanta.notes));

// 7. Mid-year holidays (July)
const jul = sorted.filter((s) => ymd(s.departure)[1] === 7);
if (jul.length) {
  const jr = {}; jul.forEach((s) => { const t = REGIONS.find((r) => r.key === regionOf[s.itinerary]).title; jr[t] = (jr[t] || 0) + 1; });
  add('julio', section('julio', 'slide riverbed', `<div class="two"><div class="col"><p class="eyebrow light">${esc(T.july.eyebrow)}</p><h2 class="light">${esc(f(T.july.headline, { n: jul.length }))}</h2><p class="body light">${esc(T.july.body)}</p></div>
<div class="col"><div class="reglist dark">${Object.entries(jr).sort((a, b) => b[1] - a[1]).map(([t, n]) => `<div class="reg"><p class="reg-n">${n}</p><p class="reg-t">${esc(t)}</p></div>`).join('')}</div></div></div>${footer(true)}`, ''));
}

// 8. 90-day note (Europe, all available inventory, not suites)
if (es.notice?.text) add('noventa', section('noventa', 'slide ivory stmt', `<p class="eyebrow">${esc(T.ninety.eyebrow)}</p><p class="statement">${esc(es.notice.text)}</p>${footer(false)}`, ''));

// 9. How to book (no promo code: it is only in the rate sheet)
add('reservar', section('reservar', 'slide ivory', `<p class="eyebrow">${esc(T.book.eyebrow)}</p><h2>${esc(T.book.headline)}</h2>
<div class="steps"><div class="step"><p class="step-n">1</p><p class="body">${esc(T.book.step1)}</p></div>
<div class="step"><p class="step-n">2</p><p class="body">${T.book.step2}</p></div></div>${footer(false)}`, ''));

// 10. Terms
add('terminos', section('terminos', 'slide ivory', `<p class="eyebrow">${esc(T.terms.eyebrow)}</p>
<div class="two terms"><div class="col"><p class="small">${esc(basis)}</p>${es.facts.map(([k, v]) => `<p class="small"><i>${esc(k)}.</i> ${esc(cap(v.replace(/^BCA \(Best Category Available\):\s*/, '')))}</p>`).join('')}</div>
<div class="col">${es.terms.map((t) => `<p class="small">${esc(t)}</p>`).join('')}<p class="small">${esc(es.validity)}</p></div></div>${footer(false)}`, ''));

// 11. Closing
add('cierre', section('cierre', 'slide riverbed cover', `<img class="cover-logo" src="${LOGO_IV}" alt="AmaWaterways">
<div class="cover-body"><h1 class="cover-h">${T.closing.headline}</h1><p class="lead light">${esc(f(T.closing.lead, { n: N, span: cap(span), price: money(Math.min(...offer.tiers.map((t) => t.price))) }))}</p></div>`, ''));

// ---------- css ----------
const css = `
section{padding:128px;background:${C.ivory};color:${C.bassoon};font-family:'PP Neue Montreal',Arial,sans-serif;font-size:32px;line-height:1.4}
.slide{padding:128px 128px 160px}
.ivory{background:${C.ivory};color:${C.bassoon}}
.riverbed{background:${C.riverbed};color:${C.ivory}}
.baroque{background:${C.baroque};color:${C.ivory}}
h1,h2{font-family:'GT Alpina',Georgia,serif;font-weight:400;margin:0;letter-spacing:-0.01em}
h2{font-size:72px;line-height:1.05;margin:0 0 32px}
.eyebrow{font-family:'GT Alpina Italic',Georgia,serif;font-size:36px;line-height:1.2;color:${C.vivace};margin:0 0 24px}
.eyebrow.light,.riverbed .eyebrow,.baroque .eyebrow{color:${C.ivory}}
.light{color:${C.ivory}}
.body{font-size:32px;line-height:1.45;margin:0 0 28px;color:${C.bassoon}}
.body.light{color:${C.ivory}}
.small{font-size:24px;line-height:1.45;margin:0 0 12px;color:${C.bassoon}}
.label{font-family:'GT Alpina Italic',Georgia,serif;font-size:32px;margin:0 0 12px;color:${C.bassoon}}
.lead{font-size:36px;line-height:1.45;margin:40px 0 0;max-width:1100px}
.vv{color:${C.vivace}}
.two{display:flex;gap:96px;align-items:flex-start}
.two .col{flex:1}
.map-two{gap:72px;align-items:center}
.region{padding:128px 128px 128px 0}
.region .map-two .col{padding-right:0}
.col.narrow{flex:0 0 520px}
.map{position:relative;flex:none;overflow:hidden}
.mlab{position:absolute;margin:0;font-family:'PP Neue Montreal',Arial,sans-serif;color:${C.bassoon};line-height:1.2}
.mlab-b{font-family:'GT Alpina',Georgia,serif;color:${C.vivace}}
.cover{padding:128px}
.cover-logo{position:absolute;left:128px;top:112px;width:620px;height:82px;object-fit:contain}
.cover-body{position:absolute;left:128px;top:300px;width:1500px}
.cover-h{font-size:150px;line-height:1.0;color:${C.ivory}}
.rates{display:flex;flex-direction:column;gap:0}
.rate{display:flex;align-items:flex-end;gap:16px;padding:22px 0;border-top:2px solid ${C.allegretto}}
.rate .rname{font-family:'GT Alpina',Georgia,serif;font-size:48px;margin:0;line-height:1}
.rate .leader{flex:1;border-bottom:2px dotted ${C.allegretto};margin-bottom:10px}
.rate .rprice{font-family:'GT Alpina',Georgia,serif;font-size:56px;margin:0;line-height:1}
.reglist{display:flex;flex-direction:column;margin-top:24px}
.reg{display:flex;align-items:baseline;gap:28px;padding:12px 0;border-top:2px solid ${C.allegretto}}
.reg-n{font-family:'GT Alpina',Georgia,serif;font-size:52px;margin:0;width:90px;color:${C.vivace};line-height:1}
.reg-t{font-family:'GT Alpina',Georgia,serif;font-size:38px;margin:0;line-height:1.1}
.reglist.dark .reg{border-top-color:${C.allegretto}}
.reglist.dark .reg-n{color:${C.ivory}}
.reglist.dark .reg-t{color:${C.ivory}}
.itins,.mini{display:flex;flex-direction:column;margin-top:8px}
.itin,.mini-r{display:flex;gap:24px;align-items:baseline;padding:12px 0;border-top:2px solid ${C.allegretto}}
.itin-n{font-family:'GT Alpina',Georgia,serif;font-size:40px;margin:0;width:56px;color:${C.vivace};line-height:1}
.mini-d{font-family:'GT Alpina',Georgia,serif;font-size:30px;margin:0;width:230px;flex:none;color:${C.vivace};line-height:1.2}
.itin-t{font-family:'GT Alpina',Georgia,serif;font-size:30px;margin:0;line-height:1.2}
.itin-r{font-size:24px;margin:4px 0 0;line-height:1.3;color:${C.bassoon}}
.dep{width:100%;font-family:'PP Neue Montreal',Arial,sans-serif;font-size:30px;color:${C.bassoon};margin-top:8px}
.dep.dark{color:${C.ivory}}
.bars{display:flex;align-items:flex-end;gap:40px;height:520px;margin-top:24px}
.bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end}
.bar-n{font-family:'GT Alpina',Georgia,serif;font-size:56px;margin:0 0 12px;line-height:1}
.bar-col{width:100%;background:${C.riverbed};display:flex;flex-direction:column;justify-content:flex-end}
.bar-ss{width:100%;background:${C.vivace}}
.bar-m{font-size:26px;margin:16px 0 0}
.legend{margin-top:24px}
.statement{font-family:'GT Alpina Italic',Georgia,serif;font-size:72px;line-height:1.2;color:${C.vivace};margin:24px 0 0;max-width:1500px}
.steps{display:flex;gap:96px;margin-top:24px}
.step{flex:1;border-top:2px solid ${C.allegretto};padding-top:24px}
.step-n{font-family:'GT Alpina',Georgia,serif;font-size:96px;color:${C.vivace};margin:0 0 16px;line-height:1}
.terms .col .small{margin-bottom:14px}
.opener .op-h{font-size:120px;line-height:1;color:${C.ivory};margin:0 0 32px}
.op-lead{max-width:1300px}
.op-list{display:flex;flex-direction:column;margin-top:16px;max-width:1300px}
.op-list.cols{display:grid;grid-template-columns:1fr 1fr;column-gap:72px}
.op-it{display:flex;align-items:baseline;gap:24px;padding:12px 0;border-top:2px solid ${C.allegretto}}
.op-n{font-family:'GT Alpina',Georgia,serif;font-size:40px;margin:0;width:56px;color:${C.ivory};line-height:1}
.op-t{font-family:'GT Alpina',Georgia,serif;font-size:32px;margin:0;line-height:1.2;color:${C.ivory}}
.rt{display:flex;gap:64px;align-items:center;height:700px}
.route-map{flex:none;width:1000px;height:457px;object-fit:cover;background:${C.silenzio}}
.rt-col{flex:1}
.rt-h{font-size:56px;line-height:1.08;margin:0 0 20px}
.rt-route{font-family:'GT Alpina',Georgia,serif;font-size:32px;margin:0 0 8px;line-height:1.3}
.rt-ships{font-size:24px;margin:0 0 20px;line-height:1.4}
.dlist{display:flex;flex-direction:column}
.drow{display:flex;gap:20px;align-items:baseline;padding:8px 0;border-top:2px solid ${C.allegretto}}
.dd{font-family:'GT Alpina',Georgia,serif;font-size:28px;margin:0;width:220px;flex:none;color:${C.vivace};line-height:1.2}
.ds{font-size:24px;margin:0;line-height:1.3}
.foot{position:absolute;left:128px;bottom:64px;width:1664px;display:flex;justify-content:space-between;align-items:flex-end}
.foot-t{font-size:24px;margin:0;color:${C.bassoon};opacity:.7}
.riverbed .foot-t,.baroque .foot-t{color:${C.ivory}}
.top-logo{position:absolute;left:128px;top:52px;width:280px;height:37px;object-fit:contain;object-position:left center}
.pband{position:absolute;left:128px;right:128px;bottom:118px;border-top:2px solid ${C.allegretto};padding-top:18px}
.pline{margin:0;font-family:'GT Alpina',Georgia,serif;font-size:34px;line-height:1.2;white-space:nowrap}
.pn{color:${C.bassoon}}
.pp{color:${C.vivace}}
.psep{color:${C.allegretto};margin:0 22px}
.pper{font-family:'GT Alpina Italic',Georgia,serif;font-size:26px;margin-left:28px;color:${C.bassoon}}
.pcond{margin:8px 0 0;font-size:22px;line-height:1.35;color:${C.bassoon};opacity:.8}
.sslist{display:flex;flex-direction:column;margin-top:16px;max-width:1500px}
.ss-g{display:flex;gap:48px;padding:16px 0;border-top:1px solid ${C.allegretto}}
.ss-d{font-family:'GT Alpina Italic',Georgia,serif;font-size:32px;margin:0;width:300px;flex:none;line-height:1.3;color:${C.ivory}}
.ss-its{flex:1;display:flex;flex-direction:column;gap:6px}
.ss-i{font-family:'GT Alpina',Georgia,serif;font-size:32px;margin:0;line-height:1.3;color:${C.ivory};display:flex;justify-content:space-between;align-items:baseline;gap:32px}
.ss-s{font-family:'PP Neue Montreal',Arial,sans-serif;font-size:22px;color:${C.ivory};opacity:.75;white-space:nowrap}
.dlist.two-c{display:grid;grid-template-columns:1fr 1fr;column-gap:32px}
.dlist.two-c .dd{width:auto;font-size:24px}
.dlist.two-c .drow{flex-direction:column;gap:2px;padding:6px 0}
.dlist.two-c .ds{font-size:20px}
`;

// ---------- write ----------
const out = join(ROOT, 'output', month, 'deck', lang);
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'project', 'slides'), { recursive: true });
const deck = {
  v: 5, createdOnFiles: { v: 1, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z') }, lists: 'css', format: { v: 1, shared: ['project/deck.css'] },
  title: deckCfg.title || f(T.title, { year: last[0] }), order: slides.map((s) => s.id),
  sections: {
    s1: { description: T.sections.s1, start: 'cover' },
    s2: { description: T.sections.s2, start: `r-${regions[0].key}` },
    s3: { description: T.sections.s3, start: slides.find((s) => s.id === 'semana-santa' || s.id === 'julio' || s.id === 'noventa')?.id || 'reservar' },
  },
  faces: deckCfg.faces, designSystems: [],
};
writeFileSync(join(out, 'project', 'deck.json'), JSON.stringify(deck, null, 1));
writeFileSync(join(out, 'project', 'deck.css'), css.trim() + '\n');
for (const s of slides) writeFileSync(join(out, 'project', 'slides', `${s.id}.html`), s.html);
const all = slides.map((s) => s.html).join('');
if (missingMaps.length) console.warn(`Route maps pending (${missingMaps.length}): add /_blob urls to template/route-maps.json →\n  - ${missingMaps.join('\n  - ')}`);
if (all.includes(offer.code) || /\bBCA\b/.test(all)) { console.error('ERROR: promo code or BCA in the deck'); process.exit(1); }
console.log(`Deck (${lang}): ${slides.length} slides → output/${month}/deck/${lang}/project (${regions.length} regions)`);
