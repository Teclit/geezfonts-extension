'use strict';

const api = globalThis.browser ?? globalThis.chrome;
const ORIGINS = ['https://docs.google.com/*'];

const $ = (s) => document.querySelector(s);
const rowsEl = $('#rows');
const tpl = $('#row-tpl');
const statusEl = $('#status');

function setStatus(text, kind = '') {
  statusEl.textContent = text;
  statusEl.className = kind;
}

// ---- host access (Firefox asks the user to grant it) ---------------------------
async function refreshAccess() {
  if (!api.permissions?.contains) return;
  const granted = await api.permissions.contains({ origins: ORIGINS });
  $('#access').hidden = granted;
}

$('#grant').addEventListener('click', () => {
  // Must be called directly from the click handler (user gesture).
  api.permissions.request({ origins: ORIGINS }).then(refreshAccess);
});
api.permissions?.onAdded?.addListener(refreshAccess);
api.permissions?.onRemoved?.addListener(refreshAccess);

// ---- mapping rows -----------------------------------------------------------------
function addRow(m = { from: '', to: '', enabled: true }) {
  const tr = tpl.content.firstElementChild.cloneNode(true);
  const from = tr.querySelector('.from');
  const to = tr.querySelector('.to');
  const preview = tr.querySelector('.preview');

  tr.querySelector('.enabled').checked = m.enabled !== false;
  from.value = m.from || '';
  to.value = m.to || '';

  const updatePreview = () => {
    const name = to.value.trim().replace(/["\\]/g, '');
    preview.style.fontFamily = name ? `"${name}", system-ui` : '';
  };
  to.addEventListener('input', updatePreview);
  updatePreview();

  tr.querySelector('.remove').addEventListener('click', () => tr.remove());
  rowsEl.appendChild(tr);
  return tr;
}

function readRows() {
  return [...rowsEl.querySelectorAll('tr')].map((tr) => ({
    enabled: tr.querySelector('.enabled').checked,
    from: tr.querySelector('.from').value.trim(),
    to: tr.querySelector('.to').value.trim(),
  }));
}

async function save() {
  const rows = readRows();
  if (rows.some((r) => !r.from !== !r.to)) {
    setStatus('Each mapping needs both a placeholder font and a local font.', 'err');
    return;
  }
  const mappings = rows.filter((r) => r.from && r.to);
  await api.storage.sync.set({ mappings });
  setStatus(`Saved ${mappings.length} mapping(s). Reload your Google tab to apply everywhere.`, 'ok');
}

// ---- installed font list (Local Font Access API: Chromium browsers only) ------------
async function listInstalledFonts() {
  if (!('queryLocalFonts' in window)) {
    setStatus("This browser can't list installed fonts. Type the font's family name instead.", 'err');
    return;
  }
  try {
    const fonts = await window.queryLocalFonts();
    const families = [...new Set(fonts.map((f) => f.family))].sort((a, b) => a.localeCompare(b));
    const dl = $('#local-fonts');
    dl.replaceChildren(...families.map((f) => Object.assign(document.createElement('option'), { value: f })));
    setStatus(`${families.length} installed font families loaded. Start typing in a "Font on this computer" box to pick one.`, 'ok');
  } catch (err) {
    setStatus(`Couldn't read installed fonts (${err.name}). Allow font access for this page, or type the name.`, 'err');
  }
}

if (!('queryLocalFonts' in window)) $('#load-fonts').hidden = true;

$('#add').addEventListener('click', () => addRow().querySelector('.from').focus());
$('#save').addEventListener('click', save);
$('#load-fonts').addEventListener('click', listInstalledFonts);

api.storage.sync.get({ mappings: [] }).then(({ mappings }) => {
  if (mappings.length) mappings.forEach(addRow);
  else addRow();
});
refreshAccess();
