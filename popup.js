import {
  api, fontStack, plural, loadSettings, saveMappings, saveEnabled, googleTabs, reloadGoogleTabs,
} from './shared.js';

const $ = (s) => document.querySelector(s);
let mappings = [];

function showEnabled(on) {
  $('#master').checked = on;
  $('#state').textContent = on ? 'On: your fonts are used' : 'Off: Google fonts are shown';
  document.body.classList.toggle('disabled', !on);
}

function render() {
  $('#empty').hidden = mappings.length > 0;
  $('#list').hidden = mappings.length === 0;
  $('#list').replaceChildren(...mappings.map((m, i) => {
    const item = document.createElement('label');
    item.className = `item${m.enabled === false ? ' off' : ''}`;

    const text = document.createElement('div');
    text.className = 'text';
    const to = document.createElement('div');
    to.className = 'to';
    to.textContent = `${m.to} · ሰላም`;
    to.style.fontFamily = fontStack(m.to);
    const from = document.createElement('div');
    from.className = 'from';
    from.textContent = `replaces ${m.from}`;
    text.append(to, from);

    const sw = document.createElement('span');
    sw.className = 'switch';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = m.enabled !== false;
    cb.setAttribute('aria-label', `Use ${m.to} for ${m.from}`);
    cb.addEventListener('change', () => {
      mappings = mappings.map((x, j) => (j === i ? { ...x, enabled: cb.checked } : x));
      item.classList.toggle('off', !cb.checked);
      saveMappings(mappings);
    });
    const track = document.createElement('span');
    track.className = 'track';
    sw.append(cb, track);

    item.append(text, sw);
    return item;
  }));
}

async function refreshReload() {
  const n = (await googleTabs()).length;
  $('#reload').disabled = n === 0;
  $('#hint').textContent = n
    ? 'Open Google tabs update automatically. Reload them if some text doesn\'t change.'
    : 'Open a Google Doc, Sheet or Slides file to see your fonts.';
}

$('#master').addEventListener('change', (e) => {
  showEnabled(e.target.checked);
  saveEnabled(e.target.checked);
});
$('#settings').addEventListener('click', () => { api.runtime.openOptionsPage(); window.close(); });
$('#setup').addEventListener('click', () => { api.runtime.openOptionsPage(); window.close(); });
$('#reload').addEventListener('click', async () => {
  const n = await reloadGoogleTabs();
  $('#hint').textContent = `Reloaded ${plural(n, 'Google tab')}.`;
});

api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (changes.enabled) showEnabled(changes.enabled.newValue !== false);
  if (changes.mappings) { mappings = changes.mappings.newValue ?? []; render(); }
});

loadSettings().then((s) => {
  mappings = s.mappings;
  showEnabled(s.enabled);
  render();
});
refreshReload();
