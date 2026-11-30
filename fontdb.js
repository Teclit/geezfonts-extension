// GeezFonts — IndexedDB storage for uploaded font files.
// Has no import/export, so the same file works as a classic script (background)
// and as a module import (settings page, popup). It defines globalThis.GeezFontDB.
//
// Content scripts on docs.google.com can't open the extension's IndexedDB, so
// they ask background.js for font data (see bridge.js).
(() => {
  'use strict';
  if (globalThis.GeezFontDB) return;

  const DB_NAME = 'geezfonts';
  const STORE = 'fonts'; // key: upload id, value: ArrayBuffer (the .ttf/.otf file)
  let opening = null;

  function open() {
    opening ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); opening = null; };
        resolve(db);
      };
      req.onerror = () => { opening = null; reject(req.error); };
    });
    return opening;
  }

  async function run(mode, action) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  // ---- base64 (for passing font data through messages and DOM events) ----------
  function toBase64(bytes) {
    if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  }

  function fromBase64(b64) {
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  globalThis.GeezFontDB = {
    /** @returns {Promise<ArrayBuffer | undefined>} */
    get: (id) => run('readonly', (store) => store.get(id)),
    put: (id, buffer) => run('readwrite', (store) => store.put(buffer, id)),
    delete: (id) => run('readwrite', (store) => store.delete(id)),
    toBase64,
    fromBase64,
  };
})();
