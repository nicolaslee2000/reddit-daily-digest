// Small presentation helpers shared by the UI. No runtime deps — safe in both
// server and client components.

/** 12400 → "12.4k", 980 → "980". */
export function compactNumber(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_000_000) return `${(n / 1000).toFixed(n < 10_000 ? 1 : 0)}k`;
  return `${(n / 1_000_000).toFixed(1)}M`;
}

/** "2026-06-22" → "June 22, 2026" (rendered server-side, locale-stable). */
export function formatDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** Rank as a zero-padded label: 0 → "01". */
export function rankLabel(index: number): string {
  return String(index + 1).padStart(2, "0");
}
