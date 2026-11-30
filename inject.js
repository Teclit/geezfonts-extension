// GeezFonts — runs in the page's MAIN world at document_start, before Google's
// own scripts. Works in Chromium browsers and Firefox (128+).
//
// Google Sheets (and Docs) draw text on <canvas>. Every time it draws text it
// first sets `ctx.font = "13px Rubik, sans-serif"` (for example). We wrap the
// `font` setter so that a "placeholder" Google font you choose is replaced by a
// font installed on your computer — canvas can use any installed system font
// by its family name, no @font-face needed.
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

  /** @type {{from: string, to: string, re: RegExp}[]} */
  let rules = [];
  const caches = []; // per-prototype caches, cleared when the mappings change

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const clean = (s) => String(s).trim().replace(/["\\]/g, '');
  const quote = (s) => `"${s}"`;

  // ---- font string rewriting ------------------------------------------------
  function rewrite(font) {
    let out = font;
    for (const r of rules) {
      // Keep the original family as a fallback in case the local font is missing.
      out = out.replace(r.re, (_m, pre) => `${pre}${quote(r.to)}, ${quote(r.from)}`);
    }
    return out;
  }

  // ---- canvas patch -----------------------------------------------------------
  // Reading ctx.font must return exactly what native Chrome would have returned
  // for the page's own value, so Sheets' font caching / comparisons are unaffected.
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
        const e = rules.length ? entryFor(str) : null;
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
    if (!rules.length) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      (document.head || root).appendChild(el);
    }
    el.textContent = rules
      .map((r) => `[style*="${r.from}" i]{font-family:${quote(r.to)},${quote(r.from)} !important;}`)
      .join('\n');
  }

  // ---- receiving settings from bridge.js (isolated world) ---------------------
  function apply(json) {
    let list = [];
    try { list = JSON.parse(json || '[]'); } catch (_) { /* ignore */ }
    rules = (Array.isArray(list) ? list : [])
      .filter((m) => m && m.enabled !== false && m.from && m.to)
      .map((m) => {
        const from = clean(m.from);
        const to = clean(m.to);
        return {
          from,
          to,
          // family name as a whole token, optionally quoted, followed by "," or end
          re: new RegExp(`(^|[\\s,])(["']?)${escapeRe(from)}\\2(?=\\s*(?:,|$))`, 'i'),
        };
      })
      .filter((r) => r.from && r.to);
    caches.forEach((c) => c.clear());

    if (document.documentElement) updateStyle();
    else document.addEventListener('DOMContentLoaded', updateStyle, { once: true });

    // Nudge Sheets to redraw the grid with the new fonts.
    if (document.readyState !== 'loading') window.dispatchEvent(new Event('resize'));
  }

  document.addEventListener(EVENT, (e) => apply(e.detail));
  const initial = document.documentElement && document.documentElement.getAttribute(ATTR);
  if (initial) apply(initial);
})();
