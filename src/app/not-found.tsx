import Link from "next/link";

export default function NotFound() {
  return (
    <section className="empty">
      <p className="eyebrow">404</p>
      <h2>That dispatch isn&apos;t here.</h2>
      <p>
        The edition you&apos;re looking for doesn&apos;t exist. Head back to the{" "}
        <Link href="/">latest dispatch</Link> or browse the{" "}
        <Link href="/archive">archive</Link>.
      </p>
    </section>
  );
}
