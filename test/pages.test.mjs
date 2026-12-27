// The built pages: every link and picture exists, and every page keeps the header that the privacy policy relies on.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const at = p => new URL('../public' + p, import.meta.url);
const pages = Object.fromEntries(readdirSync(at('/')).filter(f => f.endsWith('.html')).map(f => [f === 'index.html' ? '/' : '/' + f.slice(0, -5), readFileSync(at('/' + f), 'utf8')]));

test('links inside the site lead somewhere', () => {
  for (const [page, html] of Object.entries(pages)) for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (/^(https:|mailto:)/.test(href)) continue;
    const [path, anchor] = href.split('#'), target = path.split('?')[0] || page;
    if (/\.\w+$/.test(target)) { assert.ok(existsSync(at(target)), `${page}: ${href}`); continue; }
    assert.ok(pages[target], `${page}: ${href}`);
    if (anchor) assert.ok(pages[target].includes(`id="${anchor}"`), `${page}: ${href}`);
  }
});

test('pictures exist and say what they show', () => {
  for (const [page, html] of Object.entries(pages)) for (const [tag] of html.matchAll(/<img [^>]*>/g)) {
    assert.ok(existsSync(at(tag.match(/src="([^"?]+)/)[1])), `${page}: ${tag}`);
    assert.match(tag, /alt="/, `${page}: ${tag}`);
  }
});

test('nothing on the pages needs what the security policy blocks', () => {
  for (const [page, html] of Object.entries(pages)) assert.doesNotMatch(html, / style="|<style|<script(?! src="\/)| on\w+="/, page);
});

test('every page is kept free of Cloudflare\'s analytics script', () => {
  const headers = readFileSync(at('/_headers'), 'utf8');
  for (const page of Object.keys(pages).filter(p => p !== '/404')) assert.ok(headers.includes(`\n${page}\n  Cache-Control: public, max-age=0, must-revalidate, no-transform`), page);
});
