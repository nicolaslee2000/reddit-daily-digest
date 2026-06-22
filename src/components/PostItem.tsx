import type { DigestItem } from "@/lib/types";
import { compactNumber, rankLabel } from "@/lib/format";

export function PostItem({ item, index }: { item: DigestItem; index: number }) {
  const { post } = item;
  return (
    <li className="item">
      <div className="item__rank" aria-hidden="true">
        {rankLabel(index)}
      </div>
      <div className="item__body">
        <h3 className="item__title">
          <a href={post.permalink} target="_blank" rel="noopener noreferrer">
            {post.title}
          </a>
        </h3>

        <p className="item__meta">
          <span className="item__score">
            ▲ {compactNumber(post.score)}
          </span>
          <span>{compactNumber(post.numComments)} comments</span>
          <span>r/{post.subreddit}</span>
          <span>u/{post.author}</span>
        </p>

        {item.summary ? (
          <p className="item__summary">{item.summary}</p>
        ) : null}

        {item.takeaways.length > 0 ? (
          <ul className="takeaways">
            {item.takeaways.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        ) : null}

        <a
          className="item__source"
          href={post.permalink}
          target="_blank"
          rel="noopener noreferrer"
        >
          Read on Reddit →
        </a>
      </div>
    </li>
  );
}
