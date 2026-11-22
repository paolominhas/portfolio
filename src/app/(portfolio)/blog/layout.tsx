import "../../blog.css";
import type { Metadata } from "next";

/** Shared by every /blog page: the reading styles, and the RSS feed advertised to feed readers. */
export const metadata: Metadata = {
  alternates: { types: { "application/rss+xml": "https://paolo.org.uk/blog/feed.xml" } },
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
