// Writes the lists of examples in the two READMEs from the catalog: node build/tools/list.js
// The names already there are kept, for some are shorter than the titles; a new example gets its title, and so does one in the wrong language.
import { readFileSync, writeFileSync } from "node:fs";
import "../src/languages.ts";
import { entries, GROUPS, stars } from "./catalog.ts";

const ROW = /^\| (.*?) \| (?:★[★☆]* \| )*\[([\w-]+)\.glyph\]\(examples\/[\w-]+\.glyph\) \|.*\n/gm;
for (const [file, lang, head] of [["README.ja.md", "ja", "| 回路 | 難しさ | テキスト | 図 |"], ["README.md", "en", "| Circuit | Difficulty | Text | Picture |"]] as const) {
  const text = readFileSync(file, "utf8"), named = new Map([...text.matchAll(ROW)].filter((m) => lang === "ja" || !/[ぁ-んァ-ヶ一-龠]/.test(m[1]!)).map((m) => [m[2]!, m[1]!]));
  const from = text.search(lang === "ja" ? /^## 例$/m : /^## Examples$/m), start = text.slice(from).search(/^(\||### )/m) + from, last = [...text.matchAll(ROW)].at(-1)!, end = last.index + last[0].length;
  const tables = GROUPS.map((g) => `### ${g.title[lang]}\n\n${head}\n|---|---|---|---|\n${[...entries().values()].filter((e) => e.group === g.id).map((e) => `| ${named.get(e.name) ?? e.titles[lang]} | ${stars(e.level)} | [${e.name}.glyph](examples/${e.name}.glyph) | [SVG](examples/${e.name}${lang === "en" ? ".en" : ""}.svg) |\n`).join("")}`);
  writeFileSync(file, text.slice(0, start) + tables.join("\n") + text.slice(end));
}
