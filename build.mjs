// Puts the pages in src/pages/ into one shell and writes them to public/. Run after every change to src/ or
// public/assets/, and commit the result: Cloudflare serves public/ as it is.
//
//   node build.mjs
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const at = p => new URL(p, import.meta.url);
const read = p => readFileSync(at(p), 'utf8');

const SITE = 'https://codes.evdiag.net';
// Both badges are on since 2026-12-27, a little ahead of the listings. Set a store to false to say "coming soon" instead.
const PLAY_LIVE = true;
const APPLE_LIVE = true;
const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.rfmot.promocodes';
const APPLE_URL = 'https://apps.apple.com/app/id6772552895';

const PAGES = [
  { file: 'index', path: '/', color: '#7A2E2E', title: 'codes. Voucher, ticket and promo code campaigns in your pocket',
    description: 'Make vouchers, tickets and promo codes on your phone, hand them out, scan them at the counter and see which campaign brought people in. Free for one phone.' },
  { file: 'features', path: '/features', title: 'Features · codes.',
    description: 'Everything codes. does for a voucher campaign: 21 designs, sending and printing, scanning, reports, work in a team, and no sign-up.' },
  { file: 'ideas', path: '/ideas', title: 'Campaign ideas for cafés, salons, hotels, events and shops · codes.',
    description: 'Eight voucher and promo code campaigns you could start this week, with what to hand out, to whom, and what to look at afterwards.' },
  { file: 'support', path: '/support', title: 'Support and feedback · codes.',
    description: 'Send feedback, an idea or a bug report for the codes. app, and find answers to common questions.' },
  { file: 'privacy', path: '/privacy', title: 'Privacy policy · codes.',
    description: 'What the codes. app and this website handle, where it is kept and how to delete it. No sign-up, no ads, no tracking.' },
  { file: 'terms', path: '/terms', title: 'Terms of use · codes.', description: 'The terms for using the codes. app.' },
  { file: '404', path: null, title: 'Page not found · codes.', description: '' },
];

// ---- the sample campaigns ---------------------------------------------------------------------------------------
// The numbers come from the app itself: tools/make-pictures.mjs copies them from the run that made the pictures.
const sample = JSON.parse(read('src/sample-campaigns.json'));
const named = Object.fromEntries(sample.campaigns.map(c => [c.name, { ...c, out: c.given - c.redeemed, rate: Math.round(c.redeemed / c.given * 100) }]));
const concert = named['Open-air concert'];
const STYLE = { 'Open-air concert': 'ink', 'Coffee for two': 'maroon', 'Wine tasting': 'plum', 'Welcome haircut': 'blue', 'Spa afternoon': 'olive', 'Web shop codes': 'green' };
const TICKET = 'M4 0H26A3 3 0 0 0 32 0H36A4 4 0 0 1 40 4V18A4 4 0 0 1 36 22H32A3 3 0 0 0 26 22H4A4 4 0 0 1 0 18V4A4 4 0 0 1 4 0Z';

// One small ticket for every ticket of the concert.
const tickets = `<svg class="tickets" viewBox="0 0 ${20 * 46 - 6} ${10 * 28 - 6}" role="img" aria-label="${concert.total} tickets: ${concert.redeemed} came back, ${concert.out} are still out, ${concert.available} wait to be handed out."><defs><path id="ticket" d="${TICKET}"/></defs>${
  Array.from({ length: concert.total }, (_, i) => `<use href="#ticket" class="${i < concert.redeemed ? 'in' : i < concert.given ? 'out' : 'left'}" x="${i % 20 * 46}" y="${Math.floor(i / 20) * 28}"/>`).join('')}</svg>`;

// Redemption rates as torn-off tickets: 100% would be the full width of the page.
const rates = `<ul class="rates">${Object.values(named).filter(c => c.type === 'voucher').sort((x, y) => y.rate - x.rate).map(c => `
      <li class="${STYLE[c.name]}"><p class="wrap"><b>${c.name}</b> ${c.redeemed} of ${c.given}</p>
        <svg class="bar" width="100%" height="76" aria-hidden="true"><rect width="${c.rate}%" height="76" rx="12"/><rect width="20" height="76"/><svg x="${c.rate}%" overflow="visible"><circle cx="-118" cy="0" r="9"/><circle cx="-118" cy="76" r="9"/><path d="M-118 16V62"/><text x="-59" y="51">${c.rate}%</text></svg></svg><span class="sr">${c.rate} percent redeemed</span></li>`).join('')}
    </ul>`;

// Redeemed by weekday, one ticket for five vouchers.
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], days = [...sample.week.slice(1), sample.week[0]], best = Math.max(...days);
const week = (() => {
  const slot = 92, step = 25, base = 60 + Math.round(best / 5) * step;
  return `<svg class="weekdays" viewBox="0 0 ${7 * slot} ${base + 40}" role="img" aria-label="Redeemed by weekday: ${days.map((n, i) => `${DAYS[i]} ${n}`).join(', ')}"><defs><path id="slip" d="M5 0H52A4 4 0 0 0 60 0H71A5 5 0 0 1 76 5V15A5 5 0 0 1 71 20H60A4 4 0 0 0 52 20H5A5 5 0 0 1 0 15V5A5 5 0 0 1 5 0Z"/></defs>${days.map((n, i) => {
    const count = Math.max(1, Math.round(n / 5)), x = i * slot + 8;
    return `<g class="${n === best ? 'best' : i === 4 ? 'good' : ''}">${Array.from({ length: count }, (_, j) => `<use href="#slip" x="${x + ((j * 7 + i * 3) % 3 - 1) * 2}" y="${base - (j + 1) * step}"/>`).join('')}<text class="n" x="${x + 38}" y="${base - count * step - 12}">${n}</text><text x="${x + 38}" y="${base + 28}">${DAYS[i]}</text></g>`;
  }).join('')}</svg>`;
})();

const folders = ['Open-air concert', 'Coffee for two', 'Wine tasting', 'Spa afternoon', 'Web shop codes'].map(name => {
  const c = named[name], voucher = c.type === 'voucher', back = voucher ? c.redeemed : c.given, out = voucher ? c.out : 0, share = n => (n / c.total * 100).toFixed(1);
  return `<div class="folder ${STYLE[name]}"><p><b>${name}</b><span>${c.total} ${voucher ? 'vouchers' : 'codes'}</span></p><svg width="100%" height="16" aria-hidden="true"><rect class="rest" width="100%" height="16" rx="4"/>${out ? `<rect class="out" width="${share(back + out)}%" height="16" rx="4"/>` : ''}<rect class="back" width="${share(back)}%" height="16" rx="4"/></svg><p>${voucher ? `${back} redeemed, ${out} still out, ${c.available} left` : `${back} given, ${c.available} left`}</p></div>`;
}).join('\n      ');

// The wall of vouchers behind "Vouchers worth keeping".
const wall = names => names.map(n => `<img${/coffee|wine|garage|portrait/.test(n) ? ' class="stub"' : ''} src="/assets/img/voucher-${n}.webp" width="1000" height="420" loading="lazy" alt="">`).join('');

// ---- store links -----------------------------------------------------------------------------------------------
const badges = [
  PLAY_LIVE && `<a href="${PLAY_URL}"><img src="/assets/badges/google-play.png" height="48" alt="Get it on Google Play"></a>`,
  APPLE_LIVE && `<a href="${APPLE_URL}"><img src="/assets/badges/app-store.svg" height="48" alt="Download on the App Store"></a>`,
].filter(Boolean);
const soon = [!PLAY_LIVE && 'Google Play', !APPLE_LIVE && 'the App Store'].filter(Boolean);
const stores = [
  badges.length && `<p class="badges">${badges.join(' ')}</p>`,
  soon.length && `<p class="soon">Coming soon to ${soon.join(' and ')}, for Android and iPhone.</p>`.replace(', for Android and iPhone', soon.length === 2 ? ', for Android and iPhone' : ''),
].filter(Boolean).join('\n    ');

// ---- the shell -------------------------------------------------------------------------------------------------
const NAV = [['/features', 'Features'], ['/ideas', 'Ideas'], ['/#prices', 'Prices'], ['/support', 'Support']];
const brand = '<a class="brand" href="/" aria-label="codes. home">codes<i>.</i></a>';

function shell(page, body) {
  const url = page.path && SITE + page.path;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title}</title>
${page.path ? `<meta name="description" content="${page.description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="codes.">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/assets/img/preview.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="${page.color || '#F4EFE3'}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/instrument-serif-latin-400-italic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
${page.file === 'support' ? '<script src="/assets/form.js" defer></script>\n' : ''}</head>
<body class="${page.file}">
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap">
  ${brand}
  <nav aria-label="Main">${NAV.map(([href, label]) => `<a href="${href}"${href === page.path ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
</div></header>
<main id="main">
${body.trim()}
</main>
<footer><div class="wrap">
  ${brand}
  <nav aria-label="Footer"><a href="/features">Features</a><a href="/ideas">Campaign ideas</a><a href="/support">Support and feedback</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:support@evdiag.net">support@evdiag.net</a></nav>
  <p>Made by <a href="https://evdiag.net">EVDiag</a>. © 2026</p>
</div></footer>
</body>
</html>
`;
}

// /assets/ is cached for a year, so each link carries a fingerprint of the file: a changed file gets a new address.
const stamped = html => html.replace(/(src|href)="(\/assets\/[^"?]+)"/g, (whole, attr, path) => {
  if (path.startsWith('/assets/fonts/')) return whole;                       // site.css names them without one
  if (!existsSync(at('public' + path))) throw new Error('missing file: ' + path);
  return `${attr}="${path}?v=${createHash('sha256').update(readFileSync(at('public' + path))).digest('hex').slice(0, 10)}"`;
});

const fill = {
  stores, tickets, rates, week, folders, 'concert.redeemed': concert.redeemed, 'concert.out': concert.out, 'concert.available': concert.available,
  weekend: days[4] + days[5], redeemed: sample.redeemed, days: sample.avgDays.toFixed(1), open: sample.money.outstanding.toLocaleString('en-GB'),
  'wall.a': wall(['cake', 'garage', 'spa', 'climbing', 'portrait', 'wine', 'dinner']), 'wall.b': wall(['concert', 'coffee', 'repair', 'dinner', 'museum', 'cake', 'garage']),
};
for (const page of PAGES) {
  const body = read(`src/pages/${page.file}.html`).replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
    if (!(k in fill)) throw new Error('unknown placeholder: ' + k);
    return fill[k];
  });
  writeFileSync(at(`public/${page.file}.html`), stamped(shell(page, body)));
}
writeFileSync(at('public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.filter(p => p.path).map(p => `  <url><loc>${SITE}${p.path}</loc></url>`).join('\n')}
</urlset>
`);
writeFileSync(at('public/robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log('built', PAGES.length, 'pages');
