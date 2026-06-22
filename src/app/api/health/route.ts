// GET /api/health — readiness check that reports which integrations are wired
// up, without exposing any secret values.

import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const checks = {
    reddit: Boolean(
      process.env.REDDIT_CLIENT_ID &&
        process.env.REDDIT_CLIENT_SECRET &&
        process.env.REDDIT_USER_AGENT,
    ),
    litellm: Boolean(
      process.env.LITELLM_BASE_URL &&
        process.env.LITELLM_API_KEY &&
        process.env.LITELLM_MODEL,
    ),
    cronSecret: Boolean(process.env.CRON_SECRET),
  };
  return NextResponse.json({ ok: checks.reddit && checks.litellm, checks });
}
