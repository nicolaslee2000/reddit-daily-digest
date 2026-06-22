import type { Digest } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { PostItem } from "./PostItem";

export function DigestView({ digest }: { digest: Digest }) {
  const subs = digest.subreddits.map((s) => `r/${s}`).join(" · ");
  return (
    <article>
      <header className="hero">
        <p className="eyebrow">
          Digest<span className="dot">·</span>
          {formatDate(digest.date)}
          <span className="dot">·</span>
          {subs}
          <span className="dot">·</span>
          Top {digest.items.length} by upvotes
        </p>
        <h1 className="hero__headline">{digest.headline}</h1>
        {digest.intro ? <p className="hero__intro">{digest.intro}</p> : null}
      </header>

      <ol className="items">
        {digest.items.map((item, i) => (
          <PostItem key={item.post.id} item={item} index={i} />
        ))}
      </ol>
    </article>
  );
}
