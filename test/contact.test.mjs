// The feedback form's endpoint, offline: Resend is replaced by a recorder. Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { TOPICS, LIMITS } from '../worker/index.js';

const SITE = 'https://codes.evdiag.net';
const good = { name: 'Ana', email: 'ana@example.com', topic: 'idea', device: 'Pixel 8', message: 'First line\nSecond line', hp_check: '' };
const settings = { RESEND_API_KEY: 'test-key', CONTACT_TO: 'support@evdiag.net', CONTACT_FROM: 'codes. website <noreply@evdiag.net>' };

async function send(fields, { env = settings, origin = SITE, method = 'POST', raw, resend = () => new Response('{"id":"1"}') } = {}) {
  const sent = [], realFetch = globalThis.fetch, realError = console.error, logged = [];
  globalThis.fetch = async (url, init) => { sent.push({ url, headers: init.headers, ...JSON.parse(init.body) }); return resend(); };
  console.error = (...a) => logged.push(a.join(' '));
  try {
    const res = await worker.fetch(new Request(SITE + '/api/contact', {
      method, headers: { ...(origin && { origin }), 'content-type': 'application/json' },
      ...(method === 'POST' && { body: raw ?? JSON.stringify({ ...good, ...fields }) }),
    }), env);
    return { status: res.status, body: await res.json(), sent, logged };
  } finally { globalThis.fetch = realFetch; console.error = realError; }
}

test('a message goes to support, and Reply answers the sender', async () => {
  const r = await send({});
  assert.deepEqual([r.status, r.body], [200, { ok: true }]);
  assert.equal(r.sent.length, 1);
  const [m] = r.sent;
  assert.equal(m.url, 'https://api.resend.com/emails');
  assert.equal(m.headers.authorization, 'Bearer test-key');
  assert.deepEqual(m.to, ['support@evdiag.net']);
  assert.equal(m.reply_to, 'ana@example.com');
  assert.equal(m.subject, '[codes.] Idea - Ana');
  assert.match(m.text, /^First line\nSecond line\n/);          // the line breaks survive
  assert.match(m.text, /Phone: {2}Pixel 8/);
});

test('the name is optional', async () => {
  const r = await send({ name: '', device: '' });
  assert.equal(r.status, 200);
  assert.equal(r.sent[0].subject, '[codes.] Idea');
  assert.doesNotMatch(r.sent[0].text, /Phone:/);
});

test('a line break in the name cannot add a mail header', async () => {
  const r = await send({ name: 'Ana\r\nBcc: all@example.com' });
  assert.equal(r.sent[0].subject, '[codes.] Idea - Ana Bcc: all@example.com');
});

test('an unknown topic arrives as "Something else"', async () => {
  for (const topic of ['nonsense', 'constructor', undefined]) assert.match((await send({ topic })).sent[0].subject, /Something else/);
});

test('what is wrong is named, and nothing is sent', async () => {
  const cases = [
    [{ email: '' }, 'email'], [{ email: 'ana@example' }, 'email'], [{ email: 'a@b.cz, c@d.cz' }, 'email'],
    [{ message: 'Hi' }, 'message'], [{ message: 'x'.repeat(LIMITS.message + 1) }, 'message'],
    [{ name: 'x'.repeat(LIMITS.name + 1) }, 'name'], [{ device: 'x'.repeat(LIMITS.device + 1) }, 'device'],
  ];
  for (const [fields, field] of cases) {
    const r = await send(fields);
    assert.deepEqual([r.status, r.body.field, r.sent.length], [400, field, 0], JSON.stringify(fields).slice(0, 60));
  }
});

test('a filled hidden field marks the message and still delivers it', async () => {
  const r = await send({ hp_check: 'Acme Ltd' });
  assert.equal(r.status, 200);
  assert.match(r.sent[0].subject, /^\[Possible spam\] \[codes\.\]/);
});

test('other sites, other methods and broken bodies are refused', async () => {
  assert.equal((await send({}, { origin: 'https://example.com' })).status, 403);
  assert.equal((await send({}, { origin: null })).status, 403);
  assert.equal((await send({}, { method: 'GET' })).status, 405);
  for (const raw of ['{', 'null', '"x"']) assert.equal((await send({}, { raw })).status, 400);
  assert.equal((await send({}, { raw: 'x'.repeat(40000) })).status, 413);
});

test('too many messages from one address wait', async () => {
  const r = await send({}, { env: { ...settings, CONTACT_LIMIT: { limit: async () => ({ success: false }) } } });
  assert.deepEqual([r.status, r.sent.length], [429, 0]);
});

test('without a key, or when Resend refuses, the person is given the address and the log holds no message', async () => {
  const cases = [
    [{ env: { ...settings, RESEND_API_KEY: undefined } }, 503],
    [{ resend: () => new Response('no', { status: 422 }) }, 502],
    [{ resend: () => { throw new Error('offline'); } }, 502],
  ];
  for (const [options, status] of cases) {
    const r = await send({}, options);
    assert.equal(r.status, status);
    assert.match(r.body.error, /support@evdiag\.net/);
    assert.equal(r.logged.length, 1);
    assert.doesNotMatch(r.logged[0], /ana|First line/i);
  }
});

test('the form offers exactly the topics the endpoint knows', () => {
  const page = readFileSync(new URL('../public/support.html', import.meta.url), 'utf8');
  const offered = [...page.matchAll(/name="topic" value="([a-z]+)"/g)].map(m => m[1]);
  assert.deepEqual(offered, Object.keys(TOPICS));
});

test('codes.evdiag.net without https is sent to https; everything else gets the page', async () => {
  const env = { ASSETS: { fetch: async r => new Response('page for ' + new URL(r.url).pathname) } };
  const go = async url => { const r = await worker.fetch(new Request(url), env); return [r.status, r.headers.get('location') ?? await r.text()]; };
  assert.deepEqual(await go('http://codes.evdiag.net/support?topic=idea'), [301, 'https://codes.evdiag.net/support?topic=idea']);
  assert.deepEqual(await go('https://codes.evdiag.net/privacy'), [200, 'page for /privacy']);
  assert.deepEqual(await go('http://localhost:8787/terms'), [200, 'page for /terms']);
});
