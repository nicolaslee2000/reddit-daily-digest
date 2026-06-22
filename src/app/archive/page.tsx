import Link from "next/link";
import { listDigests } from "@/lib/storage";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Archive — The Dispatch",
};

export default async function ArchivePage() {
  const entries = await listDigests();

  return (
    <section>
      <header className="hero">
        <p className="eyebrow">Archive</p>
        <h1 className="hero__headline">Every dispatch.</h1>
        <p className="hero__intro">
          {entries.length === 0
            ? "No dispatches have been published yet."
            : `${entries.length} ${entries.length === 1 ? "edition" : "editions"}, newest first.`}
        </p>
      </header>

      {entries.length > 0 ? (
        <ul className="archive">
          {entries.map((e) => (
            <li key={e.date}>
              <Link href={`/digest/${e.date}`} className="archive__row">
                <span className="archive__date">
                  {formatDate(e.date)} · {e.subreddits.map((s) => `r/${s}`).join(" · ")} · {e.itemCount} posts
                </span>
                <h2 className="archive__headline">{e.headline}</h2>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
