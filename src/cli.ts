#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { draw, type RenderOptions } from "./index.ts";
import { page } from "./page.ts";
import { still } from "./still.ts";
import { THEMES } from "./theme.ts";
import { langOf, LANGS } from "./words.ts";

const USAGE = `usage: wireglyph FILE.glyph [-o FILE.svg|FILE.html] [--theme auto|light|dark|print] [--symbols iec|ansi] [--lang ${LANGS.join("|")}] [--still] [--source] [--index URL]\n  --still: one picture of a circuit that moves, with its waves\n  --source: a page that shows the text it is made from too\n  --index: a page with a link back to the list of pages that is there`;
const pick = <T extends string>(name: string, value: string | undefined, of: readonly T[]): T | undefined => {
  if (value === undefined || of.includes(value as T)) return value as T | undefined;
  throw new Error(`--${name} is one of ${of.join(", ")}`);
};
try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { output: { type: "string", short: "o" }, theme: { type: "string" }, symbols: { type: "string" }, still: { type: "boolean" }, source: { type: "boolean" }, index: { type: "string" }, lang: { type: "string" } } });
  const [file, ...more] = positionals;
  if (!file || more.length) throw new Error(USAGE);
  const theme = pick("theme", values.theme, THEMES), lang = values.lang === undefined ? undefined : langOf(values.lang) ?? pick("lang", values.lang, LANGS), symbols = pick("symbols", values.symbols, ["ansi", "iec"] as const);
  const html = values.output?.endsWith(".html");
  if (html && values.still) throw new Error("--still makes an SVG, not a page");
  if (values.source && !html) throw new Error("--source is for a page: -o FILE.html");
  if (values.index !== undefined && !html) throw new Error("--index is for a page: -o FILE.html");
  const options: RenderOptions = { ...(theme && { theme }), ...(symbols && { symbols }), ...(lang && { lang }), ...(values.source && { source: true as const }), ...(values.index && { index: values.index }) };
  const { svg, diagnostics } = (html ? page : values.still ? still : draw)(readFileSync(file, "utf8"), options);
  for (const d of diagnostics) console.error(`${file}${d.line ? ":" + d.line : ""}: ${d.severity}: ${d.message}`);
  if (svg === null) process.exitCode = 1;
  else if (values.output) writeFileSync(values.output, svg);
  else process.stdout.write(svg);
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 2;
}
