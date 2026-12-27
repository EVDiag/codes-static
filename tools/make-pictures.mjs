// Turns the store pictures' raw material into the pictures of this site, so that the stores and the site show the same
// campaigns. Nothing is drawn by hand: the vouchers come from the app's own designs, the screens from the running app.
//
//   node store-assets/src/capture.mjs ios <folder>          (in the codes repo; see its store-assets/README.md)
//   node tools/make-pictures.mjs <folder> <codes repo>
//
// Writes public/assets/img/*.webp and src/sample-campaigns.json. The codes repo is needed for its Playwright.
import { createRequire } from 'node:module';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [shots, codesDir] = process.argv.slice(2).map(p => p && resolve(p));
if (!shots || !codesDir) { console.error('usage: node tools/make-pictures.mjs <captured folder> <codes repo>'); process.exit(1); }
const { chromium } = createRequire(join(codesDir, 'tests/package.json'))('playwright');
const site = p => new URL('../' + p, import.meta.url);

const VOUCHERS = {
  coffee: 'campaign-stub-bistro', 'coffee-batch': 'coffee-batch', 'coffee-tall': 'coffee-portrait', concert: 'campaign-ticket-nightlife',
  wine: 'campaign-stub-cellar', haircut: 'campaign-port-modern', spa: 'campaign-lux-royale', cake: 'design-ticket-sweet', climbing: 'design-ticket-kids',
  dinner: 'design-ticket-giftcard', portrait: 'design-stub-mono', garage: 'design-stub-workshop', repair: 'design-ticket-tech', museum: 'design-lux-private', bike: 'design-port-classic',
};
const SCREENS = ['home', 'campaigns', 'batch', 'valid', 'reports', 'team'];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.addStyleTag({ content: '@font-face{font-family:M;src:url(data:font/woff2;base64,' + readFileSync(site('public/assets/fonts/manrope-latin-wght-normal.woff2')).toString('base64') + ');font-weight:200 800}' });

async function webp(from, to, width, statusBar) {
  const src = 'data:image/png;base64,' + readFileSync(join(shots, from + '.png')).toString('base64');
  const { url, size } = await page.evaluate(async ({ src, width, statusBar }) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = width; c.height = Math.round(img.naturalHeight * width / img.naturalWidth);
    x.drawImage(await createImageBitmap(img, { resizeWidth: c.width, resizeHeight: c.height, resizeQuality: 'high' }), 0, 0);
    if (statusBar) {                          // the app draws under the phone's clock; the test browser has none
      await document.fonts.load('700 16px M');
      const s = width / 402; x.scale(s, s); x.fillStyle = '#1B1815';
      x.font = '700 16px M'; x.textBaseline = 'middle'; x.fillText('9:41', 46, 29);
      x.beginPath(); x.roundRect(140, 11, 122, 35, 18); x.fillStyle = '#000'; x.fill(); x.fillStyle = '#1B1815';
      [[312, 4], [317, 6.5], [322, 9], [327, 12]].forEach(([l, h]) => { x.beginPath(); x.roundRect(l, 35 - h, 3, h, 1); x.fill(); });
      x.lineWidth = 1; x.strokeStyle = 'rgba(27,24,21,.5)'; x.beginPath(); x.roundRect(338.5, 23.5, 22, 11, 3); x.stroke();
      x.beginPath(); x.roundRect(340.5, 25.5, 18, 7, 1.6); x.fill(); x.fillRect(362, 27, 1.6, 4);
    }
    return { url: c.toDataURL('image/webp', .86), size: [c.width, c.height] };
  }, { src, width, statusBar });
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(site(`public/assets/img/${to}.webp`), bytes);
  console.log(to, size.join('x'), Math.round(bytes.length / 1024) + ' KB');
}
for (const [name, from] of Object.entries(VOUCHERS)) await webp('v-' + from, 'voucher-' + name, /port|tall/.test(from) ? 720 : 1000);
for (const name of SCREENS) await webp('ios-' + name, 'app-' + name, 640, true);
copyFileSync(join(shots, 'numbers.json'), site('src/sample-campaigns.json'));
await browser.close();
