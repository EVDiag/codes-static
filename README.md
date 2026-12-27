# codes-static

The website of the **codes.** app, [codes.evdiag.net](https://codes.evdiag.net): the home page, support with the
feedback form, the privacy policy and the terms.

It is a Cloudflare Worker called `codes-site`: static pages from `public/`, plus one small endpoint, `POST /api/contact`,
which emails the feedback form to `support@evdiag.net` through Resend. No cookies, no analytics, nothing loaded from
other sites.

> **During the move (since December 2026):** the old pages in the repo root (`index.html`, `support.html`,
> `privacy.html`, `terms.html`, `404.html`, `style.css`, `contact.js`, the `*.json` texts, `CNAME`, `.well-known/`)
> are still what GitHub Pages serves at codes.evdiag.net. They go away after the address has been switched to
> Cloudflare; see [Switching the address](#switching-the-address). Change the site in `src/` and `public/assets/`, not
> there.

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

**When the app is in the stores:** set `PLAY_LIVE` or `APPLE_LIVE` to `true` at the top of `build.mjs` and build. The
"coming soon" line becomes the store badge.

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

## Switching the address

Only after the form has been tested on the workers.dev address. The app links to `/privacy`, `/terms`, `/support` and
`/support#delete-sync-data`; all four exist on the new site, so nothing in the app changes.

1. Cloudflare, `evdiag.net`, **DNS**, **Records**: delete the record `CNAME` `codes` → `evdiag.github.io` (DNS only, TTL
   Auto). Wrangler refuses to replace it (error 100117).
2. Right after that, `npx wrangler deploy`. The address is in `wrangler.toml` (`routes`); Cloudflare makes the new record
   and the certificate itself. Do not open the address between the two steps: a "not found" can be remembered for up to
   half an hour.
3. Check https://codes.evdiag.net and send one message with the form.
4. Clean up with a pull request: delete the old root files listed at the top.

**To go back:** remove the custom domain from the Worker (dashboard, `codes-site`, **Settings**, **Domains & Routes**) and
`routes` from `wrangler.toml`, then add the CNAME `codes` → `evdiag.github.io` again (DNS only, grey cloud). GitHub Pages
still knows the address as long as the `CNAME` file is in this repository.

The old `.well-known` files for opening links in the app only ever held placeholders, so the new site leaves them out.
They come back when the app uses such links.

## Contact

[support@evdiag.net](mailto:support@evdiag.net)
