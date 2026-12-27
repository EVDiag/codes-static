// Makes public/assets/img/preview.jpg, the picture people see when they share a link to the site.
//
//   npx wrangler dev                                        (in another window)
//   node tools/make-preview.mjs <codes repo> [address]      (address: http://localhost:8787 by default)
//
// It reuses the opening of the home page, so run it again when that changes.
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [codesDir, address = 'http://localhost:8787'] = process.argv.slice(2);
if (!codesDir) { console.error('usage: node tools/make-preview.mjs <codes repo> [address]'); process.exit(1); }
const { chromium } = createRequire(join(resolve(codesDir), 'tests/package.json'))('playwright');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(address, { waitUntil: 'networkidle' });
await page.evaluate(async () => {
  const art = document.querySelector('.hero-art').outerHTML;
  document.body.innerHTML = `<div class="shot maroon"><div class="words"><div class="brand">codes<i>.</i></div>
    <h1>Every<br>campaign in<br>your pocket</h1></div>${art}</div>`;
  const css = new CSSStyleSheet();
  css.replaceSync(`.shot { position: relative; width: 1200px; height: 630px; overflow: hidden; } .t { animation: none !important; }
    .words { position: absolute; left: 64px; top: 44px; z-index: 1; } .words .brand, .words .brand i { font-size: 54px; color: inherit; }
    .words h1 { font-size: 112px; line-height: .94; margin: 74px 0 0; }
    .shot .hero-art { position: absolute; left: 620px; top: 0; width: 600px; height: 630px; margin: 0; }
    .shot .hero-art .phone { top: 96px; } .shot .t1 { top: 16px; } .shot .t2 { top: 120px; } .shot .t3 { top: 520px; } .shot .t4 { top: 380px; }`);
  document.adoptedStyleSheets = [css];
  await document.fonts.ready;
  await Promise.all([...document.images].map(i => i.decode()));
});
await page.screenshot({ path: fileURLToPath(new URL('../public/assets/img/preview.jpg', import.meta.url)), type: 'jpeg', quality: 86 });
await browser.close();
console.log('made preview.jpg');
