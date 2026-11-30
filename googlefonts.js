// GeezFonts — the list of Google Fonts (the fonts Docs, Sheets and Slides offer
// under Font ▸ More fonts), downloaded from Google and cached.
//
// Source: https://fonts.google.com/metadata/fonts, the public, key-free list that
// fonts.google.com itself uses. (The Google Fonts Developer API needs an API key,
// which can't be kept secret inside an extension.)
import { api } from './shared.js';

const SOURCE = 'https://fonts.google.com/metadata/fonts';
const CACHE_KEY = 'googleFonts';
export const MAX_AGE = 7 * 24 * 60 * 60 * 1000; // refresh weekly

/**
 * @typedef {{name: string, geez: boolean, forGeez: boolean, rank: number}} GoogleFont
 *   geez:    has the "ethiopic" subset (contains Ge'ez letters)
 *   forGeez: made for Ge'ez (primary script Ethiopic), so safe to use as an
 *            automatic placeholder: nobody uses it for other text by accident
 *   rank:    popularity rank on fonts.google.com (1 = most popular)
 * @typedef {{families: GoogleFont[], fetched: number}} GoogleFontList
 */

/** @returns {Promise<GoogleFontList | null>} the list saved last time */
export async function cachedGoogleFonts() {
  const { [CACHE_KEY]: c } = await api.storage.local.get(CACHE_KEY);
  if (!c || !Array.isArray(c.families) || !c.families.length) return null;
  // Stored compactly as [name, flags, rank]: flags bit 1 = geez, bit 2 = forGeez.
  return {
    fetched: c.fetched,
    families: c.families.map(([name, flags, rank]) => ({ name, geez: !!(flags & 1), forGeez: !!(flags & 2), rank })),
  };
}

/** Download the current list from Google and cache it. Throws when offline. */
export async function downloadGoogleFonts() {
  const res = await fetch(SOURCE, { credentials: 'omit', cache: 'no-cache' });
  if (!res.ok) throw new Error(`Google Fonts answered ${res.status}`);
  const text = await res.text();
  const data = JSON.parse(text.replace(/^\)\]\}'\s*/, '')); // strip Google's anti-JSON-hijacking prefix
  const list = Array.isArray(data?.familyMetadataList) ? data.familyMetadataList : [];

  const families = list
    .filter((f) => f && typeof f.family === 'string' && f.family)
    .map((f) => ({
      name: f.family,
      geez: Array.isArray(f.subsets) && f.subsets.includes('ethiopic'),
      forGeez: f.primaryScript === 'Ethi',
      rank: Number.isFinite(f.popularity) ? f.popularity : 1e6,
    }));
  if (families.length < 100) throw new Error('Google\'s font list looks incomplete');

  const fetched = Date.now();
  await api.storage.local.set({
    [CACHE_KEY]: { fetched, families: families.map((f) => [f.name, (f.geez ? 1 : 0) | (f.forGeez ? 2 : 0), f.rank]) },
  });
  return { families, fetched };
}

/**
 * The cached list, refreshed first if it is older than a week (or `force`).
 * Offline, the cached list is returned with `error` set.
 * @returns {Promise<GoogleFontList & {error?: string, stale?: boolean}>}
 */
export async function getGoogleFonts({ force = false } = {}) {
  const cached = await cachedGoogleFonts();
  if (cached && !force && Date.now() - cached.fetched < MAX_AGE) return cached;
  try {
    return await downloadGoogleFonts();
  } catch (err) {
    return { families: cached?.families ?? [], fetched: cached?.fetched ?? 0, stale: true, error: err.message };
  }
}

/** Placeholders GeezFonts may choose by itself, best first. */
export const automaticPlaceholders = (families) => families
  .filter((f) => f.geez && f.forGeez)
  .sort((a, b) => a.rank - b.rank)
  .map((f) => f.name);

// ---- previews: draw each Ge'ez Google font's sample in the real font -------------
// Google's CSS API returns a tiny font with just the letters asked for (`text=`).
// It is registered under a separate name so the settings page never mistakes a
// preview for a font installed on this computer.
const previews = new Map(); // name -> Promise<family | null>
export const previewFamily = (name) => `GeezFonts preview ${name}`;

/** Load previews for these Google fonts; resolves to the names that loaded. */
export async function loadGooglePreviews(names, sample) {
  const loaded = await Promise.all(names.map((name) => {
    if (!previews.has(name)) previews.set(name, loadPreview(name, sample));
    return previews.get(name);
  }));
  return names.filter((_, i) => loaded[i]);
}

async function loadPreview(name, sample) {
  try {
    const family = encodeURIComponent(name).replace(/%20/g, '+');
    const text = encodeURIComponent([...new Set(`${sample}${name}`)].join(''));
    const res = await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${text}`, { credentials: 'omit' });
    if (!res.ok) return null;
    const css = (await res.text()).replace(/font-family:\s*['"][^'"]*['"]/g, `font-family: "${previewFamily(name)}"`);
    const style = document.createElement('style');
    style.dataset.preview = name;
    style.textContent = css;
    document.head.append(style);
    await document.fonts.load(`16px "${previewFamily(name)}"`, sample);
    return true;
  } catch (_) {
    return null; // offline: the name is shown in the normal font
  }
}
