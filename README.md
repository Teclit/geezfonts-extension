# GeezFonts

Use your own Ge'ez fonts in **Google Docs, Sheets and Slides**: fonts installed on your computer, or `.ttf` / `.otf` font files you upload to the extension without installing them.

Google's editors only offer fonts from Google Fonts. GeezFonts works around this: you choose a Google font as a stand-in (the **placeholder**) and tell GeezFonts which of your fonts to show in its place. Whenever Google draws text in the placeholder font, your browser draws it with your font.

> **Only you see your font.** Collaborators, downloads (PDF/DOCX/XLSX) and printing still use the placeholder font. That's why GeezFonts prefers Ge'ez Google fonts as placeholders: everyone else still sees readable Ge'ez text.

**Contents:** [1. Install](#1-install) · [2. How to use](#2-how-to-use) · [3. Example](#3-example) · [4. Troubleshooting](#4-tips-and-troubleshooting) · [5. How it works](#5-how-it-works-for-developers)

---

## 1. Install

### Chrome, Edge, Brave, Opera (Chromium)

1. Download or clone this folder to your computer.
2. Open the extensions page:
    - Chrome / Brave / Opera: `chrome://extensions`
    - Edge: `edge://extensions`
3. Turn on **Developer mode** (top-right, or bottom-left in Edge).
4. Click **Load unpacked** and select the `geezfonts-extension` folder (the one that contains `manifest.json`).
5. The GeezFonts settings page opens automatically. Pin the icon to the toolbar if you like.

### Firefox (version 140 or newer)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `manifest.json` in this folder.
    (Temporary add-ons are removed when Firefox restarts. For permanent use, the add-on has to be signed through addons.mozilla.org.)
3. On the settings page that opens, click **Allow access**. GeezFonts needs `docs.google.com` (to show your fonts there) and `fonts.google.com` (for the list of Google fonts).

### Updating

After you download a new version, open the extensions page and click the **reload** button (↻) on GeezFonts. Your mappings and uploaded fonts are kept.

---

## 2. How to use

You need two things: **your Ge'ez font** and **a Google placeholder font** for it. GeezFonts picks the placeholder for you, so in most cases it takes three steps.

### Step 1: Open the settings

Click the GeezFonts icon in the toolbar, then **⚙ Settings**.

![The GeezFonts settings page](docs/images/settings.png)

### Step 2: Add your Ge'ez font

Choose **A** if the font is installed on your computer, or **B** if you have it as a file.

#### A. A font installed on your computer

Under **Ge'ez fonts on this computer**, click the font. GeezFonts maps it to a free Ge'ez Google font right away.

- GeezFonts looks for well-known Ge'ez fonts (Nyala, Ebrima, Power Geez, Visual Geez, GF Zemen and others) in every browser.
- In Chrome, Edge, Brave and Opera, click **Search all my fonts** to look through every installed font. Your browser asks for permission first.

#### B. A font file (.ttf or .otf), without installing it

1. Click **⤒ Upload font** (in the settings, or in the toolbar popup).
2. Choose one or more `.ttf` or `.otf` files. Hold **Ctrl** (or **Shift**) to select several, or drag the files onto the **Uploaded fonts** section.
3. GeezFonts checks each file, names it after the name stored inside the file, and **maps it to a free Ge'ez Google font** right away. The green message tells you which Google font it chose.

![An uploaded font, mapped to a Google font](docs/images/upload.png)

There's no limit on how many fonts you upload. They stay in the browser after a restart; you don't install anything in Windows, macOS or Linux.

**If two fonts have the same name**, GeezFonts asks you for a different name, or you can skip that file:

![Choosing another name for a font](docs/images/name-clash.png)

GeezFonts refuses a file, and says why, if it:

- isn't a font, or is damaged,
- **has no Ge'ez letters** (for example Arial),
- is a web font (`.woff`, `.woff2`) or a font collection (`.ttc`): use the `.ttf` or `.otf` version,
- is larger than 15 MB, or was already uploaded.

To change an uploaded font later, use the buttons next to it: **Use** (map it again), **Rename** (its mappings are updated too) or **Delete** (you can undo this from the message at the bottom).

### Step 3: Use it in Google Docs, Sheets or Slides

1. Open your document. Open tabs update automatically; if some text doesn't change, click **⟳ Reload Google tabs**.
2. Open the **Font** menu ▸ **More fonts**, search for the placeholder font GeezFonts chose (for example *Menbere*) and add it.
3. Select your text and set it to that placeholder font. On your computer, it now shows in your own font.

### Checking a mapping

Each row in **Font mappings** connects a **Placeholder font in Google** (left) to **your font** (right). The label under the row tells you if it works:

| Label | Meaning |
| --- | --- |
| `✓ Installed · Ge'ez` | Ready: your font is installed on this computer. |
| `✓ Uploaded · Ge'ez` | Ready: your font is an uploaded file. |
| `⚠ Not found on this computer` | The name on the right is misspelled, or the font isn't installed. Pick it from the list. |
| `⚠ Not a Google font` | The name on the left isn't a Google font, so Google can't use it. Pick one from the list. |
| `⚠ … is your own font. Put it on the right` | You typed your own font on the left. Your font goes on the right; the left needs a Google font. |
| `Placeholder used twice` | Two rows use the same placeholder. Only the first one applies. |

**Changes save automatically.**

### Choosing fonts by hand

Click **+ Add mapping**, then:

- **Left, Placeholder font in Google**: the list shows every Google font. The **Ge'ez fonts** come first, each labelled *Google font* and showing ሰላም in that font. Type in the **search box** at the top to find one.
- **Right, Font on this computer**: your installed fonts (*On this computer*) and uploaded fonts (*Uploaded*), Ge'ez fonts first. Searching `geez`, `tigrinya` or `amharic` shows all Ge'ez fonts.

![The placeholder list with its search box](docs/images/placeholder-dropdown.png)

The list of Google fonts is downloaded from Google Fonts, so new Google fonts appear without updating GeezFonts. It's saved and refreshed once a week, or when you click **Refresh list**. When you're offline, the last saved list is shown.

GeezFonts picks placeholders by itself from **Menbere** and **Hibur Mono**. When both are in use, choose another Google font in the row: every Google font works as a placeholder.

### Everyday use: the toolbar popup

![The toolbar popup](docs/images/popup.png)

Click the GeezFonts icon to:

- turn GeezFonts **on or off** with one switch (the icon shows `OFF` while it's off),
- turn single mappings on or off,
- **⤒ Upload font**: opens the upload section of the settings,
- reload your open Google tabs, or open the settings.

Keyboard shortcut: **Alt+Shift+G** turns GeezFonts on or off. You can change it at `chrome://extensions/shortcuts`.

### More on the settings page

- **Preview text and size**: type your own text (for example a line from your document) to compare fonts.
- **Undo**: removing a mapping or an uploaded font can be undone from the message at the bottom.
- **Export / Import**: save your mappings to a `.json` file and load them in another browser or on another computer. Uploaded font files aren't included: upload them there too.

---

## 3. Example

| On | Placeholder font in Google | → | Your font |
|----|----------------------------|---|-----------|
| ✔  | `Menbere`                  | → | `Nyala` (installed) |
| ✔  | `Hibur Mono`               | → | `Power Geez Unicode1` (uploaded file) |

With this setup, any text set in *Menbere* is drawn with **Nyala** on your computer, and text in *Hibur Mono* with **Power Geez Unicode1**. Your collaborators see Menbere and Hibur Mono.

---

## 4. Tips and troubleshooting

| Problem | What to try |
| --- | --- |
| Nothing changes | Check GeezFonts is **On** (toolbar popup) and the mapping's switch is on. Click **⟳ Reload Google tabs**. |
| Text shows the placeholder font instead of mine | Look at the row's label. `Not found on this computer` means the name is wrong or the font isn't installed. Pick the font from the list to get the exact name. |
| I can't find the placeholder in Google's *More fonts* | Check the spelling in the row. Google's editors sometimes add new Google Fonts later than fonts.google.com; if it's missing, pick another placeholder in that row. |
| Works in Chrome but not Firefox | Open the settings page and click **Allow access**. |
| "Search all my fonts" is missing | That button only exists in Chromium browsers. Firefox still finds well-known Ge'ez fonts. For other fonts, type the name, or upload the font file. |
| My uploaded font is refused | Use the `.ttf` or `.otf` file (not `.woff`, `.woff2` or `.ttc`). Fonts without Ge'ez letters are refused. If the message says the file is damaged, download it again. |
| "Upload font" in the popup opens the settings page | That's on purpose. Browsers close the popup when a file dialog opens, so files are picked on the settings page. |
| "Couldn't load the list of Google fonts" | You're offline, or (Firefox) access to fonts.google.com wasn't allowed: click **Allow access**. You can still type a Google font's name. |
| Some text still looks wrong | Make sure the text really uses the placeholder font (check the Font menu), not a similar one. |

- Font names are not case-sensitive, but the spelling must match.
- Mappings sync to other computers signed in to the same browser profile. Installed fonts must also be installed there, and uploaded fonts uploaded there. If a font is missing, text simply shows in the placeholder font, so nothing breaks.

---

## 5. How it works (for developers)

Google Docs and Sheets draw most text on a `<canvas>`. Before drawing, they set something like `ctx.font = "13px Menbere, sans-serif"`. GeezFonts rewrites that to use your font.

| File | Role |
| --- | --- |
| `manifest.json` | Manifest V3. Runs the content scripts on `https://docs.google.com/*`, in all frames, at `document_start`. |
| `inject.js` | Runs in the page's **MAIN** world before Google's scripts. Wraps the `font` setter on `CanvasRenderingContext2D` and `OffscreenCanvasRenderingContext2D` (all placeholders in a single regex pass, cached per font string), swapping the placeholder family for `"Your Font", "Placeholder"`. The getter still returns the original value, so Google's own font caching keeps working. Adds a stylesheet that overrides DOM text (cell editor, formula bar, menus) using the placeholder. Registers uploaded fonts with `new FontFace(name, bytes)` (binary data, so Google's `font-src` CSP doesn't block it). |
| `bridge.js` | Runs in the **isolated** world. Reads `mappings` and the `enabled` switch from `storage.sync` and passes them to `inject.js` with a `geezfonts:update` DOM event and a `data-geezfonts-map` attribute on `<html>`. Sends the uploaded fonts that active mappings use with a `geezfonts:fonts` event; it can't open the extension's IndexedDB, so it asks `background.js` for the font data. `inject.js` sends `geezfonts:ready` so nothing is missed. |
| `background.js` | `OFF` badge, Alt+Shift+G shortcut, opens the settings on first install, serves uploaded font data to `bridge.js`, and moves fonts saved by version 2.1 into IndexedDB. |
| `options.html` / `options.js` / `options.css` | Settings page: autosaving mappings, status labels, preview, quick-add, uploads (with the rename prompt), Google font list, import/export, host access in Firefox. |
| `popup.html` / `popup.js` | Toolbar popup: on/off switch, per-mapping switches, upload, reload Google tabs. |
| `picker.js` | Keyboard-accessible font picker with a search box; Ge'ez fonts first, live counts. |
| `googlefonts.js` | Downloads the list of Google Fonts from `fonts.google.com/metadata/fonts` (the key-free list fonts.google.com itself uses; the official Developer API needs an API key, which can't be kept secret in an extension), caches it for a week, and loads ሰላም previews from Google's CSS API. |
| `uploads.js` | Uploaded fonts: check, save, rename (and update mappings), delete/undo, and load them into the settings page and popup for previews. |
| `fontdb.js` | IndexedDB storage for the font files. Works as a classic script (background) and as a module import (pages). |
| `fontfile.js` | Checks an uploaded file (sfnt signature, table directory, required tables, Ge'ez letters in the `cmap`) and reads its name from the `name` table. |
| `fonts.js` | Installed-font detection: probes well-known Ge'ez fonts with canvas text measurement (all browsers), lists every font with the Local Font Access API (Chromium). |
| `shared.js` / `ui.css` | Helpers and styles shared by the settings page and the popup. |

Stored data:

```jsonc
// storage.sync
{ "enabled": true, "mappings": [ { "enabled": true, "from": "Menbere", "to": "Nyala" } ] }

// storage.local
{
  "uploads": [ { "id": "…", "name": "Power Geez Unicode1", "fileName": "PowerGeezUnicode1.ttf",
                 "format": "truetype", "size": 1234567, "hash": "sha-256…", "added": 1764460800000 } ],
  "googleFonts": { "version": 2, "fetched": 1764460800000, "families": [ ["Menbere", 1, 358] ] }
}
```

The font files themselves are in IndexedDB (database `geezfonts`, store `fonts`, key = upload id, value = the file as an `ArrayBuffer`). The small `uploads` list stays in `storage.local` so content scripts get change events. `googleFonts.families` entries are `[name, flags, popularity rank]`: flag 1 = made for the Ge'ez script.

`README.pdf` is generated from this file (see `docs/build-pdf.mjs`).

### Privacy

GeezFonts collects no data. Its only network requests come from the settings page: the list of Google fonts from `fonts.google.com` (at most once a week, without cookies) and small ሰላም previews from `fonts.googleapis.com`. It needs the `storage` and `unlimitedStorage` permissions and access to `docs.google.com` and `fonts.google.com`. Uploaded fonts never leave your browser.
