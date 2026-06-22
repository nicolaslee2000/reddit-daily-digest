// Shared types for the Reddit Daily Digest.

/** A single Reddit post, reduced to the fields we actually use. */
export interface RedditPost {
  id: string;
  title: string;
  author: string;
  subreddit: string;
  score: number;
  numComments: number;
  createdUtc: number;
  /** Canonical Reddit URL (always points back to reddit.com — required for attribution). */
  permalink: string;
  /** The link the post points to (may equal permalink for self posts). */
  url: string;
  /** Self-text for text posts (may be empty). Truncated before storage/summarization. */
  selftext: string;
  isSelf: boolean;
  over18: boolean;
  thumbnail: string | null;
  /** Top comment bodies fed to the summarizer for extra context. */
  topComments: string[];
}

/** LLM-generated prose for one post, merged with the factual Reddit metadata. */
export interface PostSummary {
  /** Index into the source posts array, so we can merge by position. */
  index: number;
  summary: string;
  takeaways: string[];
}

/** The fully assembled, stored digest. */
export interface Digest {
  /** Generation date, `YYYY-MM-DD` (also the storage key). */
  date: string;
  /** ISO timestamp of when generation completed. */
  generatedAt: string;
  subreddits: string[];
  windowHours: number;
  model: string;
  /** Punchy one-line headline for the whole digest. */
  headline: string;
  /** Short intro / TL;DR paragraph. */
  intro: string;
  /** One entry per source post, in display order, carrying both facts and prose. */
  items: DigestItem[];
}

/** A post plus its generated summary, as rendered in the UI. */
export interface DigestItem {
  post: RedditPost;
  summary: string;
  takeaways: string[];
}

/** Lightweight row for the archive list. */
export interface DigestIndexEntry {
  date: string;
  generatedAt: string;
  headline: string;
  subreddits: string[];
  itemCount: number;
}
