import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontMatter } from '../../../src/lib/blog/frontmatter.ts';

test('reads strings, quoted strings, lists, booleans', () => {
  const { data, body } = parseFrontMatter(`---
title: "Why: a colon"
date: 2026-11-20
description: Plain text # with a comment
tags: [music, "data science"]
draft: true
---
Body here`);
  assert.equal(data.title, 'Why: a colon');
  assert.equal(data.date, '2026-11-20');
  assert.equal(data.description, 'Plain text');
  assert.deepEqual(data.tags, ['music', 'data science']);
  assert.equal(data.draft, true);
  assert.equal(body, 'Body here');
});

test('block lists', () => {
  const { data } = parseFrontMatter('---\ntags:\n  - one\n  - two\n---\nx');
  assert.deepEqual(data.tags, ['one', 'two']);
});

test('a hash inside quotes is kept', () => {
  const { data } = parseFrontMatter('---\ntitle: "C# and F# notes"\n---\n');
  assert.equal(data.title, 'C# and F# notes');
});

test('no front matter returns the whole text as body', () => {
  const r = parseFrontMatter('Just text');
  assert.deepEqual(r, { data: {}, body: 'Just text' });
});

test('errors name the file and line', () => {
  assert.throws(() => parseFrontMatter('---\ntitle Missing colon\n---\n', 'post.md'), /post\.md, front matter line 1/);
  assert.throws(() => parseFrontMatter('---\ntitle: x\n', 'post.md'), /never closed/);
  assert.throws(() => parseFrontMatter('---\ntitle: x\ntitle: y\n---\n', 'post.md'), /appears twice/);
  assert.throws(() => parseFrontMatter('---\ntitle: "open\n---\n', 'post.md'), /unclosed quote/);
});

test('windows line endings and BOM', () => {
  const { data, body } = parseFrontMatter('﻿---\r\ntitle: A\r\n---\r\nText\r\n');
  assert.equal(data.title, 'A');
  assert.equal(body, 'Text\n');
});
