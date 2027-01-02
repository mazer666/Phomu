/**
 * A deterministic zip archive.
 *
 * WHAT: the writer and the reader of the zip container of the television
 * packages. The `.ipk` of webOS and the `.wgt` of Tizen are zip archives;
 * the writer and the reader are shared, because a container that is written
 * by one package and read by the other would be a second definition of the
 * same format.
 *
 * WHY A ZIP WRITER OF OUR OWN: the archive has to be **deterministic** — the
 * same inputs have to produce the same bytes, so that the checksum of the
 * published file is stable and a second build can be compared with the
 * first. The `zip` command of the system stores the time of the build in the
 * archive and orders the entries as the file system hands them over; that
 * makes the checksum different on every run.
 *
 * WHY IT IS NOT A DEPENDENCY: a new dependency needs a licence, a security
 * and a maintenance check (AGENTS.md rule 15). The container is a documented
 * format and the part of it that the television reads is small: the local
 * file header, the central directory and the end-of-central-directory record.
 *
 * THE DETERMINISM RULES
 *   - the entries are sorted by their name,
 *   - every entry carries the same fixed timestamp (1980-01-01, 00:00),
 *   - the compression is deterministic (`zlib` with a fixed level),
 *   - no comment and no extra field is written.
 *
 * EXAMPLE: `writeZip([{ name: 'a.txt', data: Buffer.from('a') }])`.
 */

import zlib from 'node:zlib';

/** The signature of a local file header. */
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
/** The signature of a central directory header. */
const CENTRAL_HEADER_SIGNATURE = 0x02014b50;
/** The signature of the end-of-central-directory record. */
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054b50;

/** The fixed timestamp of every entry: 1980-01-01, 00:00:00 (MS-DOS). */
const FIXED_DOS_TIME = 0;
const FIXED_DOS_DATE = 0x0021;

/**
 * The CRC-32 of the zip format (the checksum of every entry).
 *
 * @param {Buffer} buffer The bytes of the entry.
 * @returns {number} The checksum.
 */
export function crc32(buffer) {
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
 * One entry of the archive.
 *
 * @typedef {{ name: string, data: Buffer }} ZipEntry
 */

/**
 * Writes a deterministic zip archive.
 *
 * @param {ZipEntry[]} entries The entries of the archive.
 * @returns {Buffer} The bytes of the archive.
 */
export function writeZip(entries) {
  const sorted = [...entries].sort((left, right) =>
    left.name < right.name ? -1 : left.name > right.name ? 1 : 0
  );

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of sorted) {
    const name = Buffer.from(entry.name, 'utf8');
    const compressed = zlib.deflateRawSync(entry.data, { level: 9 });
    const checksum = crc32(entry.data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOCAL_HEADER_SIGNATURE, 0);
    local.writeUInt16LE(20, 4); // the version that is needed to extract
    local.writeUInt16LE(0x0800, 6); // the flag: the name is UTF-8
    local.writeUInt16LE(8, 8); // the method: deflate
    local.writeUInt16LE(FIXED_DOS_TIME, 10);
    local.writeUInt16LE(FIXED_DOS_DATE, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28); // the length of the extra field
    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(CENTRAL_HEADER_SIGNATURE, 0);
    central.writeUInt16LE(0x0314, 4); // the version that made the entry: unix, 2.0
    central.writeUInt16LE(20, 6); // the version that is needed to extract
    central.writeUInt16LE(0x0800, 8); // the flag: the name is UTF-8
    central.writeUInt16LE(8, 10); // the method: deflate
    central.writeUInt16LE(FIXED_DOS_TIME, 12);
    central.writeUInt16LE(FIXED_DOS_DATE, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30); // the length of the extra field
    central.writeUInt16LE(0, 32); // the length of the comment
    central.writeUInt16LE(0, 34); // the number of the disk
    central.writeUInt16LE(0, 36); // the internal attributes
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38); // the external attributes: a file
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END_OF_CENTRAL_DIRECTORY_SIGNATURE, 0);
  end.writeUInt16LE(0, 4); // the number of the disk
  end.writeUInt16LE(0, 6); // the disk with the central directory
  end.writeUInt16LE(sorted.length, 8);
  end.writeUInt16LE(sorted.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20); // the length of the comment

  return Buffer.concat([...localParts, centralDirectory, end]);
}

/**
 * Reads a zip archive.
 *
 * WHY the reader exists: the packaging test has to prove that the archive
 * that the build wrote can be read back and carries the manifest and the
 * entry page — a file without the expected entry is not a package.
 *
 * @param {Buffer} archive The bytes of the archive.
 * @returns {Map<string, Buffer>} The entries of the archive, by their name.
 */
export function readZip(archive) {
  const end = findEndOfCentralDirectory(archive);
  const count = archive.readUInt16LE(end + 10);
  let position = archive.readUInt32LE(end + 16);
  const entries = new Map();

  for (let index = 0; index < count; index += 1) {
    if (archive.readUInt32LE(position) !== CENTRAL_HEADER_SIGNATURE) {
      throw new Error(
        `the archive is damaged: the entry ${index} has no header`
      );
    }
    const method = archive.readUInt16LE(position + 10);
    const compressedSize = archive.readUInt32LE(position + 20);
    const uncompressedSize = archive.readUInt32LE(position + 24);
    const nameLength = archive.readUInt16LE(position + 28);
    const extraLength = archive.readUInt16LE(position + 30);
    const commentLength = archive.readUInt16LE(position + 32);
    const localOffset = archive.readUInt32LE(position + 42);
    const name = archive.toString(
      'utf8',
      position + 46,
      position + 46 + nameLength
    );

    const localNameLength = archive.readUInt16LE(localOffset + 26);
    const localExtraLength = archive.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const raw = archive.subarray(dataStart, dataStart + compressedSize);

    let data;
    if (method === 0) {
      data = Buffer.from(raw);
    } else if (method === 8) {
      data = zlib.inflateRawSync(raw);
    } else {
      throw new Error(`the archive uses an unsupported method (${method})`);
    }
    if (data.length !== uncompressedSize) {
      throw new Error(
        `the archive is damaged: the entry ${name} has the wrong size`
      );
    }
    entries.set(name, data);
    position += 46 + nameLength + extraLength + commentLength;
  }

  return entries;
}

/**
 * Finds the end-of-central-directory record.
 *
 * @param {Buffer} archive The bytes of the archive.
 * @returns {number} The offset of the record.
 */
function findEndOfCentralDirectory(archive) {
  for (let offset = archive.length - 22; offset >= 0; offset -= 1) {
    if (archive.readUInt32LE(offset) === END_OF_CENTRAL_DIRECTORY_SIGNATURE) {
      return offset;
    }
  }
  throw new Error('the archive has no end-of-central-directory record');
}
