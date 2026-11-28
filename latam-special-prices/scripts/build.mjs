// Builds the monthly LATAM special-price sheet (HTML + PDF) from clean data.
// Usage: node scripts/build.mjs <YYYY-MM> <es|pt|en>
//
// Design: an editorial rate card, not a dashboard. GT Alpina carries the page;
// the body face is Hanken Grotesk. Sentence-case labels, no letterspaced caps,
// no boxes, no pills. Colours only from brand/amawaterways-brand.md.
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
  es: { code: 'Código', apply: 'Cómo reservar', validity: 'Vigencia', updated: 'Actualizado el',
        dates: 'Fechas', ship: 'Barco', itinerary: 'Itinerario', route: 'Ruta', nights: 'Noches',
        sailingsTitle: 'Salidas', sailing: 'salida', sailings: 'salidas', allNights: (n) => `todas de ${n} noches`,
        samePrice: 'misma tarifa para todas', from: 'desde', terms: 'Términos y condiciones', of: 'de',
        months: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],
        mon: ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'] },
  pt: { code: 'Código', apply: 'Como reservar', validity: 'Validade', updated: 'Atualizado em',
        dates: 'Datas', ship: 'Navio', itinerary: 'Roteiro', route: 'Rota', nights: 'Noites',
        sailingsTitle: 'Saídas', sailing: 'saída', sailings: 'saídas', allNights: (n) => `todas de ${n} noites`,
        samePrice: 'mesma tarifa para todas', from: 'a partir de', terms: 'Termos e condições', of: 'de',
        months: ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'],
        mon: ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'] },
  en: { code: 'Code', apply: 'How to book', validity: 'Validity', updated: 'Updated',
        dates: 'Dates', ship: 'Ship', itinerary: 'Itinerary', route: 'Route', nights: 'Nights',
        sailingsTitle: 'Sailings', sailing: 'sailing', sailings: 'sailings', allNights: (n) => `all ${n} nights`,
        samePrice: 'same fare for all', from: 'from', terms: 'Terms and conditions', of: 'of',
        months: ['January','February','March','April','May','June','July','August','September','October','November','December'],
        mon: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] },
}[lang];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v) => v.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US');
const ymd = (iso) => iso.split('-').map(Number);
const dm = (iso) => { const [, m, d] = ymd(iso); return `${d} ${UI.mon[m - 1]}`; };
const longDate = (iso) => { const [y, m, d] = ymd(iso); return lang === 'en' ? `${UI.months[m - 1]} ${d}, ${y}` : `${d} ${UI.of} ${UI.months[m - 1]} ${UI.of} ${y}`; };
// Email addresses become mailto links, so advisors can tap them in the PDF.
const linkEmails = (s) => s.replace(/([\w.+-]+@[\w-]+\.[\w.]+\w)/g, '<a href="mailto:$1" style="color:inherit;text-decoration:underline;text-decoration-color:rgba(179,79,61,.5);text-underline-offset:1.5px">$1</a>');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---- Fonts ---------------------------------------------------------------
const FONTS = join(ROOT, 'template', 'fonts');
const LIC = join(FONTS, 'licensed');
const b64 = (p) => readFileSync(p).toString('base64');
const hasAlpina = existsSync(join(LIC, 'GT-Alpina-Standard-Regular.otf'));
if (!hasAlpina) console.warn('WARNING: GT Alpina not found in template/fonts/licensed/ — using Cormorant fallback. Not brand-final.');
const display = hasAlpina
  ? [['GT-Alpina-Standard-Regular.otf', 400, 'normal'], ['GT-Alpina-Standard-Medium.otf', 500, 'normal'],
     ['GT-Alpina-Standard-Regular-Italic.otf', 400, 'italic'], ['GT-Alpina-Standard-Light-Italic.otf', 300, 'italic']]
      .map(([f, w, st]) => `@font-face{font-family:Display;src:url(data:font/otf;base64,${b64(join(LIC, f))}) format('opentype');font-weight:${w};font-style:${st}}`).join('\n')
  : `@font-face{font-family:Display;src:url(data:font/woff2;base64,${b64(join(FONTS, 'Cormorant-Garamond.woff2'))}) format('woff2');font-weight:300 700}
@font-face{font-family:Display;src:url(data:font/woff2;base64,${b64(join(FONTS, 'Cormorant-Garamond-Italic.woff2'))}) format('woff2');font-weight:300 700;font-style:italic}`;
// Body face: official PP Neue Montreal (licensed, git-ignored) when present; otherwise Hanken Grotesk, with a warning.
const hasMontreal = existsSync(join(LIC, 'PPNeueMontreal-Regular.ttf'));
if (!hasMontreal) console.warn('WARNING: PP Neue Montreal not found in template/fonts/licensed/ — using Hanken Grotesk fallback. Not brand-final.');
const body = hasMontreal
  ? [['PPNeueMontreal-Regular.ttf', '300 499', 'normal'], ['PPNeueMontreal-Bold.ttf', '500 800', 'normal'],
     ['PPNeueMontreal-Italic.ttf', '300 499', 'italic'], ['PPNeueMontreal-BoldItalic.ttf', '500 800', 'italic']]
      .map(([f, w, st]) => `@font-face{font-family:Body;src:url(data:font/ttf;base64,${b64(join(LIC, f))}) format('truetype');font-weight:${w};font-style:${st}}`).join('\n')
  : `@font-face{font-family:Body;src:url(data:font/woff2;base64,${b64(join(FONTS, 'Hanken-Grotesk.woff2'))}) format('woff2');font-weight:300 700}
@font-face{font-family:Body;src:url(data:font/woff2;base64,${b64(join(FONTS, 'Hanken-Grotesk-Italic.woff2'))}) format('woff2');font-weight:300 700;font-style:italic}`;

// Official Vivace logo, top left. template/assets/logo.svg (preferred) or logo.png.
const logoFile = [['logo.svg', 'image/svg+xml'], ['logo.png', 'image/png']]
  .map(([f, t]) => [join(ROOT, 'template', 'assets', f), t]).find(([p]) => existsSync(p));
if (!logoFile) console.warn('WARNING: no logo in template/assets/ — using a typed wordmark placeholder. Not brand-final.');
const logo = logoFile
  ? `<img class="logo" src="data:${logoFile[1]};base64,${b64(logoFile[0])}" alt="AmaWaterways">`
  : `<span class="wordmark">AmaWaterways</span>`;

// ---- Data shaping ----------------------------------------------------------
const tierKeys = offer.tiers.map((t) => t.key);
const uniform = sailings.every((s) => offer.tiers.every((t) => s.prices[t.key] === t.price));
const minTier = (k) => Math.min(...sailings.map((s) => s.prices[k]));
const nightsSet = [...new Set(sailings.map((s) => s.nights))];
const sameNights = nightsSet.length === 1;
const hasNotes = sailings.some((s) => s.notes);

const sorted = [...sailings].sort((a, b) => a.departure.localeCompare(b.departure) || a.ship.localeCompare(b.ship));
const groups = [];
for (const s of sorted) {
  const key = s.departure.slice(0, 7);
  let g = groups.at(-1);
  if (!g || g.key !== key) groups.push((g = { key, rows: [] }));
  g.rows.push(s);
}

const summary = [
  `${sailings.length} ${UI.sailings}`,
  sameNights ? UI.allNights(nightsSet[0]) : null,
  uniform ? UI.samePrice : null,
].filter(Boolean).join(' · ');

// Column plan (mm, content width 178)
const cols = [['month', 21], ['dates', 25], ['ship', 22], ['itin', 0], ['route', 38]];
if (!sameNights) cols.push(['nights', 11]);
if (hasNotes) cols.push(['note', 19]);
if (!uniform) tierKeys.forEach((k) => cols.push([k, 15]));
const fixed = cols.reduce((a, [, w]) => a + w, 0);
cols.find(([k]) => k === 'itin')[1] = 178 - fixed;

const th = (k) => ({ month: '', dates: UI.dates, ship: UI.ship, itin: UI.itinerary, route: UI.route, nights: UI.nights, note: '' }[k] ?? esc(copy.tierLabels[k]));
const cell = (k, s, i, g) => {
  switch (k) {
    case 'month': return i === 0 ? `<td class="month"><div class="mlabel"><span class="mname">${cap(UI.months[+g.key.slice(5) - 1])}</span>${g.rows.length > 1 ? `<span class="mcount">${g.rows.length} ${UI.sailings}</span>` : ''}</div></td>` : '<td class="month"></td>';
    case 'dates': return `<td class="dates">${dm(s.departure)} – ${dm(s.return)}</td>`;
    case 'ship': return `<td class="ship">${esc(s.ship)}</td>`;
    case 'itin': return `<td class="itin">${esc(s.itinerary)}</td>`;
    case 'route': return `<td class="route">${esc(s.embark)} – ${esc(s.disembark)}</td>`;
    case 'nights': return `<td class="num">${s.nights}</td>`;
    case 'note': return `<td class="note">${esc(lang === 'en' && s.notes === 'Semana Santa' ? 'Holy Week' : s.notes)}</td>`;
    default: return `<td class="num">${num(s.prices[k])}</td>`;
  }
};

const rates = offer.tiers.map((t) => `
  <div class="rate"><span class="rname">${esc(copy.tierLabels[t.key])}</span><span class="leader"></span>
  <span class="rprice">${uniform ? '' : `<em>${UI.from}</em> `}<small>USD</small> ${num(uniform ? t.price : minTier(t.key))}</span></div>`).join('');

const notice = copy.notice
  ? (copy.notice.heading
      ? `<section class="notice"><p class="nh">${esc(copy.notice.heading)}</p><p class="nt">${linkEmails(esc(copy.notice.text))}</p></section>`
      : `<section class="notice one"><p class="nt">${linkEmails(esc(copy.notice.text))}</p></section>`)
  : '';
const noticePos = process.env.NOTICE_POS || copy.noticePosition || 'top';
const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<title>${esc(copy.title)} · ${esc(offer.code)}</title>
<style>
${display}
${body}
/* Official palette — brand/amawaterways-brand.md */
:root{--bassoon:#231A11;--vivace:#B34F3D;--ivory:#E8E6D8;--allegretto:#A48E7E;--soft:rgba(35,26,17,.62);--hair:rgba(164,142,126,.45)}
@page{size:A4;margin:15mm 16mm 17mm}
*{box-sizing:border-box}
html,body{margin:0;color:var(--bassoon);font:400 7.6pt/1.3 Body,Helvetica,sans-serif;font-feature-settings:"tnum" 0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.top{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:2.6mm;border-bottom:.6pt solid var(--bassoon)}
.wordmark{font:400 15pt/1 Display,Georgia,serif;color:var(--vivace);letter-spacing:-.01em}
.logo{height:7.2mm;width:auto;display:block}
.top .meta{font-size:7.2pt;color:var(--soft)}
.hero{display:grid;grid-template-columns:1.3fr 1fr;gap:12mm;margin:7mm 0 0;align-items:end}
.kicker{font:italic 400 10.5pt Display,Georgia,serif;color:var(--vivace);margin:0 0 2.5mm}
h1{font:400 29pt/1.03 Display,Georgia,serif;letter-spacing:-.015em;margin:0}
.lead{font-size:8.6pt;line-height:1.5;color:var(--soft);margin:4.5mm 0 0;max-width:88mm}
.rates-h{font:italic 400 9.5pt Display,Georgia,serif;color:var(--soft);margin:0 0 1.5mm}
.rate{display:flex;align-items:baseline;gap:2mm;padding:2mm 0;border-top:.5pt solid var(--hair)}
.rate:first-of-type{border-top:.6pt solid var(--bassoon)}
.rname{font:400 13pt/1 Display,Georgia,serif}
.leader{flex:1;border-bottom:.6pt dotted var(--allegretto);transform:translateY(-1mm)}
.rprice{font:400 15pt/1 Display,Georgia,serif;white-space:nowrap}
.rprice small{font:400 7pt Body,sans-serif;color:var(--soft);margin-right:.6mm}
.rprice em{font:italic 300 9pt Display,serif;color:var(--soft)}
.extras{font-size:7.1pt;color:var(--soft);margin:2mm 0 0;padding-top:2mm;border-top:.5pt solid var(--hair)}
.book{display:grid;grid-template-columns:42mm 1fr 1fr;gap:9mm;margin-top:6.5mm;padding-top:3.4mm;border-top:.6pt solid var(--bassoon)}
.label{display:block;font:italic 400 9pt Display,Georgia,serif;color:var(--soft);margin-bottom:1.2mm}
.code{font:400 16pt/1 Display,Georgia,serif;color:var(--vivace);letter-spacing:.01em}
.book p{margin:0;font-size:7.8pt;line-height:1.45}
.book .upd{margin-top:1.6mm;color:var(--soft);font-size:7pt}
.sec{display:flex;justify-content:space-between;align-items:baseline;margin:7mm 0 0;padding-bottom:2mm}
h2{font:400 19pt/1 Display,Georgia,serif;margin:0;letter-spacing:-.01em}
.sec .sum{font-size:7.4pt;color:var(--soft)}
table{width:100%;border-collapse:collapse;table-layout:fixed}
thead th{font:400 6.9pt Body,sans-serif;color:var(--soft);text-align:left;padding:0 1.8mm 1.4mm 0;border-bottom:.6pt solid var(--bassoon)}
td{padding:.5mm 1.8mm .5mm 0;border-top:.4pt solid var(--hair);vertical-align:baseline}
tr.first td{border-top:.6pt solid var(--bassoon);padding-top:1.1mm}
tbody tr:first-child.first td{border-top:0}
td.month{border-top:0!important;vertical-align:top;padding-top:1.4mm}
tr.first td.month{border-top:.6pt solid var(--bassoon)!important}
tbody tr:first-child.first td.month{border-top:0!important}
td.month{position:relative}
.mlabel{position:absolute;left:0;top:1.1mm;width:20mm}
.mname{display:block;font:400 11.5pt/1.05 Display,Georgia,serif}
.mcount{display:block;font-size:6.6pt;color:var(--soft);margin-top:.6mm}
tr{break-inside:avoid}
.dates{white-space:nowrap}
.ship{font-weight:400;letter-spacing:.005em}
.itin{font:400 8.1pt/1.2 Display,Georgia,serif}
.route{color:var(--soft)}
.note{font:italic 400 8pt Display,Georgia,serif;color:var(--vivace);white-space:nowrap}
.num{text-align:right;font-feature-settings:"tnum" 1;white-space:nowrap}
.notice{break-inside:avoid;margin-top:5.5mm;padding:3mm 0 3.3mm;border-top:.8pt solid var(--vivace);border-bottom:.8pt solid var(--vivace);display:grid;grid-template-columns:52mm 1fr;gap:8mm;align-items:baseline;color:var(--vivace)}
.notice .nh{margin:0;font:italic 400 15pt/1.12 Display,Georgia,serif}
.notice.one{display:block;padding:2.4mm 0 2.6mm}
.notice.one .nt{font-size:12pt;line-height:1.2;white-space:nowrap;text-align:center}
.notice .nt{margin:0;font:italic 400 10.6pt/1.42 Display,Georgia,serif}
.terms{break-inside:avoid;margin-top:4.5mm;padding-top:2.6mm;border-top:.6pt solid var(--bassoon)}
.terms h2{font-size:13pt;margin-bottom:2mm}
.tcols{display:grid;grid-template-columns:1fr 1.35fr;gap:9mm;font-size:7.1pt;line-height:1.38}
.facts{display:grid;grid-template-columns:24mm 1fr;gap:.8mm 3mm;margin:0}
.facts dt{font:italic 400 8pt Display,Georgia,serif;color:var(--soft)}
.facts dd{margin:0}
.conds{columns:2;column-gap:7mm;margin:0;padding:0;list-style:none}
.conds li{break-inside:avoid;margin:0 0 .8mm}
</style></head><body>

<div class="top">${logo}<span class="meta">${esc(copy.title)} · ${esc(offer.code)}</span></div>

<section class="hero">
  <div>
    <p class="kicker">${esc(copy.kicker)}</p>
    <h1>${esc(copy.headline)}</h1>
    <p class="lead">${esc(copy.lead)}</p>
  </div>
  <div>
    <p class="rates-h">${esc(copy.ratesHeading)}</p>
    ${rates}
    <p class="extras">${esc(copy.extrasLine)}</p>
  </div>
</section>

<section class="book">
  <div><span class="label">${UI.code}</span><span class="code">${esc(offer.code)}</span></div>
  <div><span class="label">${UI.apply}</span><p>${linkEmails(esc(copy.howToApply))}</p></div>
  <div><span class="label">${UI.validity}</span><p>${esc(copy.validity)}</p>
    <p class="upd">${UI.updated} ${longDate(data.updated)}${data.updatedBy ? ` · ${esc(data.updatedBy)}` : ''}</p></div>
</section>

${noticePos === 'top' ? notice : ''}
<div class="sec"><h2>${UI.sailingsTitle}</h2><span class="sum">${summary}</span></div>
<table>
  <colgroup>${cols.map(([, w]) => `<col style="width:${w}mm">`).join('')}</colgroup>
  <thead><tr>${cols.map(([k]) => `<th${['nights'].includes(k) || tierKeys.includes(k) ? ' class="num"' : ''}>${th(k)}</th>`).join('')}</tr></thead>
  <tbody>${groups.map((g) => g.rows.map((s, i) => `<tr${i === 0 ? ' class="first"' : ''}>${cols.map(([k]) => cell(k, s, i, g)).join('')}</tr>`).join('')).join('')}</tbody>
</table>

${noticePos === 'end' ? notice : ''}
<section class="terms">
  <h2>${UI.terms}</h2>
  <div class="tcols">
    <dl class="facts">${copy.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <ul class="conds">${copy.terms.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  </div>
</section>
</body></html>`;

const outDir = join(ROOT, 'output', month);
mkdirSync(outDir, { recursive: true });
const base = `AmaWaterways-Tarifa-Promocional-LATAM-${offer.code}-${data.updated}-${lang.toUpperCase()}${process.env.NOTICE_POS ? '-variant-' + process.env.NOTICE_POS : ''}`;
writeFileSync(join(outDir, `${base}.html`), html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.pdf({
  path: join(outDir, `${base}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: `<style>${body}</style><div style="width:100%;font:400 6.6pt Body,Helvetica,sans-serif;color:#A48E7E;padding:0 16mm;display:flex;justify-content:space-between;align-items:flex-end">
    <span>${esc(copy.title)} · ${esc(offer.code)} · <span class="pageNumber"></span> / <span class="totalPages"></span></span>
    ${logoFile ? `<img src="data:${logoFile[1]};base64,${b64(logoFile[0])}" style="height:4.2mm;width:auto">` : '<span>AmaWaterways</span>'}</div>`,
});
await browser.close();
console.log(`Built output/${month}/${base}.{html,pdf} — ${sailings.length} sailings, ${uniform ? 'uniform tiers' : 'per-row prices'}, headline: ${hasAlpina ? 'GT Alpina' : 'Cormorant (fallback)'}, body: ${hasMontreal ? 'PP Neue Montreal' : 'Hanken Grotesk (fallback)'}`);
