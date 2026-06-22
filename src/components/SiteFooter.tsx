export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="shell">
        <p>
          The Dispatch summarizes the most-upvoted public Reddit posts using the
          official Reddit API, and links back to every original thread. Summaries
          are AI-generated for orientation only — read the source on Reddit for
          the full discussion. Reddit, the Reddit logo, and the upvote arrow are
          trademarks of Reddit, Inc.; this project is not affiliated with or
          endorsed by Reddit.
        </p>
        <p className="mono" style={{ marginTop: "12px" }}>
          Built with Next.js · summaries via a LiteLLM endpoint
        </p>
      </div>
    </footer>
  );
}
