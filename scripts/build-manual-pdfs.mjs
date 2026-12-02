// Builds docs/pdf/*.pdf from the two manuals. Needs pandoc and playwright (Chromium).
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const docs = resolve(dirname(fileURLToPath(import.meta.url)), "../docs");
mkdirSync(`${docs}/pdf`, { recursive: true });
const books = [
  ["USER-MANUAL", "Anvinia User Manual", "How to use every part of Anvinia, step by step"],
  ["SETUP-MANUAL", "Anvinia Setup Manual", "From nothing to a working Anvinia, step by step"],
];
const browser = await chromium.launch();
for (const [file, title, sub] of books) {
  const body = execFileSync("pandoc", ["-f", "gfm", "-t", "html5", `${docs}/${file}.md`], { encoding: "utf8", maxBuffer: 1 << 26 })
    .replace(/<h1[^>]*>.*?<\/h1>/s, ""); // the cover supplies the title
  const css = readFileSync(`${docs}/manual.css`, "utf8");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>
<div class="cover"><h1>${title}</h1><p class="sub">${sub}</p></div>${body}</body></html>`;
  const tmp = `${docs}/.${file}.html`; // same folder so images resolve
  writeFileSync(tmp, html);
  const page = await browser.newPage();
  await page.goto(`file://${tmp}`, { waitUntil: "load" });
  await page.pdf({
    path: `${docs}/pdf/${file}.pdf`, format: "A4", printBackground: true, displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="width:100%;font:8px Helvetica,Arial;color:#777;padding:0 17mm;display:flex;justify-content:space-between"><span>${title}</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`,
  });
  await page.close();
  execFileSync("rm", [tmp]);
  console.log("wrote", `docs/pdf/${file}.pdf`);
}
await browser.close();
