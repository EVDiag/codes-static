# codes-static

The website of the **codes.** app, [codes.evdiag.net](https://codes.evdiag.net): the home page, support with the
feedback form, the privacy policy and the terms.

It is a Cloudflare Worker called `codes-site`: static pages from `public/`, plus one small endpoint, `POST /api/contact`,
which emails the feedback form to `support@evdiag.net` through Resend. No cookies, no analytics, nothing loaded from
other sites.

It replaced the old GitHub Pages site on 2026-12-27.

## Where things are

| Path | What it is |
|---|---|
| `src/pages/*.html` | The text of each page, without the frame around it |
| `src/sample-campaigns.json` | The made-up café behind the sample report on the home page |
| `build.mjs` | Puts frame and pages together and writes `public/*.html`, `sitemap.xml` and `robots.txt` |
| `public/` | What visitors get. The `.html` files are built: edit `src/`, then build |
| `public/assets/` | Styles, form script, fonts, pictures, store badges |
| `public/_headers` | Security headers and caching |
| `worker/index.js` | The feedback form's endpoint |
| `test/` | Tests of that endpoint; nothing is really sent |
| `tools/` | Makes the pictures from the real app |
| `wrangler.toml` | The Cloudflare settings, including the form's address |

## Changing the site

Node 20 or newer; nothing to install for the build and the tests.

```powershell
cd C:\Users\rfmot\promo-codes-static
node build.mjs
node --test
npx wrangler dev
```

`npx wrangler dev` shows the site at http://localhost:8787. Without the Resend key the form answers that it is not
switched on, which is the expected result there.

Commit `public/` together with `src/`: Cloudflare publishes `public/` as it is in the repo and builds nothing.

**The store badges** are on since 2026-12-27, a little ahead of the public listings. To show "coming soon" for a store
instead, set `PLAY_LIVE` or `APPLE_LIVE` to `false` at the top of `build.mjs` and build.

**New app pictures:** `node tools/capture-app.mjs <codes repo> <folder>`, then `python3 tools/make-images.py <folder>
<codes repo>`, and `node tools/make-preview.mjs <codes repo>` for the picture shown with shared links. Each file says
what it needs at the top.

## Publishing

From the PC, with the same Cloudflare sign-in as the relay:

```powershell
cd C:\Users\rfmot\promo-codes-static
npx wrangler deploy
```

This publishes the Worker `codes-site` at https://codes.evdiag.net and, for checks, at
https://codes-site.evdiag.workers.dev. It does not touch the relay.

**The form's key (once):** at [resend.com/api-keys](https://resend.com/api-keys) make a key with **Sending access** for
`evdiag.net` only, then run `npx wrangler secret put RESEND_API_KEY` in the same folder and paste it. It never goes into
this repository. Then open https://codes-site.evdiag.workers.dev/support, send a message and check that it arrives.

**Publishing at every merge instead (optional):** Cloudflare dashboard, the Worker `codes-site`, **Settings**,
**Builds**, connect this repository with production branch `main`, no build command and the deploy command
`npx wrangler deploy`.

## The address

`codes.evdiag.net` belongs to the Worker (`routes` in `wrangler.toml`). Cloudflare keeps its DNS record and certificate, so
there is nothing to look after in **DNS**. The app links to `/privacy` and `/terms`, and the stores to `/support` and
`/support#delete-sync-data`: keep all four.

The rest of `evdiag.net` has Cloudflare Web Analytics on, which adds a script to every page it serves. This site promises no
analytics, so `public/_headers` sends `no-transform` for its pages, and the content security policy would refuse the script
anyway. A new page needs its own line there.

**To bring the old site back:** remove the domain from the Worker (dashboard, `codes-site`, **Domains**), revert the commit
that deleted the old root files, and add the DNS record `CNAME` `codes` → `evdiag.github.io` (DNS only, TTL Auto).

The old `.well-known` files for opening links in the app only ever held placeholders, so they are gone. They come back when
the app uses such links.

## Contact

[support@evdiag.net](mailto:support@evdiag.net)
