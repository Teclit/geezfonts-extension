// GeezFonts — runs in the extension's ISOLATED world.
// The MAIN-world script (inject.js) can't use extension APIs, so this script
// reads the font mappings from storage and hands them over through a DOM event
// (plus an attribute on <html>, in case the event is missed).
(() => {
  'use strict';
  const api = globalThis.browser ?? globalThis.chrome;
  const ATTR = 'data-geezfonts-map';
  const EVENT = 'geezfonts:update';

  function push(mappings) {
    const json = JSON.stringify(Array.isArray(mappings) ? mappings : []);
    const root = document.documentElement;
    if (root) root.setAttribute(ATTR, json);
    document.dispatchEvent(new CustomEvent(EVENT, { detail: json }));
  }

  api.storage.sync.get({ mappings: [] }).then(({ mappings }) => push(mappings));

  api.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes.mappings) push(changes.mappings.newValue);
  });
})();
