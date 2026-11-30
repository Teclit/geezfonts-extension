// GeezFonts — checking an uploaded font file before it is saved.
// Reads just enough of the OpenType/TrueType structure to be sure the file is
// a usable font, and finds its family name in the `name` table.
import { cleanName } from './shared.js';

export const MAX_FONT_BYTES = 15 * 1024 * 1024;
export const FONT_ACCEPT = '.ttf,.otf';

/** An error whose message can be shown to the user as is. */
export class FontFileError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FontFileError';
  }
}

const REQUIRED_TABLES = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name'];
const OUTLINE_TABLES = ['glyf', 'CFF ', 'CFF2'];

const tagAt = (v, o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Throws a FontFileError if `buffer` is not a .ttf/.otf font.
 * @param {ArrayBuffer} buffer
 * @param {string} fileName shown in error messages
 * @returns {{format: 'truetype' | 'opentype', family: string}}
 */
export function inspectFont(buffer, fileName = '') {
  const label = fileName ? `"${fileName}"` : 'This file';
  const notAFont = () => new FontFileError(`${label} isn't a font file. Choose a .ttf or .otf font.`);
  const damaged = () => new FontFileError(`${label} looks like a font but is damaged or incomplete, so it can't be used.`);
  const size = buffer.byteLength;

  if (!size) throw new FontFileError(`${label} is empty.`);
  if (size > MAX_FONT_BYTES) {
    throw new FontFileError(`${label} is too large (${mb(size)}). Fonts up to ${mb(MAX_FONT_BYTES)} are supported.`);
  }
  if (size < 12) throw notAFont();

  const v = new DataView(buffer);
  const sig = tagAt(v, 0);
  let format;
  if (v.getUint32(0) === 0x00010000 || sig === 'true') format = 'truetype';
  else if (sig === 'OTTO') format = 'opentype';
  else if (sig === 'wOFF' || sig === 'wOF2') {
    throw new FontFileError(`${label} is a web font (WOFF). Choose the .ttf or .otf version of this font.`);
  } else if (sig === 'ttcf') {
    throw new FontFileError(`${label} is a font collection (.ttc), which browsers can't load. Choose a single .ttf or .otf font.`);
  } else throw notAFont();

  // Table directory: every table must lie inside the file.
  const numTables = v.getUint16(4);
  if (!numTables || numTables > 512 || 12 + numTables * 16 > size) throw damaged();
  const tables = new Map();
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    const offset = v.getUint32(rec + 8);
    const length = v.getUint32(rec + 12);
    if (offset + length > size) throw damaged();
    tables.set(tagAt(v, rec), { offset, length });
  }
  if (!REQUIRED_TABLES.every((t) => tables.has(t)) || !OUTLINE_TABLES.some((t) => tables.has(t))) {
    throw damaged();
  }
  const head = tables.get('head');
  if (head.length < 54 || v.getUint32(head.offset + 12) !== 0x5F0F3CF5) throw damaged();

  return { format, family: displayName(v, tables.get('name')) };
}

/** A name for this one font file: its family, plus its style unless that's
 *  "Regular" ("Abyssinica SIL", "Noto Sans Ethiopic Bold"). */
function displayName(v, nameTable) {
  const family = readName(v, nameTable, 1) || readName(v, nameTable, 16);
  const style = readName(v, nameTable, 2);
  if (!family) return '';
  return !style || /^(regular|normal|book|roman|plain)$/i.test(style) || family.toLowerCase().endsWith(style.toLowerCase())
    ? family
    : `${family} ${style}`;
}

/** One entry of the `name` table: English before other languages,
 *  Windows/Unicode before Mac entries. */
function readName(v, { offset, length }, wantedId) {
  if (length < 6) return '';
  const end = offset + length;
  const count = v.getUint16(offset + 2);
  const strings = offset + v.getUint16(offset + 4);
  let best = '';
  let bestScore = -1;

  for (let i = 0; i < count; i++) {
    const r = offset + 6 + i * 12;
    if (r + 12 > end) break;
    const platform = v.getUint16(r);
    const lang = v.getUint16(r + 4);
    const nameId = v.getUint16(r + 6);
    const len = v.getUint16(r + 8);
    const start = strings + v.getUint16(r + 10);
    if (nameId !== wantedId || !len || start + len > end) continue;

    const english = platform === 0 || (platform === 3 && (lang & 0xff) === 0x09) || (platform === 1 && lang === 0);
    const score = (english ? 4 : 0) + (platform === 3 ? 2 : platform === 0 ? 1 : 0);
    if (score <= bestScore) continue;

    const text = decodeName(new Uint8Array(v.buffer, start, len), platform);
    if (text) { best = text; bestScore = score; }
  }
  return best;
}

function decodeName(bytes, platform) {
  try {
    const encoding = platform === 1 ? 'macintosh' : platform === 0 || platform === 3 ? 'utf-16be' : null;
    if (!encoding) return '';
    return cleanName(new TextDecoder(encoding).decode(bytes).replace(/\p{Cc}/gu, ''));
  } catch (_) {
    return '';
  }
}
