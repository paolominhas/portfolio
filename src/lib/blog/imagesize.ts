/**
 * Read an image's pixel size from its first bytes, so a post can be rendered
 * with width and height set (no layout shift) without an image library.
 * Handles PNG, JPEG (including the EXIF rotation phones write), WebP, GIF, SVG.
 * No imports: testable with plain Node.
 */

export interface ImageInfo {
  width: number;
  height: number;
  type: 'png' | 'jpeg' | 'webp' | 'gif' | 'svg';
}

const be16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const le16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8);
const be32 = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
const le24 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));

function exifOrientation(b: Uint8Array, start: number, end: number): number {
  // start points at "Exif\0\0"; TIFF header follows
  const t = start + 6;
  if (t + 8 > end) return 1;
  const little = b[t] === 0x49;
  const r16 = (o: number) => (little ? le16(b, o) : be16(b, o));
  const r32 = (o: number) =>
    little ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : be32(b, o);
  const ifd = t + r32(t + 4);
  if (ifd + 2 > end) return 1;
  const n = r16(ifd);
  for (let i = 0; i < n; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > end) break;
    if (r16(e) === 0x0112) return r16(e + 8);
  }
  return 1;
}

function jpeg(b: Uint8Array): ImageInfo | null {
  let i = 2;
  let orientation = 1;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    while (b[i] === 0xff) i++;
    const marker = b[i];
    i++;
    if (marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) continue;
    if (i + 2 > b.length) return null;
    const len = be16(b, i);
    if (marker === 0xe1 && ascii(b, i + 2, 4) === 'Exif') orientation = exifOrientation(b, i + 2, Math.min(b.length, i + len));
    const sof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (sof) {
      if (i + 7 > b.length) return null;
      const height = be16(b, i + 3);
      const width = be16(b, i + 5);
      return orientation >= 5 && orientation <= 8 ? { width: height, height: width, type: 'jpeg' } : { width, height, type: 'jpeg' };
    }
    i += len;
  }
  return null;
}

function webp(b: Uint8Array): ImageInfo | null {
  const kind = ascii(b, 12, 4);
  if (kind === 'VP8 ' && b.length >= 30) return { width: le16(b, 26) & 0x3fff, height: le16(b, 28) & 0x3fff, type: 'webp' };
  if (kind === 'VP8L' && b.length >= 25) {
    const b0 = b[21], b1 = b[22], b2 = b[23], b3 = b[24];
    return { width: 1 + (((b1 & 0x3f) << 8) | b0), height: 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)), type: 'webp' };
  }
  if (kind === 'VP8X' && b.length >= 30) return { width: 1 + le24(b, 24), height: 1 + le24(b, 27), type: 'webp' };
  return null;
}

function svg(b: Uint8Array): ImageInfo | null {
  const head = new TextDecoder().decode(b.slice(0, 4096));
  const tag = head.match(/<svg\b[^>]*>/i);
  if (!tag) return null;
  const num = (name: string) => {
    const m = tag[0].match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*([0-9.]+)\\s*(?:px)?\\s*["']`, 'i'));
    return m ? parseFloat(m[1]) : null;
  };
  let w = num('width');
  let h = num('height');
  if (!w || !h) {
    const vb = tag[0].match(/viewBox\s*=\s*["']\s*[-0-9.]+[\s,]+[-0-9.]+[\s,]+([0-9.]+)[\s,]+([0-9.]+)\s*["']/i);
    if (!vb) return null;
    w = parseFloat(vb[1]);
    h = parseFloat(vb[2]);
  }
  return w > 0 && h > 0 ? { width: Math.round(w), height: Math.round(h), type: 'svg' } : null;
}

export function imageSize(b: Uint8Array): ImageInfo | null {
  if (b.length < 10) return null;
  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG' && b.length >= 24) return { width: be32(b, 16), height: be32(b, 20), type: 'png' };
  if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b);
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return webp(b);
  if (ascii(b, 0, 3) === 'GIF') return { width: le16(b, 6), height: le16(b, 8), type: 'gif' };
  return svg(b);
}
