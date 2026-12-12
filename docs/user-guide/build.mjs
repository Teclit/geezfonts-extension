// Builds docs/GeezFonts-User-Guide.pdf from docs/user-guide/user-guide.html.
//
// Run it from a folder OUTSIDE the extension, so node_modules never ends up in
// the unpacked extension:
//
//   mkdir %TEMP%\geezfonts-pdf
//   cd %TEMP%\geezfonts-pdf
//   npm install playwright-core
//   node C:\path\to\geezfonts-extension\docs\user-guide\build.mjs
//
// It prints with Microsoft Edge or Google Chrome, whichever is installed.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(path.join(process.cwd(), 'noop.js')); // modules from the current folder
const { chromium } = require('playwright-core');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..', 'GeezFonts-User-Guide.pdf');

let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel }); break; } catch (_) { /* try the next one */ }
}
if (!browser) throw new Error('Install Microsoft Edge or Google Chrome to build the PDF.');

const page = await browser.newPage();
await page.goto(pathToFileURL(path.join(HERE, 'user-guide.html')).href, { waitUntil: 'networkidle' });
await page.pdf({
  path: OUT,
  format: 'A4',
  printBackground: true,
  preferCSSPageSize: true,
});
await browser.close();
console.log('Wrote ' + OUT);
