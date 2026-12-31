# codes-static

The website of the **codes.** app, [codes.evdiag.net](https://codes.evdiag.net): a marketing home page, the features,
campaign ideas, support with the feedback form, the privacy policy and the terms.

It is a Cloudflare Worker called `codes-site`: static pages from `public/`, plus one small endpoint, `POST /api/contact`,
which emails the feedback form to `support@evdiag.net` through Resend. No cookies, no analytics, nothing loaded from
other sites.

It replaced the old GitHub Pages site on 2026-12-27.

## Where things are

| Path | What it is |
|---|---|
| `src/pages/*.html` | The text of each page, without the frame around it |
| `src/sample-campaigns.json` | The numbers of the made-up campaigns on the home page; its charts are drawn from them |
| `build.mjs` | Puts frame and pages together and writes `public/*.html`, `sitemap.xml` and `robots.txt` |
| `public/` | What visitors get. The `.html` files are built: edit `src/`, then build |
| `public/assets/` | Styles, form script, fonts, pictures, store badges |
| `public/_headers` | Security headers and caching |
| `worker/index.js` | The feedback form's endpoint |
| `test/` | Tests of that endpoint (nothing is really sent) and of the links, pictures and headers of the pages |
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

**A new page:** add it to `PAGES` in `build.mjs` and to `public/_headers` (the tests say so if one is missing).

**The look** follows the store pictures in `EVDiag/codes` (`store-assets/`): the same colours, the same invented street and
the same numbers, so the stores and the site tell one story. When the app or those pictures change:

1. In the codes repo: `node store-assets/src/capture.mjs ios <folder>` runs the real app with the made-up campaigns.
2. Here: `node tools/make-pictures.mjs <folder> <codes repo>`, then `node build.mjs`.
3. `node tools/make-preview.mjs <codes repo>` for the picture shown with shared links (needs `npx wrangler dev` running).

`python3 tools/make-icons.py <codes repo>` makes the site's icons from the app icon.

**What the texts may say:** what the app does at launch (Roman, 2026-12-31: "no need to redo it gradually as the app is
developing"), so only features that are written and tested, not ideas. Once the app is public, only what the released app
does. Shops, guests and numbers are invented and the pages say so; no invented reviews or results.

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
