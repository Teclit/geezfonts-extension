// GeezFonts — runs in the extension's ISOLATED world.
// The MAIN-world script (inject.js) can't use extension APIs, so this script
// reads the settings from storage and hands them over through DOM events:
//  - the active mappings (plus an attribute on <html>, in case the event is missed),
//  - the uploaded fonts those mappings use (inject.js loads them with FontFace).
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const ATTR = 'data-geezfonts-map';
  const EVENT = 'geezfonts:update';
  const FONTS_EVENT = 'geezfonts:fonts';
  const READY_EVENT = 'geezfonts:ready'; // sent by inject.js when it starts listening

  const clean = (s) => String(s ?? '').trim().replace(/["\\]/g, '').replace(/\s+/g, ' ');
  const state = { mappings: [], enabled: true, uploads: [] };

  function activeMappings() {
    return state.enabled === false || !Array.isArray(state.mappings)
      ? []
      : state.mappings.filter((m) => m && m.enabled !== false && m.from && m.to)
        .map(({ from, to }) => ({ from, to }));
  }

  function pushMappings() {
    const json = JSON.stringify(activeMappings());
    const root = document.documentElement;
    if (root) root.setAttribute(ATTR, json);
    document.dispatchEvent(new CustomEvent(EVENT, { detail: json }));
  }

  // Only uploaded fonts used by an active mapping are sent, so Google pages don't
  // load fonts they don't need.
  let sentFonts = null; // "id:name|…" of the fonts last sent
  async function pushFonts(force = false) {
    const used = new Set(activeMappings().map((m) => clean(m.to).toLowerCase()));
    const fonts = (Array.isArray(state.uploads) ? state.uploads : [])
      .filter((u) => u && u.id && used.has(clean(u.name).toLowerCase()));
    const sig = fonts.map((u) => `${u.id}:${u.name}`).join('|');
    if (!force && sig === sentFonts) return;
    sentFonts = sig;

    const data = fonts.length ? await api.storage.local.get(fonts.map((u) => `upload:${u.id}`)) : {};
    if (sig !== sentFonts) return; // settings changed meanwhile; a newer push is running
    const list = fonts
      .filter((u) => typeof data[`upload:${u.id}`] === 'string')
      .map((u) => ({ id: u.id, name: clean(u.name), data: data[`upload:${u.id}`] }));
    document.dispatchEvent(new CustomEvent(FONTS_EVENT, { detail: JSON.stringify(list) }));
  }

  function pushAll(force = false) {
    pushMappings();
    pushFonts(force);
  }

  const loaded = Promise.all([
    api.storage.sync.get({ mappings: [], enabled: true }),
    api.storage.local.get({ uploads: [] }),
  ]).then(([sync, local]) => {
    Object.assign(state, sync, { uploads: local.uploads });
    pushAll();
  });

  document.addEventListener(READY_EVENT, () => loaded.then(() => pushAll(true)));

  api.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && (changes.mappings || changes.enabled)) {
      if (changes.mappings) state.mappings = changes.mappings.newValue ?? [];
      if (changes.enabled) state.enabled = changes.enabled.newValue !== false;
      pushAll();
    } else if (area === 'local' && changes.uploads) {
      state.uploads = changes.uploads.newValue ?? [];
      pushFonts();
    }
  });
})();
