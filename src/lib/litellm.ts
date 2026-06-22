// LiteLLM summarization client.
//
// LiteLLM exposes an OpenAI-compatible REST surface, so we POST to
// `${LITELLM_BASE_URL}/chat/completions` with a bearer key. The concrete model
// (Claude, GPT, etc.) is whatever the operator registered on the proxy and is
// selected purely via the LITELLM_MODEL env var — this code is provider-neutral.

import { getLiteLLMConfig, type LiteLLMConfig } from "./config";
import type { PostSummary, RedditPost } from "./types";

/** What the model is asked to return, before we merge it with Reddit facts. */
export interface SummarizationResult {
  headline: string;
  intro: string;
  posts: PostSummary[];
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
  error?: { message?: string };
}

const SYSTEM_PROMPT = `You are the editor of a concise, trustworthy Reddit digest.
You receive the top upvoted posts from one or more subreddits and write a brief, neutral digest.
Rules:
- Be factual and neutral. Do not invent details that are not present in the provided material.
- Summaries are your own original prose — never copy post or comment text verbatim.
- Keep each post summary to 2-4 sentences. Keep the intro to 1-2 sentences.
- Takeaways are 2-3 short bullet phrases capturing the most useful points or notable discussion.
- If the source material is thin (e.g. a link post with little text), say what is known and note that details are limited.
- Respond with ONLY a JSON object, no markdown fences, matching the requested schema exactly.`;

function buildUserPrompt(posts: RedditPost[]): string {
  const blocks = posts.map((p, i) => {
    const lines = [
      `### POST ${i} (index ${i})`,
      `Subreddit: r/${p.subreddit}`,
      `Title: ${p.title}`,
      `Score (upvotes): ${p.score} | Comments: ${p.numComments}`,
      `Type: ${p.isSelf ? "text post" : "link post"}`,
      `Link: ${p.url}`,
    ];
    if (p.selftext.trim()) {
      lines.push(`Body:\n${p.selftext.trim()}`);
    }
    if (p.topComments.length > 0) {
      lines.push(
        `Top comments (for context, do not quote verbatim):\n` +
          p.topComments.map((c, j) => `- (${j + 1}) ${c}`).join("\n"),
      );
    }
    return lines.join("\n");
  });

  return `Here are ${posts.length} top Reddit post(s) to digest:

${blocks.join("\n\n")}

Return a JSON object with this exact shape:
{
  "headline": "string — a punchy <= 80 char headline for the whole digest",
  "intro": "string — 1-2 sentence overview of what's trending",
  "posts": [
    { "index": <number matching the POST index above>, "summary": "string", "takeaways": ["string", ...] }
  ]
}
Include exactly one posts[] entry for each POST, using its index.`;
}

/** Extract a JSON object from a model response that may include stray text/fences. */
function parseModelJson(content: string): SummarizationResult {
  const cleaned = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    // Fall back to grabbing the outermost { ... } block.
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) {
      throw new Error("Model did not return parseable JSON.");
    }
    parsed = JSON.parse(cleaned.slice(start, end + 1));
  }

  const obj = parsed as Partial<SummarizationResult>;
  if (!Array.isArray(obj.posts)) {
    throw new Error("Model JSON missing `posts` array.");
  }
  return {
    headline: typeof obj.headline === "string" ? obj.headline : "Reddit Daily Digest",
    intro: typeof obj.intro === "string" ? obj.intro : "",
    posts: obj.posts.map((p, i) => ({
      index: typeof p?.index === "number" ? p.index : i,
      summary: typeof p?.summary === "string" ? p.summary : "",
      takeaways: Array.isArray(p?.takeaways)
        ? p.takeaways.filter((t): t is string => typeof t === "string")
        : [],
    })),
  };
}

/**
 * Summarize the given posts into a digest via the LiteLLM endpoint.
 * Throws on transport / auth errors; the caller decides how to surface them.
 */
export async function summarizePosts(
  posts: RedditPost[],
  config?: LiteLLMConfig,
): Promise<SummarizationResult> {
  const cfg = config ?? getLiteLLMConfig();

  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0.4,
      // Hint OpenAI-compatible backends to emit strict JSON. Harmless if the
      // proxy/model ignores it — we still parse defensively above.
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(posts) },
      ],
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const detail = await safeText(res);
    throw new Error(
      `LiteLLM request failed (${res.status}). Check LITELLM_BASE_URL/API_KEY/MODEL. ${detail}`,
    );
  }

  const json = (await res.json()) as ChatCompletionResponse;
  if (json.error?.message) {
    throw new Error(`LiteLLM error: ${json.error.message}`);
  }
  const content = json.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("LiteLLM returned an empty completion.");
  }

  return parseModelJson(content);
}

async function safeText(res: Response): Promise<string> {
  try {
    return (await res.text()).slice(0, 300);
  } catch {
    return "";
  }
}
