// GeezFonts — helpers shared by the settings page and the toolbar popup.
export const api = globalThis.browser ?? globalThis.chrome;

export const GOOGLE_ORIGINS = ['https://docs.google.com/*'];
/** Everything GeezFonts needs access to: Google's editors, and fonts.google.com
 *  for the list of Google Fonts (Firefox asks the user to allow it). */
export const ACCESS_ORIGINS = [...GOOGLE_ORIGINS, 'https://fonts.google.com/*'];

/** Clean a font family name the same way inject.js does. */
export const cleanName = (s) => String(s ?? '').trim().replace(/["\\]/g, '').replace(/\s+/g, ' ');

/** CSS font-family stack that previews `name`, falling back to `fallback`. */
export const fontStack = (name, fallback = 'system-ui, sans-serif') => {
  const n = cleanName(name);
  return n ? `"${n}", ${fallback}` : fallback;
};

export const sameName = (a, b) => cleanName(a).toLowerCase() === cleanName(b).toLowerCase();

/** @returns {Promise<{mappings: {from:string,to:string,enabled:boolean}[], enabled: boolean}>} */
export async function loadSettings() {
  const s = await api.storage.sync.get({ mappings: [], enabled: true });
  return {
    mappings: Array.isArray(s.mappings) ? s.mappings : [],
    enabled: s.enabled !== false,
  };
}

export const saveMappings = (mappings) => api.storage.sync.set({ mappings });
export const saveEnabled = (enabled) => api.storage.sync.set({ enabled: !!enabled });

/** Open Google Docs/Sheets/Slides tabs (needs host access to docs.google.com). */
export async function googleTabs() {
  try {
    return await api.tabs.query({ url: GOOGLE_ORIGINS });
  } catch (_) {
    return [];
  }
}

export async function reloadGoogleTabs() {
  const tabs = await googleTabs();
  await Promise.all(tabs.map((t) => api.tabs.reload(t.id)));
  return tabs.length;
}

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
