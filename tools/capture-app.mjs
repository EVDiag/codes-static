// Takes the app pictures the site shows, from the real app with made-up campaigns.
//
//   node tools/capture-app.mjs <codes repo> <output folder>
//
// The codes repo needs Playwright in tests/node_modules (see its tests/README.md). Nothing is sent anywhere: the app
// runs in a local browser with a relay address that does not answer. The café, the customers and every number are
// invented. Afterwards run tools/make-images.py to turn the PNGs into the WebP files in public/assets/img.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [codesDir, outDir] = process.argv.slice(2).map(p => resolve(p));
if (!codesDir || !outDir) { console.error('usage: node tools/capture-app.mjs <codes repo> <output folder>'); process.exit(1); }
mkdirSync(outDir, { recursive: true });
const { chromium } = createRequire(join(codesDir, 'tests/package.json'))('playwright');
const lib = f => import(pathToFileURL(join(codesDir, 'tests/lib', f)).href);
const { startAppServer } = await lib('app-server.mjs');
const { Phone } = await lib('phone.mjs');

const app = await startAppServer({ relayUrl: 'http://127.0.0.1:9' });
const browser = await chromium.launch();
const newContext = browser.newContext.bind(browser);          // the harness decides the size; the pictures need twice the pixels
browser.newContext = o => newContext({ ...o, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, timezoneId: 'Europe/Prague', locale: 'en-GB' });
const phone = new Phone({ app, browser, phones: [] }, 'shop', { entitlements: ['pro'] });
await phone.boot();

// Runs inside the app: four campaigns of a café, spread over the last weeks. Same numbers on every run.
const seed = `(() => {
  let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const DAY = 86400000, now = Date.now();
  const at = (ago, hour) => { const d = new Date(now - ago * DAY); d.setHours(hour, Math.floor(rnd() * 60), 0, 0); return d.toISOString(); };
  const add = (name, description, type, voucherTemplate) => {
    const c = { id: uid(), name, description, type, owner: 'personal', createdAt: at(45, 9) };
    if (voucherTemplate) c.voucherTemplate = Object.assign({ issuer: 'Bean Lane Café' }, voucherTemplate);
    state.categories.push(c); return c;
  };
  const coffee = add('Opening week', 'Free coffee, flyers and Instagram', 'voucher', { title: 'One free coffee', value: 'FREE', terms: 'Any size, any standard drink. One per visit.', expiryDays: 60, templateId: 'stub-bistro' });
  const jazz = add('Jazz night', 'Friday tickets', 'voucher', { title: 'Jazz night', value: 'ADMIT ONE', terms: 'Doors open at 19:00. Valid for one evening.', expiryDays: 45, templateId: 'ticket-nightlife' });
  const gift = add('Gift cards', 'Sold at the counter', 'voucher', { title: 'Gift card', value: '€25', terms: 'For food and drinks. Not exchangeable for cash.', expiryDays: 365, templateId: 'ticket-giftcard' });
  const web = add('Newsletter 15%', 'Codes for the web shop', 'promo');
  const names = ['Mara Lindholm','Theo Brandt','Ines Carvalho','Jonas Weiss','Priya Nair','Lucie Novotna','Omar Haddad','Freya Olsen','Kenji Mori','Elif Demir','Paul Richter','Sofia Greco','Hugo Martin','Nina Kovac','Leo Fischer','Amara Diallo','Tom Becker','Alba Ruiz','Marek Dvorak','Lina Sato','Sam Porter','Eva Horak','Noah Klein','Zoe Laurent','Ravi Shah','Clara Nilsson','Ivan Petrov','Maya Cohen','Felix Braun','Anna Rossi'];
  const people = names.map(name => { const c = { id: uid(), name, phone: '', email: '', notes: '', createdAt: at(40, 10) }; state.contacts.push(c); return c; });
  const rec = (c, status) => ({ id: uid(), code: c.type === 'voucher' ? 'VCH-' + uid().slice(0, 10).toUpperCase() : 'LANE15-' + uid().slice(0, 6).toUpperCase(),
    status, addedAt: at(42, 9), categoryId: c.id, format: c.type === 'voucher' ? 'voucher' : 'text' });
  const allWeek = [0.55, 0.2, 0.3, 0.4, 0.6, 1, 0.9], fridays = [0, 0, 0, 0, 0, 1, 0], shopDays = [0, 0.4, 0.5, 0.5, 0.7, 0.9, 1];   // Sunday first
  const run = (c, stock, given, rate, hours, weight) => {
    for (let i = 0; i < stock; i++) state.codes.push(rec(c, 'available'));
    for (let i = 0; i < given; i++) {
      const ago = 1 + Math.floor(rnd() * 28), k = rec(c, 'used');
      k.contactId = pick(people).id; k.givenAt = at(ago, 9 + Math.floor(rnd() * 8));
      if (c.type === 'voucher') {
        const t = c.voucherTemplate; let red = null;
        if (rnd() < rate) for (let j = 0; j < 200 && !red; j++) {
          const a = Math.floor(rnd() * ago); const r = at(a, pick(hours));
          if (r > k.givenAt && Date.parse(r) < now && rnd() < weight[new Date(r).getDay()] * (a === 0 ? 0.3 : 1)) red = r;
        }
        k.voucher = { title: t.title, issuer: t.issuer, terms: t.terms, value: t.value, template: _snapshotTemplateFrom(t),
          issuedAt: k.givenAt, expiresAt: expiryAtEndOfDay(t.expiryDays), redeemedAt: red, redeemedNote: null, issuedByUserId: null, issuedByUserName: null };
      }
      state.codes.push(k);
    }
  };
  run(coffee, 60, 140, 0.8, [8, 8, 9, 9, 10, 10, 11, 14, 15, 16], allWeek);
  run(jazz, 32, 88, 0.97, [19, 19, 20, 20, 21], fridays);
  run(gift, 44, 56, 0.5, [10, 11, 12, 13, 15, 16, 17], shopDays);
  run(web, 180, 120, 0, [], allWeek);
  // A few of them today, in the last hour, for the app's "Today" line.
  const open = state.codes.filter(k => k.categoryId === coffee.id && k.voucher && !k.voucher.redeemedAt);
  for (const k of open.slice(0, 6)) { k.givenAt = k.voucher.issuedAt = new Date(now - 3000000 - rnd() * 500000).toISOString(); }
  for (const k of open.slice(6, 10)) k.voucher.redeemedAt = new Date(now - rnd() * 2400000).toISOString();
  Object.assign(state.settings, { activeCategoryId: coffee.id, firstRunCompleted: true, lastExportAt: new Date().toISOString() });
  save(); closeSheets(); renderAll();
  return state.categories.map(c => { const v = state.codes.filter(k => k.categoryId === c.id && k.givenAt), r = v.filter(k => k.voucher && k.voucher.redeemedAt);
    const wk = Array(7).fill(0); r.forEach(k => wk[new Date(k.voucher.redeemedAt).getDay()]++);
    return { name: c.name, given: v.length, redeemed: r.length, weekdaySunFirst: wk, days: r.length ? +(r.reduce((t, k) => t + Date.parse(k.voucher.redeemedAt) - Date.parse(k.givenAt), 0) / r.length / DAY).toFixed(1) : null }; });
})()`;
const numbers = await phone.eval(seed);
writeFileSync(join(outDir, 'numbers.json'), JSON.stringify(numbers, null, 1));
console.log(JSON.stringify(numbers));

const shot = async (name, opts = {}) => { await phone.page.waitForTimeout(700); await phone.page.screenshot({ path: join(outDir, name + '.png'), ...opts }); };
const tab = t => phone.page.click(`.tab-btn[data-tab="${t}"]`);
await tab('codes'); await shot('app-campaign');
await tab('reports'); await shot('app-reports');
await tab('customers'); await shot('app-customers');

// The scan of a voucher that is still open: the app's own "is it valid" answer.
await tab('codes');
await phone.eval(`(() => { const k = state.codes.find(c => c.voucher && !c.voucher.redeemedAt && c.voucher.title === 'One free coffee'); return processScannedVoucherQR(buildVoucherQRJson(k)); })()`);
await shot('app-redeem');
await phone.eval('closeSheets()');

// Vouchers drawn by the app's own designs.
const vouchers = {
  coffee: ['stub-bistro', 'One free coffee', 'FREE', 'Bean Lane Café', 'Any size, any standard drink. One per visit.'],
  jazz: ['ticket-nightlife', 'Jazz night', 'ADMIT ONE', 'Bean Lane Café', 'Doors open at 19:00. Valid for one evening.'],
  gift: ['ticket-giftcard', 'Gift card', '€25', 'Bean Lane Café', 'For food and drinks. Not exchangeable for cash.'],
  salon: ['ticket-sweet', 'First haircut', '50% OFF', 'Studio Mira', 'First visit only. Booking required.'],
  workshop: ['stub-workshop', 'Free tyre check', 'FREE', 'Northside Garage', 'One car per voucher. No appointment needed.'],
  kids: ['ticket-kids', 'Birthday party', '2 FOR 1', 'Jump House', 'Weekdays only. Socks required.'],
};
for (const [name, [templateId, title, value, issuer, terms]] of Object.entries(vouchers)) {
  const url = await phone.eval(`(async () => {
    const t = { templateId: '${templateId}' };
    const v = { code: 'VCH-SAMPLE0000', categoryId: null, voucher: { title: ${JSON.stringify(title)}, value: ${JSON.stringify(value)}, issuer: ${JSON.stringify(issuer)}, terms: ${JSON.stringify(terms)},
      template: _snapshotTemplateFrom(t), issuedAt: new Date().toISOString(), expiresAt: expiryAtEndOfDay(60) } };
    const c = document.createElement('canvas'); await document.fonts.ready; await renderVoucherToCanvas(v, c); return c.toDataURL('image/png'); })()`);
  writeFileSync(join(outDir, `voucher-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
}
if (phone.pageErrors.length) console.log('page errors:', phone.pageErrors);
await browser.close(); await app.stop();
process.exit(0);
