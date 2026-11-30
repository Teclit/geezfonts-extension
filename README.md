# GeezFonts

Use fonts installed on your computer, such as Geez fonts, in **Google Docs, Sheets and Slides**. You can also upload a `.ttf` or `.otf` font file without installing it.

Google's editors only offer fonts from Google Fonts. GeezFonts works around this: you pick a Google font you never use (the **placeholder**) and tell the extension which installed font to use in its place. Whenever Google draws text in the placeholder font, your browser draws it with your local font.

> **Only you see the local font.** Collaborators, downloads (PDF/DOCX/XLSX) and printing still use the placeholder font. Choose a placeholder that looks acceptable to other people.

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
3. On the settings page that opens, click **Allow access** so the extension can work on `docs.google.com`.

---

## 2. Set up a font mapping

### The quick way

1. Open the GeezFonts settings (toolbar icon ▸ **Settings**).
2. Under **Ge'ez fonts on this computer**, click one of the fonts it found. GeezFonts maps it to a free Ge'ez Google font (for example **Noto Sans Ethiopic**) right away.
3. In Google Docs, Sheets or Slides, open **Font ▸ More fonts**, add that placeholder font, and set your text to it. It now shows in your own font.

GeezFonts checks for well-known Ge'ez fonts (Nyala, Ebrima, Abyssinica SIL, Power Geez, Visual Geez, GF Zemen, and others) in every browser, Firefox included. In Chrome, Edge, Brave and Opera you can also click **Search all my fonts** to scan every installed font. Your browser asks for permission first.

### Doing it by hand

1. Click **+ Add mapping**.
2. **Placeholder font in Google**: pick or type the Google font you added via *Font ▸ More fonts*. Ge'ez Google fonts are listed first.
3. **Font on this computer**: start typing to search. **Ge'ez fonts are always listed first**, each one previewed in its own font. Searching for `geez`, `ethiopic` or `amharic` shows every Ge'ez font.
4. Check the badge under the row:
    - `✓ Installed · Ge'ez`: ready to use.
    - `⚠ Not found on this computer`: the name is misspelled or the font isn't installed.
    - `Placeholder used twice`: only the first mapping with that placeholder applies.

**Changes save automatically.** Open Google tabs update right away. If some text doesn't change, click **⟳ Reload Google tabs**.

### Uploading a font file (no installation needed)

If a font isn't installed on your computer, you can upload its file instead:

1. Click the GeezFonts icon ▸ **⤒ Upload font** (or open the settings and find **Uploaded fonts**).
2. Click **⤒ Upload font** and choose one or more `.ttf` or `.otf` files, or drag the files onto that section.
3. Click **Use** next to the uploaded font. GeezFonts maps it to a free Ge'ez placeholder font, as with the quick way above.

Uploaded fonts:

- are saved inside the browser, so they're still there after a restart. You don't need to install them in Windows/macOS/Linux,
- show up in the **Font on this computer** list with the label *Uploaded*,
- can be **renamed** (mappings that use the font are updated too) or **deleted** (with Undo).

GeezFonts checks each file before saving it. Files that aren't fonts, damaged fonts, web fonts (`.woff`/`.woff2`), font collections (`.ttc`), files over 15 MB and fonts already uploaded are rejected with a message explaining why.

> Uploaded fonts stay in this browser. Mappings sync to your other computers, but the font files don't, so upload them there too.

### Everyday use: the toolbar popup

Click the GeezFonts icon to:

- turn GeezFonts **on or off** with one switch (the icon shows `OFF` while it's off),
- turn individual mappings on or off,
- upload a font file, reload your open Google tabs, or open the settings.

Keyboard shortcut: **Alt+Shift+G** turns GeezFonts on or off. You can change it at `chrome://extensions/shortcuts`.

### More features on the settings page

- **Preview text and size**: type your own text (for example a line from your document) to compare fonts.
- **Undo**: removing a mapping can be undone from the message at the bottom.
- **Export / Import**: save your mappings to a `.json` file and load them on another browser or computer. Uploaded font files aren't included.

---

## 3. Example

| On | Placeholder font in Google | → | Font on this computer |
|----|----------------------------|---|-----------------------|
| ✔  | `Noto Sans Ethiopic`       | → | `Nyala`               |
| ✔  | `Abyssinica SIL`           | → | `Power Geez Unicode1` |

With this setup, any text set in *Noto Sans Ethiopic* is drawn with **Nyala** on your computer.

---

## 4. Tips and troubleshooting

| Problem | What to try |
| --- | --- |
| Nothing changes | Check GeezFonts is **On** (toolbar popup) and the mapping's switch is on. Click **⟳ Reload Google tabs**. |
| Text shows the placeholder font instead of mine | Look at the row's badge. `Not found on this computer` means the name is wrong or the font isn't installed. Pick the font from the search list to get the exact name. |
| Works in Chrome but not Firefox | Open the settings page and click **Allow access** for docs.google.com. |
| "Search all my fonts" is missing | That button only exists in Chromium browsers. Firefox still finds well-known Ge'ez fonts. For other fonts, type the family name by hand. |
| My Ge'ez font isn't in the "found" list | Click **Search all my fonts** (Chromium), or type its name in **Font on this computer**. The badge tells you if it's installed. |
| "Upload font" opens the settings page | That's on purpose. Browsers close the popup when a file dialog opens, so files are picked on the settings page. |
| My uploaded font is rejected | Use the `.ttf` or `.otf` file. `.woff`, `.woff2` and `.ttc` files can't be uploaded. If the message says the font is damaged, download it again. |
| Some text still looks wrong | Make sure the text really uses the placeholder font (check the Font menu), not a similar one. |

- Font names are not case-sensitive, but the spelling must match.
- If your local font is missing on another computer, text falls back to the placeholder font, so nothing breaks.
- Mappings are saved with browser sync, so they follow you to other computers signed into the same browser profile. The local font must also be installed on those computers.

---

## 5. How it works (for developers)

Google Docs and Sheets draw most text on a `<canvas>`. Before drawing, they set something like `ctx.font = "13px Noto Sans Ethiopic, sans-serif"`.

| File | Role |
| --- | --- |
| `manifest.json` | Manifest V3. Runs the content scripts on `https://docs.google.com/*`, in all frames, at `document_start`. |
| `inject.js` | Runs in the page's **MAIN** world before Google's scripts. Registers uploaded fonts with `new FontFace(name, bytes)` (binary data, so Google's `font-src` CSP doesn't block it). Wraps the `font` setter (all placeholders are matched in a single regex pass, and results are cached per font string) on `CanvasRenderingContext2D` and `OffscreenCanvasRenderingContext2D`, swapping the placeholder family for `"Local Font", "Placeholder"`. The getter still returns the original value, so Google's own font caching keeps working. It also adds a stylesheet that overrides DOM text (cell editor, formula bar, menus) whose inline style uses the placeholder. |
| `bridge.js` | Runs in the **isolated** world. Reads `mappings` and the global `enabled` switch from `storage.sync` and passes them to `inject.js` with a `geezfonts:update` DOM event and a `data-geezfonts-map` attribute on `<html>`. Sends the uploaded fonts that active mappings use (from `storage.local`) with a `geezfonts:fonts` event. Sends updates live when settings change; `inject.js` sends `geezfonts:ready` so nothing is missed. |
| `uploads.js` | Uploaded fonts: save, rename (and update mappings), delete/undo, and load them into the settings page and popup for previews. |
| `fontfile.js` | Checks an uploaded file (sfnt signature, table directory, required tables) and reads its name from the `name` table. |
| `options.html` / `options.js` / `options.css` | Settings page: autosaving mappings, status badges, preview, quick-add for detected Ge'ez fonts, import/export, and host access in Firefox. |
| `popup.html` / `popup.js` | Toolbar popup: master switch, per-mapping switches, upload font, reload Google tabs. |
| `picker.js` | Searchable, keyboard-accessible font picker that lists Ge'ez fonts first. |
| `fonts.js` | Font detection: probes well-known Ge'ez fonts with canvas text measurement (all browsers), lists every font with the Local Font Access API (Chromium), and checks whether a font contains Ethiopic letters. |
| `shared.js` / `ui.css` | Helpers and styles shared by the settings page and the popup. |
| `background.js` | Shows the `OFF` badge, handles the Alt+Shift+G shortcut, and opens the settings on first install. |

Stored data format (`storage.sync`):

```json
{ "enabled": true, "mappings": [ { "enabled": true, "from": "Noto Sans Ethiopic", "to": "Nyala" } ] }
```

Uploaded fonts (`storage.local`, with the `unlimitedStorage` permission because Chromium's default limit is 10 MB):

```json
{
  "uploads": [ { "id": "…", "name": "Abyssinica SIL", "fileName": "AbyssinicaSIL-Regular.ttf",
                 "format": "truetype", "size": 1234567, "hash": "sha-256…", "added": 1764460800000 } ],
  "upload:<id>": "<the font file, base64>"
}
```

### Privacy

GeezFonts collects no data and makes no network requests. It only needs the `storage` and `unlimitedStorage` permissions and access to `docs.google.com`. Uploaded fonts never leave your browser.
