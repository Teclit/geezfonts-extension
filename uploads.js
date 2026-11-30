// GeezFonts — fonts uploaded from .ttf/.otf files.
//
// Stored in storage.local (not sync: fonts are large), so they survive browser
// restarts and content scripts on docs.google.com can read them:
//   uploads        -> [{ id, name, fileName, format, size, hash, added }]
//   upload:<id>    -> the font file, base64-encoded
import { api, cleanName, sameName, loadSettings, saveMappings } from './shared.js';
import { inspectFont, FontFileError } from './fontfile.js';

export { FontFileError, FONT_ACCEPT } from './fontfile.js';

const INDEX = 'uploads';
const MAX_NAME = 100;
export const dataKey = (id) => `upload:${id}`;

// ---- base64 (storage.local only holds JSON values in Chromium) ---------------
export function toBase64(bytes) {
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function fromBase64(b64) {
  if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// ---- reading -------------------------------------------------------------------
/** @returns {Promise<{id:string,name:string,fileName:string,format:string,size:number,hash:string,added:number}[]>} */
export async function listUploads() {
  const { [INDEX]: list } = await api.storage.local.get({ [INDEX]: [] });
  return Array.isArray(list) ? list.filter((u) => u && u.id && u.name) : [];
}

async function loadBytes(id) {
  const { [dataKey(id)]: b64 } = await api.storage.local.get(dataKey(id));
  return typeof b64 === 'string' ? fromBase64(b64) : null;
}

// ---- adding --------------------------------------------------------------------
const fileStem = (name) => cleanName(String(name).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));

function uniqueName(base, uploads, exceptId = null) {
  const taken = (n) => uploads.some((u) => u.id !== exceptId && sameName(u.name, n));
  let name = base.slice(0, MAX_NAME);
  for (let i = 2; taken(name); i++) name = `${base.slice(0, MAX_NAME - 4)} ${i}`;
  return name;
}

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

async function store(items) {
  try {
    await api.storage.local.set(items);
  } catch (err) {
    if (/quota|space/i.test(err?.message)) {
      throw new FontFileError('There isn\'t enough storage space for this font. Delete an uploaded font and try again.');
    }
    throw err;
  }
}

/**
 * Check a font file and save it. Throws FontFileError with a message for the user.
 * @param {File} file
 */
export async function addUpload(file) {
  const buffer = await file.arrayBuffer();
  const { format, family } = inspectFont(buffer, file.name);
  await checkBrowserCanLoad(buffer, file.name);

  const hash = await sha256(buffer);
  const uploads = await listUploads();
  const dup = uploads.find((u) => u.hash === hash);
  if (dup) throw new FontFileError(`"${file.name}" is already uploaded as ${dup.name}.`);

  const meta = {
    id: crypto.randomUUID(),
    name: uniqueName(family || fileStem(file.name) || 'Uploaded font', uploads),
    fileName: file.name,
    format,
    size: buffer.byteLength,
    hash,
    added: Date.now(),
  };
  // Data first, then the index, so readers never see an entry without its data.
  await store({ [dataKey(meta.id)]: toBase64(new Uint8Array(buffer)) });
  await store({ [INDEX]: [...await listUploads(), meta] });
  return meta;
}

// ---- renaming & deleting -------------------------------------------------------------
/** Rename an uploaded font; mappings that use the old name follow along. */
export async function renameUpload(id, newName) {
  const name = cleanName(newName);
  if (!name) throw new Error('Enter a name for the font.');
  if (name.length > MAX_NAME) throw new Error(`Font names can be at most ${MAX_NAME} characters.`);

  const uploads = await listUploads();
  const target = uploads.find((u) => u.id === id);
  if (!target) throw new Error('That font no longer exists.');
  if (uploads.some((u) => u.id !== id && sameName(u.name, name))) {
    throw new Error(`Another uploaded font is already called ${name}.`);
  }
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
  const { [dataKey(id)]: data } = await api.storage.local.get(dataKey(id));
  await api.storage.local.set({ [INDEX]: uploads.filter((u) => u.id !== id) });
  await api.storage.local.remove(dataKey(id));
  return { meta, data };
}

export async function restoreUpload(backup) {
  if (!backup?.meta || typeof backup.data !== 'string') return;
  const uploads = await listUploads();
  if (uploads.some((u) => u.id === backup.meta.id)) return;
  const meta = { ...backup.meta, name: uniqueName(backup.meta.name, uploads) };
  await store({ [dataKey(meta.id)]: backup.data });
  await store({ [INDEX]: [...uploads, meta] });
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
