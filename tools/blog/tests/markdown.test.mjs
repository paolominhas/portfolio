// Run: node --test tools/blog/tests/   (Node 22+; no packages needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMarkdown, parseInline, safeHref, imagesIn, linksIn, plainText, wordCount } from '../../../src/lib/blog/markdown.ts';

const first = (md) => parseMarkdown(md)[0];

test('paragraphs, emphasis, code', () => {
  const b = first('Hello **bold** and *italic* and `code` and ~~gone~~.');
  assert.equal(b.t, 'p');
  assert.deepEqual(b.c.map((n) => n.t), ['text', 'strong', 'text', 'em', 'text', 'code', 'text', 'del', 'text']);
});

test('underscores inside words are not emphasis', () => {
  const c = parseInline('snake_case_name and _real_');
  assert.equal(c.filter((n) => n.t === 'em').length, 1);
  assert.equal(c[0].v, 'snake_case_name and ');
});

test('stray stars stay literal', () => {
  const c = parseInline('2 * 3 = 6 and a*b');
  assert.ok(c.every((n) => n.t === 'text'));
});

test('headings: # is demoted to h2, ids are unique', () => {
  const b = parseMarkdown('# One\n\n## One\n\n### Two things');
  assert.deepEqual(b.map((x) => [x.level, x.id]), [[2, 'one'], [2, 'one-2'], [3, 'two-things']]);
});

test('image alone becomes a figure with a caption from the title', () => {
  const b = first('![A violin](violin.jpg "Rehearsal, Tuesday")');
  assert.deepEqual([b.t, b.src, b.alt, b.title], ['figure', 'violin.jpg', 'A violin', 'Rehearsal, Tuesday']);
});

test('image inside a sentence stays inline', () => {
  const b = first('See ![x](a.png) here');
  assert.equal(b.t, 'p');
  assert.equal(imagesIn([b]).length, 1);
});

test('links: relative, external, post:, and unsafe schemes dropped', () => {
  assert.equal(safeHref('javascript:alert(1)'), '');
  assert.equal(safeHref('data:text/html,x'), '');
  assert.equal(safeHref('//evil.example'), '');
  assert.equal(safeHref('post:my-slug'), 'post:my-slug');
  assert.equal(safeHref('/projects'), '/projects');
  const l = linksIn(parseMarkdown('[a](https://x.org) [b](javascript:alert(1)) [c](post:foo) [d](/blog)'));
  assert.deepEqual(l.map((x) => x.href), ['https://x.org', '', 'post:foo', '/blog']);
});

test('links with parentheses and titles', () => {
  const l = linksIn(parseMarkdown('[w](https://en.wikipedia.org/wiki/Foo_(bar) "The title")'));
  assert.equal(l[0].href, 'https://en.wikipedia.org/wiki/Foo_(bar)');
  assert.equal(l[0].title, 'The title');
});

test('bare URLs become links, trailing punctuation is left out', () => {
  const c = parseInline('See https://paolo.org.uk/blog.');
  const link = c.find((n) => n.t === 'link');
  assert.equal(link.href, 'https://paolo.org.uk/blog');
  assert.equal(c.at(-1).v, '.');
});

test('raw HTML is text, not markup', () => {
  const c = parseInline('<script>alert(1)</script>');
  assert.ok(c.every((n) => n.t === 'text'));
});

test('lists: tight, loose, nested, ordered', () => {
  const b = parseMarkdown('- a\n- b\n  - nested\n- c\n\n1. one\n2. two');
  assert.equal(b[0].t, 'list');
  assert.equal(b[0].tight, true);
  assert.equal(b[0].items.length, 3);
  assert.equal(b[0].items[1].at(-1).t, 'list');
  assert.equal(b[1].ordered, true);
  const loose = parseMarkdown('- a\n\n- b');
  assert.equal(loose[0].tight, false);
});

test('blockquote, rule, fenced code keeps its content verbatim', () => {
  const b = parseMarkdown('> quoted *text*\n\n---\n\n```py\nx = 1 # *not italic*\n```');
  assert.deepEqual(b.map((x) => x.t), ['quote', 'hr', 'code']);
  assert.equal(b[2].lang, 'py');
  assert.equal(b[2].v, 'x = 1 # *not italic*');
});

test('tables with alignment', () => {
  const b = first('| Name | Qty |\n|:-----|----:|\n| A | 1 |\n| B | 2 |');
  assert.equal(b.t, 'table');
  assert.deepEqual(b.align, ['left', 'right']);
  assert.equal(b.rows.length, 2);
});

test('HTML comments are notes to self and disappear', () => {
  const b = parseMarkdown('Before\n\n<!-- TODO add a photo\nsecond line -->\n\nAfter');
  assert.deepEqual(b.map((x) => x.t), ['p', 'p']);
});

test('hard line break with two spaces', () => {
  const c = parseInline('one  \ntwo');
  assert.deepEqual(c.map((n) => n.t), ['text', 'br', 'text']);
});

test('plain text and word count', () => {
  const b = parseMarkdown('## Title\n\nOne two **three** `four`.\n\n- five six');
  assert.equal(wordCount(plainText(b)), 7);
});

test('tables accept short delimiter rows like |:-|-:|', () => {
  const b = first('| A | B |\n|:-|-:|\n| 1 | 2 |');
  assert.equal(b.t, 'table');
  assert.deepEqual(b.align, ['left', 'right']);
});

test('a line with a pipe but no delimiter row stays a paragraph', () => {
  assert.equal(first('a | b | c').t, 'p');
});
