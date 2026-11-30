// Works as a service worker (Chromium) and as an event page (Firefox).
const api = globalThis.browser ?? globalThis.chrome;

// Show "OFF" on the toolbar icon while GeezFonts is turned off.
async function refreshBadge() {
  const { enabled } = await api.storage.sync.get({ enabled: true });
  const on = enabled !== false;
  await api.action.setBadgeText({ text: on ? '' : 'OFF' });
  await api.action.setBadgeBackgroundColor({ color: '#6e7781' });
  await api.action.setTitle({ title: on ? 'GeezFonts (on)' : 'GeezFonts (off)' });
}

// First install: open settings so the user can add a mapping
// (and, in Firefox, grant access to docs.google.com).
api.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') api.runtime.openOptionsPage();
  refreshBadge();
});
api.runtime.onStartup.addListener(refreshBadge);

api.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.enabled) refreshBadge();
});

// Keyboard shortcut (Alt+Shift+G by default): turn GeezFonts on or off.
api.commands?.onCommand.addListener(async (command) => {
  if (command !== 'toggle-geezfonts') return;
  const { enabled } = await api.storage.sync.get({ enabled: true });
  await api.storage.sync.set({ enabled: enabled === false });
});
