/**
 * A small, safe markdown reader for the blog.
 *
 * It turns markdown text into a plain data tree (no HTML strings), which
 * src/components/blog/Markdown.tsx renders as React elements. Because nothing
 * is ever injected as raw HTML, a post cannot add a script by accident.
 *
 * Supported: ## headings, paragraphs, **bold**, *italic*, ~~strike~~, `code`,
 * fenced code, [links](url), ![images](file.jpg "caption"), > quotes,
 * - and 1. lists (nested), --- rules, | tables |, <!-- notes to self -->.
 * Raw HTML is shown as text, not run. Links with a scheme other than
 * http, https, mailto or tel are dropped.
 *
 * No imports: testable with plain Node.
 */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'code'; v: string }
  | { t: 'em'; c: Inline[] }
  | { t: 'strong'; c: Inline[] }
  | { t: 'del'; c: Inline[] }
  | { t: 'br' }
  | { t: 'link'; href: string; title?: string; c: Inline[] }
  | { t: 'img'; src: string; alt: string; title?: string; w?: number; h?: number };

export type Block =
  | { t: 'p'; c: Inline[] }
  | { t: 'h'; level: 2 | 3 | 4 | 5 | 6; c: Inline[]; id: string }
  | { t: 'figure'; src: string; alt: string; title?: string; w?: number; h?: number }
  | { t: 'list'; ordered: boolean; start: number; tight: boolean; items: Block[][] }
  | { t: 'quote'; c: Block[] }
  | { t: 'code'; lang: string; v: string }
  | { t: 'hr' }
  | { t: 'table'; align: ('left' | 'right' | 'center' | null)[]; head: Inline[][]; rows: Inline[][][] };

/* ───────────────────────── inline ───────────────────────── */

const SAFE_SCHEME = /^(https?:|mailto:|tel:)/i;
/** '' means "drop the link, keep its text". Relative paths, #anchors and post:slug are allowed. */
export function safeHref(raw: string): string {
  const h = raw.trim();
  if (h === '') return '';
  if (SAFE_SCHEME.test(h)) return h;
  if (/^[a-z][a-z0-9+.-]*:/i.test(h)) return /^post:/i.test(h) ? h : '';
  if (h.startsWith('//')) return '';
  return h;
}

function findClose(s: string, from: number, m: string): number {
  let i = from;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') { i += 2; continue; }
    if (ch === '`') {
      let n = 0;
      while (s[i + n] === '`') n++;
      const end = s.indexOf('`'.repeat(n), i + n);
      i = end === -1 ? i + n : end + n;
      continue;
    }
    if (s.startsWith(m, i)) {
      const prev = s[i - 1] ?? ' ';
      const next = s[i + m.length] ?? ' ';
      if (m === '*' && next === '*') { i += 2; continue; }
      if (m === '_' && next === '_') { i += 2; continue; }
      const closes = !/\s/.test(prev) && (m[0] !== '_' || !/[A-Za-z0-9]/.test(next));
      if (closes && i > from) return i;
    }
    i++;
  }
  return -1;
}

interface LinkParse { text: string; url: string; title?: string; end: number }

/** s[i] === '['. Returns the link/image parts, or null if it is not one. */
function parseBracket(s: string, i: number): LinkParse | null {
  let depth = 0;
  let j = i;
  for (; j < s.length; j++) {
    const ch = s[j];
    if (ch === '\\') { j++; continue; }
    if (ch === '`') {
      let n = 0;
      while (s[j + n] === '`') n++;
      const end = s.indexOf('`'.repeat(n), j + n);
      if (end !== -1) j = end + n - 1;
      continue;
    }
    if (ch === '[') depth++;
    else if (ch === ']') { depth--; if (depth === 0) break; }
  }
  if (depth !== 0 || s[j + 1] !== '(') return null;
  const text = s.slice(i + 1, j);
  let k = j + 2;
  let paren = 1;
  let inner = '';
  for (; k < s.length; k++) {
    const ch = s[k];
    if (ch === '\\' && k + 1 < s.length) { inner += ch + s[k + 1]; k++; continue; }
    if (ch === '(') paren++;
    else if (ch === ')') { paren--; if (paren === 0) break; }
    inner += ch;
  }
  if (paren !== 0) return null;
  inner = inner.trim();
  let url = inner;
  let title: string | undefined;
  const t = inner.match(/^(<[^>]*>|\S+)\s+(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')$/);
  if (t) {
    url = t[1];
    title = (t[2] ?? t[3]).replace(/\\(.)/g, '$1');
  }
  if (url.startsWith('<') && url.endsWith('>')) url = url.slice(1, -1);
  return { text, url: url.replace(/\\(.)/g, '$1'), title, end: k + 1 };
}

const ESCAPABLE = /[\\`*_{}[\]()#+\-.!|~<>"'&]/;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  const flush = () => { if (buf) { out.push({ t: 'text', v: buf }); buf = ''; } };
  let i = 0;
  while (i < s.length) {
    const ch = s[i];

    if (ch === '\\' && i + 1 < s.length) {
      if (s[i + 1] === '\n') { flush(); out.push({ t: 'br' }); i += 2; continue; }
      if (ESCAPABLE.test(s[i + 1])) { buf += s[i + 1]; i += 2; continue; }
    }

    if (ch === '`') {
      let n = 0;
      while (s[i + n] === '`') n++;
      const end = s.indexOf('`'.repeat(n), i + n);
      if (end !== -1) {
        flush();
        out.push({ t: 'code', v: s.slice(i + n, end).replace(/\n/g, ' ').replace(/^ (.*\S.*) $/, '$1') });
        i = end + n;
        continue;
      }
      buf += '`'.repeat(n);
      i += n;
      continue;
    }

    if (ch === '!' && s[i + 1] === '[') {
      const p = parseBracket(s, i + 1);
      if (p) {
        flush();
        out.push({ t: 'img', src: p.url, alt: p.text.replace(/\\(.)/g, '$1'), title: p.title });
        i = p.end;
        continue;
      }
    }

    if (ch === '[') {
      const p = parseBracket(s, i);
      if (p) {
        flush();
        out.push({ t: 'link', href: safeHref(p.url), title: p.title, c: parseInline(p.text) });
        i = p.end;
        continue;
      }
    }

    if (ch === '<') {
      const a = s.slice(i).match(/^<((?:https?:\/\/|mailto:)[^\s<>]+)>/i);
      if (a) {
        flush();
        out.push({ t: 'link', href: a[1], c: [{ t: 'text', v: a[1].replace(/^mailto:/i, '') }] });
        i += a[0].length;
        continue;
      }
    }

    if ((ch === '*' || ch === '_' || ch === '~') && s[i + 1] !== undefined) {
      let m = ch;
      if (s[i + 1] === ch) m = ch + ch;
      if (ch === '~' && m.length === 1) { buf += ch; i++; continue; }
      const prev = s[i - 1] ?? ' ';
      const after = s[i + m.length] ?? ' ';
      const intraword = ch === '_' && /[A-Za-z0-9]/.test(prev);
      if (!/\s/.test(after) && !intraword) {
        const close = findClose(s, i + m.length, m);
        if (close !== -1) {
          flush();
          const c = parseInline(s.slice(i + m.length, close));
          out.push(m === '~~' ? { t: 'del', c } : m.length === 2 ? { t: 'strong', c } : { t: 'em', c });
          i = close + m.length;
          continue;
        }
      }
      buf += m;
      i += m.length;
      continue;
    }

    if (ch === 'h' && /^https?:\/\//i.test(s.slice(i, i + 8)) && !/[A-Za-z0-9]/.test(s[i - 1] ?? ' ')) {
      const m = s.slice(i).match(/^https?:\/\/[^\s<>]+/i);
      if (m) {
        let url = m[0];
        const trail = url.match(/[.,;:!?)'"\]]+$/);
        if (trail) url = url.slice(0, url.length - trail[0].length);
        if (url.length > 8) {
          flush();
          out.push({ t: 'link', href: url, c: [{ t: 'text', v: url }] });
          i += url.length;
          continue;
        }
      }
    }

    if (ch === '\n') {
      if (/ {2,}$/.test(buf)) { buf = buf.replace(/ +$/, ''); flush(); out.push({ t: 'br' }); }
      else buf += ' ';
      i++;
      continue;
    }

    buf += ch;
    i++;
  }
  flush();
  return out;
}

export function inlineText(c: Inline[]): string {
  return c
    .map((n) => {
      switch (n.t) {
        case 'text':
        case 'code': return n.v;
        case 'img': return n.alt;
        case 'br': return ' ';
        default: return inlineText(n.c);
      }
    })
    .join('');
}

/* ───────────────────────── blocks ───────────────────────── */

const RE_FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/;
const RE_HEAD = /^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const RE_HR = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const RE_QUOTE = /^\s{0,3}>/;
const RE_ITEM = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;
const RE_TABLE_SEP = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

const indentOf = (l: string) => l.match(/^ */)![0].length;

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function splitRow(line: string): string[] {
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '\\' && t[i + 1] === '|') { cur += '|'; i++; }
    else if (t[i] === '|') { cells.push(cur.trim()); cur = ''; }
    else cur += t[i];
  }
  cells.push(cur.trim());
  return cells;
}

function startsBlock(line: string, next: string | undefined): boolean {
  return (
    RE_FENCE.test(line) || RE_HEAD.test(line) || RE_HR.test(line) || RE_QUOTE.test(line) ||
    /^\s{0,3}([-*+]|\d{1,2}[.)])\s+\S/.test(line) ||
    line.trim().startsWith('<!--') ||
    (line.includes('|') && next !== undefined && RE_TABLE_SEP.test(next))
  );
}

export function parseBlocks(lines: string[], ids: Set<string> = new Set()): Block[] {
  const out: Block[] = [];
  let i = 0;
  const n = lines.length;
  while (i < n) {
    const line = lines[i];
    if (line.trim() === '') { i++; continue; }

    if (line.trim().startsWith('<!--')) {
      while (i < n && !lines[i].includes('-->')) i++;
      i++;
      continue;
    }

    const fence = line.match(RE_FENCE);
    if (fence) {
      const marker = fence[1];
      const body: string[] = [];
      const open = indentOf(line);
      i++;
      while (i < n) {
        const c = lines[i].match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
        if (c && c[1][0] === marker[0] && c[1].length >= marker.length) break;
        body.push(lines[i].slice(Math.min(open, indentOf(lines[i]))));
        i++;
      }
      i++;
      out.push({ t: 'code', lang: fence[2], v: body.join('\n') });
      continue;
    }

    const head = line.match(RE_HEAD);
    if (head) {
      const c = parseInline(head[2]);
      let id = slugifyHeading(inlineText(c));
      for (let k = 2; ids.has(id); k++) id = `${slugifyHeading(inlineText(c))}-${k}`;
      ids.add(id);
      out.push({ t: 'h', level: Math.max(2, head[1].length) as 2 | 3 | 4 | 5 | 6, c, id });
      i++;
      continue;
    }

    if (RE_HR.test(line)) { out.push({ t: 'hr' }); i++; continue; }

    if (RE_QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < n && RE_QUOTE.test(lines[i])) {
        inner.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
        i++;
      }
      out.push({ t: 'quote', c: parseBlocks(inner, ids) });
      continue;
    }

    if (line.includes('|') && i + 1 < n && RE_TABLE_SEP.test(lines[i + 1])) {
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]).map((c) =>
        c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : null,
      ) as ('left' | 'right' | 'center' | null)[];
      i += 2;
      const rows: Inline[][][] = [];
      while (i < n && lines[i].trim() !== '' && lines[i].includes('|')) {
        const cells = splitRow(lines[i]);
        rows.push(head.map((_, k) => parseInline(cells[k] ?? '')));
        i++;
      }
      out.push({ t: 'table', align: head.map((_, k) => align[k] ?? null), head: head.map(parseInline), rows });
      continue;
    }

    const item = line.match(RE_ITEM);
    if (item) {
      const base = item[1].length;
      const ordered = /\d/.test(item[2]);
      const start = ordered ? parseInt(item[2], 10) : 1;
      const items: string[][] = [];
      let cur: string[] = [];
      let tight = true;
      while (i < n) {
        const l = lines[i];
        const m = l.match(RE_ITEM);
        if (m && m[1].length === base && /\d/.test(m[2]) === ordered) {
          cur = [m[3]];
          items.push(cur);
          i++;
          continue;
        }
        if (l.trim() === '') {
          let j = i + 1;
          while (j < n && lines[j].trim() === '') j++;
          const nx = lines[j];
          const nm = nx?.match(RE_ITEM);
          if (nx !== undefined && (indentOf(nx) > base || (nm && nm[1].length === base && /\d/.test(nm[2]) === ordered))) {
            tight = false;
            cur.push('');
            i = j;
            continue;
          }
          break;
        }
        if (indentOf(l) > base) {
          cur.push(l.slice(Math.min(indentOf(l), base + 2)));
          i++;
          continue;
        }
        if (!startsBlock(l, lines[i + 1])) { cur.push(l.trim()); i++; continue; }
        break;
      }
      out.push({ t: 'list', ordered, start, tight, items: items.map((it) => parseBlocks(it, ids)) });
      continue;
    }

    const para: string[] = [line.replace(/^\s+/, '')];
    i++;
    while (i < n && lines[i].trim() !== '' && !startsBlock(lines[i], lines[i + 1])) {
      para.push(lines[i].replace(/^\s+/, ''));
      i++;
    }
    const c = parseInline(para.join('\n'));
    const real = c.filter((x) => !(x.t === 'text' && x.v.trim() === ''));
    if (real.length === 1 && real[0].t === 'img') {
      const im = real[0];
      out.push({ t: 'figure', src: im.src, alt: im.alt, title: im.title });
    } else out.push({ t: 'p', c });
  }
  return out;
}

export function parseMarkdown(source: string): Block[] {
  return parseBlocks(source.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n'));
}

/* ───────────────────────── helpers ───────────────────────── */

export type ImageNode = Extract<Inline, { t: 'img' }> | Extract<Block, { t: 'figure' }>;
export type LinkNode = Extract<Inline, { t: 'link' }>;

function eachInline(c: Inline[], f: (n: Inline) => void) {
  for (const n of c) {
    f(n);
    if ('c' in n) eachInline(n.c, f);
  }
}

/** Visit every block and inline node in document order. */
export function walk(blocks: Block[], onBlock: (b: Block) => void, onInline: (n: Inline) => void) {
  for (const b of blocks) {
    onBlock(b);
    switch (b.t) {
      case 'p':
      case 'h': eachInline(b.c, onInline); break;
      case 'quote': walk(b.c, onBlock, onInline); break;
      case 'list': b.items.forEach((it) => walk(it, onBlock, onInline)); break;
      case 'table':
        b.head.forEach((c) => eachInline(c, onInline));
        b.rows.forEach((r) => r.forEach((c) => eachInline(c, onInline)));
        break;
      default:
    }
  }
}

export function imagesIn(blocks: Block[]): ImageNode[] {
  const found: ImageNode[] = [];
  walk(blocks, (b) => { if (b.t === 'figure') found.push(b); }, (n) => { if (n.t === 'img') found.push(n); });
  return found;
}

export function linksIn(blocks: Block[]): LinkNode[] {
  const found: LinkNode[] = [];
  walk(blocks, () => {}, (n) => { if (n.t === 'link') found.push(n); });
  return found;
}

export function plainText(blocks: Block[]): string {
  const parts: string[] = [];
  const add = (b: Block) => {
    switch (b.t) {
      case 'p':
      case 'h': parts.push(inlineText(b.c)); break;
      case 'quote': parts.push(plainText(b.c)); break;
      case 'list': b.items.forEach((it) => parts.push(plainText(it))); break;
      case 'table': b.rows.forEach((r) => parts.push(r.map(inlineText).join(' '))); break;
      case 'figure': if (b.title) parts.push(b.title); break;
      default:
    }
  };
  blocks.forEach(add);
  return parts.join('\n');
}

export function wordCount(text: string): number {
  return (text.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length;
}
