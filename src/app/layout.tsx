import type { Metadata } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "The Dispatch — Reddit Daily Digest",
  description:
    "A calm briefing of the most-upvoted Reddit posts, summarized every two days. Built on the official Reddit API.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main className="shell">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
