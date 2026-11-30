# GeezFonts

Use fonts installed on your computer, such as Geez fonts, in **Google Docs, Sheets and Slides**.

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

### Step A: add a placeholder font in Google

1. Open any Google Doc, Sheet or Slides file.
2. Open the **Font** menu and choose **More fonts**.
3. Search for a Google font you don't use for anything else, for example **Noto Sans Ethiopic**, **Abyssinica SIL** or any other font. Add it to your font list.

Ethiopic fonts make good placeholders because collaborators still see readable Ge'ez text.

### Step B: map it to your installed font

1. Click the GeezFonts toolbar icon to open the settings page.
2. In **Placeholder font in Google**, type the exact name of the Google font from Step A (for example `Noto Sans Ethiopic`).
3. In **Font on this computer**, type the *family name* of your installed font, exactly as your system lists it.
    - In Chrome, Edge, Brave or Opera you can click **List my installed fonts** and then pick from the suggestions as you type. Your browser asks for permission to read your fonts first.
    - The **Preview** column shows `Aa ሰላም 123` in that font. If the preview looks like a default font, the name is wrong or the font isn't installed.
4. Click **Save**.
5. **Reload** your Google tab.

You can add several mappings with **+ Add mapping**, turn one off with its **On** checkbox, or delete it with **✕**.

### Step C: use it

Select your text in Google Docs/Sheets/Slides and set the font to the placeholder. It now displays in your local font.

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
| Nothing changes | Reload the Google tab after saving. Check the mapping's **On** box is ticked. |
| Text shows the placeholder font instead of mine | The local font name is wrong or the font isn't installed. Check the **Preview** column, and use **List my installed fonts** to get the exact family name. |
| Works in Chrome but not Firefox | Open the settings page and click **Allow access** for docs.google.com. |
| "List my installed fonts" is missing | That button only exists in Chromium browsers. In Firefox, type the family name by hand. |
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
| `inject.js` | Runs in the page's **MAIN** world before Google's scripts. Wraps the `font` setter on `CanvasRenderingContext2D` and `OffscreenCanvasRenderingContext2D`, swapping the placeholder family for `"Local Font", "Placeholder"`. The getter still returns the original value, so Google's own font caching keeps working. It also adds a stylesheet that overrides DOM text (cell editor, formula bar, menus) whose inline style uses the placeholder. |
| `bridge.js` | Runs in the **isolated** world. Reads `mappings` from `storage.sync` and passes them to `inject.js` with a `geezfonts:update` DOM event and a `data-geezfonts-map` attribute on `<html>`. Sends updates live when settings change. |
| `options.html` / `options.js` | Settings page: edit mappings, preview fonts, list installed fonts (Local Font Access API), and request host access in Firefox. |
| `background.js` | Opens the settings page when you click the toolbar icon and on first install. |

Stored data format (`storage.sync`):

```json
{ "mappings": [ { "enabled": true, "from": "Noto Sans Ethiopic", "to": "Nyala" } ] }
```

### Privacy

GeezFonts collects no data and makes no network requests. It only needs the `storage` permission and access to `docs.google.com`.
