// Centralized, validated access to environment configuration.
// Importing from here (instead of reading process.env directly) keeps the
// failure modes in one place and gives every caller typed, defaulted values.

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing required environment variable: ${name}. See .env.example.`,
    );
  }
  return value.trim();
}

function optionalInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw || raw.trim() === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface RedditConfig {
  clientId: string;
  clientSecret: string;
  userAgent: string;
  subreddits: string[];
}

export interface LiteLLMConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export interface DigestConfig {
  topN: number;
  windowHours: number;
  commentsPerPost: number;
}

/** Reddit config. Throws if any required value is missing. */
export function getRedditConfig(): RedditConfig {
  const subreddits = (process.env.REDDIT_SUBREDDIT || "technology")
    .split(",")
    .map((s) => s.trim().replace(/^r\//i, ""))
    .filter(Boolean);

  return {
    clientId: required("REDDIT_CLIENT_ID"),
    clientSecret: required("REDDIT_CLIENT_SECRET"),
    userAgent: required("REDDIT_USER_AGENT"),
    subreddits: subreddits.length > 0 ? subreddits : ["technology"],
  };
}

/** LiteLLM config. Throws if any required value is missing. */
export function getLiteLLMConfig(): LiteLLMConfig {
  return {
    // Trim a trailing slash so we can safely append `/chat/completions`.
    baseUrl: required("LITELLM_BASE_URL").replace(/\/+$/, ""),
    apiKey: required("LITELLM_API_KEY"),
    model: required("LITELLM_MODEL"),
  };
}

export function getDigestConfig(): DigestConfig {
  return {
    topN: optionalInt("DIGEST_TOP_N", 3),
    windowHours: optionalInt("DIGEST_WINDOW_HOURS", 48),
    commentsPerPost: optionalInt("DIGEST_COMMENTS_PER_POST", 5),
  };
}

/** Optional shared secret guarding the generate endpoint. */
export function getCronSecret(): string | null {
  const v = process.env.CRON_SECRET;
  return v && v.trim() !== "" ? v.trim() : null;
}
