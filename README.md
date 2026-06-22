# The Dispatch — Reddit Daily Digest

A small Next.js web app that publishes a calm, readable digest of the **top 3
most-upvoted Reddit posts every 2 days**, summarized by an LLM served through a
custom **LiteLLM** endpoint.

It is built to **respect Reddit's API rules**: it uses the official OAuth2 API
(no scraping), sends a unique descriptive `User-Agent`, honors rate limits, and
always links back to the original threads with full attribution.

---

## How it works

```
 Reddit OAuth2 API  ──▶  fetch top posts (last 48h, by score)  ──▶  enrich w/ top comments
        │                                                                    │
        ▼                                                                    ▼
   src/lib/reddit.ts                                                  src/lib/litellm.ts
        │                                                                    │
        └──────────────▶  src/lib/digest.ts (orchestrate + merge)  ◀─────────┘
                                       │
                                       ▼
                         src/lib/storage.ts  (data/digests/<date>.json)
                                       │
                                       ▼
                         Next.js App Router pages render the digest
```

1. **Fetch** the top posts from your configured subreddit(s) over a look-back
   window (default 48h), sort by upvotes, and take the top N (default 3).
2. **Enrich** each post with a few top comments for context.
3. **Summarize** everything in a single call to your LiteLLM endpoint, which
   returns a headline, an intro, and a per-post summary + takeaways.
4. **Merge** the model's prose with the authoritative Reddit metadata (titles,
   scores, links always come from Reddit, never the model).
5. **Store** the digest as JSON and **render** it in the web app.

---

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
#    …then edit .env.local (see "Configuration" below)

# 3. Generate your first digest
npm run digest

# 4. Run the web app
npm run dev
#    open http://localhost:3000
```

If you open the app before generating a digest, the home page explains how to
create the first one.

---

## Configuration

All configuration is via environment variables (see [.env.example](.env.example)).

### Reddit (required)

Create an app at <https://www.reddit.com/prefs/apps> — choose **script** or
**web app**. The app uses *application-only* (userless) OAuth, so no account
password is needed.

| Variable | Description |
| --- | --- |
| `REDDIT_CLIENT_ID` | Client id from your Reddit app |
| `REDDIT_CLIENT_SECRET` | Client secret |
| `REDDIT_USER_AGENT` | **Required by Reddit.** Unique & descriptive, e.g. `web:reddit-daily-digest:0.1.0 (by /u/yourname)` |
| `REDDIT_SUBREDDIT` | Subreddit(s) to digest, comma-separated (default `technology`) |

### LiteLLM endpoint (required)

The summarizer calls your LiteLLM proxy's OpenAI-compatible
`/chat/completions` route. The model can be anything your proxy serves.

| Variable | Description |
| --- | --- |
| `LITELLM_BASE_URL` | Base URL of your proxy, e.g. `https://litellm.example.com/v1` |
| `LITELLM_API_KEY` | API / virtual key for the proxy |
| `LITELLM_MODEL` | Model name as registered on the proxy, e.g. `claude-opus-4-8` |

### Digest behavior (optional)

| Variable | Default | Description |
| --- | --- | --- |
| `DIGEST_TOP_N` | `3` | How many top posts to include |
| `DIGEST_WINDOW_HOURS` | `48` | Look-back window defining "every 2 days" |
| `DIGEST_COMMENTS_PER_POST` | `5` | Top comments fed to the summarizer |

### Scheduling / security (optional)

| Variable | Description |
| --- | --- |
| `CRON_SECRET` | Shared secret guarding `POST /api/digest/generate`. Vercel Cron sends it automatically. If unset, the endpoint is open (local dev only). |

---

## Scheduling "every 2 days"

### On Vercel

[vercel.json](vercel.json) registers a cron hitting `/api/digest/generate` on
the schedule `0 13 */2 * *` (13:00 UTC, every other day). Set `CRON_SECRET` in
your Vercel project — Vercel attaches it as `Authorization: Bearer <secret>`
automatically. Adjust the schedule string to taste.

### Anywhere else

Run the CLI on a system cron / scheduler:

```bash
0 13 */2 * * cd /path/to/reddit-daily-digest && npm run digest
```

…or curl the endpoint:

```bash
curl -X POST https://your-app/api/digest/generate \
  -H "Authorization: Bearer $CRON_SECRET"
```

---

## API

| Route | Method | Description |
| --- | --- | --- |
| `/api/digest/generate` | `GET`/`POST` | Generate today's digest (cron-protected) |
| `/api/digest` | `GET` | List all digests (newest first) |
| `/api/digest?date=YYYY-MM-DD` | `GET` | Fetch one digest |
| `/api/health` | `GET` | Reports which integrations are configured |

---

## Storage & deployment note

Digests are stored as JSON files under `data/digests/`. This is ideal for local
development and any host with a **persistent disk**.

> ⚠️ **Serverless hosts (e.g. Vercel) have an ephemeral, read-only filesystem.**
> A digest written by the cron function won't survive to the next request. For
> production there, point the store at a durable backend (Vercel KV / Postgres,
> S3, Redis, etc.). Only [src/lib/storage.ts](src/lib/storage.ts) touches the
> filesystem — reimplement its four functions and nothing else changes.

---

## Respecting Reddit's policies

This project is designed around Reddit's
[API Terms](https://www.redditinc.com/policies/data-api-terms) and
[developer guidelines](https://github.com/reddit-archive/reddit/wiki/API):

- **Official API only** — OAuth2 (`oauth.reddit.com`), never HTML scraping.
- **Descriptive, unique `User-Agent`** on every request; we never impersonate a
  browser.
- **Rate-limit aware** — reads `X-Ratelimit-*` headers, backs off, and honors
  `429` / `Retry-After`.
- **Attribution preserved** — every post links back to its thread on
  `reddit.com`, with author and subreddit shown.
- **Transformative, not republished** — we generate original summaries and link
  out; we don't reproduce full post or comment content.
- **SFW by default** — NSFW (`over_18`) posts are excluded.

> Trademarks belong to Reddit, Inc. This project is not affiliated with or
> endorsed by Reddit. Review Reddit's current terms before any commercial or
> high-volume use.

---

## Project layout

```
src/
  app/
    page.tsx                  Home — latest digest
    archive/page.tsx          List of past digests
    digest/[date]/page.tsx    A single digest
    api/digest/generate/      Cron-triggered generation
    api/digest/               List / fetch digests
    api/health/               Readiness check
  components/                 SiteHeader, SiteFooter, DigestView, PostItem
  lib/
    config.ts                 Env validation
    reddit.ts                 Reddit OAuth + fetch (policy-compliant)
    litellm.ts                Summarization client
    digest.ts                 Orchestration
    storage.ts                JSON file store (swappable)
    types.ts, format.ts
scripts/generate-digest.ts    CLI entry point
vercel.json                   Cron schedule
```

## Tech

Next.js 15 (App Router) · React 19 · TypeScript · zero runtime UI dependencies.
