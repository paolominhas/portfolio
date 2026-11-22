import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import Markdown from "@/components/blog/Markdown";
import { formatDate, getNeighbours, getPost, getPosts, imageUrl, postUrl, SITE_URL } from "@/lib/blog/posts";

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getPosts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: "Post not found", robots: { index: false } };
  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: `/blog/${post.slug}` },
    robots: post.draft || post.scheduled ? { index: false, follow: false } : undefined,
    openGraph: {
      type: "article",
      title: post.title,
      description: post.description,
      url: postUrl(post.slug),
      publishedTime: post.date,
      modifiedTime: post.updated ?? post.date,
      authors: ["Paolo Minhas"],
      tags: post.tags.map((t) => t.name),
      images: post.cover ? [{ url: imageUrl(post.cover.src), width: post.cover.width ?? undefined, height: post.cover.height ?? undefined, alt: post.cover.alt }] : undefined,
    },
    twitter: { card: post.cover ? "summary_large_image" : "summary" },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const { newer, older } = getNeighbours(slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.date,
    dateModified: post.updated ?? post.date,
    mainEntityOfPage: postUrl(post.slug),
    url: postUrl(post.slug),
    author: { "@type": "Person", name: "Paolo Minhas", url: SITE_URL },
    keywords: post.tags.map((t) => t.name).join(", ") || undefined,
    image: post.cover ? [imageUrl(post.cover.src)] : undefined,
    isPartOf: { "@type": "Blog", name: "Paolo Minhas: Blog", url: `${SITE_URL}/blog` },
  };

  return (
    <article className="mx-auto max-w-[90rem] px-5 pb-24 pt-28 md:px-8 md:pt-36">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <header className="in-enter max-w-[46rem]">
        <Link href="/blog" className="in-label inline-block py-1 hover:!text-[var(--ink)]">All notes</Link>
        <p className="in-label mt-6">
          <time dateTime={post.date}>{formatDate(post.date)}</time>
          {post.updated ? <>, updated <time dateTime={post.updated}>{formatDate(post.updated)}</time></> : null}
          {`, ${post.readingMinutes} min read`}
          {(post.draft || post.scheduled) && <span className="ml-2 rounded-[2px] border border-[var(--signal)] px-1.5 py-px text-[var(--signal)]">{post.draft ? "draft: not public" : "scheduled: not public yet"}</span>}
        </p>
        <h1 className="in-display mt-4 text-[length:var(--step-3)] md:text-[length:var(--step-4)]" style={{ lineHeight: 1 }}>{post.title}</h1>
        <p className="in-prose mt-7" style={{ fontSize: "var(--step-1)", lineHeight: 1.45, color: "var(--ink-2)" }}>{post.description}</p>
        {post.tags.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2" aria-label="Topics">
            {post.tags.map((t) => (
              <li key={t.slug}>
                <Link href={`/blog/tag/${t.slug}`} className="rounded-full border border-[var(--line)] px-3 py-1 text-[0.85rem] text-[var(--ink-2)] transition-colors hover:border-[var(--signal)] hover:text-[var(--ink)]">{t.name}</Link>
              </li>
            ))}
          </ul>
        )}
      </header>

      {post.cover && (
        <figure className="mt-10 max-w-[56rem]">
          {post.cover.width && post.cover.height && !/^https?:/i.test(post.cover.src) ? (
            <Image src={post.cover.src} alt={post.cover.alt} width={post.cover.width} height={post.cover.height} priority sizes="(min-width: 1024px) 56rem, calc(100vw - 2.5rem)" className="bl-img" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.cover.src} alt={post.cover.alt} className="bl-img" />
          )}
        </figure>
      )}

      <div className="mt-12">
        <Markdown blocks={post.blocks} />
      </div>

      <footer className="mt-20 max-w-[46rem] border-t border-[var(--line)] pt-8">
        <nav aria-label="More notes" className="grid gap-6 sm:grid-cols-2">
          {older ? (
            <Link href={`/blog/${older.slug}`} className="group block">
              <span className="in-label">Previous</span>
              <span className="mt-1 block text-[1.15rem] font-semibold leading-snug group-hover:text-[var(--signal)]">{older.title}</span>
            </Link>
          ) : <span />}
          {newer ? (
            <Link href={`/blog/${newer.slug}`} className="group block sm:text-right">
              <span className="in-label">Next</span>
              <span className="mt-1 block text-[1.15rem] font-semibold leading-snug group-hover:text-[var(--signal)]">{newer.title}</span>
            </Link>
          ) : <span />}
        </nav>
        <p className="in-label mt-10">
          New notes most weeks.{" "}
          <a href="/blog/feed.xml" className="text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4">RSS</a>
          {" · "}
          <Link href="/blog" className="text-[var(--ink)] underline decoration-[var(--signal)] decoration-2 underline-offset-4">All notes</Link>
        </p>
      </footer>
    </article>
  );
}
