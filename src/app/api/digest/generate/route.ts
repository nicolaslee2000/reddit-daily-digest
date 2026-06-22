// POST/GET /api/digest/generate — run digest generation.
//
// Triggered on a schedule by Vercel Cron (which sends GET with
// `Authorization: Bearer ${CRON_SECRET}`) or manually via POST. Protected by
// the optional CRON_SECRET; if no secret is configured the endpoint is open,
// which is convenient for local development only.

import { NextResponse } from "next/server";
import { generateDigest } from "@/lib/digest";
import { getCronSecret } from "@/lib/config";

// Reddit + LiteLLM calls and filesystem writes require the Node.js runtime.
export const runtime = "nodejs";
// Never cache — each invocation should run fresh.
export const dynamic = "force-dynamic";
// Allow up to 60s; summarization of several posts can take a while.
export const maxDuration = 60;

function authorize(req: Request): boolean {
  const secret = getCronSecret();
  if (!secret) return true; // open in local/dev when unset
  const header = req.headers.get("authorization");
  return header === `Bearer ${secret}`;
}

async function handle(req: Request) {
  if (!authorize(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { digest } = await generateDigest();
    return NextResponse.json({
      ok: true,
      date: digest.date,
      headline: digest.headline,
      items: digest.items.length,
      model: digest.model,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}
