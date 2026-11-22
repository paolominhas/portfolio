/**
 * Front matter reader for the blog's markdown files. No dependencies, no
 * imports, so it can be tested with plain Node.
 *
 * Supports the small subset of YAML the blog needs:
 *
 *   ---
 *   title: A plain title
 *   title: "A title: with a colon"
 *   date: 2026-11-20
 *   tags: [music, notes]          # or a block list:  - music
 *   draft: true
 *   ---
 *
 * Anything else is an error with a line number, never a silent guess.
 */

export type FrontValue = string | boolean | number | string[];

export interface FrontMatter {
  data: Record<string, FrontValue>;
  body: string;
}

function unquote(raw: string, where: string): string {
  const v = raw.trim();
  if (v.length >= 2 && ((v[0] === '"' && v.endsWith('"')) || (v[0] === "'" && v.endsWith("'")))) {
    const inner = v.slice(1, -1);
    return v[0] === '"' ? inner.replace(/\\(["\\nt])/g, (_, c: string) => (c === 'n' ? '\n' : c === 't' ? '\t' : c)) : inner.replace(/''/g, "'");
  }
  if (/^["']/.test(v)) throw new Error(`${where}: unclosed quote in "${v}"`);
  return v;
}

function splitList(inner: string, where: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quote: string | null = null;
  for (const ch of inner) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (quote) throw new Error(`${where}: unclosed quote in list`);
  out.push(cur);
  return out.map((s) => unquote(s, where)).filter((s) => s !== '');
}

function scalar(raw: string, where: string): FrontValue {
  const v = raw.trim();
  if (v === '') return '';
  if (v.startsWith('[')) {
    if (!v.endsWith(']')) throw new Error(`${where}: a list must end with ]`);
    return splitList(v.slice(1, -1), where);
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  // dates and version-like values stay strings; only plain integers become numbers
  if (/^-?\d+$/.test(v) && v.length < 10) return Number(v);
  return unquote(v, where);
}

export function parseFrontMatter(source: string, file = 'file'): FrontMatter {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!text.startsWith('---\n')) return { data: {}, body: text };
  const end = text.indexOf('\n---', 3);
  if (end === -1) throw new Error(`${file}: front matter opened with --- but never closed`);
  const after = text.slice(end + 4);
  if (after !== '' && !after.startsWith('\n')) throw new Error(`${file}: the closing --- must be on its own line`);
  const lines = text.slice(4, end).split('\n');
  const data: Record<string, FrontValue> = {};
  let listKey: string | null = null;
  lines.forEach((line, idx) => {
    const where = `${file}, front matter line ${idx + 1}`;
    if (line.trim() === '' || line.trim().startsWith('#')) return;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      (data[listKey] as string[]).push(unquote(item[1], where));
      return;
    }
    const kv = line.match(/^([A-Za-z_][\w-]*):(?:\s+(.*)|\s*)$/);
    if (!kv) throw new Error(`${where}: cannot read "${line}". Expected "key: value".`);
    const key = kv[1];
    if (key in data) throw new Error(`${where}: "${key}" appears twice`);
    const rawRest = kv[2] ?? '';
    const rest = /^["']/.test(rawRest.trim()) ? rawRest : rawRest.replace(/\s+#\s.*$/, '');
    if (rest.trim() === '') {
      data[key] = [];
      listKey = key;
    } else {
      data[key] = scalar(rest, where);
      listKey = null;
    }
  });
  for (const k of Object.keys(data)) {
    const v = data[k];
    if (Array.isArray(v) && v.length === 0) data[k] = [];
  }
  return { data, body: after.replace(/^\n/, '') };
}
