// Digest persistence.
//
// This is a deliberately simple file-backed store: one JSON file per digest
// under `data/digests/<date>.json`. It's perfect for local dev and for hosts
// with a persistent disk. It is the ONLY module that touches the filesystem,
// so swapping in a real database (Postgres, KV, S3, …) means reimplementing
// just these four functions.
//
// NOTE: serverless platforms (e.g. Vercel) have an ephemeral/read-only FS, so
// in that environment point this at a durable store instead. See README.

import { promises as fs } from "node:fs";
import path from "node:path";
import type { Digest, DigestIndexEntry } from "./types";

const DATA_DIR = path.join(process.cwd(), "data", "digests");

function fileFor(date: string): string {
  // Guard against path traversal — dates are the only valid keys.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Invalid digest date key: ${date}`);
  }
  return path.join(DATA_DIR, `${date}.json`);
}

async function ensureDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

/** Persist a digest, overwriting any existing one for the same date. */
export async function saveDigest(digest: Digest): Promise<void> {
  await ensureDir();
  await fs.writeFile(
    fileFor(digest.date),
    JSON.stringify(digest, null, 2),
    "utf8",
  );
}

/** Load a single digest by date, or null if it doesn't exist. */
export async function getDigest(date: string): Promise<Digest | null> {
  try {
    const raw = await fs.readFile(fileFor(date), "utf8");
    return JSON.parse(raw) as Digest;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

/** List all digests (newest first) as lightweight index rows. */
export async function listDigests(): Promise<DigestIndexEntry[]> {
  await ensureDir();
  const files = await fs.readdir(DATA_DIR);
  const entries: DigestIndexEntry[] = [];

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await fs.readFile(path.join(DATA_DIR, file), "utf8");
      const d = JSON.parse(raw) as Digest;
      entries.push({
        date: d.date,
        generatedAt: d.generatedAt,
        headline: d.headline,
        subreddits: d.subreddits,
        itemCount: d.items.length,
      });
    } catch {
      // Skip unreadable/corrupt files rather than failing the whole list.
    }
  }

  return entries.sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** The most recent digest, or null if none exist yet. */
export async function getLatestDigest(): Promise<Digest | null> {
  const index = await listDigests();
  if (index.length === 0) return null;
  return getDigest(index[0].date);
}
