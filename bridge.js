// GeezFonts — runs in the extension's ISOLATED world.
// The MAIN-world script (inject.js) can't use extension APIs, so this script
// reads the settings from storage and hands the active mappings over through a
// DOM event (plus an attribute on <html>, in case the event is missed).
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const ATTR = 'data-geezfonts-map';
  const EVENT = 'geezfonts:update';

  const state = { mappings: [], enabled: true };

  function push() {
    const active = state.enabled === false || !Array.isArray(state.mappings)
      ? []
      : state.mappings.filter((m) => m && m.enabled !== false && m.from && m.to)
        .map(({ from, to }) => ({ from, to }));
    const json = JSON.stringify(active);
    const root = document.documentElement;
    if (root) root.setAttribute(ATTR, json);
    document.dispatchEvent(new CustomEvent(EVENT, { detail: json }));
  }

  api.storage.sync.get({ mappings: [], enabled: true }).then((s) => {
    Object.assign(state, s);
    push();
  });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !(changes.mappings || changes.enabled)) return;
    if (changes.mappings) state.mappings = changes.mappings.newValue ?? [];
    if (changes.enabled) state.enabled = changes.enabled.newValue !== false;
    push();
  });
})();
