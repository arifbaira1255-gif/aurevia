# AUREVIA — extracted from the Cloudflare Worker `asa`

This repository holds the complete code of the Cloudflare Worker **`asa`**
(the "ASA — Global Venture Studio" site, live at `asa.mcfinderpro.workers.dev`),
plus a **Cloudflare Pages** port of the same site under the project name
**`aurevia`**.

---

## What is in here

| Folder | What it is | How it was obtained |
|---|---|---|
| `original-worker/worker.js` | The Worker's ES-module script, verbatim | **Cloudflare API** — `GET /accounts/{id}/workers/scripts/asa` |
| `original-assets/` | The 19 static files the Worker serves through its `ASSETS` binding | **Crawled from the live site** (see note below) |
| `pages/` | The same site, ported to Cloudflare Pages: identical assets with the hostname rewritten to `aurevia-4e4.pages.dev`, plus a `_worker.js` that reproduces the Worker's `/api/*` routes | Derived from the two above |
| `schema.sql` | The D1 schema of the `asa-db` database | **Cloudflare API** — `SELECT ... FROM sqlite_master` on D1 |
| `wrangler.toml` | Wrangler config reconstructed from the live Worker's bindings | From the Worker settings API |
| `fetch-assets.sh` | Fetches the static files from the live site into `original-assets/` and `pages/` | — |

### Note on the assets

Cloudflare exposes **no API to download a Worker's static assets** — the
`ASSETS` binding is served at runtime and the uploaded files are not readable
back. The 19 files are therefore **crawled from the live site** over HTTP. They
are byte-for-byte what the site serves, but they are not a byte-for-byte copy of
the original upload (any file the site never serves would be missing).

Files recovered: 13 HTML pages (`index`, `about`, `contact`, `cookies`,
`ecosystem`, `faq`, `for-founders`, `how-we-build`, `privacy`, `support`,
`terms`, `venture-models`, `what-we-build`), `styles.css`, `app.js`,
`favicon.svg`, `og.png`, `sitemap.xml`, `robots.txt`.

Run `bash fetch-assets.sh` to materialise them (the GitHub Action
`.github/workflows/sync-assets.yml` also does this and commits the result).

---

## The Worker's API

`original-worker/worker.js` serves:

| Route | Method | Purpose |
|---|---|---|
| `/api/apply` | POST | Venture application — validates, inserts into D1 `applications`, emails a notification |
| `/api/support` | POST | Support request — same pipeline |
| `/api/health` | GET | Health check, reports D1 reachability |
| everything else | GET | Static files from the `ASSETS` binding, with security headers |

Bindings: `ASSETS` (static assets) and `DB` (D1 database `asa-db`,
id `332d0325-cab9-4b0a-ad90-65da9bf9acbe`).

---

## Deploying the Pages version

The Pages project **`aurevia`** already exists in the Cloudflare account, with
the D1 binding `DB` attached. To deploy the `pages/` folder to it:

```bash
bash fetch-assets.sh          # materialise the static files first
npx wrangler pages deploy pages --project-name aurevia
```

Or through the Pages upload API (create a deployment, upload the assets, then
finalise). The `pages/_worker.js` file is picked up automatically as a Pages
Function in advanced mode and provides the `/api/*` routes.

### Live URL

The project's assigned hostname is **`aurevia-4e4.pages.dev`**.

> `aurevia.pages.dev` is **not** available — that hostname already belongs to a
different Cloudflare account (it currently serves an unrelated site). Pages
hostnames are globally unique, so the project was given the suffixed name
`aurevia-4e4`. To get a cleaner hostname, create a project under a different
name, or attach a custom domain.

---

## Deploying the original Worker

```bash
npx wrangler deploy
```

using the `wrangler.toml` in this repository. This recreates the `asa` Worker
with its `ASSETS` and `DB` bindings.

---

## Applying the database schema

The schema in `schema.sql` is already present in the existing `asa-db`. To
apply it to a fresh database:

```bash
npx wrangler d1 execute asa-db --file=schema.sql --remote
```
