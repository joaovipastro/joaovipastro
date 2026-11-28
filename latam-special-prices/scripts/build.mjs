// Builds the monthly LATAM special-price list (HTML + PDF) from clean data.
// Usage: node scripts/build.mjs <YYYY-MM|sample> <es|pt|en> [--screens]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [month, lang = 'es', ...flags] = process.argv.slice(2);
if (!month) { console.error('Usage: node scripts/build.mjs <YYYY-MM|sample> <es|pt|en> [--screens]'); process.exit(1); }

const data = JSON.parse(readFileSync(join(ROOT, 'data', month, 'sailings.json'), 'utf8'));
const copyAll = JSON.parse(readFileSync(join(ROOT, 'data', month, 'copy.json'), 'utf8'));
const copy = copyAll[lang];
if (!copy) throw new Error(`copy.json has no "${lang}" block`);

const LOCALE = { es: 'es-419', pt: 'pt-BR', en: 'en-US' }[lang];
const UI = {
  es: { departure: 'Salida', voyage: 'Itinerario y barco', route: 'Ruta', nights: 'Noches', category: 'Categoría',
        brochure: 'Tarifa folleto', special: 'Tarifa especial', saving: 'Ahorro', validUntil: 'Válido para reservas hasta el',
        page: 'Página', of: 'de', sample: 'MUESTRA · DATOS DE PRUEBA' },
  pt: { departure: 'Saída', voyage: 'Roteiro e navio', route: 'Rota', nights: 'Noites', category: 'Categoria',
        brochure: 'Tarifa de folheto', special: 'Tarifa especial', saving: 'Economia', validUntil: 'Válido para reservas até',
        page: 'Página', of: 'de', sample: 'AMOSTRA · DADOS DE TESTE' },
  en: { departure: 'Departure', voyage: 'Itinerary & ship', route: 'Route', nights: 'Nights', category: 'Category',
        brochure: 'Brochure fare', special: 'Special fare', saving: 'Saving', validUntil: 'Valid for bookings until',
        page: 'Page', of: 'of', sample: 'SAMPLE · TEST DATA' },
}[lang];
const REGIONS = {
  es: { Danube: 'Danubio', Rhine: 'Rin', Seine: 'Sena', Douro: 'Duero', Rhone: 'Ródano', Moselle: 'Mosela', Main: 'Meno', Garonne: 'Garona', Mekong: 'Mekong', Nile: 'Nilo', Chobe: 'Chobe', Ganges: 'Ganges', Magdalena: 'Magdalena' },
  pt: { Danube: 'Danúbio', Rhine: 'Reno', Seine: 'Sena', Douro: 'Douro', Rhone: 'Ródano', Moselle: 'Mosela', Main: 'Meno', Garonne: 'Garona', Mekong: 'Mekong', Nile: 'Nilo', Chobe: 'Chobe', Ganges: 'Ganges', Magdalena: 'Magdalena' },
  en: {},
}[lang];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const money = (v) => (v == null ? '—' : `US$ ${num.format(v)}`);
const date = (iso, opts = { day: '2-digit', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat(LOCALE, { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`)).replace(/\./g, '');
const MONTHS = {
  es: ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],
  pt: ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],
  en: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
}[lang];
const shortDate = (iso) => { const [y, m, d] = iso.split('-'); return `${d} ${MONTHS[+m - 1]} ${y}`; };
const longDate = (iso) => date(iso, { day: 'numeric', month: 'long', year: 'numeric' });
const font = (f) => readFileSync(join(ROOT, 'template', 'fonts', f)).toString('base64');

// Group by region, preserving first-appearance order; sort by departure inside.
const groups = [];
for (const s of data.sailings) {
  let g = groups.find((x) => x.region === s.region);
  if (!g) groups.push((g = { region: s.region, rows: [] }));
  g.rows.push(s);
}
groups.forEach((g) => g.rows.sort((a, b) => a.departure.localeCompare(b.departure)));

const showBrochure = data.showBrochurePrice !== false;
// Same column grid on every table (A4 content width ≈ 182mm).
const COLS = showBrochure
  ? '<colgroup><col style="width:11.5%"><col style="width:22%"><col style="width:15.5%"><col style="width:6.5%"><col style="width:10.5%"><col style="width:12%"><col style="width:12%"><col style="width:10%"></colgroup>'
  : '<colgroup><col style="width:11%"><col style="width:31%"><col style="width:21%"><col style="width:8%"><col style="width:14%"><col style="width:15%"></colgroup>';
const rowHtml = (s) => {
  const pct = s.brochure ? Math.round((1 - s.special / s.brochure) * 100) : null;
  return `<tr>
    <td class="date">${esc(shortDate(s.departure))}</td>
    <td><div class="itin">${esc(s.itinerary)}</div><div class="ship">${esc(s.ship)}</div></td>
    <td class="route">${esc(s.embark)} <span class="arrow">→</span> ${esc(s.disembark)}</td>
    <td class="c">${esc(s.nights)}</td>
    <td class="cat">${esc(s.category)}</td>
    ${showBrochure ? `<td class="r was">${money(s.brochure)}</td>` : ''}
    <td class="r now">${money(s.special)}</td>
    ${showBrochure ? `<td class="r save">${pct != null ? `−${pct}%` : '—'}</td>` : ''}
  </tr>`;
};

const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<title>${esc(copy.title)} · ${esc(copy.subtitle)}</title>
<style>
@font-face{font-family:'Cormorant';src:url(data:font/woff2;base64,${font('Cormorant-Garamond.woff2')}) format('woff2');font-weight:300 700;font-style:normal}
@font-face{font-family:'Cormorant';src:url(data:font/woff2;base64,${font('Cormorant-Garamond-Italic.woff2')}) format('woff2');font-weight:300 700;font-style:italic}
@font-face{font-family:'Inter';src:url(data:font/woff2;base64,${font('Inter.woff2')}) format('woff2');font-weight:100 900}
:root{--navy:#0D2240;--gold:#C09A5B;--paper:#F7F4EE;--muted:#5A6A7A;--line:#E3DED3}
@page{size:A4;margin:14mm 14mm 16mm}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:var(--navy);font:400 8.8pt/1.4 Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.cover{background:var(--navy);color:#fff;padding:13mm 12mm 10mm;margin-bottom:8mm}
.brand{font:500 8pt Inter;letter-spacing:.42em;color:var(--gold);text-transform:uppercase}
.cover h1{font:500 34pt/1 Cormorant,Georgia,serif;margin:6mm 0 2mm;letter-spacing:.01em}
.cover .sub{font:italic 500 14pt Cormorant,Georgia,serif;color:#D9C7A3}
.cover .rule{width:22mm;height:1px;background:var(--gold);margin:6mm 0 5mm}
.cover .intro{max-width:125mm;font-size:9.5pt;line-height:1.55;color:#E6E9EE;margin:0}
.cover .foot{display:flex;justify-content:space-between;align-items:flex-end;gap:12mm}
.cover .valid{flex:none;text-align:right;font-size:7pt;letter-spacing:.14em;text-transform:uppercase;color:#B8C0CC}
.cover .valid b{display:block;font:500 13pt Cormorant,Georgia,serif;letter-spacing:0;text-transform:none;color:#fff;margin-top:1mm}
section{margin-bottom:7mm}
h2{font:500 17pt/1 Cormorant,Georgia,serif;margin:0 0 2.5mm;display:flex;align-items:baseline;gap:3mm;break-after:avoid}
h2::after{content:"";flex:1;height:1px;background:var(--line);transform:translateY(-1.2mm)}
h2 small{font:500 6.8pt Inter;letter-spacing:.24em;text-transform:uppercase;color:var(--gold)}
table{width:100%;border-collapse:collapse;table-layout:fixed}
thead th{font:600 6.4pt Inter;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-align:left;padding:0 2mm 1.6mm;border-bottom:1px solid var(--navy)}
tbody td{padding:2.2mm 2mm;border-bottom:1px solid var(--line);vertical-align:top}
tbody tr{break-inside:avoid}
tbody tr:nth-child(even) td{background:#FBFAF7}
.c{text-align:center}.r{text-align:right;white-space:nowrap}
.date{white-space:nowrap;font-weight:500}
.itin{font-weight:600}.ship{font:italic 500 10pt/1.1 Cormorant,Georgia,serif;color:var(--muted)}
.route{color:var(--muted)}.arrow{color:var(--gold)}
.cat{color:var(--muted)}
.was{color:var(--muted);text-decoration:line-through;text-decoration-color:rgba(90,106,122,.5)}
.now{font-weight:600;font-size:9.6pt;color:var(--navy)}
.save{color:var(--gold);font-weight:600}
th.r{text-align:right;white-space:normal}
thead th{vertical-align:bottom}th.c{text-align:center}
.close{break-inside:avoid;margin-top:9mm;display:grid;grid-template-columns:1fr auto;gap:10mm;align-items:end;border-top:1px solid var(--gold);padding-top:5mm}
.terms{font-size:7pt;line-height:1.5;color:var(--muted);margin:0}
.contact{text-align:right}
.contact .name{font:500 14pt Cormorant,Georgia,serif}
.contact .line{font-size:7.6pt;color:var(--muted)}
.watermark{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:9}
.watermark span{transform:rotate(-32deg);font:600 40pt Inter;letter-spacing:.12em;color:rgba(185,28,28,.11);white-space:nowrap}
</style></head><body>
${data.sample ? `<div class="watermark"><span>${UI.sample}</span></div>` : ''}
<header class="cover">
  <div class="brand">AmaWaterways</div>
  <h1>${esc(copy.title)}</h1>
  <div class="sub">${esc(copy.subtitle)}</div>
  <div class="rule"></div>
  <div class="foot"><p class="intro">${esc(copy.intro)}</p>
  <div class="valid">${UI.validUntil}<b>${esc(longDate(data.validUntil))}</b></div></div>
</header>
${groups.map((g) => `<section>
  <h2>${esc(REGIONS[g.region] || g.region)}<small>${g.rows.length} ${g.rows.length === 1 ? UI.departure.toLowerCase() : (lang === 'en' ? 'departures' : (lang === 'pt' ? 'saídas' : 'salidas'))}</small></h2>
  <table>${COLS}<thead><tr>
    <th>${UI.departure}</th><th>${UI.voyage}</th><th>${UI.route}</th><th class="c">${UI.nights}</th><th>${UI.category}</th>
    ${showBrochure ? `<th class="r">${UI.brochure}</th>` : ''}<th class="r">${UI.special}</th>${showBrochure ? `<th class="r">${UI.saving}</th>` : ''}
  </tr></thead><tbody>${g.rows.map(rowHtml).join('')}</tbody></table>
</section>`).join('')}
<div class="close">
  <p class="terms">${esc(copy.terms)}</p>
  <div class="contact"><div class="name">${esc(copy.contactName)}</div><div class="line">${esc(copy.contactLine)}</div></div>
</div>
</body></html>`;

const outDir = join(ROOT, 'output', month);
mkdirSync(outDir, { recursive: true });
const base = `AmaWaterways-LATAM-Tarifas-Especiales-${month}-${lang.toUpperCase()}`;
writeFileSync(join(outDir, `${base}.html`), html);

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.pdf({
  path: join(outDir, `${base}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: `<div style="width:100%;font:7pt Arial;color:#5A6A7A;padding:0 14mm;display:flex;justify-content:space-between">
    <span style="letter-spacing:.2em">AMAWATERWAYS · LATAM</span>
    <span>${UI.page} <span class="pageNumber"></span> ${UI.of} <span class="totalPages"></span></span></div>`,
});
if (flags.includes('--screens')) {
  // Page previews for visual QA: render the PDF pages via the HTML at A4 width.
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.screenshot({ path: join(outDir, `${base}-preview.png`), fullPage: true });
}
await browser.close();
console.log(`Built ${join('output', month, base)}.{html,pdf}`);
