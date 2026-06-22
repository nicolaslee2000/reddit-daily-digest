// Reddit API client — deliberately built to respect Reddit's API rules:
//
//   * Uses the OFFICIAL OAuth2 API (no HTML scraping, no unauthenticated
//     endpoints). Auth is application-only ("userless") via the
//     client_credentials grant, so no account password is involved.
//   * Sends a unique, descriptive User-Agent on every request, as Reddit
//     requires. We never impersonate a browser.
//   * Caches the bearer token until shortly before expiry to minimize calls.
//   * Honors rate limits: reads the X-Ratelimit-* headers and backs off, and
//     respects 429 / Retry-After.
//   * Only reads public listings, and preserves attribution (permalink, author,
//     subreddit) so the UI can always link back to the source on reddit.com.
//
// See https://github.com/reddit-archive/reddit/wiki/API and the Reddit Data
// API Terms for the rules this implements.

import { getRedditConfig, type RedditConfig } from "./config";
import type { RedditPost } from "./types";

const TOKEN_URL = "https://www.reddit.com/api/v1/access_token";
const API_BASE = "https://oauth.reddit.com";

interface CachedToken {
  accessToken: string;
  /** epoch ms after which the token must be refreshed. */
  expiresAt: number;
}

// Module-level token cache. Survives across requests within a warm server
// process, which keeps us well under Reddit's rate limits.
let tokenCache: CachedToken | null = null;

async function getAccessToken(cfg: RedditConfig): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now + 30_000) {
    return tokenCache.accessToken;
  }

  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString(
    "base64",
  );

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": cfg.userAgent,
    },
    body: new URLSearchParams({ grant_type: "client_credentials" }).toString(),
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await safeText(res);
    throw new Error(
      `Reddit OAuth failed (${res.status}). Check REDDIT_CLIENT_ID/SECRET. ${detail}`,
    );
  }

  const json = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!json.access_token) {
    throw new Error("Reddit OAuth response did not include an access_token.");
  }

  tokenCache = {
    accessToken: json.access_token,
    expiresAt: now + (json.expires_in ?? 3600) * 1000,
  };
  return tokenCache.accessToken;
}

/** Authenticated GET against the OAuth API, with rate-limit awareness. */
async function apiGet<T>(
  path: string,
  cfg: RedditConfig,
  attempt = 0,
): Promise<T> {
  const token = await getAccessToken(cfg);
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "User-Agent": cfg.userAgent,
    },
    cache: "no-store",
  });

  // Respect explicit rate limiting.
  if (res.status === 429 && attempt < 3) {
    const retryAfter = Number.parseInt(res.headers.get("retry-after") ?? "2", 10);
    await sleep((Number.isFinite(retryAfter) ? retryAfter : 2) * 1000);
    return apiGet<T>(path, cfg, attempt + 1);
  }

  if (!res.ok) {
    const detail = await safeText(res);
    throw new Error(`Reddit API GET ${path} failed (${res.status}). ${detail}`);
  }

  // If we're about to exhaust the window, pause until it resets. Reddit sends
  // remaining-request and seconds-until-reset hints on every response.
  const remaining = Number.parseFloat(
    res.headers.get("x-ratelimit-remaining") ?? "",
  );
  const reset = Number.parseFloat(res.headers.get("x-ratelimit-reset") ?? "");
  if (Number.isFinite(remaining) && remaining < 2 && Number.isFinite(reset)) {
    await sleep(Math.min(reset, 60) * 1000);
  }

  return (await res.json()) as T;
}

// ── Reddit listing shapes (only the fields we read) ─────────────────────────

interface Listing<T> {
  data: { children: { kind: string; data: T }[] };
}

interface RawPost {
  id: string;
  title: string;
  author: string;
  subreddit: string;
  score: number;
  num_comments: number;
  created_utc: number;
  permalink: string;
  url: string;
  selftext: string;
  is_self: boolean;
  over_18: boolean;
  stickied: boolean;
  thumbnail: string;
}

interface RawComment {
  body?: string;
  author?: string;
  stickied?: boolean;
  score?: number;
}

const MAX_SELFTEXT = 4000; // chars fed to the summarizer per post
const MAX_COMMENT = 600;

function toPost(raw: RawPost): RedditPost {
  const thumb = raw.thumbnail;
  const usableThumb =
    thumb && thumb.startsWith("http") ? thumb : null;
  return {
    id: raw.id,
    title: raw.title,
    author: raw.author,
    subreddit: raw.subreddit,
    score: raw.score,
    numComments: raw.num_comments,
    createdUtc: raw.created_utc,
    permalink: `https://www.reddit.com${raw.permalink}`,
    url: raw.url,
    selftext: (raw.selftext || "").slice(0, MAX_SELFTEXT),
    isSelf: raw.is_self,
    over18: raw.over_18,
    thumbnail: usableThumb,
    topComments: [],
  };
}

/** Fetch the top `limit` posts from one subreddit over the given time filter. */
async function fetchTop(
  subreddit: string,
  cfg: RedditConfig,
  limit: number,
): Promise<RawPost[]> {
  const data = await apiGet<Listing<RawPost>>(
    `/r/${encodeURIComponent(subreddit)}/top?t=week&limit=${limit}&raw_json=1`,
    cfg,
  );
  return data.data.children
    .filter((c) => c.kind === "t3")
    .map((c) => c.data);
}

/** Fetch up to `count` top-level comment bodies for a post (best-effort). */
async function fetchTopComments(
  subreddit: string,
  postId: string,
  cfg: RedditConfig,
  count: number,
): Promise<string[]> {
  if (count <= 0) return [];
  try {
    const result = await apiGet<[Listing<RawPost>, Listing<RawComment>]>(
      `/r/${encodeURIComponent(subreddit)}/comments/${postId}?sort=top&depth=1&limit=${count + 5}&raw_json=1`,
      cfg,
    );
    const comments = result[1]?.data?.children ?? [];
    return comments
      .filter((c) => c.kind === "t1")
      .map((c) => c.data)
      .filter(
        (c) =>
          c.body &&
          !c.stickied &&
          c.author !== "AutoModerator" &&
          c.body !== "[deleted]" &&
          c.body !== "[removed]",
      )
      .slice(0, count)
      .map((c) => (c.body as string).slice(0, MAX_COMMENT));
  } catch {
    // Comments are enrichment only — never fail the whole digest over them.
    return [];
  }
}

export interface FetchTopPostsOptions {
  topN: number;
  windowHours: number;
  commentsPerPost: number;
}

/**
 * Fetch the most-upvoted posts across the configured subreddit(s) within the
 * look-back window, return the top N by score, and enrich each with top
 * comments. This is the single entry point used by digest generation.
 */
export async function fetchTopPosts(
  opts: FetchTopPostsOptions,
  config?: RedditConfig,
): Promise<RedditPost[]> {
  const cfg = config ?? getRedditConfig();
  const cutoff = Date.now() / 1000 - opts.windowHours * 3600;

  // Pull a generous page from each subreddit, then filter to the window.
  const perSubLimit = Math.max(25, opts.topN * 5);
  const raw: RawPost[] = [];
  for (const sub of cfg.subreddits) {
    const posts = await fetchTop(sub, cfg, perSubLimit);
    raw.push(...posts);
  }

  const candidates = raw
    .filter((p) => p.created_utc >= cutoff)
    // Skip NSFW content to keep the digest safe-for-work by default.
    .filter((p) => !p.over_18)
    .sort((a, b) => b.score - a.score);

  // De-duplicate by id (a post could appear once per subreddit query) and take N.
  const seen = new Set<string>();
  const top: RawPost[] = [];
  for (const p of candidates) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    top.push(p);
    if (top.length >= opts.topN) break;
  }

  // Enrich with comments. Sequential to stay gentle on the rate limit.
  const result: RedditPost[] = [];
  for (const raw of top) {
    const post = toPost(raw);
    post.topComments = await fetchTopComments(
      post.subreddit,
      post.id,
      cfg,
      opts.commentsPerPost,
    );
    result.push(post);
  }
  return result;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function safeText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 300);
  } catch {
    return "";
  }
}
