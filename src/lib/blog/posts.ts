import fs from 'node:fs';
import path from 'node:path';
import { parseFrontMatter, type FrontValue } from './frontmatter';
import { imageSize } from './imagesize';
import { imagesIn, linksIn, parseMarkdown, plainText, wordCount, type Block } from './markdown';

/**
 * THE BLOG, as data.
 *
 *   src/content/blog/2026-11-20-my-post.md      one file per post
 *   public/blog/my-post/photo.jpg               its photos (or public/blog/photo.jpg)
 *
 * Writing a post, start to finish, is in BLOG-README.md. In short: copy
 * src/content/blog/_template.md, fill in the top, write, and refer to a photo by
 * its file name only:  ![What it shows](photo.jpg "Optional caption")
 *
 * Everything is checked while the site builds. A missing photo, a bad date, a
 * link to a post that does not exist: the build stops and says which file and why,
 * so nothing broken goes live.
 */

export const SITE_URL = 'https://paolo.org.uk';
export const BLOG_PATH = '/blog';

const CONTENT_DIR = path.join(process.cwd(), 'src', 'content', 'blog');
const PUBLIC_DIR = path.join(process.cwd(), 'public');
const RESERVED_SLUGS = new Set(['tag', 'feed.xml', 'feed']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const BIG_IMAGE_BYTES = 2.5 * 1024 * 1024;

export interface PostImage {
  /** Path under /public, e.g. /blog/my-post/photo.jpg */
  src: string;
  width: number | null;
  height: number | null;
  alt: string;
}

export interface Post {
  slug: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  updated?: string;
  description: string;
  tags: { name: string; slug: string }[];
  draft: boolean;
  /** Dated in the future: hidden on the live site until that day. */
  scheduled: boolean;
  cover?: PostImage;
  blocks: Block[];
  readingMinutes: number;
  /** Every local image the post uses (cover included), for the sitemap. */
  images: string[];
  file: string;
}

export const slugifyTag = (t: string) =>
  t.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Today's date in London, as YYYY-MM-DD. */
export function todayLondon(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function str(data: Record<string, FrontValue>, key: string, file: string, required: boolean): string | undefined {
  const v = data[key];
  if (v === undefined || v === '') {
    if (required) throw new Error(`${file}: "${key}" is missing from the top of the file.`);
    return undefined;
  }
  if (typeof v !== 'string') throw new Error(`${file}: "${key}" must be text, e.g.  ${key}: Something`);
  return v.trim();
}

function validDate(d: string, key: string, file: string): string {
  if (!DATE.test(d)) throw new Error(`${file}: "${key}" must look like 2026-11-20 (year-month-day), not "${d}".`);
  const t = new Date(`${d}T00:00:00Z`);
  if (Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== d) throw new Error(`${file}: "${key}: ${d}" is not a real date.`);
  return d;
}

function resolveImage(ref: string, slug: string, file: string): { src: string; width: number | null; height: number | null; local: boolean } {
  const r = ref.trim();
  if (/^https?:\/\//i.test(r)) return { src: r, width: null, height: null, local: false };
  if (r.split('/').includes('..')) throw new Error(`${file}: image "${r}" may not contain "..".`);
  const candidates = r.startsWith('/') ? [r] : [`/blog/${slug}/${r}`, `/blog/${r}`];
  for (const c of candidates) {
    const abs = path.join(PUBLIC_DIR, c);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      const stat = fs.statSync(abs);
      const info = imageSize(fs.readFileSync(abs));
      if (!info && !/\.(avif|ico|bmp|tiff?)$/i.test(c)) throw new Error(`${file}: could not read "${c}" as an image. Save it as .jpg, .png, .webp or .svg.`);
      if (stat.size > BIG_IMAGE_BYTES && !/\.svg$/i.test(c)) {
        console.warn(`[blog] ${file}: ${c} is ${(stat.size / 1048576).toFixed(1)} MB. Resize it to about 2000 px wide (under 1 MB): the page uses a smaller copy, but search engines fetch this one.`);
      }
      return { src: c, width: info?.width ?? null, height: info?.height ?? null, local: true };
    }
  }
  throw new Error(
    `${file}: the image "${r}" was not found. Put the file in one of:\n` + candidates.map((c) => `   public${c}`).join('\n'),
  );
}

function loadAll(): Post[] {
  if (!fs.existsSync(CONTENT_DIR)) return [];
  const files = fs.readdirSync(CONTENT_DIR).filter((f) => f.endsWith('.md') && !f.startsWith('_') && !/^readme/i.test(f)).sort();
  const posts: Post[] = [];
  const seen = new Map<string, string>();

  for (const f of files) {
    const file = `src/content/blog/${f}`;
    const { data, body } = parseFrontMatter(fs.readFileSync(path.join(CONTENT_DIR, f), 'utf8'), file);

    const title = str(data, 'title', file, true)!;
    const description = str(data, 'description', file, true)!;
    if (description.length > 200) throw new Error(`${file}: "description" is ${description.length} characters. Keep it under 160 so search results show it whole (200 is the hard limit).`);
    if (description.length > 160) console.warn(`[blog] ${file}: description is ${description.length} characters; search results may cut it at about 160.`);

    const fileDate = f.match(/^(\d{4}-\d{2}-\d{2})-/)?.[1];
    const date = validDate(str(data, 'date', file, !fileDate) ?? fileDate!, 'date', file);
    const updatedRaw = str(data, 'updated', file, false);
    const updated = updatedRaw ? validDate(updatedRaw, 'updated', file) : undefined;

    const slug = str(data, 'slug', file, false) ?? f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '');
    if (!SLUG.test(slug)) throw new Error(`${file}: the address "${slug}" must be lowercase words joined by hyphens, e.g. my-first-post. Rename the file or add  slug: my-first-post.`);
    if (RESERVED_SLUGS.has(slug)) throw new Error(`${file}: "${slug}" is reserved by the blog. Choose another address.`);
    if (seen.has(slug)) throw new Error(`${file}: the address "${slug}" is already used by ${seen.get(slug)}.`);
    seen.set(slug, file);

    const rawTags = data.tags ?? [];
    if (!Array.isArray(rawTags)) throw new Error(`${file}: "tags" must be a list, e.g.  tags: [music, notes]`);
    const tags = rawTags.map((t) => ({ name: t.trim(), slug: slugifyTag(t) })).filter((t) => t.slug);

    const blocks = parseMarkdown(body);
    const images: string[] = [];

    let cover: PostImage | undefined;
    const coverRef = str(data, 'cover', file, false);
    if (coverRef) {
      const r = resolveImage(coverRef, slug, file);
      cover = { src: r.src, width: r.width, height: r.height, alt: str(data, 'cover_alt', file, false) ?? title };
      if (r.local) images.push(r.src);
    }

    for (const im of imagesIn(blocks)) {
      const r = resolveImage(im.src, slug, file);
      im.src = r.src;
      if (r.width && r.height) { im.w = r.width; im.h = r.height; }
      if (r.local && !images.includes(r.src)) images.push(r.src);
      if (!im.alt.trim()) console.warn(`[blog] ${file}: the image ${im.src} has no description. Write one in the square brackets: ![What it shows](file.jpg)`);
    }

    const words = wordCount(plainText(blocks));
    posts.push({
      slug, title, date, updated, description, tags,
      draft: data.draft === true,
      scheduled: false,
      cover, blocks, images, file,
      readingMinutes: Math.max(1, Math.round(words / 220)),
    });
  }

  // internal links: [text](post:other-slug)  ->  /blog/other-slug
  const known = new Set(posts.map((p) => p.slug));
  for (const p of posts) {
    for (const l of linksIn(p.blocks)) {
      const m = l.href.match(/^post:(.+)$/i);
      if (!m) continue;
      if (!known.has(m[1])) throw new Error(`${p.file}: the link post:${m[1]} points to a post that does not exist. Known posts: ${[...known].join(', ') || 'none'}.`);
      l.href = `${BLOG_PATH}/${m[1]}`;
    }
  }
  return posts;
}

let cache: Post[] | null = null;
function all(): Post[] {
  if (process.env.NODE_ENV === 'production') return (cache ??= loadAll());
  return loadAll();
}

/** Newest first. On the live site: no drafts and nothing dated in the future. In `next dev`: everything, flagged. */
export function getPosts(now = new Date()): Post[] {
  const today = todayLondon(now);
  const live = process.env.NODE_ENV === 'production';
  return all()
    .map((p) => ({ ...p, scheduled: p.date > today }))
    .filter((p) => !live || (!p.draft && !p.scheduled))
    .sort((a, b) => (a.date === b.date ? a.title.localeCompare(b.title) : a.date < b.date ? 1 : -1));
}

export const getPost = (slug: string) => getPosts().find((p) => p.slug === slug);

export function getTags(): { name: string; slug: string; count: number }[] {
  const m = new Map<string, { name: string; slug: string; count: number }>();
  for (const p of getPosts()) for (const t of p.tags) {
    const e = m.get(t.slug);
    if (e) e.count++;
    else m.set(t.slug, { ...t, count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export const getPostsByTag = (tagSlug: string) => getPosts().filter((p) => p.tags.some((t) => t.slug === tagSlug));

/** Older and newer neighbours of a post, for the links at the foot of an article. */
export function getNeighbours(slug: string): { newer?: Post; older?: Post } {
  const list = getPosts();
  const i = list.findIndex((p) => p.slug === slug);
  if (i === -1) return {};
  return { newer: list[i - 1], older: list[i + 1] };
}

export const postUrl = (slug: string) => `${SITE_URL}${BLOG_PATH}/${slug}`;
export const imageUrl = (src: string) => (/^https?:\/\//i.test(src) ? src : `${SITE_URL}${src}`);

export const formatDate = (iso: string, style: 'long' | 'short' = 'long') =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: style === 'long' ? 'long' : 'short', year: 'numeric' }).format(new Date(`${iso}T00:00:00Z`));

/** For the sitemap: every blog URL with the photos on it. */
export function sitemapEntries(): { loc: string; lastmod: string; images: string[] }[] {
  const posts = getPosts();
  const entries = posts.map((p) => ({ loc: postUrl(p.slug), lastmod: p.updated ?? p.date, images: p.images.map(imageUrl) }));
  const tagPages = getTags().map((t) => ({
    loc: `${SITE_URL}${BLOG_PATH}/tag/${t.slug}`,
    lastmod: getPostsByTag(t.slug)[0]?.date ?? todayLondon(),
    images: [] as string[],
  }));
  return [{ loc: `${SITE_URL}${BLOG_PATH}`, lastmod: posts[0]?.updated ?? posts[0]?.date ?? todayLondon(), images: [] }, ...entries, ...tagPages];
}
