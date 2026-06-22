// CLI entry point for generating a digest outside the web server.
//
//   npm run digest
//
// Useful for local testing and for cron environments that prefer running a
// command over hitting an HTTP endpoint. Loads .env.local first (the web app
// gets this for free from Next.js; a standalone tsx process does not).

import { promises as fs } from "node:fs";
import path from "node:path";

async function loadEnv(): Promise<void> {
  for (const file of [".env.local", ".env"]) {
    try {
      const raw = await fs.readFile(path.join(process.cwd(), file), "utf8");
      for (const line of raw.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eq = trimmed.indexOf("=");
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        // Strip surrounding quotes if present.
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!(key in process.env)) process.env[key] = value;
      }
    } catch {
      // Missing file is fine — env may come from the real environment.
    }
  }
}

async function main(): Promise<void> {
  await loadEnv();
  // Import after env is loaded so config reads the populated process.env.
  const { generateDigest } = await import("../src/lib/digest");

  console.log("Generating digest…");
  const { digest } = await generateDigest();
  console.log(`\n✓ ${digest.date} — ${digest.headline}`);
  console.log(`  ${digest.items.length} posts from r/${digest.subreddits.join(", r/")}`);
  for (const item of digest.items) {
    console.log(`  • [${item.post.score}] ${item.post.title}`);
  }
  console.log(`\nSaved to data/digests/${digest.date}.json`);
}

main().catch((err) => {
  console.error("\n✗ Digest generation failed:");
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
