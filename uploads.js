// GeezFonts — fonts uploaded from .ttf/.otf files.
//
//   IndexedDB (fontdb.js)  id -> the font file (ArrayBuffer). No size limit
//                          with the "unlimitedStorage" permission.
//   storage.local.uploads  [{ id, name, fileName, format, size, hash, added }]
//                          The small list stays in extension storage so content
//                          scripts see it and get change events (see bridge.js).
import './fontdb.js';
import { api, cleanName, sameName, loadSettings, saveMappings } from './shared.js';
import { inspectFont, FontFileError } from './fontfile.js';

export { FontFileError, FONT_ACCEPT } from './fontfile.js';

const db = globalThis.GeezFontDB;
const INDEX = 'uploads';
const LEGACY_PREFIX = 'upload:'; // version 2.1 kept font files in storage.local
const MAX_NAME = 100;

// ---- reading -------------------------------------------------------------------
/** @returns {Promise<{id:string,name:string,fileName:string,format:string,size:number,hash:string,added:number}[]>} */
export async function listUploads() {
  const { [INDEX]: list } = await api.storage.local.get({ [INDEX]: [] });
  return Array.isArray(list) ? list.filter((u) => u && u.id && u.name) : [];
}

/** The font file, or null. Also finds files not yet moved from version 2.1's storage. */
async function loadBytes(id) {
  const buffer = await db.get(id);
  if (buffer) return buffer;
  const { [LEGACY_PREFIX + id]: b64 } = await api.storage.local.get(LEGACY_PREFIX + id);
  return typeof b64 === 'string' ? db.fromBase64(b64).buffer : null;
}

// ---- names -----------------------------------------------------------------------
/**
 * Clean `newName` and make sure no other uploaded font uses it.
 * Throws FontFileError with a message for the user.
 */
export function checkName(newName, uploads, exceptId = null) {
  const name = cleanName(newName);
  if (!name) throw new FontFileError('Enter a name for the font.');
  if (name.length > MAX_NAME) throw new FontFileError(`Font names can be at most ${MAX_NAME} characters.`);
  const other = uploads.find((u) => u.id !== exceptId && sameName(u.name, name));
  if (other) throw new FontFileError(`An uploaded font is already called ${other.name}. Choose a different name.`);
  return name;
}

export const nameTaken = (name, uploads) => uploads.some((u) => sameName(u.name, name));

// ---- adding ----------------------------------------------------------------------
const fileStem = (name) => cleanName(String(name).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));

async function sha256(buffer) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
  return [...digest].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Last check: let the browser's own font sanitizer try to load it. */
async function checkBrowserCanLoad(buffer, fileName) {
  try {
    await new FontFace('GeezFonts upload check', buffer).load();
  } catch (_) {
    throw new FontFileError(`Your browser couldn't read "${fileName}". The font file may be damaged.`);
  }
}

/**
 * Check a font file. Throws FontFileError with a message for the user.
 * The result's `name` is the font's own name, read from the file.
 * @param {File} file
 */
export async function prepareUpload(file) {
  const buffer = await file.arrayBuffer();
  const { format, family } = inspectFont(buffer, file.name);
  await checkBrowserCanLoad(buffer, file.name);

  const hash = await sha256(buffer);
  const dup = (await listUploads()).find((u) => u.hash === hash);
  if (dup) throw new FontFileError(`"${file.name}" is already uploaded as ${dup.name}.`);

  return { buffer, fileName: file.name, format, hash, name: family || fileStem(file.name) || 'Uploaded font' };
}

/** Save a prepared font under `name` (must not be taken: see checkName). */
export async function saveUpload(prepared, name = prepared.name) {
  const meta = {
    id: crypto.randomUUID(),
    name: checkName(name, await listUploads()),
    fileName: prepared.fileName,
    format: prepared.format,
    size: prepared.buffer.byteLength,
    hash: prepared.hash,
    added: Date.now(),
  };
  try {
    await db.put(meta.id, prepared.buffer); // the file first, so the list never points at nothing
  } catch (err) {
    throw new FontFileError(err?.name === 'QuotaExceededError'
      ? 'There isn\'t enough disk space for this font.'
      : `Couldn't save "${prepared.fileName}": ${err?.message ?? err}`);
  }
  await api.storage.local.set({ [INDEX]: [...await listUploads(), meta] });
  return meta;
}

// ---- renaming & deleting -------------------------------------------------------------
/** Rename an uploaded font; mappings that use the old name follow along. */
export async function renameUpload(id, newName) {
  const uploads = await listUploads();
  const target = uploads.find((u) => u.id === id);
  if (!target) throw new FontFileError('That font no longer exists.');
  const name = checkName(newName, uploads, id);
  const old = target.name;
  if (old === name) return { old, name };

  await api.storage.local.set({ [INDEX]: uploads.map((u) => (u.id === id ? { ...u, name } : u)) });

  const { mappings } = await loadSettings();
  if (mappings.some((m) => sameName(m.to, old))) {
    await saveMappings(mappings.map((m) => (sameName(m.to, old) ? { ...m, to: name } : m)));
  }
  return { old, name };
}

/** Delete an uploaded font. Returns what `restoreUpload` needs to undo it. */
export async function deleteUpload(id) {
  const uploads = await listUploads();
  const meta = uploads.find((u) => u.id === id);
  if (!meta) return null;
  const buffer = await loadBytes(id);
  await api.storage.local.set({ [INDEX]: uploads.filter((u) => u.id !== id) });
  await db.delete(id);
  await api.storage.local.remove(LEGACY_PREFIX + id);
  return { meta, buffer };
}

export async function restoreUpload(backup) {
  if (!backup?.meta || !backup.buffer) return;
  const uploads = await listUploads();
  if (uploads.some((u) => u.id === backup.meta.id)) return;
  let { name } = backup.meta;
  if (nameTaken(name, uploads)) name = `${name} (restored)`;
  await db.put(backup.meta.id, backup.buffer);
  await api.storage.local.set({ [INDEX]: [...uploads, { ...backup.meta, name }] });
}

// ---- using them in an extension page (previews, font detection) ---------------------
/** Chromium takes the family name literally; Firefox parses it as CSS, where names
 *  like "2Geez" need quotes. inject.js does the same. */
export function makeFontFace(name, data) {
  try {
    const face = new FontFace(name, data);
    if (face.status !== 'error') return face;
  } catch (_) { /* fall through */ }
  return new FontFace(`"${name}"`, data);
}

const faces = new Map(); // id -> { face, name }
let queue = Promise.resolve();

/**
 * Make exactly these uploaded fonts available in this page's document.fonts,
 * so previews show them and canvas probing finds them.
 */
export function registerUploads(uploads) {
  queue = queue.catch(() => {}).then(async () => {
    const wanted = new Map(uploads.map((u) => [u.id, cleanName(u.name)]));
    for (const [id, entry] of faces) {
      if (wanted.get(id) !== entry.name) { document.fonts.delete(entry.face); faces.delete(id); }
    }
    await Promise.all([...wanted].map(async ([id, name]) => {
      if (faces.has(id)) return;
      const bytes = await loadBytes(id);
      if (!bytes) return;
      try {
        const face = makeFontFace(name, bytes);
        await face.load();
        document.fonts.add(face);
        faces.set(id, { face, name });
      } catch (_) { /* unreadable font: it simply won't preview */ }
    }));
  });
  return queue;
}
