import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="topbar">
      <div className="shell topbar__inner">
        <Link href="/" className="wordmark">
          <span className="up" aria-hidden="true">
            ▲
          </span>
          The Dispatch
        </Link>
        <nav className="nav" aria-label="Primary">
          <Link href="/">Latest</Link>
          <Link href="/archive">Archive</Link>
        </nav>
      </div>
    </header>
  );
}
