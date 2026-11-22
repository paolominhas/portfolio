import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PostRow from "@/components/blog/PostRow";
import { getPostsByTag, getTags, SITE_URL } from "@/lib/blog/posts";

export const revalidate = 3600;

type Props = { params: Promise<{ tag: string }> };

export function generateStaticParams() {
  return getTags().map((t) => ({ tag: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tag } = await params;
  const name = getTags().find((t) => t.slug === tag)?.name;
  if (!name) return { title: "Topic not found", robots: { index: false } };
  return {
    title: `Blog: ${name}`,
    description: `Notes tagged ${name}.`,
    alternates: { canonical: `/blog/tag/${tag}` },
    openGraph: { url: `${SITE_URL}/blog/tag/${tag}` },
  };
}

export default async function TagPage({ params }: Props) {
  const { tag } = await params;
  const name = getTags().find((t) => t.slug === tag)?.name;
  if (!name) notFound();
  const posts = getPostsByTag(tag);
  return (
    <section className="mx-auto max-w-[90rem] px-5 pb-28 pt-28 md:px-8 md:pt-36">
      <Link href="/blog" className="in-label inline-block py-1 hover:!text-[var(--ink)]">All notes</Link>
      <h1 className="in-display mt-4 text-[length:var(--step-4)] md:text-[length:var(--step-5)]">{name}</h1>
      <p className="in-prose mt-6">{posts.length} {posts.length === 1 ? "note" : "notes"} on this topic.</p>
      <ol className="mt-12 border-t border-[var(--line)]">
        {posts.map((p) => (
          <PostRow key={p.slug} post={p} showTags={false} />
        ))}
      </ol>
    </section>
  );
}
