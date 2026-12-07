// Builds the monthly advisor email (HTML + plain text + preview PNG) from clean data.
// Usage (from latam-special-prices/): node scripts/build-email.mjs <YYYY-MM> <es|pt|en>
//
// Reads data/<month>/sailings.json and data/<month>/copy.json (campaign.<lang>.email,
// campaign.heroSourceRows, offer tiers/taxes/gratuities) and writes
// output/<month>/email/email-<lang>.html, .txt and -preview.png.
//
// Rules baked in: no promo code and no "BCA" anywhere (the build fails if either
// appears), table layout with inline CSS, 600px max, Georgia/Arial fallbacks,
// colours only from brand/amawaterways-brand.md. Nothing is sent.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Multi-product version (Dec 2026): node scripts/build-email-book.mjs <YYYY-MM> <europe|exotics> <es|pt|en>
const [month, set, lang = 'es'] = process.argv.slice(2);
if (!month || !set || !['es', 'pt', 'en'].includes(lang)) {
  console.error('Usage: node scripts/build-email-book.mjs <YYYY-MM> <set> <es|pt|en>');
  process.exit(1);
}

const DATA = join(ROOT, 'data', month);
const OUT = join(ROOT, 'output', month, 'email', set);
const LOGO = 'amawaterways-logo.png';
const RES_EMAIL = 'latamreservas@amawaterways.com';
const book = JSON.parse(readFileSync(join(DATA, 'products.json'), 'utf8'));
const copyAll = JSON.parse(readFileSync(join(DATA, 'copy.json'), 'utf8'));
const cl = copyAll[lang];
const pids = book.documents[set];
const social = copyAll.campaign[lang][set].social;
const base = { title: cl.title, kicker: cl.products.europe.kicker, validity: cl.validity, ratesHeading: cl.ratesHeading,
  headline: set === 'europe' ? cl.products.europe.headline : social.opening.headline };
const camp = copyAll.campaign?.[lang]?.[set]?.email;
if (!camp) throw new Error(`copy.json has no campaign.${lang}.${set}.email block`);
const offer = { code: book.code, ...book.products[pids[0]] };
const sailings = pids.flatMap((id) => book.products[id].sailings.map((x) => ({ ...x, product: id })));
const N = sailings.length;
const YEAR = offer.extras.year;
const place = (p) => (cl.places || {})[p] || p;

// ---- Palette (brand/amawaterways-brand.md only) --------------------------
const C = {
  vivace: '#B34F3D', ivory: '#E8E6D8', bassoon: '#231A11', allegretto: '#A48E7E', white: '#FFFFFF',
  bassoon70: '#655F58', // Bassoon at 70% flattened over white (Outlook ignores rgba)
};
const SERIF = "'GT Alpina', Georgia, 'Times New Roman', serif";
const SANS = "'PP Neue Montreal', Helvetica, Arial, sans-serif";

// ---- Language strings (campaign copy comes from copy.json) ---------------
const UI = {
  es: {
    htmlLang: 'es', cur: 'USD', locale: 'en-US',
    title: base.title || 'Tarifa Promocional LATAM',
    kicker: base.kicker || 'Mejor categoría disponible',
    headline: base.headline || `Una tarifa fija para Europa en ${YEAR}.`,
    ratesHeading: `${base.ratesHeading || 'Tarifa por persona'}, ${N} salidas`,
    tiers: base.tierLabels || { ventana: 'Ventana', balcon_frances: 'Balcón Francés', doble_balcon: 'Doble Balcón' },
    extras: (t, g) => `Más impuestos (USD ${t}) y propinas (USD ${g}) por persona en ${YEAR}.`,
    howTo: 'Cómo reservar',
    howToLine: 'Si tienes acceso al sistema de reservas, haz la reserva y escríbenos a latamreservas@amawaterways.com con el número de reserva para que apliquemos la tarifa. Si lo prefieres, escríbenos directamente y nosotros hacemos la reserva por ti.',
    heroesHeading: (n) => `${['', 'Una salida', 'Dos salidas', 'Tres salidas', 'Cuatro salidas', 'Cinco salidas'][n]} para empezar`,
    button: `Ver las ${N} salidas`,
    pdfLine: `Hoja de tarifas en PDF, con las ${N} salidas y las condiciones. Uso exclusivo de agencias.`,
    txtPdf: `Ver las ${N} salidas (PDF)`,
    terms: (o) => [
      o.commission === 'standard' ? 'Comisión estándar.' : null,
      `FIT: ${o.fit ? 'sí' : 'no'}; grupos: ${o.groups ? 'sí' : 'no'}.`,
      `Ocupación sencilla: suplemento del ${o.singleSupplementPct}%.`,
      'No aplica a categorías Suite ni a la categoría AA+.',
      'No combinable con grupos ni con otras promociones.',
      base.validity || 'Sin fecha límite de reserva. La tarifa se mantiene mientras haya disponibilidad y puede cambiar o retirarse sin previo aviso.',
      'Condiciones completas en la hoja de tarifas.',
    ].filter(Boolean).join(' '),
    footer: 'Recibe este correo como agente de viajes de la red AmaWaterways en Latinoamérica.',
    unsub: 'Cancelar suscripción',
    mon: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  },
  pt: {
    htmlLang: 'pt-BR', cur: 'US$', locale: 'pt-BR',
    title: base.title || 'Tarifa Promocional LATAM',
    kicker: base.kicker || 'Melhor categoria disponível',
    headline: base.headline || `Uma tarifa fixa para a Europa em ${YEAR}.`,
    ratesHeading: `${base.ratesHeading || 'Tarifa por pessoa'}, ${N} saídas`,
    tiers: base.tierLabels || { ventana: 'Janela', balcon_frances: 'Varanda Francesa', doble_balcon: 'Varanda Dupla' },
    extras: (t, g) => `Mais taxas (US$ ${t}) e gorjetas (US$ ${g}) por pessoa em ${YEAR}.`,
    howTo: 'Como reservar',
    howToLine: 'Se você tem acesso ao sistema de reservas, faça a reserva e envie o número para latamreservas@amawaterways.com pedindo o ajuste da tarifa. Se preferir, é só nos escrever que fazemos a reserva por você.',
    heroesHeading: (n) => `${['', 'Uma saída', 'Duas saídas', 'Três saídas', 'Quatro saídas', 'Cinco saídas'][n]} para começar`,
    button: `Ver as ${N} saídas`,
    pdfLine: `Tabela de tarifas em PDF, com as ${N} saídas e as condições. Uso exclusivo de agências.`,
    txtPdf: `Ver as ${N} saídas (PDF)`,
    terms: (o) => [
      o.commission === 'standard' ? 'Comissão padrão.' : null,
      `FIT: ${o.fit ? 'sim' : 'não'}; grupos: ${o.groups ? 'sim' : 'não'}.`,
      `Ocupação individual: suplemento de ${o.singleSupplementPct}%.`,
      'Não se aplica às categorias Suíte nem à categoria AA+.',
      'Não combinável com grupos nem com outras promoções.',
      base.validity || 'Sem prazo final para reservar. A tarifa vale enquanto houver disponibilidade e pode mudar ou ser retirada sem aviso prévio.',
      'Condições completas na tabela de tarifas.',
    ].filter(Boolean).join(' '),
    footer: 'Você recebe este e-mail como agente de viagens da rede AmaWaterways na América Latina.',
    unsub: 'Cancelar inscrição',
    mon: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  },
  en: {
    htmlLang: 'en', cur: 'USD', locale: 'en-US',
    title: base.title || 'LATAM Promotional Fare',
    kicker: base.kicker || 'Best category available',
    headline: base.headline || `One fixed fare for Europe in ${YEAR}.`,
    ratesHeading: `${base.ratesHeading || 'Fare per person'}, ${N} sailings`,
    tiers: base.tierLabels || { ventana: 'Window', balcon_frances: 'French Balcony', doble_balcon: 'Twin Balcony' },
    extras: (t, g) => `Plus taxes (USD ${t}) and gratuities (USD ${g}) per person in ${YEAR}.`,
    howTo: 'How to book',
    howToLine: "If you have access to the booking system, make the reservation and email the booking number to latamreservas@amawaterways.com, asking us to apply the fare. Or simply write to us and we'll take care of the booking for you.",
    heroesHeading: (n) => `${['', 'One sailing', 'Two sailings', 'Three sailings', 'Four sailings', 'Five sailings'][n]} to start with`,
    button: `See all ${N} sailings`,
    pdfLine: `Rate sheet (PDF) with all ${N} sailings and the terms. For travel advisors only.`,
    txtPdf: `See all ${N} sailings (PDF)`,
    terms: (o) => [
      o.commission === 'standard' ? 'Standard commission.' : null,
      `FIT: ${o.fit ? 'yes' : 'no'}; groups: ${o.groups ? 'yes' : 'no'}.`,
      `Single occupancy: ${o.singleSupplementPct}% supplement.`,
      'Not valid for Suite categories AA and above.',
      'Not combinable with groups or other promotions.',
      base.validity || 'No booking deadline. The fare holds while availability lasts and may change or be withdrawn without notice.',
      'Full terms on the rate sheet.',
    ].filter(Boolean).join(' '),
    footer: 'You receive this email as a travel advisor in the AmaWaterways network in Latin America.',
    unsub: 'Unsubscribe',
    mon: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
}[lang];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (v) => v.toLocaleString(UI.locale);
const money = (v) => `${UI.cur} ${num(v)}`;
const ymd = (iso) => iso.split('-').map(Number);
const dm = (iso) => { const [, m, d] = ymd(iso); return `${d} ${UI.mon[m - 1]}`; };

// ---- Heroes: campaign.heroSourceRows, shown in date order ----------------
const heroes = copyAll.campaign.heroes[set].map(([pid, ship, dep]) => {
  const x = sailings.find((y) => y.product === pid && y.ship === ship && y.departure === dep);
  if (!x) throw new Error(`Hero ${pid} ${ship} ${dep} not found`);
  return x;
}).sort((a, b) => a.departure.localeCompare(b.departure));
const groups = pids.map((id) => ({ id, name: cl.products[id].name, extras: cl.products[id].extrasLine.split(/(?<=\.)\s+/)[0], suite: cl.products[id].suiteLine,
  tiers: book.products[id].tiers.map((t) => ({ label: cl.products[id].tierLabels[t.key], price: t.price })) }));
const extrasLine = '';
const NV = { es: 'no aplica', pt: 'não se aplica', en: 'not valid for' }[lang];
const SU = { es: 'a Suite', pt: 'à Suíte', en: 'Suite' }[lang];
const ALLS = { es: 'a suites ni a la categoría', pt: 'às suítes nem à categoria', en: 'suites or category' }[lang];
const exclText = pids.filter((id) => book.products[id].excludedSuites).map((id) => {
  const q = book.products[id];
  return `${cl.products[id].name}: ${NV} ${q.excludeAllSuites ? `${ALLS} ${q.excludedSuites}` : `${SU} ${q.excludedSuites}`}.`;
}).join(' ');
const termsLine = {
  es: `Comisión estándar. FIT: sí; grupos: no. Ocupación sencilla: suplemento del 50%. ${exclText ? exclText + ' ' : ''}Propinas distintas según el destino. No combinable con grupos ni con otras promociones. ${cl.validity} Condiciones completas en la hoja de tarifas.`,
  pt: `Comissão padrão. FIT: sim; grupos: não. Ocupação individual: suplemento de 50%. ${exclText ? exclText + ' ' : ''}Gorjetas diferentes conforme o destino. Não combinável com grupos nem com outras promoções. ${cl.validity} Condições completas na tabela de tarifas.`,
  en: `Standard commission. FIT: yes; groups: no. Single occupancy: 50% supplement. ${exclText ? exclText + ' ' : ''}Gratuities differ by destination. Not combinable with groups or other promotions. ${cl.validity} Full terms on the rate sheet.`,
}[lang];

// ---- HTML ---------------------------------------------------------------
const td = (pad, style, inner, cls = 'px') => `<tr><td class="${cls}" style="padding:${pad};${style}">${inner}</td></tr>`;
const italicLabel = (color) => `font-family:${SERIF};font-style:italic;font-size:15px;line-height:20px;color:${color};`;
const preheaderPad = '&#847;&zwnj;&nbsp;'.repeat(8);

const tierRows = groups.map((g) => {
  const f = `font-family:${SERIF};font-size:18px;line-height:24px;color:${C.bassoon};`;
  const head = `<tr><td colspan="2" style="padding:${g === groups[0] ? 6 : 22}px 0 2px 0;${italicLabel(C.vivace)}">${esc(g.name)}</td></tr>`;
  const rows = g.tiers.map((t) => `<tr><td style="padding:9px 0;border-bottom:1px dotted ${C.allegretto};${f}">${esc(t.label)}</td><td align="right" style="padding:9px 0;border-bottom:1px dotted ${C.allegretto};${f}white-space:nowrap;">${esc(money(t.price))}</td></tr>`).join('');
  const suite = g.suite ? `<tr><td colspan="2" style="padding:9px 0;border-bottom:1px dotted ${C.allegretto};font-family:${SANS};font-size:14px;line-height:21px;color:${C.bassoon};"><span style="${f}">${esc(g.suite[0])}</span><br>${esc(g.suite[1])}</td></tr>` : '';
  const ex = `<tr><td colspan="2" style="padding:8px 0 0 0;font-family:${SANS};font-size:13px;line-height:19px;color:${C.bassoon70};">${esc(g.extras)}</td></tr>`;
  return head + rows + suite + ex;
}).join('\n');

const heroRows = heroes.map((s, i) => {
  const bt = i === 0 ? '' : `border-top:1px solid ${C.ivory};`;
  const note = (n) => (cl.notes || {})[n] || n;
  const tag = s.notes ? `<br><span style="font-family:${SERIF};font-style:italic;font-size:14px;color:${C.vivace};">${esc(note(s.notes))}</span>` : '';
  return `<tr><td valign="top" width="120" class="stack sd" style="padding:16px 12px 16px 0;${bt}font-family:${SERIF};font-size:17px;line-height:22px;color:${C.bassoon};white-space:nowrap;">${dm(s.departure)} – ${dm(s.return)}<br><span style="font-family:${SANS};font-size:13px;color:${C.bassoon70};">${ymd(s.departure)[0]}</span></td>
<td valign="top" class="stack si" style="padding:16px 0;${bt}"><span style="font-family:${SERIF};font-size:18px;line-height:24px;color:${C.bassoon};">${esc(s.itinerary)}</span><br><span style="font-family:${SANS};font-size:14px;line-height:21px;color:${C.bassoon70};">${esc(s.ship)} · ${esc(place(s.embark))} – ${esc(place(s.disembark))}</span>${tag}</td></tr>`;
}).join('\n');

const html = `<!DOCTYPE html>
<html lang="${UI.htmlLang}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(UI.title)} ${YEAR} · AmaWaterways</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
@media only screen and (max-width:620px) {
  .wrap { width:100% !important; }
  .px { padding-left:24px !important; padding-right:24px !important; }
  .stack { display:block !important; width:100% !important; white-space:normal !important; }
  .stack { box-sizing:border-box !important; padding-right:0 !important; }
  .sd { padding-bottom:2px !important; }
  .si { border-top:0 !important; padding-top:0 !important; }
  .h1 { font-size:28px !important; line-height:34px !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background-color:${C.ivory};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.ivory};">${esc(camp.preheader)}${preheaderPad}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${C.ivory};">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:${C.white};">

${td('32px 40px 0 40px', 'font-size:0;line-height:0;', `<img src="${LOGO}" width="240" height="32" alt="AmaWaterways" style="display:block;width:240px;height:32px;border:0;outline:none;text-decoration:none;">`)}
${td('14px 40px 0 40px', italicLabel(C.bassoon70), esc(UI.title))}

${td('28px 40px 0 40px', '', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.bassoon};font-size:0;line-height:0;">&nbsp;</td></tr></table>`)}

${td('20px 40px 0 40px', italicLabel(C.vivace), esc(UI.kicker))}
${td('6px 40px 0 40px', `font-family:${SERIF};font-size:32px;line-height:38px;color:${C.bassoon};font-weight:normal;`, esc(UI.headline), 'px h1')}
${td('16px 40px 0 40px', `font-family:${SANS};font-size:16px;line-height:25px;color:${C.bassoon};`, esc(camp.opening))}

${td('28px 40px 0 40px', italicLabel(C.bassoon70), esc(UI.ratesHeading))}
${td('4px 40px 0 40px', '', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">\n${tierRows}\n</table>`)}

${td('24px 40px 0 40px', '', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${C.ivory};"><tr><td style="padding:18px 20px;">
<span style="${italicLabel(C.bassoon70)}">${esc(UI.howTo)}</span><br>
<span style="font-family:${SANS};font-size:15px;line-height:23px;color:${C.bassoon};">${esc(UI.howToLine).replace(RES_EMAIL, `<a href="mailto:${RES_EMAIL}" style="color:${C.vivace};text-decoration:underline;">${RES_EMAIL}</a>`)}</span>
</td></tr></table>`)}

${td('32px 40px 0 40px', italicLabel(C.bassoon70), esc(UI.heroesHeading(heroes.length)))}
${td('4px 40px 0 40px', '', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">\n${heroRows}\n</table>`)}

<tr><td align="center" class="px" style="padding:28px 40px 0 40px;">
<!--[if mso]><v:rect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="{{PDF_URL}}" style="height:50px;v-text-anchor:middle;width:280px;" stroke="f" fillcolor="${C.vivace}"><w:anchorlock/><center style="color:${C.white};font-family:Arial,sans-serif;font-size:16px;">${esc(UI.button)}</center></v:rect><![endif]-->
<!--[if !mso]><!--><a href="{{PDF_URL}}" style="display:inline-block;background-color:${C.vivace};color:${C.white};font-family:${SANS};font-size:16px;line-height:50px;text-decoration:none;padding:0 36px;mso-hide:all;">${esc(UI.button)}</a><!--<![endif]-->
</td></tr>
<tr><td align="center" class="px" style="padding:10px 40px 0 40px;font-family:${SANS};font-size:13px;line-height:19px;color:${C.bassoon70};">${esc(UI.pdfLine)}</td></tr>

${td('32px 40px 0 40px', `font-family:${SANS};font-size:16px;line-height:25px;color:${C.bassoon};`, esc(camp.closing))}

<tr><td class="px" style="padding:20px 40px 32px 40px;">
<span style="font-family:${SERIF};font-size:18px;line-height:24px;color:${C.bassoon};">{{NOMBRE}}</span><br>
<span style="font-family:${SANS};font-size:14px;line-height:21px;color:${C.bassoon70};">{{CARGO}} · AmaWaterways</span><br>
<span style="font-family:${SANS};font-size:14px;line-height:21px;color:${C.bassoon};"><a href="mailto:{{EMAIL}}" style="color:${C.vivace};text-decoration:underline;">{{EMAIL}}</a> · {{TELEFONO}}</span>
</td></tr>

</table>
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
${td('20px 40px 0 40px', `font-family:${SANS};font-size:12px;line-height:18px;color:${C.bassoon70};`, esc(termsLine))}
${td('12px 40px 8px 40px', `font-family:${SANS};font-size:12px;line-height:18px;color:${C.bassoon70};`, `${esc(UI.footer)} <a href="{{UNSUBSCRIBE}}" style="color:${C.bassoon70};text-decoration:underline;">${esc(UI.unsub)}</a>`)}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>
`;

// ---- Plain text ---------------------------------------------------------
const leader = (label) => `  ${label} ${'.'.repeat(Math.max(3, 22 - [...label].length))} `;
const txt = [
  'AmaWaterways',
  UI.title,
  '',
  UI.headline,
  '',
  camp.opening,
  '',
  UI.ratesHeading,
  ...groups.flatMap((g) => [g.name, ...g.tiers.map((t) => `${leader(t.label)}${money(t.price)}`), ...(g.suite ? [`  ${g.suite[0]}: ${g.suite[1]}`] : []), `  ${g.extras}`, '']),
  '',
  `${UI.howTo}: ${UI.howToLine.charAt(0).toLowerCase()}${UI.howToLine.slice(1)}`,
  '',
  UI.heroesHeading(heroes.length),
  '',
  ...heroes.flatMap((s) => [
    `${dm(s.departure)} – ${dm(s.return)} ${ymd(s.departure)[0]}: ${s.itinerary}${s.notes ? ` (${(cl.notes || {})[s.notes] || s.notes})` : ''}`,
    `  ${s.ship} · ${place(s.embark)} – ${place(s.disembark)}`,
  ]),
  '',
  `${UI.txtPdf}: {{PDF_URL}}`,
  '',
  camp.closing,
  '',
  '{{NOMBRE}}',
  '{{CARGO}} · AmaWaterways',
  '{{EMAIL}} · {{TELEFONO}}',
  '',
  '--',
  termsLine,
  '',
  `${UI.unsub}: {{UNSUBSCRIBE}}`,
  '',
].join('\n');

// ---- Guard: the promo code and trade jargon never leave the PDF ----------
const forbidden = [offer.code, 'BCALAC'].filter(Boolean);
for (const [name, body] of [['html', html], ['txt', txt], ['subjects/preheader', [...camp.subjectOptions, camp.preheader].join('\n')]]) {
  for (const f of forbidden) if (body.includes(f)) throw new Error(`Forbidden "${f}" in email ${name}`);
  if (/\bBCA\b/.test(body)) throw new Error(`Forbidden "BCA" in email ${name}`);
}

// Logo travels beside the HTML; upload it with the email in the sending tool.
// ---- Write + preview ----------------------------------------------------
mkdirSync(OUT, { recursive: true });
const htmlPath = join(OUT, `email-${lang}.html`);
writeFileSync(htmlPath, html);
copyFileSync(join(ROOT, 'template', 'assets', 'amawaterways-logo-email.png'), join(OUT, LOGO));
writeFileSync(join(OUT, `email-${lang}.txt`), txt);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 680, height: 800 } });
await page.goto('file://' + htmlPath);
await page.screenshot({ path: join(OUT, `email-${lang}-preview.png`), fullPage: true });
await browser.close();

console.log(`email-${lang}: ${N} sailings, heroes ${heroes.map((h) => h.ship + ' ' + h.departure).join(', ')} -> ${OUT}`);
