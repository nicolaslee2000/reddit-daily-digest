// GET /api/digest          → list all digests (index rows, newest first)
// GET /api/digest?date=...  → fetch a single digest by YYYY-MM-DD

import { NextResponse } from "next/server";
import { getDigest, listDigests } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date");

  if (date) {
    const digest = await getDigest(date);
    if (!digest) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json(digest);
  }

  const index = await listDigests();
  return NextResponse.json({ count: index.length, digests: index });
}
