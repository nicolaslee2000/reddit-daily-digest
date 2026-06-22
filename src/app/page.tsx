import { getLatestDigest } from "@/lib/storage";
import { DigestView } from "@/components/DigestView";

// File-backed data changes outside the build, so always read fresh.
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const digest = await getLatestDigest();

  if (!digest) {
    return (
      <section className="empty">
        <p className="eyebrow">No digest yet</p>
        <h2>The first dispatch hasn&apos;t been written.</h2>
        <p>
          A digest is generated automatically every two days from the
          most-upvoted posts in your configured subreddits. To create one right
          now, set your environment variables and trigger generation:
        </p>
        <ol className="steps">
          <li>
            Copy <code>.env.example</code> to <code>.env.local</code> and fill in
            your Reddit API and LiteLLM endpoint details.
          </li>
          <li>
            Run <code>npm run digest</code> from the CLI, or call{" "}
            <code>POST /api/digest/generate</code>.
          </li>
          <li>Refresh this page to read the dispatch.</li>
        </ol>
      </section>
    );
  }

  return <DigestView digest={digest} />;
}
