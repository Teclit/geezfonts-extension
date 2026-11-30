// Builds README.pdf from README.md (same text, same screenshots).
//
// Run it from a folder OUTSIDE the extension, so node_modules never ends up in
// the unpacked extension:
//
//   mkdir %TEMP%\geezfonts-pdf
//   cd %TEMP%\geezfonts-pdf
//   npm install marked playwright-core
//   node C:\path\to\geezfonts-extension\docs\build-pdf.mjs
//
// It prints with Microsoft Edge or Google Chrome, whichever is installed.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(path.join(process.cwd(), 'noop.js')); // modules from the current folder
const { marked } = require('marked');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

// GitHub-style heading ids, so the table of contents links work in the PDF too.
const slug = (text) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
marked.use({
  renderer: {
    heading({ tokens, depth }) {
      const html = this.parser.parseInline(tokens);
      return `<h${depth} id="${slug(html)}">${html}</h${depth}>\n`;
    },
  },
});

const body = marked.parse(readFileSync(path.join(ROOT, 'README.md'), 'utf8'));
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<base href="${pathToFileURL(ROOT)}/">
<title>GeezFonts ${version}: how to use</title>
<style>
  @page { size: A4; margin: 18mm 16mm 20mm; }
  body { font: 10.5pt/1.55 "Segoe UI", system-ui, -apple-system, "Ebrima", "Nyala", "Geez Unicode", sans-serif; color: #1f2328; }
  h1 { font-size: 26pt; margin: 0 0 6pt; color: #0f7b6c; }
  h2 { font-size: 16pt; margin: 0 0 10pt; padding-bottom: 4pt; border-bottom: 1.5pt solid #0f7b6c; color: #0f7b6c; break-after: avoid; }
  h2 { margin-top: 22pt; }
  p:has(+ pre), p:has(+ p > img), p:has(+ table) { break-after: avoid; }
  h3 { font-size: 12.5pt; margin: 16pt 0 6pt; break-after: avoid; }
  h4 { font-size: 11pt; margin: 12pt 0 4pt; break-after: avoid; }
  p, li { orphans: 3; widows: 3; }
  hr { display: none; }
  a { color: #0f7b6c; text-decoration: none; }
  code { font: 9pt ui-monospace, Consolas, monospace; background: #f3f5f7; padding: 1pt 3pt; border-radius: 3pt; }
  pre { background: #f6f8fa; border: 0.5pt solid #d1d9e0; border-radius: 4pt; padding: 8pt 10pt; white-space: pre-wrap; break-inside: avoid; }
  pre code { background: none; padding: 0; font-size: 8pt; }
  blockquote { margin: 10pt 0; padding: 6pt 12pt; border-left: 3pt solid #0f7b6c; background: #e3f4f1; border-radius: 0 4pt 4pt 0; }
  blockquote p { margin: 0; }
  table { border-collapse: collapse; width: 100%; margin: 8pt 0 12pt; font-size: 9.5pt; }
  tr { break-inside: avoid; }
  th, td { border: 0.5pt solid #d1d9e0; padding: 4pt 7pt; text-align: left; vertical-align: top; }
  th { background: #f6f8fa; }
  img { display: block; max-width: 100%; max-height: 120mm; margin: 8pt auto 12pt; border: 0.5pt solid #d1d9e0; border-radius: 6pt; break-inside: avoid; }
  img[alt="The toolbar popup"] { max-width: 70mm; }
  img[alt="The placeholder list with its search box"] { max-height: 80mm; }
  img[alt="The GeezFonts settings page"] { max-height: 175mm; }
</style></head><body>${body}</body></html>`;

// Print with an installed browser: Edge first (always on Windows), then Chrome.
let browser;
for (const channel of ['msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel }); break; } catch (_) { /* try the next one */ }
}
if (!browser) throw new Error('Install Microsoft Edge or Google Chrome to build the PDF.');

const tmp = path.join(ROOT, 'docs', '.readme-print.html');
writeFileSync(tmp, html);
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
  await page.pdf({
    path: path.join(ROOT, 'README.pdf'),
    format: 'A4',
    printBackground: true,
    tagged: true, // accessible PDF; also needed for the bookmarks
    outline: true, // PDF bookmarks from the headings
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="font: 8px 'Segoe UI', sans-serif; color: #6e7781; width: 100%; padding: 0 16mm; display: flex; justify-content: space-between;">
      <span>GeezFonts ${version}: how to use</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: '18mm', bottom: '20mm', left: '16mm', right: '16mm' },
  });
} finally {
  rmSync(tmp, { force: true });
  await browser.close();
}
console.log(`Wrote ${path.join(ROOT, 'README.pdf')}`);
