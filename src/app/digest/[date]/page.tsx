import { notFound } from "next/navigation";
import { getDigest } from "@/lib/storage";
import { DigestView } from "@/components/DigestView";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

// In Next.js 15, route params are async.
type Params = { params: Promise<{ date: string }> };

export async function generateMetadata({ params }: Params) {
  const { date } = await params;
  const digest = await getDigest(date);
  return {
    title: digest
      ? `${digest.headline} — The Dispatch`
      : "Dispatch not found — The Dispatch",
  };
}

export default async function DigestPage({ params }: Params) {
  const { date } = await params;
  const digest = await getDigest(date);
  if (!digest) notFound();

  return (
    <>
      <DigestView digest={digest} />
      <p className="eyebrow" style={{ marginTop: "24px" }}>
        Generated {formatDate(digest.date)} · model {digest.model}
      </p>
    </>
  );
}
