// GeezFonts — runs in the page's MAIN world at document_start, before Google's
// own scripts. Works in Chromium browsers and Firefox (128+).
//
// Google Sheets (and Docs) draw text on <canvas>. Every time it draws text it
// first sets `ctx.font = "13px Rubik, sans-serif"` (for example). We wrap the
// `font` setter so that a "placeholder" Google font you choose is replaced by a
// font installed on your computer — canvas can use any installed system font
// by its family name, no @font-face needed. Fonts the user uploaded (.ttf/.otf)
// are added to the page with the FontFace API under their GeezFonts name, so
// they work exactly like installed fonts.
//
// DOM text (cell editor, formula bar, font menu) is handled with an injected
// stylesheet that targets elements whose inline style uses the placeholder font.
(() => {
  'use strict';
  if (window.__geezFontsPatched) return;
  Object.defineProperty(window, '__geezFontsPatched', { value: true });

  const ATTR = 'data-geezfonts-map';
  const EVENT = 'geezfonts:update';
  const STYLE_ID = 'geezfonts-override';
  const FONTS_EVENT = 'geezfonts:fonts';
  const READY_EVENT = 'geezfonts:ready';

  // Captured before Google's scripts run.
  const NativeFontFace = window.FontFace;
  const fontSet = document.fonts;

  /** lower-cased placeholder -> { from, to } */
  let byName = new Map();
  /** One combined regex for every placeholder (null when nothing is mapped). */
  let re = null;
  let css = '';
  const caches = []; // per-prototype caches, cleared when the mappings change

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const clean = (s) => String(s ?? '').trim().replace(/["\\]/g, '').replace(/\s+/g, ' ');
  const quote = (s) => `"${s}"`;

  // ---- font string rewriting ------------------------------------------------
  // Google Docs loads its Google fonts under its own names with a "docs-"
  // prefix ("docs-Abel" for Abel), and draws with those names. Sheets and
  // Slides may use the plain name. Both forms are matched.
  const DOCS_PREFIX = /^docs-/i;

  // Single pass over the font string, whatever the number of mappings.
  // The original family (as Google wrote it) is kept as a fallback in case the
  // local font is missing.
  function rewrite(font) {
    return font.replace(re, (m, pre, _q, fam) => {
      const r = byName.get(fam.toLowerCase().replace(DOCS_PREFIX, ''));
      return r ? `${pre}${quote(r.to)}, ${quote(fam)}` : m;
    });
  }

  // ---- canvas patch -----------------------------------------------------------
  // Reading ctx.font must return exactly what the browser would have returned
  // for the page's own value, so Google's font caching / comparisons are unaffected.
  const shown = new WeakMap(); // ctx -> entry currently applied
  const SENTINEL = '1px __geezfonts_sentinel__';

  function patch(proto, makeScratch) {
    if (!proto) return;
    const d = Object.getOwnPropertyDescriptor(proto, 'font');
    if (!d || !d.get || !d.set) return;

    let scratch = null;
    let sentinelNorm = null;
    const entries = new Map(); // page font string -> entry | null (no rewrite) | false (invalid)
    caches.push(entries);

    function entryFor(str) {
      let e = entries.get(str);
      if (e !== undefined) return e;
      const next = rewrite(str);
      if (next === str) {
        e = null;
      } else {
        if (!scratch) {
          scratch = makeScratch();
          d.set.call(scratch, SENTINEL);
          sentinelNorm = d.get.call(scratch);
        }
        d.set.call(scratch, SENTINEL);
        d.set.call(scratch, str);
        const norm = d.get.call(scratch);
        if (norm === sentinelNorm) {
          e = false; // invalid CSS font string: native setter would ignore it
        } else {
          d.set.call(scratch, next);
          e = { next, norm, actual: d.get.call(scratch) };
        }
      }
      if (entries.size > 2000) entries.clear();
      entries.set(str, e);
      return e;
    }

    Object.defineProperty(proto, 'font', {
      configurable: true,
      enumerable: d.enumerable,
      get() {
        const actual = d.get.call(this);
        const e = shown.get(this);
        return e && e.actual === actual ? e.norm : actual;
      },
      set(value) {
        const str = String(value);
        const e = re ? entryFor(str) : null;
        if (e) {
          d.set.call(this, e.next);
          shown.set(this, e);
        } else {
          const prev = shown.get(this);
          d.set.call(this, str);
          // Only forget the mapping if the native setter actually accepted the new value.
          if (prev && e === null && d.get.call(this) !== prev.actual) shown.delete(this);
        }
      },
    });
  }

  patch(
    window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype,
    () => document.createElement('canvas').getContext('2d'),
  );
  patch(
    window.OffscreenCanvasRenderingContext2D && OffscreenCanvasRenderingContext2D.prototype,
    () => new OffscreenCanvas(1, 1).getContext('2d'),
  );

  // ---- DOM text override ------------------------------------------------------
  function updateStyle() {
    const root = document.documentElement;
    if (!root) return;
    let el = document.getElementById(STYLE_ID);
    if (!css) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      (document.head || root).appendChild(el);
    }
    if (el.textContent !== css) el.textContent = css;
  }

  // ---- receiving settings from bridge.js (isolated world) ---------------------
  let lastJson = null;
  function apply(json) {
    if (json === lastJson) return; // event + attribute can deliver the same data twice
    lastJson = json;

    let list = [];
    try { list = JSON.parse(json || '[]'); } catch (_) { /* ignore */ }

    const next = new Map();
    for (const m of Array.isArray(list) ? list : []) {
      if (!m || m.enabled === false) continue;
      const from = clean(m.from);
      const to = clean(m.to);
      const key = from.toLowerCase();
      if (!from || !to || key === to.toLowerCase() || next.has(key)) continue; // first mapping wins
      next.set(key, { from, to });
    }
    byName = next;

    // Longest names first, so "Geez Unicode Bold" wins over a shorter overlapping name.
    const names = [...next.values()].map((r) => r.from).sort((a, b) => b.length - a.length);
    // family name as a whole token, optionally quoted and "docs-" prefixed,
    // followed by "," or end
    re = names.length
      ? new RegExp(`(^|[\\s,])(["']?)((?:docs-)?(?:${names.map(escapeRe).join('|')}))\\2(?=\\s*(?:,|$))`, 'gi')
      : null;
    css = [...next.values()]
      .map((r) => `[style*="${r.from}" i]{font-family:${quote(r.to)},${quote(`docs-${r.from}`)},${quote(r.from)} !important;}`)
      .join('\n');
    caches.forEach((c) => c.clear());

    if (document.documentElement) updateStyle();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', updateStyle, { once: true });
    } else {
      redraw();
    }
  }

  /** Nudge Sheets/Docs to redraw with the new fonts. */
  function redraw() {
    if (document.readyState !== 'loading') window.dispatchEvent(new Event('resize'));
  }

  // ---- uploaded fonts (sent by bridge.js as base64) ---------------------------
  const faces = new Map(); // "id|name" -> FontFace

  function decodeBase64(b64) {
    if (typeof Uint8Array.fromBase64 === 'function') return Uint8Array.fromBase64(b64);
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  // Chromium takes the family name literally; Firefox parses it as CSS, where
  // names like "2Geez" need quotes.
  function makeFace(name, data) {
    try {
      const face = new NativeFontFace(name, data);
      if (face.status !== 'error') return face;
    } catch (_) { /* fall through */ }
    return new NativeFontFace(quote(name), data);
  }

  function applyFonts(json) {
    if (!NativeFontFace || !fontSet) return;
    let list = [];
    try { list = JSON.parse(json || '[]'); } catch (_) { /* ignore */ }

    const keep = new Set();
    const loading = [];
    for (const f of Array.isArray(list) ? list : []) {
      const name = clean(f && f.name);
      if (!name || typeof f.id !== 'string' || typeof f.data !== 'string') continue;
      const key = `${f.id}|${name}`;
      keep.add(key);
      if (faces.has(key)) continue;
      try {
        // Binary font data: no network request, so the page's CSP doesn't apply.
        const face = makeFace(name, decodeBase64(f.data));
        faces.set(key, face);
        fontSet.add(face);
        loading.push(face.load());
      } catch (_) { /* unreadable font: the placeholder is used instead */ }
    }
    for (const [key, face] of faces) {
      if (!keep.has(key)) { fontSet.delete(face); faces.delete(key); }
    }
    if (loading.length) Promise.allSettled(loading).then(redraw);
  }

  document.addEventListener(EVENT, (e) => apply(e.detail));
  document.addEventListener(FONTS_EVENT, (e) => applyFonts(e.detail));
  const initial = document.documentElement && document.documentElement.getAttribute(ATTR);
  if (initial) apply(initial);
  // Ask bridge.js to (re)send everything, in case it ran before we were listening.
  document.dispatchEvent(new CustomEvent(READY_EVENT));
})();
