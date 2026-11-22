#!/usr/bin/env node
// Start a new blog post.
//
//   node tools/blog/new-post.mjs "My title"
//   node tools/blog/new-post.mjs "My title" --date 2026-12-04 --tags music,notes
//   node tools/blog/new-post.mjs "My title" --next          (a week after your latest post)
//
// Creates src/content/blog/<date>-<address>.md and the photo folder public/blog/<address>/.
// Run it from the repository root. Nothing is overwritten.

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return undefined;
  const v = args[i + 1];
  args.splice(i, v && !v.startsWith('--') ? 2 : 1);
  return v && !v.startsWith('--') ? v : true;
};
const dateArg = flag('date');
const tagsArg = flag('tags');
const next = flag('next');
const title = args.join(' ').trim();

if (!title) {
  console.error('Usage: node tools/blog/new-post.mjs "My title" [--date YYYY-MM-DD] [--tags a,b] [--next]');
  process.exit(1);
}

const slug = title
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .split('-')
  .slice(0, 8)
  .join('-');
if (!slug) {
  console.error('That title has no letters or numbers to make an address from.');
  process.exit(1);
}

const contentDir = path.join(process.cwd(), 'src', 'content', 'blog');
if (!fs.existsSync(contentDir)) {
  console.error(`Cannot find ${contentDir}. Run this from the repository root.`);
  process.exit(1);
}

const london = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
let date = london(new Date());
if (next) {
  const dates = fs.readdirSync(contentDir).map((f) => f.match(/^(\d{4}-\d{2}-\d{2})-/)?.[1]).filter(Boolean).sort();
  if (dates.length) date = new Date(new Date(`${dates.at(-1)}T00:00:00Z`).getTime() + 7 * 864e5).toISOString().slice(0, 10);
}
if (typeof dateArg === 'string') date = dateArg;
if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
  console.error(`"${date}" is not a real date. Use year-month-day, e.g. 2026-12-04.`);
  process.exit(1);
}

const existing = fs.readdirSync(contentDir).find((f) => f.replace(/^\d{4}-\d{2}-\d{2}-/, '') === `${slug}.md`);
if (existing) {
  console.error(`A post with the address "${slug}" already exists (${existing}).`);
  process.exit(1);
}

const tags = typeof tagsArg === 'string' ? tagsArg.split(',').map((t) => t.trim()).filter(Boolean) : [];
const file = path.join(contentDir, `${date}-${slug}.md`);
const quote = (s) => (/[:#\[\]{}"']/.test(s) ? JSON.stringify(s) : s);

fs.writeFileSync(
  file,
  `---
title: ${quote(title)}
date: ${date}
description: Write one or two sentences here (under 160 characters). It appears under the title and in search results.
tags: [${tags.join(', ')}]
# cover: cover.jpg
# cover_alt: Describe the cover photo for people who cannot see it.
# draft: true
---

Write the post here. Start sections with ##.

<!-- To add a photo, put the file in the folder below and delete the arrows around the next line:
![Describe the photo](photo.jpg "Optional caption")
-->
`,
);
const photos = path.join(process.cwd(), 'public', 'blog', slug);
fs.mkdirSync(photos, { recursive: true });
fs.writeFileSync(path.join(photos, '.gitkeep'), '');

console.log(`Created  ${path.relative(process.cwd(), file)}`);
console.log(`Photos   public/blog/${slug}/   (refer to them by file name only)`);
console.log(`Address  /blog/${slug}`);
if (date > london(new Date())) console.log(`It is dated ${date}, so it stays hidden until then.`);
