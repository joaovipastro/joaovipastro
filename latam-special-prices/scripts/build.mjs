// Builds the monthly LATAM special-price sheet (HTML + PDF) from clean data.
// Usage: node scripts/build.mjs <YYYY-MM> <es|pt|en>
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [month, lang = 'es'] = process.argv.slice(2);
if (!month) { console.error('Usage: node scripts/build.mjs <YYYY-MM> <es|pt|en>'); process.exit(1); }

const data = JSON.parse(readFileSync(join(ROOT, 'data', month, 'sailings.json'), 'utf8'));
const copy = JSON.parse(readFileSync(join(ROOT, 'data', month, 'copy.json'), 'utf8'))[lang];
if (!copy) throw new Error(`copy.json has no "${lang}" block`);
const { offer, sailings } = data;

const UI = {
  es: { code: 'Código promocional', apply: 'Cómo aplicar', validity: 'Vigencia', updated: 'Actualizado',
        departure: 'Salida', ret: 'Regreso', ship: 'Barco', itinerary: 'Itinerario', route: 'Ruta', nights: 'Noches',
        sailing: 'salida', sailings: 'salidas', terms: 'Términos y condiciones', notes: 'Notas', page: 'Página', of: 'de',
        allRows: 'Tarifas por persona, iguales para todas las salidas de esta lista.',
        months: ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'],
        mon: ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'] },
  pt: { code: 'Código promocional', apply: 'Como aplicar', validity: 'Validade', updated: 'Atualizado',
        departure: 'Saída', ret: 'Retorno', ship: 'Navio', itinerary: 'Roteiro', route: 'Rota', nights: 'Noites',
        sailing: 'saída', sailings: 'saídas', terms: 'Termos e condições', notes: 'Notas', page: 'Página', of: 'de',
        allRows: 'Tarifas por pessoa, iguais para todas as saídas desta lista.',
        months: ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'],
        mon: ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'] },
  en: { code: 'Promo code', apply: 'How to apply', validity: 'Validity', updated: 'Updated',
        departure: 'Departs', ret: 'Returns', ship: 'Ship', itinerary: 'Itinerary', route: 'Route', nights: 'Nights',
        sailing: 'sailing', sailings: 'sailings', terms: 'Terms & conditions', notes: 'Notes', page: 'Page', of: 'of',
        allRows: 'Per-person fares, the same for every sailing in this list.',
        months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
        mon: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] },
}[lang];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = (v) => `USD ${v.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')}`;
const ymd = (iso) => iso.split('-').map(Number);
const shortDate = (iso) => { const [y, m, d] = ymd(iso); return `${String(d).padStart(2, '0')} ${UI.mon[m - 1]} ${String(y).slice(2)}`; };
const fullDate = (iso) => { const [y, m, d] = ymd(iso); return `${d} ${UI.mon[m - 1]} ${y}`; };
const font = (f) => readFileSync(join(ROOT, 'template', 'fonts', f)).toString('base64');
// Headline face: official GT Alpina (licensed, git-ignored) when present; otherwise Cormorant, with a warning.
const LIC = join(ROOT, 'template', 'fonts', 'licensed');
const hasAlpina = existsSync(join(LIC, 'GT-Alpina-Standard-Regular.otf'));
if (!hasAlpina) console.warn('WARNING: GT Alpina not found in template/fonts/licensed/ — using Cormorant fallback. Not brand-final.');
const otf = (f) => readFileSync(join(LIC, f)).toString('base64');
const displayFaces = hasAlpina
  ? [['GT-Alpina-Standard-Regular.otf', 400, 'normal'], ['GT-Alpina-Standard-Medium.otf', 500, 'normal'],
     ['GT-Alpina-Standard-Regular-Italic.otf', 400, 'italic'], ['GT-Alpina-Standard-Light-Italic.otf', 300, 'italic']]
      .map(([f, w, st]) => `@font-face{font-family:'Display';src:url(data:font/otf;base64,${otf(f)}) format('opentype');font-weight:${w};font-style:${st}}`).join('\n')
  : `@font-face{font-family:'Display';src:url(data:font/woff2;base64,${font('Cormorant-Garamond.woff2')}) format('woff2');font-weight:300 700}
@font-face{font-family:'Display';src:url(data:font/woff2;base64,${font('Cormorant-Garamond-Italic.woff2')}) format('woff2');font-weight:300 700;font-style:italic}`;
const logoPath = join(ROOT, 'template', 'assets', 'logo.svg');
const logo = existsSync(logoPath)
  ? `<img class="logo" src="data:image/svg+xml;base64,${readFileSync(logoPath).toString('base64')}" alt="AmaWaterways">`
  : `<div class="wordmark">AmaWaterways</div>`;

// Prices: if every sailing shares the offer tiers, show them once as cards; otherwise add per-row columns.
const tierKeys = offer.tiers.map((t) => t.key);
const uniform = sailings.every((s) => offer.tiers.every((t) => s.prices[t.key] === t.price));

// Group chronologically by departure month.
const sorted = [...sailings].sort((a, b) => a.departure.localeCompare(b.departure) || a.ship.localeCompare(b.ship));
const groups = [];
for (const s of sorted) {
  const key = s.departure.slice(0, 7);
  let g = groups.at(-1);
  if (!g || g.key !== key) groups.push((g = { key, rows: [] }));
  g.rows.push(s);
}

const hasNotes = sailings.some((s) => s.notes);
const cols = (uniform ? [9.5, 9.5, 12, 36, 25, 8] : [8.5, 8.5, 10.5, 27, 20, 5.5, 6.7, 6.7, 6.6]).slice();
if (hasNotes) { cols[3] -= 6; cols[4] -= 4; cols.splice(5, 0, 10); }
const colgroup = `<colgroup>${cols.map((w) => `<col style="width:${w}%">`).join('')}</colgroup>`;
const head = `<tr><th>${UI.departure}</th><th>${UI.ret}</th><th>${UI.ship}</th><th>${UI.itinerary}</th><th>${UI.route}</th>${hasNotes ? `<th>${UI.notes}</th>` : ''}<th class="c">${UI.nights}</th>${
  uniform ? '' : tierKeys.map((k) => `<th class="r">${esc(copy.tierLabels[k])}</th>`).join('')}</tr>`;
const row = (s) => `<tr>
  <td class="d">${shortDate(s.departure)}</td><td class="d muted">${shortDate(s.return)}</td>
  <td class="ship">${esc(s.ship)}</td>
  <td>${esc(s.itinerary)}</td>
  <td class="muted">${esc(s.embark)} <span class="arrow">→</span> ${esc(s.disembark)}</td>
  ${hasNotes ? `<td>${s.notes ? `<span class="tag">${esc(s.notes)}</span>` : ''}</td>` : ''}
  <td class="c">${s.nights}</td>
  ${uniform ? '' : tierKeys.map((k) => `<td class="r price">${money(s.prices[k])}</td>`).join('')}
</tr>`;

const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<title>${esc(copy.title)} · ${esc(offer.code)}</title>
<style>
${displayFaces}
@font-face{font-family:'Inter';src:url(data:font/woff2;base64,${font('Inter.woff2')}) format('woff2');font-weight:100 900}
/* Official AmaWaterways palette: brand/amawaterways-palette.md */
:root{--ink:#231A11;--brand:#B34F3D;--ivory:#E8E6D8;--silenzio:#F5F5F5;--allegretto:#A48E7E;--muted:rgba(35,26,17,.7);--line:#E8E6D8}
@page{size:A4;margin:12mm 12mm 14mm}
*{box-sizing:border-box}
html,body{margin:0;color:var(--ink);font:400 7.6pt/1.3 Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:4mm;border-bottom:1.2px solid var(--brand)}
.wordmark{font:italic 300 19pt/1 Display,Georgia,serif;color:var(--brand)}
.logo{height:12mm}
.titles{text-align:right}
h1{font:400 18pt/1 Display,Georgia,serif;margin:0}
.sub{font:600 7pt Inter;letter-spacing:.2em;text-transform:uppercase;color:var(--brand);margin-top:1.6mm}
.tiers{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin:5mm 0 2mm}
.tier{background:var(--ivory);padding:4mm 5mm 3.6mm;border-top:2px solid var(--brand)}
.tier .k{font:600 6.6pt Inter;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.tier .v{font:400 18pt/1.05 Display,Georgia,serif;margin-top:1.5mm}
.tier .v small{font:400 7pt Inter;color:var(--muted);margin-left:1.5mm}
.extras{font-size:7pt;color:var(--muted);margin:0 0 4mm}
.info{display:grid;grid-template-columns:1.15fr 2.1fr 1.7fr 1fr;border:1px solid var(--line);margin-bottom:6mm}
.info div{padding:2.6mm 3.2mm;border-right:1px solid var(--line)}
.info div:last-child{border-right:0}
.info .k{display:block;font:600 6pt Inter;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:1mm}
.info .code{white-space:nowrap;font:600 10pt Inter;letter-spacing:.04em;color:var(--brand)}
tr.mh td{border-bottom:0;padding:2.8mm 1.6mm .7mm}
tr.mh{break-after:avoid}
h2{font:400 11pt/1 Display,Georgia,serif;margin:0;display:flex;align-items:baseline;gap:2.5mm;break-after:avoid}
h2 small{font:600 6pt Inter;letter-spacing:.16em;text-transform:uppercase;color:var(--brand)}
h2::after{content:"";flex:1;height:1px;background:var(--line);transform:translateY(-1mm)}
table{width:100%;border-collapse:collapse;table-layout:fixed}
thead{display:table-header-group}
th{font:600 5.9pt Inter;letter-spacing:.1em;text-transform:uppercase;color:var(--allegretto);text-align:left;padding:0 1.6mm 1mm;border-bottom:1px solid var(--ink)}
td{padding:.62mm 1.6mm;border-bottom:1px solid var(--line);vertical-align:baseline}
tr{break-inside:avoid}
.c{text-align:center}.r{text-align:right}
.d{white-space:nowrap;font-variant-numeric:tabular-nums}
.ship{font-weight:600}
.muted{color:var(--muted)}.arrow{color:var(--brand)}
.tag{white-space:nowrap;display:inline-block;font:600 5.6pt Inter;letter-spacing:.08em;text-transform:uppercase;color:var(--brand);background:var(--ivory);padding:.3mm 1.4mm;border-radius:1mm;vertical-align:.2mm}
.price{font-weight:600;white-space:nowrap}
.terms{font-size:7pt;break-inside:avoid;margin-top:4mm;padding-top:3mm;border-top:1.2px solid var(--brand);display:grid;grid-template-columns:1fr 1.25fr;gap:2.5mm 8mm}
.terms h3{grid-column:1/-1;font:400 11.5pt Display,Georgia,serif;margin:0}
dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:1mm 3mm}
dt{font:600 6.2pt Inter;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding-top:.3mm}
dd{margin:0}
ul{margin:0;padding:0;list-style:none;columns:2;column-gap:5mm}
li{padding-left:3mm;position:relative;margin-bottom:.8mm;break-inside:avoid}
li::before{content:"";position:absolute;left:0;top:1.5mm;width:1.2mm;height:1px;background:var(--brand)}
</style></head><body>
<header>${logo}<div class="titles"><h1>${esc(copy.title)}</h1><div class="sub">${esc(copy.subtitle)}</div></div></header>
${uniform ? `<div class="tiers">${offer.tiers.map((t) => `<div class="tier"><div class="k">${esc(copy.tierLabels[t.key])}</div><div class="v">${money(t.price)}<small>${esc(copy.perPerson)}</small></div></div>`).join('')}</div>` : '<div style="height:4mm"></div>'}
<p class="extras">${uniform ? `${UI.allRows} ` : ''}${esc(copy.extrasLine)}</p>
<div class="info">
  <div><span class="k">${UI.code}</span><span class="code">${esc(offer.code)}</span></div>
  <div><span class="k">${UI.apply}</span>${esc(copy.howToApply)}</div>
  <div><span class="k">${UI.validity}</span>${esc(copy.validity)}</div>
  <div><span class="k">${UI.updated}</span>${fullDate(data.updated)}${data.updatedBy ? ` · ${esc(data.updatedBy)}` : ''}</div>
</div>
<table>${colgroup}<thead>${head}</thead>${groups.map((g) => { const [y, m] = g.key.split('-').map(Number); return `
<tbody class="month"><tr class="mh"><td colspan="${cols.length}"><h2>${UI.months[m - 1]} ${y}<small>${g.rows.length} ${g.rows.length === 1 ? UI.sailing : UI.sailings}</small></h2></td></tr>${g.rows.map(row).join('')}</tbody>`; }).join('')}</table>
<section class="terms">
  <h3>${UI.terms}</h3>
  <dl>${copy.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
  <ul>${copy.terms.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
</section>
</body></html>`;

const outDir = join(ROOT, 'output', month);
mkdirSync(outDir, { recursive: true });
const base = `AmaWaterways-Tarifa-Promocional-LATAM-${offer.code}-${data.updated}-${lang.toUpperCase()}`;
writeFileSync(join(outDir, `${base}.html`), html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.pdf({
  path: join(outDir, `${base}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: `<div style="width:100%;font:6.5pt Arial;color:#A48E7E;padding:0 12mm;display:flex;justify-content:space-between">
    <span>AmaWaterways · ${esc(offer.code)} · ${UI.updated} ${fullDate(data.updated)}</span>
    <span>${UI.page} <span class="pageNumber"></span> ${UI.of} <span class="totalPages"></span></span></div>`,
});
await browser.close();
console.log(`Built output/${month}/${base}.{html,pdf} — ${sailings.length} sailings, ${uniform ? 'uniform tiers' : 'per-row prices'}, headline font: ${hasAlpina ? 'GT Alpina' : 'Cormorant (fallback)'}`);
