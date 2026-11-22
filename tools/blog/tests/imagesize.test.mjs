import test from 'node:test';
import assert from 'node:assert/strict';
import { imageSize } from '../../../src/lib/blog/imagesize.ts';

const bytes = (...a) => Uint8Array.from(a);
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const u16 = (n) => [(n >> 8) & 255, n & 255];
const text = (s) => [...s].map((c) => c.charCodeAt(0));

test('png', () => {
  const b = bytes(0x89, ...text('PNG'), 13, 10, 26, 10, ...u32(13), ...text('IHDR'), ...u32(1600), ...u32(900), 8, 6, 0, 0, 0);
  assert.deepEqual(imageSize(b), { width: 1600, height: 900, type: 'png' });
});

function jpeg(w, h, orientation) {
  const segs = [0xff, 0xd8];
  if (orientation) {
    // APP1 Exif, big-endian TIFF, one IFD entry: orientation
    const tiff = [0x4d, 0x4d, 0, 42, ...u32(8), ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0, ...u32(0)];
    const payload = [...text('Exif'), 0, 0, ...tiff];
    segs.push(0xff, 0xe1, ...u16(payload.length + 2), ...payload);
  }
  segs.push(0xff, 0xc0, ...u16(17), 8, ...u16(h), ...u16(w), 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1);
  return Uint8Array.from(segs);
}

test('jpeg plain', () => assert.deepEqual(imageSize(jpeg(4000, 3000)), { width: 4000, height: 3000, type: 'jpeg' }));
test('jpeg with phone rotation (orientation 6) swaps the sides', () =>
  assert.deepEqual(imageSize(jpeg(4000, 3000, 6)), { width: 3000, height: 4000, type: 'jpeg' }));
test('jpeg orientation 1 does not swap', () =>
  assert.deepEqual(imageSize(jpeg(4000, 3000, 1)), { width: 4000, height: 3000, type: 'jpeg' }));

test('gif', () => {
  const b = bytes(...text('GIF89a'), 0x40, 0x01, 0xc8, 0, 0, 0, 0);
  assert.deepEqual(imageSize(b), { width: 320, height: 200, type: 'gif' });
});

test('webp lossy and extended', () => {
  const lossy = new Uint8Array(32);
  lossy.set(text('RIFF'), 0); lossy.set(text('WEBP'), 8); lossy.set(text('VP8 '), 12);
  lossy[26] = 0x80; lossy[27] = 0x02; lossy[28] = 0xe0; lossy[29] = 0x01; // 640 x 480
  assert.deepEqual(imageSize(lossy), { width: 640, height: 480, type: 'webp' });
  const ext = new Uint8Array(32);
  ext.set(text('RIFF'), 0); ext.set(text('WEBP'), 8); ext.set(text('VP8X'), 12);
  ext[24] = 0xff; ext[25] = 0x03; ext[26] = 0; // width-1 = 1023
  ext[27] = 0xff; ext[28] = 0x01; ext[29] = 0; // height-1 = 511
  assert.deepEqual(imageSize(ext), { width: 1024, height: 512, type: 'webp' });
});

test('svg: width/height, then viewBox', () => {
  const a = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450px"><rect/></svg>');
  assert.deepEqual(imageSize(a), { width: 800, height: 450, type: 'svg' });
  const b = new TextEncoder().encode('<?xml version="1.0"?><svg viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg"></svg>');
  assert.deepEqual(imageSize(b), { width: 1200, height: 630, type: 'svg' });
});

test('unknown data returns null', () => {
  assert.equal(imageSize(bytes(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11)), null);
  assert.equal(imageSize(bytes(1, 2)), null);
});
