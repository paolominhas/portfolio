import type { Metadata } from "next";
import Link from "next/link";
import PostRow from "@/components/blog/PostRow";
import { getPosts, getTags, SITE_URL } from "@/lib/blog/posts";

export const revalidate = 3600; // a post dated today appears within the hour, without a rebuild

export const metadata: Metadata = {
  title: "Blog",
  description: "Short notes, once a week, on whatever I have been building, reading, playing or working out.",
  alternates: { canonical: "/blog" },
  openGraph: { title: "Blog | Paolo Minhas", url: `${SITE_URL}/blog`, type: "website" },
};

export default function BlogIndex() {
  const posts = getPosts();
  const tags = getTags();
  const years = [...new Set(posts.map((p) => p.date.slice(0, 4)))];

  return (
    <section className="mx-auto max-w-[90rem] px-5 pb-28 pt-28 md:px-8 md:pt-36">
      <div className="in-enter">
        <p className="in-label mb-5">Blog</p>
        <h1 className="in-display max-w-[16ch] text-[length:var(--step-4)] md:text-[length:var(--step-5)]">Short notes, once a week.</h1>
        <p className="in-prose mt-8">
          Whatever I have been building, reading, playing or working out. Each one takes a few minutes to read.{" "}
          <a href="/blog/feed.xml" className="font-medium text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-[5px]">
            Follow by RSS
          </a>
          .
        </p>
      </div>

      {tags.length > 0 && (
        <nav aria-label="Topics" className="mt-10 flex flex-wrap gap-2">
          <span className="in-label mr-1 self-center">Topics</span>
          {tags.map((t) => (
            <Link
              key={t.slug}
              href={`/blog/tag/${t.slug}`}
              className="rounded-full border border-[var(--line)] px-3.5 py-1.5 text-[0.9rem] text-[var(--ink-2)] transition-colors hover:border-[var(--signal)] hover:text-[var(--ink)]"
            >
              {t.name} <span className="in-label ml-1">{t.count}</span>
            </Link>
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <p className="in-prose mt-16">The first note goes up soon.</p>
      ) : (
        years.map((y) => (
          <div key={y} className="mt-14">
            <h2 className="in-label mb-3 !text-[0.8rem]">{y}</h2>
            <ol className="border-t border-[var(--line)]">
              {posts.filter((p) => p.date.startsWith(y)).map((p) => (
                <PostRow key={p.slug} post={p} />
              ))}
            </ol>
          </div>
        ))
      )}
    </section>
  );
}
