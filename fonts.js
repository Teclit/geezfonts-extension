// GeezFonts — finding fonts on this computer and telling Ge'ez fonts apart.
import { cleanName } from './shared.js';

/** Google Fonts that contain Ge'ez (Ethiopic) letters: the best placeholders,
 *  because collaborators still see readable Ge'ez text. */
export const GOOGLE_GEEZ_FONTS = [
  'Noto Sans Ethiopic',
  'Noto Serif Ethiopic',
  'Abyssinica SIL',
  'Menbere',
];

/** Well-known Ge'ez fonts people install. Each one is checked on this
 *  computer, so this works in every browser (including Firefox), without asking
 *  for any permission. Names that aren't installed are simply skipped. */
export const KNOWN_GEEZ_FONTS = [
  'Nyala', 'Ebrima', 'Abyssinica SIL', 'Noto Sans Ethiopic', 'Noto Serif Ethiopic',
  'Kefa', 'Menbere', 'Shiromeda', 'Zebidar',
  'Power Geez Unicode1', 'Power Geez Unicode2', 'Power Geez Unicode3', 'Power Geez Unicode4',
  'Power Geez Unicode5', 'Power Geez Unicode6', 'Power Geez Unicode7', 'Power Geez Unicode8',
  'Power Geez Unicode9', 'Power Geez Unicode10',
  'Visual Geez Unicode', 'Visual Geez Unicode Agazian', 'Visual Geez Unicode Title',
  'GF Zemen Unicode', 'Geez Able', 'Geez Unicode', 'Ethiopia Jiret',
  'Ethiopic Fantuwua', 'Ethiopic Hiwua', 'Ethiopic Tint', 'Ethiopic Wookianos',
  'Ethiopic Yebse', 'Ethiopic Zelan', 'Ethiopic WashRa SemiBold', 'Ethiopic WashRa Bold',
  'Ethiopic Yigezu Bisrat Gothic', 'Ethiopic Yigezu Bisrat Goffer',
  'Washra', 'Wookianos', 'Yebse', 'Jiret', 'Zemen', 'Tera',
  'Code2000', 'FreeSerif',
];

const GEEZ_NAME = /ethio|ge['’]?ez|abyssin|amhar|tigrin|nyala|ebrima|kefa|menbere|zemen|jiret|washra|wookianos|yebse|hiwua|fantuwua|shiromeda|zebidar|ግዕዝ|ኢትዮ|አማርኛ/i;

/** Does the font's name suggest a Ge'ez font? */
export const looksGeez = (name) => GEEZ_NAME.test(name);

// ---- canvas probing ----------------------------------------------------------
// A font is used by canvas only if it is installed (and has the glyphs).
// Compare the width of a test string in `"Font", generic` with `generic` alone:
// any difference means the font was really used.
const ETHIOPIC = 'ሀለሐመሠረሰሸቀበተቸኀነኘአከኸወዐዘዠየደጀገጠጨጰጸፀፈፐ';
const LATIN = 'mmmmmmwwwwlli10OO@#';
const GENERICS = ['monospace', 'serif', 'sans-serif'];

let ctx = null;
const baseWidths = new Map();
const probeCache = new Map();

function width(text, stack) {
  ctx ??= document.createElement('canvas').getContext('2d');
  ctx.font = `40px ${stack}`;
  return ctx.measureText(text).width;
}

function base(text, generic) {
  const key = `${text}|${generic}`;
  if (!baseWidths.has(key)) baseWidths.set(key, width(text, generic));
  return baseWidths.get(key);
}

/**
 * @param {string} name family name
 * @returns {{installed: boolean, geez: boolean}}
 */
export function probeFont(name) {
  const n = cleanName(name);
  if (!n) return { installed: false, geez: false };
  const key = n.toLowerCase();
  if (probeCache.has(key)) return probeCache.get(key);

  const q = `"${n}"`;
  let latin = false;
  let ethiopic = false;
  for (const g of GENERICS) {
    if (!latin && width(LATIN, `${q}, ${g}`) !== base(LATIN, g)) latin = true;
    if (!ethiopic && width(ETHIOPIC, `${q}, ${g}`) !== base(ETHIOPIC, g)) ethiopic = true;
    if (latin && ethiopic) break;
  }
  const installed = latin || ethiopic;
  // The system's own Ethiopic fallback font (Nyala/Ebrima on Windows) measures the
  // same as the fallback, so also trust the name.
  const result = { installed, geez: installed && (ethiopic || looksGeez(n)) };
  probeCache.set(key, result);
  return result;
}

/** Forget cached probe results, e.g. after uploaded fonts were added to the page. */
export const forgetProbes = () => probeCache.clear();

/** Ge'ez fonts from the built-in list that are installed here. Works everywhere. */
export function detectKnownGeezFonts() {
  return KNOWN_GEEZ_FONTS
    .filter((n) => probeFont(n).installed)
    .map((name) => ({ name, geez: true, installed: true }));
}

// ---- full font list (Local Font Access API: Chrome, Edge, Brave, Opera) -------
export const canListAllFonts = typeof window.queryLocalFonts === 'function';

/** 'granted' | 'prompt' | 'denied' | 'unsupported' */
export async function allFontsPermission() {
  if (!canListAllFonts) return 'unsupported';
  try {
    return (await navigator.permissions.query({ name: 'local-fonts' })).state;
  } catch (_) {
    return 'prompt';
  }
}

/**
 * Every installed font family, each tagged as Ge'ez or not.
 * Must be called from a user gesture the first time (browser permission prompt).
 */
export async function listAllFonts() {
  const faces = await window.queryLocalFonts();
  const families = [...new Set(faces.map((f) => f.family))];
  const out = [];
  for (let i = 0; i < families.length; i++) {
    const name = families[i];
    out.push({ name, installed: true, geez: looksGeez(name) || probeFont(name).geez });
    // Keep the page responsive while probing hundreds of fonts.
    if (i % 60 === 59) await new Promise((r) => setTimeout(r));
  }
  return out;
}
