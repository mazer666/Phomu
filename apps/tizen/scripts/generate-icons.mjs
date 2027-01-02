#!/usr/bin/env node
/**
 * The icons of the Tizen application.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes the two PNG files that the Tizen manifest names:
 *
 *     apps/tizen/tizen/icons/icon.png      117 x 117 px
 *     apps/tizen/tizen/icons/largeIcon.png 512 x 512 px
 *
 *   The PNG files are written by this script and not by a binary editor, so
 *   that the icon of the package can be regenerated and reviewed as code.
 *
 * WHY
 *   The Tizen platform refuses a package whose icon is missing or is not a
 *   PNG (docs/guides/INSTALL-SMART-TV.md § 4). A file with the extension
 *   `.png` is not a PNG — the file has to carry the signature, the chunk
 *   structure and the checksum of the format.
 *
 * WHY THE MARK
 *   The mark is a vinyl record — the object the game is about. The colours
 *   are the brand colour of the application (#ff6b35) and white, so that the
 *   icon stays readable on the dark application list of the television.
 *
 * USAGE
 *   node apps/tizen/scripts/generate-icons.mjs
 *
 * THE OUTPUT IS DETERMINISTIC
 *   The same Node version writes the same bytes: the pixels are computed
 *   from the geometry, and the PNG chunks carry no timestamp.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ICON_DIR = path.resolve(SCRIPT_DIR, '..', 'tizen', 'icons');

/** The brand colour of the application (`src/app/globals.css`). */
const BRAND = { r: 0xff, g: 0x6b, b: 0x35 };
/** The colour of the mark on the brand colour. */
const MARK = { r: 0xff, g: 0xff, b: 0xff };

/** The sizes that the Tizen manifest expects. */
const ICONS = [
  { name: 'icon.png', size: 117 },
  { name: 'largeIcon.png', size: 512 },
];

/**
 * The CRC-32 of the PNG format (the checksum of every chunk).
 *
 * @param {Buffer} buffer The bytes of the chunk.
 * @returns {number} The checksum.
 */
function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Writes one chunk of a PNG file.
 *
 * @param {string} type The four letters of the chunk type.
 * @param {Buffer} data The payload of the chunk.
 * @returns {Buffer} The bytes of the chunk.
 */
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, checksum]);
}

/**
 * Writes a PNG file with the given pixels.
 *
 * @param {number} size The width and the height of the image.
 * @param {Buffer} pixels The RGBA pixels, four bytes per pixel.
 * @returns {Buffer} The bytes of the PNG file.
 */
function encodePng(size, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.writeUInt8(8, 8); // the depth of the bits per channel
  header.writeUInt8(6, 9); // the colour type: truecolour with alpha
  header.writeUInt8(0, 10); // the compression: deflate
  header.writeUInt8(0, 11); // the filter: adaptive
  header.writeUInt8(0, 12); // the interlace: none

  // Every scanline is prefixed with the filter byte 0 ("none").
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let row = 0; row < size; row += 1) {
    const target = row * (size * 4 + 1);
    raw.writeUInt8(0, target);
    pixels.copy(raw, target + 1, row * size * 4, (row + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * The colour of one pixel of the icon.
 *
 * WHY the supersampling: the edge of the disc and the edge of the rounded
 * square are drawn without an anti-aliasing in the rasteriser of the
 * platform. Four samples per pixel take the edge out of the jaggies without
 * a drawing library.
 *
 * @param {number} x The horizontal centre of the pixel, in pixels.
 * @param {number} y The vertical centre of the pixel, in pixels.
 * @param {number} size The width and the height of the image.
 * @returns {{r: number, g: number, b: number, a: number}} The colour.
 */
function colourAt(x, y, size) {
  const samples = 4;
  let covered = 0;
  let marked = 0;
  for (let sy = 0; sy < samples; sy += 1) {
    for (let sx = 0; sx < samples; sx += 1) {
      const px = x + (sx + 0.5) / samples;
      const py = y + (sy + 0.5) / samples;
      if (!insideRoundedSquare(px, py, size)) continue;
      covered += 1;
      if (insideRecord(px, py, size)) marked += 1;
    }
  }
  const total = samples * samples;
  if (covered === 0) return { r: 0, g: 0, b: 0, a: 0 };
  if (marked === 0) return { ...BRAND, a: Math.round((covered / total) * 255) };
  // The mark is painted over the brand colour; the alpha of the mark wins
  // where the mark covers the background.
  const alpha = Math.round((covered / total) * 255);
  const mix = marked / covered;
  return {
    r: Math.round(BRAND.r * (1 - mix) + MARK.r * mix),
    g: Math.round(BRAND.g * (1 - mix) + MARK.g * mix),
    b: Math.round(BRAND.b * (1 - mix) + MARK.b * mix),
    a: alpha,
  };
}

/**
 * Whether a point lies inside the rounded square of the icon.
 *
 * @param {number} x The horizontal position, in pixels.
 * @param {number} y The vertical position, in pixels.
 * @param {number} size The width and the height of the image.
 * @returns {boolean} True when the point is inside the square.
 */
function insideRoundedSquare(x, y, size) {
  const radius = size * 0.22;
  const min = radius;
  const max = size - radius;
  const cornerX = x < min ? min : x > max ? max : x;
  const cornerY = y < min ? min : y > max ? max : y;
  const dx = x - cornerX;
  const dy = y - cornerY;
  return dx * dx + dy * dy <= radius * radius;
}

/**
 * Whether a point lies inside the record of the mark.
 *
 * WHY the proportions: the disc fills the icon, the groove ring is drawn as
 * a thin circle and the hole of the record sits in the centre. The mark is
 * legible at 117 pixels, which is the size the television shows in the
 * application list.
 *
 * @param {number} x The horizontal position, in pixels.
 * @param {number} y The vertical position, in pixels.
 * @param {number} size The width and the height of the image.
 * @returns {boolean} True when the point is inside the record.
 */
function insideRecord(x, y, size) {
  const centre = size / 2;
  const distance = Math.hypot(x - centre, y - centre);
  const outer = size * 0.36;
  if (distance > outer) return false;
  // The hole of the record in the middle.
  if (distance < size * 0.075) return false;
  // The groove: a ring near the edge of the disc.
  const grooveOuter = size * 0.31;
  const grooveInner = size * 0.28;
  if (distance > grooveInner && distance < grooveOuter) return false;
  return true;
}

/**
 * Draws the icon of the given size.
 *
 * @param {number} size The width and the height of the image.
 * @returns {Buffer} The bytes of the PNG file.
 */
function renderIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const colour = colourAt(x, y, size);
      const offset = (y * size + x) * 4;
      pixels.writeUInt8(colour.r, offset);
      pixels.writeUInt8(colour.g, offset + 1);
      pixels.writeUInt8(colour.b, offset + 2);
      pixels.writeUInt8(colour.a, offset + 3);
    }
  }
  return encodePng(size, pixels);
}

fs.mkdirSync(ICON_DIR, { recursive: true });
for (const icon of ICONS) {
  const bytes = renderIcon(icon.size);
  const target = path.join(ICON_DIR, icon.name);
  fs.writeFileSync(target, bytes);
  console.log(
    `icon: ${path.relative(process.cwd(), target)} (${icon.size}x${icon.size} px, ${bytes.length} bytes)`
  );
}
