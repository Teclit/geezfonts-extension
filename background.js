// Works as a service worker (Chromium) and as an event page (Firefox).
// Firefox loads fontdb.js first through the manifest; the service worker imports it.
if (typeof importScripts === 'function' && !globalThis.GeezFontDB) importScripts('fontdb.js');

const api = globalThis.browser ?? globalThis.chrome;
const db = globalThis.GeezFontDB;
const LEGACY_PREFIX = 'upload:'; // version 2.1 kept font files in storage.local

// Show "OFF" on the toolbar icon while GeezFonts is turned off.
async function refreshBadge() {
  const { enabled } = await api.storage.sync.get({ enabled: true });
  const on = enabled !== false;
  await api.action.setBadgeText({ text: on ? '' : 'OFF' });
  await api.action.setBadgeBackgroundColor({ color: '#6e7781' });
  await api.action.setTitle({ title: on ? 'GeezFonts (on)' : 'GeezFonts (off)' });
}

/** Move font files saved by version 2.1 (storage.local) into IndexedDB. */
async function migrateLegacyUploads() {
  const all = await api.storage.local.get(null);
  const keys = Object.keys(all).filter((k) => k.startsWith(LEGACY_PREFIX));
  for (const key of keys) {
    if (typeof all[key] === 'string') {
      await db.put(key.slice(LEGACY_PREFIX.length), db.fromBase64(all[key]).buffer);
    }
  }
  if (keys.length) await api.storage.local.remove(keys);
}

/** An uploaded font file as base64, or null. */
async function fontData(id) {
  let buffer = await db.get(id);
  if (!buffer) {
    await migrateLegacyUploads();
    buffer = await db.get(id);
  }
  return buffer ? db.toBase64(new Uint8Array(buffer)) : null;
}

// First install: open settings so the user can add a mapping
// (and, in Firefox, grant access to docs.google.com).
api.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') api.runtime.openOptionsPage();
  refreshBadge();
  migrateLegacyUploads().catch(() => {});
});
api.runtime.onStartup.addListener(refreshBadge);

api.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.enabled) refreshBadge();
});

// bridge.js (on Google pages) asks for the uploaded fonts its mappings use.
api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== api.runtime.id || msg?.type !== 'geezfonts:font-data' || typeof msg.id !== 'string') {
    return false;
  }
  fontData(msg.id).then(sendResponse, () => sendResponse(null));
  return true; // answer asynchronously
});

// Keyboard shortcut (Alt+Shift+G by default): turn GeezFonts on or off.
api.commands?.onCommand.addListener(async (command) => {
  if (command !== 'toggle-geezfonts') return;
  const { enabled } = await api.storage.sync.get({ enabled: true });
  await api.storage.sync.set({ enabled: enabled === false });
});
