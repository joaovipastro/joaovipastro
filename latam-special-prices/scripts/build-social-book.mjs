// Social assets for the monthly AmaWaterways LATAM special-price list.
// Multi-product version (Dec 2026): node scripts/build-social-book.mjs <YYYY-MM> <europe|exotics> <es|pt|en>
// Reads data/<month>/products.json and copy.json (campaign.<lang>.<set>.social).
// Reads data/<month>/sailings.json (every price) and data/<month>/copy.json
// (campaign wording), writes HTML sources to output/<month>/social/src/ and
// PNGs to output/<month>/social/.
// Fonts: licensed GT Alpina + PP Neue Montreal, embedded as base64 only at
// render time (the saved HTML references the git-ignored files by path).
// Logo: if template/assets/logo.svg or logo.png exists it replaces the typed
// "AmaWaterways" placeholder automatically.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..'); // latam-special-prices/
const month = process.argv[2];
const set = process.argv[3];
const lang = process.argv[4] || 'es';
const DATA = join(ROOT, 'data', month);
const OUT = join(ROOT, 'output', month, 'social', set, lang);
const SRC = join(OUT, 'src');
mkdirSync(SRC, { recursive: true });

const book = JSON.parse(readFileSync(join(DATA, 'products.json'), 'utf8'));
const copyAll = JSON.parse(readFileSync(join(DATA, 'copy.json'), 'utf8'));
const copy = copyAll[lang];
const camp = copyAll.campaign[lang][set].social;
const pids = book.documents[set];
if (!pids) throw new Error('Unknown set ' + set);

// ---- Palette (brand/amawaterways-brand.md only) -------------------------
const C = {
  vivace: '#B34F3D', ivory: '#E8E6D8', bassoon: '#231A11', allegretto: '#A48E7E',
  riverbed: '#1B2932', baroque: '#5B1C1C',
};
const ivoryA = (a) => `rgba(232,230,216,${a})`;
const bassoonA = (a) => `rgba(35,26,17,${a})`;

// ---- Fonts --------------------------------------------------------------
const LIC = join(ROOT, 'template', 'fonts', 'licensed');
const FONTS = [
  ['GT Alpina', 'GT-Alpina-Standard-Regular.otf', 400, 'normal', 'opentype'],
  ['GT Alpina', 'GT-Alpina-Standard-Medium.otf', 500, 'normal', 'opentype'],
  ['GT Alpina', 'GT-Alpina-Standard-Regular-Italic.otf', 400, 'italic', 'opentype'],
  ['GT Alpina', 'GT-Alpina-Standard-Light-Italic.otf', 300, 'italic', 'opentype'],
  ['GT Alpina Condensed', 'GT-Alpina-Condensed-Regular.otf', 400, 'normal', 'opentype'],
  ['PP Neue Montreal', 'PPNeueMontreal-Regular.ttf', 400, 'normal', 'truetype'],
  ['PP Neue Montreal', 'PPNeueMontreal-Bold.ttf', 700, 'normal', 'truetype'],
  ['PP Neue Montreal', 'PPNeueMontreal-Italic.ttf', 400, 'italic', 'truetype'],
  ['PP Neue Montreal', 'PPNeueMontreal-BoldItalic.ttf', 700, 'italic', 'truetype'],
];
const missing = FONTS.filter(([, f]) => !existsSync(join(LIC, f)));
if (missing.length) {
  console.error('WARNING: licensed fonts missing (' + missing.map((m) => m[1]).join(', ') + '). Not brand-final: ask João to upload them again.');
  process.exit(1);
}
const fontCss = (embed) => FONTS.map(([fam, f, w, st, fmt]) => {
  const src = embed
    ? `data:font/${fmt === 'opentype' ? 'otf' : 'ttf'};base64,${readFileSync(join(LIC, f)).toString('base64')}`
    : relative(SRC, join(LIC, f));
  return `@font-face{font-family:'${fam}';src:url("${src}") format('${fmt}');font-weight:${w};font-style:${st};font-display:block}`;
}).join('\n');

// ---- Logo (placeholder until template/assets/logo.* exists) ----------------
const ASSETS = join(ROOT, 'template', 'assets');
function logo(colour) {
  const svg = join(ASSETS, 'logo.svg');
  const png = join(ASSETS, 'logo.png');
  if (existsSync(svg)) return `<img class="logo" src="data:image/svg+xml;base64,${readFileSync(svg).toString('base64')}" alt="AmaWaterways">`;
  // On dark grounds (Ivory type) use the reversed Ivory logo when available.
  const ivory = join(ASSETS, 'logo-ivory.png');
  if (colour === C.ivory && existsSync(ivory)) return `<img class="logo" src="data:image/png;base64,${readFileSync(ivory).toString('base64')}" alt="AmaWaterways">`;
  if (existsSync(png)) return `<img class="logo" src="data:image/png;base64,${readFileSync(png).toString('base64')}" alt="AmaWaterways">`;
  return `<span class="wordmark" style="color:${colour}">AmaWaterways</span>`;
}

// ---- Formatting -----------------------------------------------------------
const L = {
  es: {
    months: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    mon: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'],
    from: 'Desde', perPerson: 'por persona', ship: 'A bordo del', dates: 'Fechas', nights: (n) => `${n} noches`,
    small: 'En ocupación doble. Más impuestos y propinas. Sujeto a disponibilidad.',
    sailings: (n, nights) => `${n} salidas de ${nights} noches`,
    agent: 'Consulte a su agente de viajes.',
    of: 'de',
    money: (v) => 'USD ' + v.toLocaleString('en-US'),
  },
  pt: {
    months: ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    mon: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    from: 'A partir de', perPerson: 'por pessoa', ship: 'A bordo do', dates: 'Datas', nights: (n) => `${n} noites`,
    small: 'Em ocupação dupla. Mais taxas e gorjetas. Sujeito a disponibilidade.',
    sailings: (n, nights) => `${n} saídas de ${nights} noites`,
    agent: 'Consulte seu agente de viagens.',
    of: 'de',
    money: (v) => 'US$ ' + v.toLocaleString('de-DE'),
  },
  en: {
    months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    mon: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    from: 'From', perPerson: 'per person', ship: 'On board', dates: 'Dates', nights: (n) => `${n} nights`,
    small: 'Double occupancy. Plus taxes and gratuities. Subject to availability.',
    sailings: (n, nights) => `${n} ${nights}-night sailings`,
    agent: 'Ask your travel advisor.',
    of: '',
    money: (v) => 'USD ' + v.toLocaleString('en-US'),
  },
}[lang];

const d = (iso) => { const [y, m, dd] = iso.split('-').map(Number); return { y, m: m - 1, d: dd }; };
function dateRange(a, b, short = false) {
  const A = d(a), B = d(b);
  const M = short ? L.mon : L.months;
  const sep = short || !L.of ? ' ' : ` ${L.of} `;
  if (A.y === B.y && A.m === B.m) return `${A.d} – ${B.d}${sep}${M[A.m]}${short ? ' ' : sep}${A.y}`;
  return `${A.d}${sep}${M[A.m]} – ${B.d}${sep}${M[B.m]}${short ? ' ' : sep}${B.y}`;
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Typographic binding: short words stick to the next word, numbers to what
// follows, and the last two words never split (no widows, no dangling "a").
const SHORT = /(^|[\s ])(a|al|de|del|en|el|la|las|los|y|e|o|por|su|do|da|dos|das|no|na|em|ao|à|às)\s/gi;
const nb = (s) => {
  let t = s, prev;
  do { prev = t; t = t.replace(SHORT, '$1$2 '); } while (t !== prev);
  t = t.replace(/(\d)\s/g, '$1 ');
  return t.replace(/ (\S+)$/, ' $1');
};

// ---- Data -------------------------------------------------------------------
const sailings = pids.flatMap((id) => book.products[id].sailings.map((x) => ({ ...x, product: id })))
  .sort((a, b) => a.departure.localeCompare(b.departure));
const minPrice = (s) => Math.min(...Object.values(s.prices));
const fromAll = Math.min(...sailings.map(minPrice));
const nightsSet = [...new Set(sailings.map((s) => s.nights))];
const nightsAll = nightsSet.length === 1 ? nightsSet[0] : null;
const heroes = copyAll.campaign.heroes[set].map(([pid, ship, dep], i) => {
  const s = sailings.find((x) => x.product === pid && x.ship === ship && x.departure === dep);
  const c = camp.heroes[i];
  if (!s || !c) throw new Error('Hero ' + pid + ' ' + ship + ' ' + dep + ' missing');
  return { s, c };
});
const groups = pids.map((id) => ({ id, name: copy.products[id].name, suite: copy.products[id].suiteLine,
  tiers: book.products[id].tiers.map((t) => ({ label: copy.products[id].tierLabels[t.key], price: t.price })) }));
const tiers = groups[0].tiers;
const place = (p) => (copy.places || {})[p] || p;
const AND = { es: ' y ', pt: ' e ', en: ' and ' }[lang];
const listJoin = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + AND + a.at(-1);
const year = book.products[pids[0]].extras.year;
const gratList = listJoin(pids.map((id) => `${L.money(book.products[id].extras.gratuities)} ${{ es: 'en', pt: 'em', en: 'on' }[lang]} ${copy.products[id].name}`));
const taxes = book.products[pids[0]].extras.taxes;
// ---- Shared CSS -------------------------------------------------------------
const baseCss = (w, h) => `
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:${w}px;height:${h}px;overflow:hidden}
body{font-family:'PP Neue Montreal';-webkit-font-smoothing:antialiased;font-feature-settings:'kern' 1}
.card{position:relative;width:${w}px;height:${h}px;display:flex;flex-direction:column}
.alp{font-family:'GT Alpina';font-weight:400}
.it{font-family:'GT Alpina';font-style:italic;font-weight:400}
.wordmark{font-family:'GT Alpina';font-weight:400;font-size:34px;letter-spacing:-0.005em;line-height:1}
.logo{height:62px;width:auto;display:block}
.top{display:flex;justify-content:space-between;align-items:baseline}
.kicker{font-family:'GT Alpina';font-style:italic;font-size:30px;line-height:1}
h1{font-family:'GT Alpina';font-weight:400;letter-spacing:-0.018em;text-wrap:balance}
.line{text-wrap:pretty}
.rule{height:1px;width:100%}
.price{display:flex;align-items:baseline;gap:22px;white-space:nowrap}
.price .from{font-family:'GT Alpina';font-style:italic;font-size:38px}
.price .amt{font-family:'GT Alpina';font-weight:400;font-size:104px;letter-spacing:-0.02em;line-height:.9}
.price .pp{font-size:30px}
.small{font-size:22px;line-height:1.35}
.leaders{display:flex;align-items:baseline;gap:18px}
.leaders .dots{flex:1;height:2px;align-self:baseline;transform:translateY(-6px);
  background-image:radial-gradient(circle,currentColor 1.3px,transparent 1.6px);background-size:12px 4px;background-repeat:repeat-x;background-position:left center}
`;

function themeOf(ground) {
  if (ground === 'ivory') return { bg: C.ivory, fg: C.bassoon, soft: bassoonA(0.7), hair: C.allegretto, accent: C.vivace, dots: C.allegretto };
  const bg = ground === 'baroque' ? C.baroque : C.riverbed;
  return { bg, fg: C.ivory, soft: ivoryA(0.72), hair: ivoryA(0.32), accent: C.ivory, dots: ivoryA(0.45) };
}

function page(w, h, body, embed) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>${fontCss(embed)}\n${baseCss(w, h)}</style></head><body>${body}</body></html>`;
}

// ---- Feed cards 1080x1350 -----------------------------------------------------
const PAD = 96;

function heroCard({ s, c }, ground) {
  const t = themeOf(ground);
  const long = c.headline.length > 34; // long headlines get more room, short ones keep the approved layout
  const D = d(s.departure);
  return `<div class="card" style="background:${t.bg};color:${t.fg};padding:${PAD}px ${PAD}px ${PAD - 8}px">
  <div class="top">${logo(t.fg)}<span class="kicker" style="color:${t.accent}">${cap(L.months[D.m])} ${D.y}</span></div>
  <div style="margin-top:${long ? 120 : 170}px;margin-bottom:56px">
    <h1 style="font-size:${long ? 108 : 118}px;line-height:1.0;max-width:860px">${nb(c.headline)}</h1>
    <p class="line" style="margin-top:${long ? 38 : 44}px;font-size:34px;line-height:1.38;max-width:800px;color:${t.soft}">${nb(c.line)}</p>
  </div>
  <div style="margin-top:auto">
    <div class="rule" style="background:${t.hair}"></div>
    <div style="display:flex;gap:64px;padding:30px 0 34px">
      <div><div class="it" style="font-size:26px;color:${t.soft}">${L.ship}</div><div class="alp" style="font-size:42px;margin-top:10px">${s.ship}</div></div>
      <div><div class="it" style="font-size:26px;color:${t.soft}">${L.dates} · ${L.nights(s.nights)}</div><div class="alp" style="font-size:42px;margin-top:10px">${dateRange(s.departure, s.return)}</div></div>
    </div>
    <div class="rule" style="background:${t.hair}"></div>
    <div class="price" style="margin-top:40px"><span class="from" style="color:${t.accent}">${L.from}</span><span class="amt">${L.money(minPrice(s))}</span><span class="pp" style="color:${t.soft}">${L.perPerson}</span></div>
    <p class="small" style="margin-top:22px;color:${t.soft}">${L.small}</p>
  </div>
</div>`;
}

function openingCard() {
  const t = themeOf('riverbed');
  const first = d(sailings[0].departure), last = d(sailings[sailings.length - 1].departure);
  return `<div class="card" style="background:${t.bg};color:${t.fg};padding:${PAD}px ${PAD}px ${PAD - 8}px">
  <div class="top">${logo(t.fg)}<span class="kicker" style="color:${t.soft}">${cap(L.months[first.m])} – ${L.months[last.m]} ${last.y}</span></div>
  <div style="margin-top:auto">
    <h1 style="font-size:150px;line-height:.98;max-width:880px">${nb(camp.opening.headline)}</h1>
    <p class="line" style="margin-top:52px;font-size:38px;line-height:1.35;max-width:760px;color:${t.soft}">${nb(camp.opening.line)}</p>
  </div>
  <div style="margin-top:auto">
    <div class="rule" style="background:${t.hair}"></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:40px">
      <div class="price"><span class="from">${L.from}</span><span class="amt">${L.money(fromAll)}</span><span class="pp" style="color:${t.soft}">${L.perPerson}</span></div>
    </div>
    <p class="small" style="margin-top:22px;color:${t.soft}">${nightsAll ? L.sailings(sailings.length, nightsAll) + '. ' : ''}${L.small}</p>
  </div>
</div>`;
}

function closingCard() {
  const t = themeOf('ivory');
  const [first, second] = camp.closing.line.split(/(?<=\.)\s+/);
  const extras = {
    en: `Fares per person in double occupancy, in the best category available at the time of booking. Plus taxes (${L.money(taxes)}) and gratuities per person in ${year}: ${gratList}. Subject to availability.`,
    es: `Tarifas por persona en ocupación doble, en la mejor categoría disponible al reservar. Más impuestos (${L.money(taxes)}) y propinas por persona en ${year}: ${gratList}. Sujeto a disponibilidad.`,
    pt: `Tarifas por pessoa em ocupação dupla, na melhor categoria disponível no momento da reserva. Mais taxas (${L.money(taxes)}) e gorjetas por pessoa em ${year}: ${gratList}. Sujeito a disponibilidade.`,
  }[lang];
  const suiteShort = { es: (v) => `${v} de descuento sobre la tarifa de catálogo`, pt: (v) => `${v} de desconto sobre a tarifa de catálogo`, en: (v) => `${v} off the brochure fare` }[lang];
  const grp = groups.map((g) => `<div style="margin-top:26px">
      <div class="it" style="font-size:30px;color:${t.accent};margin-bottom:10px">${g.name}</div>
      <div style="display:flex;flex-direction:column;gap:12px;font-size:36px">
      ${g.tiers.map((x) => `<div class="leaders"><span class="alp">${x.label}</span><span class="dots" style="color:${t.dots}"></span><span class="alp">${L.money(x.price)}</span></div>`).join('')}
      ${g.suite ? `<div class="leaders"><span class="alp">${g.suite[0]}</span><span class="dots" style="color:${t.dots}"></span><span class="alp" style="font-size:26px">${suiteShort(L.money(book.products[g.id].suiteDiscount))}</span></div>` : ''}
      </div></div>`).join('');
  return `<div class="card" style="background:${t.bg};color:${t.fg};padding:${PAD}px ${PAD}px ${PAD - 8}px">
  <div class="top">${logo(t.fg)}<span class="kicker" style="color:${t.accent}">${nightsAll ? L.sailings(sailings.length, nightsAll) : sailings.length}</span></div>
  <div style="margin-top:84px">
    <h1 style="font-size:70px;line-height:1.05;max-width:888px">${nb(first)}</h1>
  </div>
  <div style="margin-top:auto">
    ${grp}
    <p class="small" style="margin-top:28px;color:${t.soft};max-width:888px">${nb(extras)}</p>
    <div class="rule" style="background:${t.fg};height:1px;margin-top:36px"></div>
    <p class="it" style="margin-top:28px;font-size:50px;line-height:1.1;color:${t.accent}">${second || L.agent}</p>
  </div>
</div>`;
}

// ---- Story 1080x1920 ------------------------------------------------------------
function story() {
  const t = themeOf('riverbed');
  const rows = heroes.map(({ s, c }) => {
    const D = d(s.departure);
    return `<div style="display:grid;grid-template-columns:140px 1fr;align-items:baseline;padding:28px 0;border-top:1px solid ${t.hair}">
      <span class="it" style="font-size:32px;color:${t.soft}">${cap(L.mon[D.m])}</span>
      <div><div class="alp" style="font-size:44px;line-height:1.08;text-wrap:balance">${nb(c.headline)}</div>
      <div style="font-size:27px;margin-top:12px;color:${t.soft}">${s.ship} · ${dateRange(s.departure, s.return, true)}</div></div>
    </div>`;
  }).join('');
  return `<div class="card" style="background:${t.bg};color:${t.fg};padding:200px ${PAD}px 240px">
  <div class="top">${logo(t.fg)}</div>
  <h1 style="margin-top:84px;font-size:108px;line-height:1.0;max-width:888px">${nb(camp.opening.headline).replace(/, /g, ',<br>')}</h1>
  <p class="line" style="margin-top:44px;font-size:36px;line-height:1.35;max-width:780px;color:${t.soft}">${nb(camp.opening.line)}</p>
  <div style="margin-top:auto;padding-top:72px">${rows}<div style="border-top:1px solid ${t.hair}"></div></div>
  <div class="price" style="margin-top:48px"><span class="from">${L.from}</span><span class="amt" style="font-size:96px">${L.money(fromAll)}</span><span class="pp" style="color:${t.soft}">${L.perPerson}</span></div>
  <p class="small" style="margin-top:20px;color:${t.soft}">${L.small}</p>
  <p class="it" style="margin-top:40px;font-size:44px">${L.agent}</p>
</div>`;
}

// ---- Square 1080x1080 (trade) -------------------------------------------------------
function square() {
  const t = themeOf('ivory');
  const first = d(sailings[0].departure), last = d(sailings[sailings.length - 1].departure);
  const span = lang === 'en' ? `${L.months[first.m]} to ${L.months[last.m]} ${last.y}` : `de ${L.months[first.m]} a ${L.months[last.m]} de ${last.y}`;
  const head = set === 'europe' ? copy.products.europe.headline : camp.opening.headline;
  const many = groups.length > 1;
  const nrows = groups.reduce((a, g) => a + g.tiers.length, 0);
  const rows = groups.map((g) => `${many ? `<div class="it" style="font-size:26px;color:${t.accent};margin-top:${g === groups[0] ? 0 : 14}px">${g.name}</div>` : ''}
    ${g.tiers.map((x) => `<div class="leaders"><span class="alp">${x.label}</span><span class="dots" style="color:${t.dots}"></span><span class="alp">${L.money(x.price)}</span></div>`).join('')}`).join('');
  return `<div class="card" style="background:${t.bg};color:${t.fg};padding:80px ${PAD}px 72px">
  <div class="top">${logo(t.fg)}<span class="kicker" style="color:${t.accent}">${copy.products.europe.kicker}</span></div>
  <h1 style="margin-top:56px;font-size:78px;line-height:1.0;max-width:860px">${nb(head)}</h1>
  <p class="line" style="margin-top:22px;font-size:28px;line-height:1.35;color:${t.soft}">${cap(L.sailings(sailings.length, nightsAll || 7))}, ${span}.</p>
  <div style="margin-top:auto;display:flex;flex-direction:column;gap:${nrows <= 4 ? 16 : 8}px;font-size:${nrows <= 4 ? 40 : 32}px">${rows}</div>
  <p class="small" style="margin-top:22px;color:${t.soft}">${L.small}</p>
</div>`;
}

// ---- Build ------------------------------------------------------------------------
const grounds = ['ivory', 'riverbed', 'ivory', 'baroque'];
const jobs = [
  ['carousel-01', 1080, 1350, openingCard()],
  ...heroes.map((h, i) => [`carousel-0${i + 2}`, 1080, 1350, heroCard(h, grounds[i % grounds.length])]),
  [`carousel-0${heroes.length + 2}`, 1080, 1350, closingCard()],
  ['story', 1080, 1920, story()],
  ['square', 1080, 1080, square()],
];

const browser = await chromium.launch();
for (const [name, w, h, body] of jobs) {
  writeFileSync(join(SRC, `${name}.html`), page(w, h, body, false));
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  await p.setContent(page(w, h, body, true), { waitUntil: 'load' });
  await p.evaluate(async () => { await Promise.all([...document.fonts].map((f) => f.load())); await document.fonts.ready; });
  const bad = await p.evaluate(() => [...document.fonts].filter((f) => f.status !== 'loaded').map((f) => f.family + ' ' + f.weight + ' ' + f.style));
  const over = await p.evaluate(() => document.querySelector('.card').scrollHeight > window.innerHeight || [...document.querySelectorAll('.card *')].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible'));
  await p.screenshot({ path: join(OUT, `${name}.png`), fullPage: false });
  console.log(`${name}.png ${w}x${h}${bad.length ? ' FONTS NOT LOADED: ' + bad.join(', ') : ''}${over ? ' OVERFLOW' : ''}`);
  await ctx.close();
}
await browser.close();
