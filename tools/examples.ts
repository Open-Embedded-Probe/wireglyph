// Makes the pages and pictures of every example, or of those named: npm run examples [NAME ...]
// A few workers share them out, for starting node anew for each picture took longer than drawing it.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { draw } from "../src/index.ts";
import { page } from "../src/page.ts";
import { still } from "../src/still.ts";
import { entries } from "./catalog.ts";
import { about } from "./gallery.ts";
import { around } from "./leaf.ts";

// under the title of a page: how hard it is and its tags, in English for all languages but Japanese
const ABOUT = "<style>.about{display:flex;flex-wrap:wrap;gap:2px 12px;margin:0 0 8px;font-size:13px}.about a{color:var(--wire);text-decoration:none}.about a:hover{text-decoration:underline}.about .stars{color:var(--ink)}html[lang=ja] .about .en,html:not([lang=ja]) .about .ja{display:none}@media print{.about{display:none}}</style>";

const make = (name: string): string[] => {
  const file = `examples/${name}`, text = readFileSync(`${file}.glyph`, "utf8"), one = /^@(drive|show)/m.test(text) ? still : draw;
  const told = new Set<string>();
  const put = (to: string, { svg, diagnostics }: ReturnType<typeof draw>) => {
    for (const d of diagnostics) told.add(`${file}.glyph${d.line ? ":" + d.line : ""}: ${d.severity}: ${d.message}`);
    if (svg !== null) writeFileSync(`${file}${to}`, svg);
  };
  const made = page(text, { source: true, index: `index.html#${name}` }), entry = entries().get(name);
  put(".html", { ...made, svg: entry && made.svg ? made.svg.replace("</h1>\n", () => `</h1>\n${ABOUT}${about(entry)}\n`).replace("\n</main>", () => `\n${around(name)}\n</main>`) : made.svg });
  put(".svg", draw(text));
  put(".print.svg", one(text, { theme: "print" }));
  if (/^@text en/m.test(text)) put(".en.svg", one(text, { lang: "en" }));
  return [...told];
};

if (isMainThread) {
  const named = process.argv.slice(2), names = named.length ? named : readdirSync("examples").filter((f) => f.endsWith(".glyph")).map((f) => f.slice(0, -6)).sort();
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), names.length) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url)), next = () => { const name = names.shift(); if (name) worker.postMessage(name); else void worker.terminate().then(() => done()); };
    worker.on("message", (told: string[]) => { for (const line of told) console.error(line); if (told.length) process.exitCode = 1; next(); }).on("error", fail);
    next();
  })));
} else parentPort!.on("message", (name: string) => parentPort!.postMessage(make(name)));
