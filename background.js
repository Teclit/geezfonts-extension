// Works as a service worker (Chromium) and as an event page (Firefox).
const api = globalThis.browser ?? globalThis.chrome;

// Toolbar icon opens the settings page.
api.action.onClicked.addListener(() => api.runtime.openOptionsPage());

// First install: open settings so the user can add a mapping
// (and, in Firefox, grant access to docs.google.com).
api.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') api.runtime.openOptionsPage();
});
