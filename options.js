import {
  api, ACCESS_ORIGINS, cleanName, fontStack, sameName, plural,
  loadSettings, saveMappings, saveEnabled, googleTabs, reloadGoogleTabs,
} from './shared.js';
import {
  probeFont, looksGeez, detectKnownGeezFonts,
  canListAllFonts, allFontsPermission, listAllFonts, forgetProbes,
} from './fonts.js';
import { FontPicker } from './picker.js';
import {
  FontFileError, listUploads, prepareUpload, saveUpload, nameTaken, checkName,
  renameUpload, deleteUpload, restoreUpload, registerUploads, makeFontFace,
} from './uploads.js';
import {
  cachedGoogleFonts, getGoogleFonts, automaticPlaceholders, loadGooglePreviews, previewFamily,
} from './googlefonts.js';

const $ = (s) => document.querySelector(s);
const rowsEl = $('#rows');
const tpl = $('#row-tpl');
const statusEl = $('#status');

const DEFAULT_PREVIEW = 'ሰላም ለዓለም · Hello 123';
const ui = { previewText: DEFAULT_PREVIEW, previewSize: 22 };

// Installed fonts: the built-in Ge'ez list is checked right away (every browser);
// the full list needs the Local Font Access API (Chromium) and a permission.
// Uploaded fonts (.ttf/.otf saved by GeezFonts) are listed too.
const fonts = { known: [], all: null, uploads: [], loading: false, index: new Map() };

// Placeholders: every Google font, downloaded from Google and cached (googlefonts.js).
const google = { families: [], byName: new Map(), fetched: 0, error: null, loading: false, previews: new Set() };

// ---- status & toast ----------------------------------------------------------------
let statusTimer;
function setStatus(text, kind = '', sticky = false) {
  clearTimeout(statusTimer);
  statusEl.textContent = text;
  statusEl.className = kind;
  statusEl.style.opacity = '1';
  if (!sticky && kind !== 'err') statusTimer = setTimeout(() => { statusEl.style.opacity = '0'; }, 6000);
}

let toastTimer;
function showToast(text, undo) {
  const toast = $('#toast');
  $('#toast-text').textContent = text;
  $('#toast-undo').onclick = () => { toast.hidden = true; undo(); };
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 7000);
}

// ---- font lists for the pickers --------------------------------------------------
function rebuildIndex() {
  const map = new Map();
  const note = 'On this computer';
  for (const f of fonts.known) map.set(f.name.toLowerCase(), { ...f, note });
  for (const f of fonts.all ?? []) {
    const k = f.name.toLowerCase();
    const prev = map.get(k);
    map.set(k, { ...f, note, geez: f.geez || !!prev?.geez });
  }
  // An uploaded font wins over an installed font with the same name, as it does in Google.
  for (const u of fonts.uploads) {
    map.set(u.name.toLowerCase(), {
      name: u.name, installed: true, uploaded: true, note: 'Uploaded',
      geez: looksGeez(u.name) || probeFont(u.name).geez,
    });
  }
  fonts.index = map;
}

const uploadNamed = (name) => fonts.uploads.find((u) => sameName(u.name, name));

const localItems = () => [...fonts.index.values()];

const isGeezFont = (name) => {
  const f = fonts.index.get(cleanName(name).toLowerCase());
  return f ? f.geez : looksGeez(name) || probeFont(name).geez;
};

function placeholderItems() {
  return google.families.map((f) => ({
    name: f.name,
    geez: f.geez,
    installed: false,
    font: google.previews.has(f.name) ? previewFamily(f.name) : undefined,
    note: 'Google font',
  }));
}

const isGoogleFont = (name) => google.byName.has(cleanName(name).toLowerCase());

/** A warning when `from` can't work as a placeholder, else ''. */
function placeholderProblem(from) {
  if (!google.families.length || isGoogleFont(from)) return ''; // list unknown: trust the user
  if (uploadNamed(from) || fonts.index.has(from.toLowerCase())) {
    return `${from} is your own font. Put it on the right, and pick a Google font here`;
  }
  return 'Not a Google font. Pick one from the list';
}

function allFontsFooter() {
  if (!canListAllFonts || fonts.all) return null;
  return {
    label: fonts.loading ? 'Loading your fonts…' : 'Show all fonts on this computer…',
    run: () => loadAllFonts(),
  };
}

const pickers = new Set();
const refreshPickers = () => pickers.forEach((p) => p.refresh());

// ---- mapping rows ----------------------------------------------------------------
function readRow(row) {
  return {
    enabled: row.querySelector('.enabled').checked,
    from: cleanName(row.querySelector('.from').value),
    to: cleanName(row.querySelector('.to').value),
  };
}

const readRows = () => [...rowsEl.children].map(readRow);

function addRow(m = { from: '', to: '', enabled: true }, { focus = false, flash = false, before = null } = {}) {
  const row = tpl.content.firstElementChild.cloneNode(true);
  const enabled = row.querySelector('.enabled');
  const from = row.querySelector('.from');
  const to = row.querySelector('.to');

  enabled.checked = m.enabled !== false;
  from.value = m.from || '';
  to.value = m.to || '';

  const fromPicker = new FontPicker(from, {
    items: placeholderItems,
    searchLabel: 'Search Google fonts…',
    get emptyText() {
      return google.loading
        ? 'Loading Google\'s font list…'
        : 'Couldn\'t load Google\'s font list. Type the exact name of a font from Google\'s Font menu.';
    },
  });
  const toPicker = new FontPicker(to, {
    items: localItems,
    searchLabel: 'Search your fonts…',
    sample: () => 'ሰላም',
    footer: allFontsFooter,
    emptyText: canListAllFonts
      ? 'No Ge\'ez fonts found yet.'
      : 'Type your font\'s exact name, as your computer lists it.',
  });
  row.pickers = [fromPicker, toPicker];
  row.pickers.forEach((p) => pickers.add(p));

  from.addEventListener('input', updateAllRows);
  to.addEventListener('input', () => updateAllRows());
  from.addEventListener('change', scheduleSave);
  to.addEventListener('change', scheduleSave);
  enabled.addEventListener('change', () => { updateAllRows(); scheduleSave(); });
  row.querySelector('.remove').addEventListener('click', () => removeRow(row));

  rowsEl.insertBefore(row, before && before.isConnected ? before : null);
  updateAllRows();
  if (flash) {
    row.classList.add('flash');
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  if (focus) (m.from ? to : from).focus();
  return row;
}

function removeRow(row) {
  const data = readRow(row);
  const next = row.nextElementSibling;
  row.pickers.forEach((p) => pickers.delete(p));
  row.remove();
  updateAllRows();
  scheduleSave();
  if (data.from || data.to) {
    showToast(`Removed ${data.from || '(no placeholder)'} → ${data.to || '(no font)'}`, () => {
      addRow(data, { before: next, flash: true });
      scheduleSave();
    });
  }
}

function updateRow(row, duplicate) {
  const { enabled, from, to } = readRow(row);
  row.classList.toggle('off', !enabled);

  const sample = row.querySelector('.sample');
  sample.textContent = to ? ui.previewText || DEFAULT_PREVIEW : '';
  sample.style.fontFamily = fontStack(to);
  sample.style.fontSize = `${ui.previewSize}px`;

  let text = '';
  let kind = '';
  if (!from && !to) {
    text = 'Choose a placeholder and a font';
  } else if (!from) {
    text = 'Choose the placeholder Google font'; kind = 'warn';
  } else if (placeholderProblem(from)) {
    text = `⚠ ${placeholderProblem(from)}`; kind = 'warn';
  } else if (!to) {
    text = 'Choose a font on this computer'; kind = 'warn';
  } else if (sameName(from, to)) {
    text = 'Placeholder and local font are the same'; kind = 'warn';
  } else if (duplicate) {
    text = 'Placeholder used twice. Only the first one applies'; kind = 'warn';
  } else if (uploadNamed(to)) {
    text = isGeezFont(to) ? '✓ Uploaded · Ge\'ez' : '✓ Uploaded'; kind = 'ok';
  } else if (!probeFont(to).installed) {
    text = '⚠ Not found on this computer. Check the spelling'; kind = 'warn';
  } else {
    text = isGeezFont(to) ? '✓ Installed · Ge\'ez' : '✓ Installed'; kind = 'ok';
  }
  if (!enabled && from && to) { text = `Off · ${text}`; kind = ''; }

  const badge = row.querySelector('.badge');
  badge.textContent = text;
  badge.className = `badge ${kind}`;
}

function updateAllRows() {
  const seen = new Set();
  for (const row of rowsEl.children) {
    const { enabled, from } = readRow(row);
    const key = from.toLowerCase();
    const dup = enabled && !!from && seen.has(key);
    if (enabled && from) seen.add(key);
    updateRow(row, dup);
  }

  const rows = readRows().filter((r) => r.from && r.to);
  const on = rows.filter((r) => r.enabled).length;
  const off = rows.length - on;
  $('#count').textContent = rows.length
    ? `${on} active${off ? ` · ${off} off` : ''}`
    : '';
  $('#empty').hidden = rowsEl.children.length > 0;
  markChips();
}

// ---- saving (automatic) --------------------------------------------------------------
let saveTimer = null;
let lastSaved = '';
let afterSave = null; // [text, kind]: a more helpful message to show once saved

function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 250);
}

async function save() {
  saveTimer = null;
  const all = readRows();
  const complete = all.filter((r) => r.from && r.to);
  const json = JSON.stringify(complete);
  if (json === lastSaved) return;
  try {
    await saveMappings(complete);
    lastSaved = json;
    const unfinished = all.filter((r) => !r.from !== !r.to).length;
    if (afterSave) { setStatus(...afterSave, true); afterSave = null; } else if (unfinished) setStatus(`Saved. ${plural(unfinished, 'mapping')} not finished yet.`, 'warn');
    else setStatus('All changes saved ✓ Open Google tabs update automatically.', 'ok');
  } catch (err) {
    setStatus(`Couldn't save: ${err.message}`, 'err');
  }
}

// Don't lose a pending save when the tab is closed.
window.addEventListener('pagehide', () => { if (saveTimer) { clearTimeout(saveTimer); save(); } });

function renderRows(mappings) {
  pickers.clear();
  rowsEl.replaceChildren();
  mappings.forEach((m) => addRow(m));
  updateAllRows();
}

// ---- Ge'ez fonts found on this computer ------------------------------------------------
function renderChips() {
  const found = localItems().filter((f) => f.geez && !f.uploaded).sort((a, b) => a.name.localeCompare(b.name));
  const hint = $('#found-hint');
  if (found.length) {
    hint.textContent = `Found ${plural(found.length, 'Ge\'ez font')}. Click one to use it in Google Docs, Sheets and Slides.`;
  } else if (canListAllFonts && !fonts.all) {
    hint.textContent = 'No well-known Ge\'ez fonts found. Click "Search all my fonts" to look through everything installed.';
  } else {
    hint.textContent = 'No Ge\'ez fonts found. Install one (for example Nyala, Abyssinica SIL or Power Geez), or type your font\'s name below.';
  }
  $('#found').replaceChildren(...found.map((f) => {
    const b = document.createElement('button');
    b.className = 'chip';
    b.dataset.name = f.name;
    b.title = `Use ${f.name}`;
    const s = document.createElement('span');
    s.className = 'chip-sample';
    s.textContent = 'ሰላም ግዕዝ';
    s.style.fontFamily = fontStack(f.name);
    const n = document.createElement('span');
    n.className = 'chip-name';
    n.textContent = f.name;
    b.append(s, n);
    b.addEventListener('click', () => quickAdd(f.name));
    return b;
  }));
  $('#scan-all').hidden = !canListAllFonts || !!fonts.all;
  markChips();
}

function markChips() {
  const used = new Set(readRows().map((r) => r.to.toLowerCase()));
  for (const el of [...$('#found').children, ...$('#uploads').children]) {
    el.classList.toggle('used', used.has(el.dataset.name.toLowerCase()));
  }
}

/**
 * One click: map a free Ge'ez Google placeholder to this font.
 * Returns the placeholder used ('' if none was free). `quiet`: no status/focus.
 */
function quickAdd(name, { quiet = false } = {}) {
  const rows = readRows();
  const existing = [...rowsEl.children].find((r) => sameName(readRow(r).to, name));
  if (existing) {
    existing.classList.remove('flash');
    void existing.offsetWidth; // restart the animation
    existing.classList.add('flash');
    existing.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    if (!quiet) setStatus(`${name} is already mapped.`, '');
    return readRow(existing).from;
  }

  const usedFrom = new Set(rows.map((r) => r.from.toLowerCase()));
  const placeholder = automaticPlaceholders(google.families)
    .find((p) => !usedFrom.has(p.toLowerCase()) && !sameName(p, name)) || '';

  // Fill a row that has no local font yet, otherwise add a new one.
  let row = [...rowsEl.children].find((r) => !readRow(r).to);
  if (row) {
    row.querySelector('.to').value = name;
    if (!readRow(row).from) row.querySelector('.from').value = placeholder;
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
    updateAllRows();
  } else {
    row = addRow({ from: placeholder, to: name, enabled: true }, { flash: true });
  }
  scheduleSave();

  const from = readRow(row).from;
  if (quiet) return from;
  if (from) {
    afterSave = [`Mapped ${from} → ${name}. In Google, add "${from}" via Font ▸ More fonts and use it on your text.`, 'ok'];
  } else {
    row.querySelector('.from').focus();
    setStatus(`Now choose the Google placeholder font for ${name}.`, 'warn', true);
  }
  return from;
}

// ---- Google Fonts list (placeholders) ---------------------------------------------
function applyGoogleFonts(list) {
  google.families = list.families;
  google.fetched = list.fetched;
  google.byName = new Map(list.families.map((f) => [f.name.toLowerCase(), f]));
  refreshPickers();
  updateAllRows();
}

function renderGoogleLine() {
  const el = $('#gf-status');
  const n = google.families.length;
  const geez = google.families.filter((f) => f.geez).length;
  const when = google.fetched ? new Date(google.fetched).toLocaleDateString() : '';
  if (google.loading && !n) {
    el.textContent = 'Loading the list of Google fonts…';
  } else if (!n) {
    el.textContent = `Couldn't load the list of Google fonts (${google.error}). Check your internet connection. `
      + 'You can still type the name of a Google font.';
  } else {
    el.textContent = `Placeholders: ${n.toLocaleString()} Google fonts, ${geez} with Ge'ez letters. `
      + (google.error ? `Offline: showing the list saved on ${when}.` : `Updated ${when}.`);
  }
  el.className = `muted small${google.error ? ' warn' : ''}`;
  $('#gf-refresh').disabled = google.loading;
}

async function loadGoogleFonts({ force = false } = {}) {
  google.loading = true;
  renderGoogleLine();
  if (!google.families.length) {
    const cached = await cachedGoogleFonts(); // show the saved list right away
    if (cached) applyGoogleFonts(cached);
  }
  const list = await getGoogleFonts({ force });
  google.loading = false;
  google.error = list.error ?? null;
  if (list.families.length) applyGoogleFonts(list);
  renderGoogleLine();
  refreshPickers();

  // Draw each Ge'ez Google font's sample in the real font.
  const names = google.families.filter((f) => f.geez).map((f) => f.name);
  (await loadGooglePreviews(names, 'ሰላም')).forEach((n) => google.previews.add(n));
  refreshPickers();
}

$('#gf-refresh').addEventListener('click', () => loadGoogleFonts({ force: true }));

async function loadAllFonts({ quiet = false } = {}) {
  if (fonts.loading || fonts.all || !canListAllFonts) return;
  fonts.loading = true;
  const btn = $('#scan-all');
  btn.disabled = true;
  btn.textContent = 'Searching…';
  refreshPickers();
  try {
    fonts.all = await listAllFonts();
    rebuildIndex();
    const geez = fonts.all.filter((f) => f.geez).length;
    if (!quiet) setStatus(`Found ${plural(fonts.all.length, 'font')}, ${geez} with Ge'ez letters.`, 'ok');
  } catch (err) {
    if (!quiet) {
      setStatus(err.name === 'NotAllowedError' || err.name === 'SecurityError'
        ? 'Font access was blocked. Allow "Fonts" for this extension in your browser\'s site settings, or type the font name.'
        : `Couldn't list your fonts (${err.message}). You can still type the font name.`, 'err');
    }
  } finally {
    fonts.loading = false;
    btn.disabled = false;
    btn.textContent = 'Search all my fonts';
    renderChips();
    refreshPickers();
    updateAllRows();
  }
}

// ---- uploaded fonts ------------------------------------------------------------------
const uploadBtn = $('#upload-btn');
const uploadInput = $('#upload-input');
const uploadsCard = $('#uploads-card');

/** Show messages above the list: setUploadMsg([[text, 'ok' | 'err'], …]). */
function setUploadMsg(lines) {
  const el = $('#upload-msg');
  el.replaceChildren(...lines.map(([text, kind]) => {
    const line = document.createElement('span');
    line.className = kind;
    line.textContent = text;
    return line;
  }));
  el.hidden = !lines.length;
}

const formatSize = (bytes) => (bytes >= 1024 * 1024
  ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
  : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Read the list from storage, load the fonts into this page, refresh everything. */
async function refreshUploads() {
  fonts.uploads = await listUploads();
  await registerUploads(fonts.uploads);
  forgetProbes(); // fonts were added or removed: measure again
  rebuildIndex();
  renderUploads();
  renderChips();
  refreshPickers();
  updateAllRows();
}

function renderUploads() {
  $('#uploads').replaceChildren(...fonts.uploads.map(uploadItem));
  markChips();
}

function uploadItem(u) {
  const li = document.createElement('li');
  li.className = 'upload';
  li.dataset.name = u.name;

  const sample = document.createElement('div');
  sample.className = 'upload-sample';
  sample.textContent = 'ሰላም Abc';
  sample.style.fontFamily = fontStack(u.name);

  const info = document.createElement('div');
  info.className = 'upload-info';
  const name = document.createElement('div');
  name.className = 'upload-name';
  name.textContent = u.name;
  const meta = document.createElement('div');
  meta.className = 'upload-meta';
  meta.textContent = [u.fileName, formatSize(u.size), isGeezFont(u.name) && 'Ge\'ez'].filter(Boolean).join(' · ');
  info.append(name, meta);

  const button = (label, title, onClick, cls = 'ghost') => {
    const b = document.createElement('button');
    b.className = cls;
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', onClick);
    return b;
  };
  const actions = document.createElement('div');
  actions.className = 'upload-actions';
  actions.append(
    button('Use', `Map a Google placeholder font to ${u.name}`, () => quickAdd(u.name)),
    button('Rename', `Rename ${u.name}`, () => startRename(name, u)),
    button('Delete', `Delete ${u.name}`, () => removeUpload(u), 'ghost delete'),
  );

  li.append(sample, info, actions);
  return li;
}

function startRename(nameEl, u) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = u.name;
  input.spellcheck = false;
  input.setAttribute('aria-label', `New name for ${u.name}`);
  nameEl.replaceWith(input);
  input.focus();
  input.select();

  let done = false;
  const finish = async (commit) => {
    if (done) return;
    done = true;
    const next = cleanName(input.value);
    if (!commit || !next || next === u.name) { input.replaceWith(nameEl); return; }
    try {
      if (saveTimer) { clearTimeout(saveTimer); await save(); } // don't lose pending row edits
      await renameUpload(u.id, next);
      setUploadMsg([[`Renamed ${u.name} to ${next}. Mappings that used it were updated.`, 'ok']]);
    } catch (err) {
      if (input.isConnected) input.replaceWith(nameEl);
      setUploadMsg([[err.message, 'err']]);
    }
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
}

async function removeUpload(u) {
  const backup = await deleteUpload(u.id);
  if (!backup) return;
  const users = readRows().filter((r) => sameName(r.to, u.name)).length;
  setUploadMsg([]);
  showToast(
    users ? `Deleted ${u.name}. ${plural(users, 'mapping')} still use${users === 1 ? 's' : ''} it.` : `Deleted ${u.name}`,
    () => restoreUpload(backup),
  );
}

/**
 * Two fonts may not share a name: ask for another one.
 * Resolves to the new name, or null if the user skips this font.
 */
function askForName(prepared) {
  const form = $('#name-ask');
  const input = $('#name-ask-input');
  const error = $('#name-ask-err');
  const sample = $('#name-ask-sample');
  $('#name-ask-text').textContent = `An uploaded font is already called ${prepared.name}. `
    + `Choose another name for "${prepared.fileName}":`;

  // Preview the new font, so it's clear which one is being named.
  const face = makeFontFace('GeezFonts pending upload', prepared.buffer);
  document.fonts.add(face);
  sample.style.fontFamily = fontStack('GeezFonts pending upload');

  input.value = prepared.name;
  error.textContent = '';
  form.hidden = false;
  form.scrollIntoView({ block: 'nearest' });
  input.focus();
  input.select();

  return new Promise((resolve) => {
    const finish = (name) => {
      form.hidden = true;
      form.onsubmit = null;
      $('#name-ask-skip').onclick = null;
      document.fonts.delete(face);
      resolve(name);
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      try {
        finish(checkName(input.value, await listUploads()));
      } catch (err) {
        error.textContent = err.message;
        input.focus();
      }
    };
    $('#name-ask-skip').onclick = () => finish(null);
  });
}

/** Check, save and map each file. Any number of files, one after another. */
async function uploadFiles(files) {
  if (!files.length) return;
  uploadBtn.disabled = true;
  uploadBtn.textContent = files.length > 1 ? `Uploading ${files.length} fonts…` : 'Uploading…';
  setUploadMsg([]);
  const lines = [];
  let mapped = 0;
  for (const file of files) {
    try {
      const prepared = await prepareUpload(file);
      let { name } = prepared;
      if (nameTaken(name, await listUploads())) {
        name = await askForName(prepared);
        if (!name) { lines.push([`Skipped "${file.name}".`, 'warn']); continue; }
      }
      const meta = await saveUpload(prepared, name);
      // Map it straight to a free Ge'ez Google font.
      const from = quickAdd(meta.name, { quiet: true });
      if (from) mapped++;
      lines.push(from
        ? [`Uploaded ${meta.name} and mapped it to the Google font ${from}.`, 'ok']
        : [`Uploaded ${meta.name}. All Ge'ez Google fonts are in use: choose a Google placeholder for it below.`, 'warn']);
    } catch (err) {
      lines.push([err instanceof FontFileError ? err.message : `Couldn't upload "${file.name}": ${err.message}`, 'err']);
    }
    setUploadMsg(lines); // show progress as files finish
  }
  if (mapped) {
    lines.push(['In Google Docs, Sheets or Slides, add the placeholder with Font ▸ More fonts and set your text to it.', '']);
  }
  setUploadMsg(lines);
  uploadBtn.disabled = false;
  uploadBtn.textContent = '⤒ Upload font';
}

uploadBtn.addEventListener('click', () => uploadInput.click());
uploadInput.addEventListener('change', () => {
  const files = [...uploadInput.files];
  uploadInput.value = '';
  uploadFiles(files);
});

// Drag and drop onto the card. Elsewhere, dropping a file must not open it in the tab.
const hasFiles = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('drop', (e) => { if (hasFiles(e)) e.preventDefault(); });
uploadsCard.addEventListener('dragover', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  uploadsCard.classList.add('dragging');
});
uploadsCard.addEventListener('dragleave', (e) => {
  if (!uploadsCard.contains(e.relatedTarget)) uploadsCard.classList.remove('dragging');
});
uploadsCard.addEventListener('drop', (e) => {
  uploadsCard.classList.remove('dragging');
  uploadFiles([...(e.dataTransfer?.files ?? [])]);
});

/** Opened from the popup's "Upload font" button. */
function showUploadsIfAsked() {
  if (location.hash !== '#uploads') return;
  uploadsCard.scrollIntoView({ block: 'start' });
  uploadsCard.classList.add('flash');
  uploadBtn.focus();
}

// ---- on/off switch -----------------------------------------------------------------
function showEnabled(on) {
  $('#master').checked = on;
  $('#master-label').textContent = on ? 'On' : 'Off';
  $('#off-notice').hidden = on;
  document.body.classList.toggle('disabled', !on);
}

$('#master').addEventListener('change', (e) => {
  showEnabled(e.target.checked);
  saveEnabled(e.target.checked);
  setStatus(e.target.checked ? 'GeezFonts is on.' : 'GeezFonts is off.', e.target.checked ? 'ok' : '');
});
$('#turn-on').addEventListener('click', () => {
  showEnabled(true);
  saveEnabled(true);
});

// ---- host access (Firefox asks the user to grant it) ---------------------------------
async function refreshAccess() {
  if (!api.permissions?.contains) return;
  const granted = await api.permissions.contains({ origins: ACCESS_ORIGINS });
  $('#access').hidden = granted;
}

$('#grant').addEventListener('click', () => {
  // Must be called directly from the click handler (user gesture).
  api.permissions.request({ origins: ACCESS_ORIGINS }).then((ok) => {
    refreshAccess();
    if (ok) loadGoogleFonts({ force: true });
  });
});
api.permissions?.onAdded?.addListener(refreshAccess);
api.permissions?.onRemoved?.addListener(refreshAccess);

// ---- preview controls --------------------------------------------------------------
function saveUi() { api.storage.local.set({ ui }); }

$('#preview-text').addEventListener('input', (e) => {
  ui.previewText = e.target.value;
  updateAllRows();
});
$('#preview-text').addEventListener('change', saveUi);
$('#preview-size').addEventListener('input', (e) => {
  ui.previewSize = Number(e.target.value);
  updateAllRows();
});
$('#preview-size').addEventListener('change', saveUi);

// ---- tools: reload tabs, export, import ------------------------------------------------
$('#reload-tabs').addEventListener('click', async () => {
  if (saveTimer) { clearTimeout(saveTimer); await save(); }
  const n = await reloadGoogleTabs();
  setStatus(n ? `Reloaded ${plural(n, 'Google tab')}.` : 'No Google Docs, Sheets or Slides tabs are open.', n ? 'ok' : '');
});

$('#export').addEventListener('click', () => {
  const data = { app: 'GeezFonts', version: 1, mappings: readRows().filter((r) => r.from && r.to) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'geezfonts-mappings.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(`Exported ${plural(data.mappings.length, 'mapping')}.`, 'ok');
});

$('#import').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const list = (Array.isArray(parsed) ? parsed : parsed?.mappings) ?? [];
    const incoming = list
      .filter((m) => m && typeof m.from === 'string' && typeof m.to === 'string')
      .map((m) => ({ from: cleanName(m.from), to: cleanName(m.to), enabled: m.enabled !== false }))
      .filter((m) => m.from && m.to);
    if (!incoming.length) throw new Error('no mappings found in the file');

    // Merge: an imported mapping replaces one with the same placeholder.
    const current = readRows().filter((r) => r.from || r.to);
    const merged = [...current];
    for (const m of incoming) {
      const i = merged.findIndex((r) => sameName(r.from, m.from));
      if (i >= 0) merged[i] = m; else merged.push(m);
    }
    renderRows(merged);
    await save();
    setStatus(`Imported ${plural(incoming.length, 'mapping')}.`, 'ok');
  } catch (err) {
    setStatus(`Couldn't import that file: ${err.message}`, 'err');
  }
});

// ---- buttons & keyboard --------------------------------------------------------------
$('#add').addEventListener('click', () => addRow(undefined, { focus: true, flash: true }));
$('#scan-all').addEventListener('click', () => loadAllFonts());

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { // habit: Ctrl+S saves now
    e.preventDefault();
    clearTimeout(saveTimer);
    save().then(() => setStatus('All changes saved ✓', 'ok'));
  }
});

// Changes made elsewhere (popup, keyboard shortcut, another computer via sync),
// and uploaded fonts being added, renamed or deleted.
api.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.uploads) refreshUploads();
  if (area !== 'sync') return;
  if (changes.enabled) showEnabled(changes.enabled.newValue !== false);
  if (changes.mappings) {
    const json = JSON.stringify(changes.mappings.newValue ?? []);
    if (json === lastSaved) return;
    lastSaved = json;
    const focused = rowsEl.contains(document.activeElement);
    if (!focused) renderRows(changes.mappings.newValue ?? []);
  }
});

// ---- start -----------------------------------------------------------------------
(async () => {
  const [{ mappings, enabled }, local] = await Promise.all([
    loadSettings(),
    api.storage.local.get({ ui }),
  ]);
  Object.assign(ui, local.ui);
  $('#preview-text').value = ui.previewText;
  $('#preview-size').value = String(ui.previewSize);

  fonts.known = detectKnownGeezFonts();
  await refreshUploads();

  lastSaved = JSON.stringify(mappings);
  showEnabled(enabled);
  renderRows(mappings.length ? mappings : [{ from: '', to: '', enabled: true }]);
  $('#guide').open = mappings.length === 0;
  renderChips();
  refreshAccess();
  showUploadsIfAsked();
  loadGoogleFonts(); // cached list first; downloads a new one when it's a week old

  // Already allowed to read all fonts? Load them quietly in the background.
  if (await allFontsPermission() === 'granted') loadAllFonts({ quiet: true });

  const tabs = await googleTabs();
  $('#reload-tabs').title = tabs.length
    ? `Reload ${plural(tabs.length, 'open Google tab')}`
    : 'No Google Docs, Sheets or Slides tabs are open';
})();
