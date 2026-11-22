import Image from 'next/image';
import Link from 'next/link';
import { formatDate, type Post } from '@/lib/blog/posts';

/** One line of the blog index, in the same row style as "Recent work" on the home page. */
export default function PostRow({ post, showTags = true }: { post: Post; showTags?: boolean }) {
  return (
    <li>
      <Link
        href={`/blog/${post.slug}`}
        className="group grid gap-x-8 gap-y-2 border-b border-[var(--line)] py-7 transition-[padding,background-color] duration-300 hover:bg-[color-mix(in_srgb,var(--plate)_60%,transparent)] md:grid-cols-[9rem_minmax(0,1fr)_12rem] md:px-4 md:hover:pl-7"
      >
        <span className="in-label md:pt-2">
          <time dateTime={post.date}>{formatDate(post.date, 'short')}</time>
          {(post.draft || post.scheduled) && (
            <span className="ml-2 rounded-[2px] border border-[var(--signal)] px-1.5 py-px text-[var(--signal)]">{post.draft ? 'draft' : 'scheduled'}</span>
          )}
        </span>
        <span>
          <span className="block text-[length:var(--step-2)] font-semibold leading-tight tracking-tight transition-colors group-hover:text-[var(--signal)]">{post.title}</span>
          <span className="mt-2 block max-w-[62ch] text-[0.98rem] leading-relaxed text-[var(--ink-2)]">{post.description}</span>
          <span className="in-label mt-3 block">
            {post.readingMinutes} min read
            {showTags && post.tags.length > 0 ? `, ${post.tags.map((t) => t.name).join(', ')}` : ''}
          </span>
        </span>
        {post.cover ? (
          <span className="relative hidden aspect-[16/10] w-full self-start overflow-hidden rounded-[3px] border border-[var(--line)] bg-[var(--plate)] md:block">
            <Image src={post.cover.src} alt="" fill sizes="12rem" className="object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
          </span>
        ) : (
          <span className="hidden md:block" />
        )}
      </Link>
    </li>
  );
}
