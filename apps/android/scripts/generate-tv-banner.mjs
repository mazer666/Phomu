#!/usr/bin/env node
/**
 * Generates the banner of the television shell.
 * -------------------------------------------------------------------------
 * WHAT: a PNG of 320×180 pixels that the row of applications of a television
 * shows instead of the icon of the phone. The store asks for the banner in
 * the sizes of the platform (docs/spec/REQUIREMENTS-PLATFORM.md, REL-110), and
 * the size of the Android television banner is 320×180 pixels.
 *
 * WHY the file is generated and not drawn by hand: a binary that nobody can
 * read cannot be reviewed, and a binary that is checked in cannot be
 * reproduced. This script writes the PNG from a description that is written
 * down here, so the artefact of the build is a function of the source.
 *
 * WHY the script writes the PNG itself: the shell takes no new dependency for
 * a picture. The PNG format is simple enough — a header, the compressed
 * pixels and a checksum — and the compressor is a part of Node itself
 * (`node:zlib`).
 *
 * The picture: the dark background of the product, the disc of the party game
 * in the colour of the primary theme and the triangle of a play button in the
 * middle, an accent bar below it.
 *
 * Usage:
 *   node scripts/generate-tv-banner.mjs --out <file.png>
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import zlib from 'node:zlib';

/** The width of the banner of the television, in pixels. */
const WIDTH = 320;

/** The height of the banner of the television, in pixels. */
const HEIGHT = 180;

/** The background of the banner — the dark background of the product. */
const BACKGROUND = [0x11, 0x18, 0x27];

/** The disc of the party game — the primary colour of the product. */
const PRIMARY = [0x81, 0x8c, 0xf8];

/** The triangle of the play button. */
const FOREGROUND = [0xf9, 0xfa, 0xfb];

/** The accent bar below the disc. */
const ACCENT = [0xf5, 0x9e, 0x0b];

/** The centre of the disc. */
const CENTRE_X = WIDTH / 2;
const CENTRE_Y = 84;

/** The radius of the disc. */
const RADIUS = 46;

/**
 * Writes the PNG of the banner.
 *
 * @param {string} file the path of the file to write
 * @returns {void}
 */
function writeBanner(file) {
  const pixels = raster();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, encodePng(pixels, WIDTH, HEIGHT));
}

/**
 * Draws the banner into a buffer of pixels.
 *
 * @returns {Buffer} the pixels of the banner, four bytes per pixel
 */
function raster() {
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const colour = colourOf(x, y);
      const offset = (y * WIDTH + x) * 4;
      pixels[offset] = colour[0];
      pixels[offset + 1] = colour[1];
      pixels[offset + 2] = colour[2];
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}

/**
 * The colour of a pixel of the banner.
 *
 * @param {number} x the column of the pixel
 * @param {number} y the row of the pixel
 * @returns {number[]} the colour of the pixel
 */
function colourOf(x, y) {
  // The triangle of the play button: three points, one test per edge.
  if (isInTriangle(x, y, 142, 60, 142, 108, 186, 84)) {
    return FOREGROUND;
  }
  // The disc of the party game.
  const dx = x - CENTRE_X + 0.5;
  const dy = y - CENTRE_Y + 0.5;
  if (dx * dx + dy * dy <= RADIUS * RADIUS) {
    return PRIMARY;
  }
  // The accent bar below the disc.
  if (y >= 152 && y < 160 && x >= 40 && x < 280) {
    return ACCENT;
  }
  return BACKGROUND;
}

/**
 * Whether a point lies in a triangle.
 *
 * @param {number} x the column of the point
 * @param {number} y the row of the point
 * @param {number} ax the column of the first corner
 * @param {number} ay the row of the first corner
 * @param {number} bx the column of the second corner
 * @param {number} by the row of the second corner
 * @param {number} cx the column of the third corner
 * @param {number} cy the row of the third corner
 * @returns {boolean} `true` when the point lies in the triangle
 */
function isInTriangle(x, y, ax, ay, bx, by, cx, cy) {
  const sign = (px, py, qx, qy, rx, ry) =>
    (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
  const d1 = sign(x, y, ax, ay, bx, by);
  const d2 = sign(x, y, bx, by, cx, cy);
  const d3 = sign(x, y, cx, cy, ax, ay);
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNegative && hasPositive);
}

/**
 * Encodes a buffer of pixels as a PNG.
 *
 * @param {Buffer} pixels the pixels of the picture, four bytes per pixel
 * @param {number} width the width of the picture
 * @param {number} height the height of the picture
 * @returns {Buffer} the bytes of the PNG
 */
function encodePng(pixels, width, height) {
  // Every row of a PNG carries a byte that names the filter of the row. The
  // filter "none" writes the pixels of the row as they are.
  const raw = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    const target = y * (width * 4 + 1);
    raw[target] = 0;
    pixels.copy(raw, target + 1, y * width * 4, (y + 1) * width * 4);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // eight bits per channel
  header[9] = 6; // the colour type RGBA
  header[10] = 0; // the compression method "deflate"
  header[11] = 0; // the filter method "adaptive"
  header[12] = 0; // no interlacing
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Wraps data into a chunk of a PNG.
 *
 * @param {string} type the four letters that name the chunk
 * @param {Buffer} data the content of the chunk
 * @returns {Buffer} the bytes of the chunk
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
 * The checksum of a buffer, as the PNG format computes it.
 *
 * @param {Buffer} buffer the bytes to checksum
 * @returns {number} the checksum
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

const args = process.argv.slice(2);
const outArgument = args.find((argument) => argument.startsWith('--out='));
const out = outArgument
  ? outArgument.slice('--out='.length)
  : path.resolve('app/build/generated/tv-res/drawable-xhdpi/tv_banner.png');

writeBanner(out);
process.stdout.write(`banner written: ${out} (${WIDTH}x${HEIGHT})\n`);
