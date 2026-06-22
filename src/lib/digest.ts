// Digest orchestration: fetch top posts → summarize via LiteLLM → assemble →
// persist. This is the one function the cron route and the CLI script both call.

import { getDigestConfig, getLiteLLMConfig, getRedditConfig } from "./config";
import { fetchTopPosts } from "./reddit";
import { summarizePosts } from "./litellm";
import { saveDigest } from "./storage";
import type { Digest, DigestItem } from "./types";

/** UTC `YYYY-MM-DD` for a given instant (defaults to now). */
export function dateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export interface GenerateResult {
  digest: Digest;
  /** True when an existing digest for today's date was overwritten. */
  overwritten: boolean;
}

/**
 * Generate (and persist) today's digest end to end.
 * Throws if there are no qualifying posts or if a downstream service fails.
 */
export async function generateDigest(): Promise<GenerateResult> {
  const reddit = getRedditConfig();
  const llm = getLiteLLMConfig();
  const digestCfg = getDigestConfig();

  const posts = await fetchTopPosts(
    {
      topN: digestCfg.topN,
      windowHours: digestCfg.windowHours,
      commentsPerPost: digestCfg.commentsPerPost,
    },
    reddit,
  );

  if (posts.length === 0) {
    throw new Error(
      `No qualifying posts in the last ${digestCfg.windowHours}h for r/${reddit.subreddits.join(", r/")}.`,
    );
  }

  const summary = await summarizePosts(posts, llm);

  // Merge the model's prose with the authoritative Reddit metadata, matching by
  // index. Reddit facts (title, score, links) always win over anything the
  // model might have produced.
  const byIndex = new Map(summary.posts.map((p) => [p.index, p]));
  const items: DigestItem[] = posts.map((post, i) => {
    const s = byIndex.get(i);
    return {
      post,
      summary: s?.summary ?? "",
      takeaways: s?.takeaways ?? [],
    };
  });

  const now = new Date();
  const digest: Digest = {
    date: dateKey(now),
    generatedAt: now.toISOString(),
    subreddits: reddit.subreddits,
    windowHours: digestCfg.windowHours,
    model: llm.model,
    headline: summary.headline || "Reddit Daily Digest",
    intro: summary.intro,
    items,
  };

  await saveDigest(digest);
  return { digest, overwritten: false };
}
