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
  { file: 'index', path: '/', title: 'codes. Vouchers, tickets and promo codes from your phone',
    description: 'Run voucher, ticket and promo code campaigns from your phone: design them, hand them out, check them at the counter and see which campaign brought people in.' },
  { file: 'support', path: '/support', title: 'Support and feedback · codes.',
    description: 'Send feedback, an idea or a bug report for the codes. app, and find answers to common questions.' },
  { file: 'privacy', path: '/privacy', title: 'Privacy policy · codes.',
    description: 'What the codes. app and this website handle, where it is kept and how to delete it. No sign-up, no ads, no tracking.' },
  { file: 'terms', path: '/terms', title: 'Terms of use · codes.', description: 'The terms for using the codes. app.' },
  { file: '404', path: null, title: 'Page not found · codes.', description: '' },
];

// ---- the sample report on the home page ------------------------------------------------------------------------
// The numbers come from the app itself: tools/capture-app.mjs loads them into the app that the pictures show.
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const PICTURE = { 'Opening week': 'coffee', 'Jazz night': 'jazz', 'Gift cards': 'gift' };
const campaigns = JSON.parse(read('src/sample-campaigns.json')).filter(c => c.redeemed).map(c => {
  const week = [...c.weekdaySunFirst.slice(1), c.weekdaySunFirst[0]];
  return { ...c, id: PICTURE[c.name], week, open: c.given - c.redeemed, rate: Math.round(c.redeemed / c.given * 100), best: week.indexOf(Math.max(...week)) };
});

function weekChart(c) {
  const max = Math.max(...c.week), top = 24, full = 116, slot = 52, w = 34;
  const bars = c.week.map((n, i) => {
    const h = n ? Math.max(3, Math.round(n / max * full)) : 0, x = i * slot + (slot - w) / 2, y = top + full - h;
    return `<rect class="${i === c.best ? 'best' : ''}" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`
      + (n ? `<text class="n" x="${x + w / 2}" y="${y - 7}">${n}</text>` : '')
      + `<text x="${x + w / 2}" y="${top + full + 20}">${DAYS[i]}</text>`;
  }).join('');
  const words = c.week.map((n, i) => `${DAY_NAMES[i]} ${n}`).join(', ');
  return `<svg class="week" viewBox="0 0 ${7 * slot} ${top + full + 28}" role="img" aria-label="Redeemed by weekday: ${words}">${bars}</svg>`;
}

const report = `<div class="board">
      <fieldset class="tabs"><legend class="sr">Campaign</legend>
        ${campaigns.map((c, i) => `<label><input type="radio" name="campaign" value="${c.id}"${i ? '' : ' checked'}><span>${c.name}</span></label>`).join('\n        ')}
      </fieldset>
      ${campaigns.map(c => `<div class="panel" data-campaign="${c.id}">
        <div class="result">
          <p class="rate"><b>${c.rate}%</b> came back</p>
          <p class="says">${c.redeemed} of ${c.given} were redeemed, ${c.week[c.best] === c.redeemed ? `all on a ${DAY_NAMES[c.best]}` : `most of them on a ${DAY_NAMES[c.best]}`}, ${c.days.toFixed(1)} days after they were handed out on average.</p>
          <svg class="split" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect class="rest" width="100" height="6"/><rect class="back" width="${c.rate}" height="6"/></svg>
          <p class="key"><span class="k back">${c.redeemed} redeemed</span><span class="k rest">${c.open} still open</span></p>
        </div>
        <div class="when">
          <h3>Redeemed by weekday</h3>
          ${weekChart(c)}
        </div>
      </div>`).join('\n      ')}
    </div>`;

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
const NAV = [['/#how', 'How it works'], ['/#reports', 'Reports'], ['/#prices', 'Prices'], ['/support', 'Support and feedback']];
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
<meta name="theme-color" content="#F4EFE3">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="/assets/favicon-48.png">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<link rel="preload" href="/assets/fonts/instrument-serif-latin-400-italic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css">
${page.file === 'support' ? '<script src="/assets/form.js" defer></script>\n' : ''}</head>
<body>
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
  <nav aria-label="Footer"><a href="/support">Support and feedback</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="mailto:support@evdiag.net">support@evdiag.net</a></nav>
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

const fill = { stores, report, 'coffee.redeemed': campaigns.find(c => c.id === 'coffee').redeemed };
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
