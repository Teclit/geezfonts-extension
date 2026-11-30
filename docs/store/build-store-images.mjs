// Builds the Chrome Web Store images from the logo and the README screenshots:
//   screenshot-1..5.png   1280x800   (store: up to 5, at least 1)
//   promo-small.png        440x280   (small promo tile)
//   promo-marquee.png     1400x560   (marquee promo tile)
// All are 24-bit PNG without alpha, as the store requires.
//
// Run it from a folder OUTSIDE the extension (same setup as docs/build-pdf.mjs):
//   mkdir %TEMP%\geezfonts-pdf && cd %TEMP%\geezfonts-pdf
//   npm install playwright-core
//   node C:\path\to\geezfonts-extension\docs\store\build-store-images.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(path.join(process.cwd(), 'noop.js'));
const { chromium } = require('playwright-core');

const OUT = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(OUT, '..', '..');
const img = (p) => pathToFileURL(path.join(ROOT, p)).href;
const LOGO = img('icons/edge-logo-300.png');

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; }
  body { font-family: "Segoe UI", system-ui, "Ebrima", "Nyala", sans-serif; color: #fff;
         background: linear-gradient(135deg, #0f7b6c 0%, #0b5f54 100%); }
  .geez { font-family: "Ebrima", "Nyala", "Geez Unicode", sans-serif; }
  .card { background: #fff; border-radius: 18px; box-shadow: 0 18px 50px rgba(0,0,0,.35); overflow: hidden; }
  .card img { display: block; width: 100%; }
  img.logo { background: #fff; border: 4px solid #fff; box-shadow: 0 6px 18px rgba(0,0,0,.25); }
`;

/** One 1280x800 store screenshot: headline on top, framed screenshot(s) below. */
function screenshot({ title, sub, body }) {
  return `<style>${BASE_CSS}
    body { padding: 54px 70px 0; display: flex; flex-direction: column; }
    .head { display: flex; align-items: center; gap: 22px; margin-bottom: 34px; }
    .head img { width: 64px; height: 64px; border-radius: 15px; }
    h1 { font-size: 40px; font-weight: 700; line-height: 1.15; }
    p.sub { font-size: 22px; opacity: .88; margin-top: 6px; }
    .stage { flex: 1; display: flex; justify-content: center; align-items: flex-start; gap: 30px; }
  </style>
  <div class="head"><img class="logo" src="${LOGO}"><div><h1>${title}</h1><p class="sub">${sub}</p></div></div>
  <div class="stage">${body}</div>`;
}

const crop = (src, { w, h, top = 0, scale = 1 }) => `
  <div class="card" style="width:${w}px;height:${h}px">
    <img src="${img(src)}" style="width:${w * scale}px;margin-top:${-top}px">
  </div>`;

const pages = {
  'screenshot-1.png': [1280, 800, screenshot({
    title: 'Your Ge\'ez fonts in Google Docs, Sheets and Slides',
    sub: 'Choose a Google font as a stand-in. On your computer, it shows in your own font.',
    body: crop('docs/images/settings.png', { w: 1060, h: 552, top: 512 * (1060 / 1410) }),
  })],
  'screenshot-2.png': [1280, 800, screenshot({
    title: 'Upload .ttf and .otf fonts, no installation needed',
    sub: 'Named from the file, checked for Ge\'ez letters, mapped to a Google font right away.',
    body: `<div style="display:flex;flex-direction:column;gap:26px;width:1060px">
      <div class="card"><img src="${img('docs/images/upload.png')}"></div>
      <div class="card"><img src="${img('docs/images/name-clash.png')}"></div></div>`,
  })],
  'screenshot-3.png': [1280, 800, screenshot({
    title: 'Every Google font as a placeholder, with search',
    sub: 'Ge\'ez fonts first, each shown in its own letters. The list updates itself.',
    body: crop('docs/images/placeholder-dropdown.png', { w: 1000, h: 520, top: 58 * (1000 / 1245) }),
  })],
  'screenshot-4.png': [1280, 800, screenshot({
    title: 'On or off with one click',
    sub: 'From the toolbar, or with Alt+Shift+G.',
    body: `<div class="card" style="width:640px"><img src="${img('docs/images/popup.png')}"></div>
      <ul style="font-size:25px;line-height:1.9;padding-left:30px;margin-top:20px;max-width:440px">
        <li>Turn single fonts on or off</li><li>Upload a font</li><li>Reload Google tabs</li>
        <li>Works in Chrome, Edge, Brave, Opera and Firefox</li></ul>`,
  })],
  'screenshot-5.png': [1280, 800, `<style>${BASE_CSS}
      body { padding: 0 70px; display: flex; flex-direction: column; justify-content: center; }
      h1 { font-size: 44px; text-align: center; }
      p.sub { font-size: 22px; opacity: .88; text-align: center; margin: 10px 0 50px; }
      .steps { display: flex; gap: 30px; }
      .step { flex: 1; background: #fff; color: #1f2328; border-radius: 18px; padding: 30px 28px; box-shadow: 0 18px 50px rgba(0,0,0,.3); }
      .n { width: 54px; height: 54px; border-radius: 50%; background: #0f7b6c; color: #fff; font-size: 28px; font-weight: 700; display: grid; place-items: center; }
      .step h2 { font-size: 27px; margin: 20px 0 10px; }
      .step p { font-size: 20px; line-height: 1.45; color: #59636e; }
      .sample { font-size: 38px; margin-top: 22px; color: #1f2328; }
      .tag { display: inline-block; margin-top: 18px; font-size: 18px; padding: 6px 14px; border-radius: 999px; background: #e3f4f1; color: #0f7b6c; font-weight: 600; }
    </style>
    <h1>How it works</h1><p class="sub">Only you see your font. Collaborators see the Google font, so nothing breaks.</p>
    <div class="steps">
      <div class="step"><div class="n">1</div><h2>Add your font</h2><p>Pick a Ge'ez font installed on your computer, or upload a .ttf / .otf file.</p><div class="sample geez">ሰላም ብጾት</div></div>
      <div class="step"><div class="n">2</div><h2>It gets a Google font</h2><p>GeezFonts maps it to a free Ge'ez Google font, the placeholder.</p><div class="tag">Menbere → your font</div></div>
      <div class="step"><div class="n">3</div><h2>Write in Google</h2><p>Set your text to the placeholder in Docs, Sheets or Slides. You see your own font.</p><div class="tag">✓ Docs · Sheets · Slides</div></div>
    </div>`],
  'promo-small.png': [440, 280, `<style>${BASE_CSS}
      body { display: flex; align-items: center; gap: 22px; padding: 0 26px; }
      img { width: 142px; height: 142px; border-radius: 30px; flex: none; }
      h1 { font-size: 36px; font-weight: 700; line-height: 1.1; }
      p { font-size: 15.5px; line-height: 1.35; margin-top: 10px; opacity: .95; }
      .geez { font-size: 22px; margin-top: 12px; }
    </style>
    <img class="logo" src="${LOGO}"><div><h1>GeezFonts</h1><p>Your Ge'ez fonts in Docs, Sheets &amp; Slides</p><div class="geez">ሰላም ብጾት</div></div>`],
  'promo-marquee.png': [1400, 560, `<style>${BASE_CSS}
      body { display: flex; align-items: center; padding: 0 80px; gap: 60px; }
      .text { flex: none; width: 560px; }
      .brand { display: flex; align-items: center; gap: 26px; }
      .brand img { width: 120px; height: 120px; border-radius: 26px; }
      h1 { font-size: 62px; font-weight: 700; }
      p { font-size: 27px; line-height: 1.4; margin-top: 26px; opacity: .95; }
      .geez { font-size: 40px; margin-top: 24px; }
      .shot { flex: 1; transform: rotate(-2deg); }
    </style>
    <div class="text"><div class="brand"><img class="logo" src="${LOGO}"><h1>GeezFonts</h1></div>
      <p>Your Ge'ez fonts in Google Docs, Sheets and Slides, installed on your computer or uploaded.</p>
      <div class="geez">ሰላም ብጾት</div></div>
    <div class="shot">${crop('docs/images/placeholder-dropdown.png', { w: 640, h: 380, top: 58 * (640 / 1245) })}</div>`],
};

let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel }); break; } catch (_) { /* try the next one */ }
}
if (!browser) throw new Error('Install Microsoft Edge or Google Chrome to build the images.');
try {
  for (const [file, [width, height, html]] of Object.entries(pages)) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    // A file:// page, so the local images load.
    await page.goto(pathToFileURL(path.join(ROOT, 'manifest.json')).href);
    await page.setContent(`<!doctype html><meta charset="utf-8"><body>${html}</body>`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(OUT, file), type: 'png', omitBackground: false });
    await page.close();
    console.log(`Wrote ${file} (${width}x${height})`);
  }
} finally {
  await browser.close();
}
