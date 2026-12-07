// Builds a multi-section LATAM rate sheet (HTML + PDF): one document, several products,
// each with its own fares, gratuities, cabin categories and terms.
// Usage: node scripts/build-book.mjs <YYYY-MM> <europe|exotics> <es|pt|en>
// Data: data/<month>/products.json (documents → product ids) and data/<month>/copy.json.
// Same editorial design as scripts/build.mjs (Dec 2026: Europe + AmaMagna/AmaRudi; Colombia + Vietnam).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const [month, docId, lang = 'es'] = process.argv.slice(2);
if (!month || !docId) { console.error('Usage: node scripts/build-book.mjs <YYYY-MM> <doc> <es|pt|en>'); process.exit(1); }
const data = JSON.parse(readFileSync(join(ROOT, 'data', month, 'products.json'), 'utf8'));
const copy = JSON.parse(readFileSync(join(ROOT, 'data', month, 'copy.json'), 'utf8'))[lang];
const doc = copy.docs[docId];
const ids = data.documents[docId];
const bookAt = (data.bookStrip || {})[docId] || 'first';
if (!doc || !ids) throw new Error(`Unknown document "${docId}"`);

const UI = {
  es: { code: 'Código', apply: 'Cómo reservar', validity: 'Vigencia', updated: 'Actualizado el', dates: 'Fechas', ship: 'Barco', itinerary: 'Itinerario', route: 'Ruta',
        sailingsTitle: 'Salidas', sailings: 'salidas', allNights: (n) => `todas de ${n} noches`, samePrice: 'misma tarifa para todas', terms: 'Términos y condiciones', of: 'de',
        months: ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'], mon: ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'] },
  pt: { code: 'Código', apply: 'Como reservar', validity: 'Validade', updated: 'Atualizado em', dates: 'Datas', ship: 'Navio', itinerary: 'Roteiro', route: 'Rota',
        sailingsTitle: 'Saídas', sailings: 'saídas', allNights: (n) => `todas de ${n} noites`, samePrice: 'mesma tarifa para todas', terms: 'Termos e condições', of: 'de',
        months: ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'], mon: ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'] },
  en: { code: 'Code', apply: 'How to book', validity: 'Validity', updated: 'Updated', dates: 'Dates', ship: 'Ship', itinerary: 'Itinerary', route: 'Route',
        sailingsTitle: 'Sailings', sailings: 'sailings', allNights: (n) => `all ${n} nights`, samePrice: 'same fare for all', terms: 'Terms and conditions', of: 'of',
        months: ['January','February','March','April','May','June','July','August','September','October','November','December'], mon: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] },
}[lang];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v) => v.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US');
const ymd = (iso) => iso.split('-').map(Number);
const dm = (iso) => { const [, m, d] = ymd(iso); return `${d} ${UI.mon[m - 1]}`; };
const longDate = (iso) => { const [y, m, d] = ymd(iso); return lang === 'en' ? `${UI.months[m - 1]} ${d}, ${y}` : `${d} ${UI.of} ${UI.months[m - 1]} ${UI.of} ${y}`; };
const linkEmails = (s) => s.replace(/([\w.+-]+@[\w-]+\.[\w.]+\w)/g, '<a href="mailto:$1" style="color:inherit;text-decoration:underline;text-decoration-color:rgba(179,79,61,.5);text-underline-offset:1.5px">$1</a>');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const place = (p) => (copy.places || {})[p] || p;
const note = (n) => (copy.notes || {})[n] || n;

// ---- Fonts & logo (licensed, git-ignored) ----
const LIC = join(ROOT, 'template', 'fonts', 'licensed');
const b64 = (p) => readFileSync(p).toString('base64');
for (const f of ['GT-Alpina-Standard-Regular.otf', 'PPNeueMontreal-Regular.ttf']) if (!existsSync(join(LIC, f))) { console.error(`Missing licensed font ${f}: ask João to upload the fonts again.`); process.exit(1); }
const display = [['GT-Alpina-Standard-Regular.otf', 400, 'normal'], ['GT-Alpina-Standard-Medium.otf', 500, 'normal'], ['GT-Alpina-Standard-Regular-Italic.otf', 400, 'italic'], ['GT-Alpina-Standard-Light-Italic.otf', 300, 'italic']]
  .map(([f, w, st]) => `@font-face{font-family:Display;src:url(data:font/otf;base64,${b64(join(LIC, f))}) format('opentype');font-weight:${w};font-style:${st}}`).join('\n');
const body = [['PPNeueMontreal-Regular.ttf', '300 499', 'normal'], ['PPNeueMontreal-Bold.ttf', '500 800', 'normal'], ['PPNeueMontreal-Italic.ttf', '300 499', 'italic'], ['PPNeueMontreal-BoldItalic.ttf', '500 800', 'italic']]
  .map(([f, w, st]) => `@font-face{font-family:Body;src:url(data:font/ttf;base64,${b64(join(LIC, f))}) format('truetype');font-weight:${w};font-style:${st}}`).join('\n');
const logoSrc = `data:image/png;base64,${b64(join(ROOT, 'template', 'assets', 'logo.png'))}`;
const css = readFileSync(join(ROOT, 'template', 'rate-sheet.css'), 'utf8');

// ---- One product section ----
function section(id, i) {
  const p = data.products[id];
  const c = copy.products[id];
  const rows = [...p.sailings].sort((a, b) => a.departure.localeCompare(b.departure) || a.ship.localeCompare(b.ship));
  const uniform = rows.every((s) => p.tiers.every((t) => s.prices[t.key] === t.price));
  if (!uniform) throw new Error(`${id}: per-row prices are not supported in this layout`);
  const nightsSet = [...new Set(rows.map((s) => s.nights))];
  const hasNotes = rows.some((s) => s.notes);
  const groups = [];
  for (const s of rows) { const k = s.departure.slice(0, 7); let g = groups.at(-1); if (!g || g.key !== k) groups.push((g = { key: k, rows: [] })); g.rows.push(s); }
  const summary = [`${rows.length} ${UI.sailings}`, nightsSet.length === 1 ? UI.allNights(nightsSet[0]) : null, UI.samePrice].filter(Boolean).join(' · ');
  const cols = [['month', 25], ['dates', 24], ['ship', 24], ['itin', 0], ['route', 44]];
  if (hasNotes) cols.push(['note', 21]);
  cols.find(([k]) => k === 'itin')[1] = 178 - cols.reduce((a, [, w]) => a + w, 0);
  const th = (k) => ({ month: '', dates: UI.dates, ship: UI.ship, itin: UI.itinerary, route: UI.route, note: '' }[k]);
  const cell = (k, s, j, g) => ({
    month: () => j === 0 ? `<td class="month"><div class="mlabel"><span class="mname">${cap(UI.months[+g.key.slice(5) - 1])}</span>${g.rows.length > 1 ? `<span class="mcount">${g.rows.length} ${UI.sailings}</span>` : ''}</div></td>` : '<td class="month"></td>',
    dates: () => `<td class="dates">${dm(s.departure)} – ${dm(s.return)}</td>`,
    ship: () => `<td class="ship">${esc(s.ship)}</td>`,
    itin: () => `<td class="itin">${esc(s.itinerary)}</td>`,
    route: () => `<td class="route">${esc(place(s.embark))} – ${esc(place(s.disembark))}</td>`,
    note: () => `<td class="note">${esc(note(s.notes))}</td>`,
  }[k])();
  const rates = p.tiers.map((t) => `<div class="rate"><span class="rname">${esc(c.tierLabels[t.key])}</span><span class="leader"></span><span class="rprice"><small>USD</small> ${num(t.price)}</span></div>`).join('')
    + (c.suiteLine ? `<div class="rate sline"><span class="rname">${esc(c.suiteLine[0])}</span><span class="stext">${esc(c.suiteLine[1])}</span></div>` : '');
  const terms = [...copy.termsCommon];
  if (p.excludedSuites) terms.splice(terms.length - 1, 0, (p.excludeAllSuites ? copy.suiteExclAll : copy.suiteExcl).replace('{x}', p.excludedSuites));
  return `<div class="product${i ? ' next' : ''}">
${i ? `<div class="top">${`<img class="logo" src="${logoSrc}" alt="AmaWaterways">`}<span class="meta">${esc(doc.title)} · ${esc(data.code)}</span></div>` : ''}
<section class="hero">
  <div><p class="kicker">${esc(c.kicker)}</p><h1>${esc(c.headline)}</h1><p class="lead">${esc(c.lead)}</p></div>
  <div><p class="rates-h">${esc(copy.ratesHeading)}</p>${rates}<p class="extras">${esc(c.extrasLine)}</p></div>
</section>
${i === 0 && bookAt === 'first' ? '{{BOOK}}' : ''}
<div class="sec"><h2>${esc(c.name)}</h2><span class="sum">${summary}</span></div>
<table>
  <colgroup>${cols.map(([, w]) => `<col style="width:${w}mm">`).join('')}</colgroup>
  <thead><tr>${cols.map(([k]) => `<th>${th(k)}</th>`).join('')}</tr></thead>
  <tbody>${groups.map((g) => g.rows.map((s, j) => `<tr${j === 0 ? ' class="first"' : ''}>${cols.map(([k]) => cell(k, s, j, g)).join('')}</tr>`).join('')).join('')}</tbody>
</table>
<section class="terms">
  <h2>${UI.terms} · ${esc(c.name)}</h2>
  <div class="tcols">
    <dl class="facts">${copy.facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <ul class="conds">${terms.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
  </div>
</section>
</div>`;
}

const ninety = ids.some((id) => data.products[id].ninetyDay) && copy.notice?.text
  ? `<section class="notice one"><p class="nt">${linkEmails(esc(copy.notice.text))}</p></section>` : '';
const book = `<section class="book">
  <div><span class="label">${UI.code}</span><span class="code">${esc(data.code)}</span></div>
  <div><span class="label">${UI.apply}</span><p>${linkEmails(esc(copy.howToApply))}</p></div>
  <div><span class="label">${UI.validity}</span><p>${esc(copy.validity)}</p><p class="upd">${UI.updated} ${longDate(data.updated)}${data.updatedBy ? ` · ${esc(data.updatedBy)}` : ''}</p></div>
</section>${ninety}`;

const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(doc.title)} · ${esc(data.code)}</title>
<style>${display}\n${body}\n${css}</style></head><body>
<div class="top"><img class="logo" src="${logoSrc}" alt="AmaWaterways"><span class="meta">${esc(doc.title)} · ${esc(data.code)}</span></div>
${ids.map(section).join('\n').replace('{{BOOK}}', book)}${bookAt === 'end' ? `<div class="bookend">${book}</div>` : ''}
</body></html>`;

const outDir = join(ROOT, 'output', month);
mkdirSync(outDir, { recursive: true });
const base = `AmaWaterways-Tarifa-Promocional-LATAM-${data.code}-${doc.file}-${data.updated}-${lang.toUpperCase()}`;
writeFileSync(join(outDir, `${base}.html`), html);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.pdf({
  path: join(outDir, `${base}.pdf`), format: 'A4', printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>',
  footerTemplate: `<style>${body}</style><div style="width:100%;font:400 6.6pt Body,Helvetica,sans-serif;color:#A48E7E;padding:0 16mm;display:flex;justify-content:space-between;align-items:flex-end">
    <span>${esc(doc.title)} · ${esc(data.code)} · <span class="pageNumber"></span> / <span class="totalPages"></span></span><img src="${logoSrc}" style="height:4.2mm;width:auto"></div>`,
});
await browser.close();
console.log(`Built output/${month}/${base}.pdf — ${ids.map((id) => `${id} ${data.products[id].sailings.length}`).join(', ')}`);
