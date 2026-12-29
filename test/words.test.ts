import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { draw } from "../src/index.ts";
import { layout } from "../src/layout.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";
import { still } from "../src/still.ts";
import { LANGS, WORDS } from "../src/words.ts";
import { clash } from "./clash.ts";

const translated = readdirSync("examples").filter((f) => f.endsWith(".glyph")).map((f) => ({ f, text: readFileSync(`examples/${f}`, "utf8") })).filter(({ text }) => text.includes("@text en"));
const T = 'title 元の題\npower VDD 3.3\nR1 VDD A 1k "抵抗"\nSW1 A GND "釦"\npin U.X A input "入力"\n@drive\ntime 9m\nSW1 on 1m..2m\n@show\nwave A\nzoom 1m..3m "前"\nzoom 3m..5m "後"\nat 4m "後"\nmeasure low A "底"\nmeasure high A\nnote "説明"\n@style\nlang ja\n';
const EN = '@text en\ntitle New title\nR1 "resistor"\nSW1 "button"\nU.X "input"\nzoom "early"\nzoom "late"\nmeasure "bottom"\nnote "words"\n';

test("examples in English are drawn without a word, as they are kept, with nothing Japanese left and no label over another", () => {
  assert.ok(translated.length >= 7);
  for (const { f, text } of translated) {
    const moving = parse(text).drives.length > 0, { svg, diagnostics } = (moving ? still : draw)(text, { lang: "en" });
    assert.deepEqual(diagnostics, [], f);
    assert.doesNotMatch(svg!, /[\u3040-\u30ff\u4e00-\u9fff]/, f);
    assert.equal(svg, readFileSync(`examples/${f.replace(".glyph", ".en.svg")}`, "utf8"), `${f}: npm run examples`);
    for (const lang of LANGS) assert.equal(clash(layout(parse(text, lang), moving).layout!), null, `${f} in ${lang}`);
  }
});

test("a language changes the words and nothing of the circuit", () => {
  const a = parse(T + EN), b = parse(T + EN, "en");
  assert.deepEqual([a.diagnostics, b.diagnostics, a.lang, b.lang, a.langs, b.langs], [[], [], "ja", "en", ["ja", "en"], ["ja", "en"]]);
  assert.equal(a.title, "元の題");
  assert.deepEqual([b.title, b.elements.map((e) => e.note), b.pins[0]!.note, b.show.zooms.map((z) => z.name), b.show.notes, b.show.measures.map((m) => m.caption), b.show.at!.zoom], ["New title", ["resistor", "button"], "input", ["early", "late"], ["words"], ["bottom", ""], 1]);
  const bare = (d: typeof a) => JSON.stringify([d.elements.map((e) => ({ ...e, note: "" })), d.pins.map((p) => ({ ...p, note: "" })), [...d.power], d.drives, d.show.waves]);
  assert.equal(bare(a), bare(b));
});

test("what is not translated is told and stays as it was", () => {
  const d = parse(T + EN.replace('R1 "resistor"\n', "").replace('zoom "late"\n', ""), "en");
  assert.deepEqual(d.diagnostics.map((x) => [x.severity, x.message]), [["warning", "@text en has nothing for R1, zoom 2: shown in ja"]]);
  assert.deepEqual([d.elements[0]!.note, d.show.zooms[1]!.name], ["抵抗", "後"]);
  for (const [text, lang, why] of [[T + EN + 'R9 "x"\n', "en", /R9 has no words/], [T + EN + 'note "more"\n', "en", /more note lines/], [T + '@text fr\ntitle Titre\n', undefined, /one of ja, en/], [T + '@text ja\ntitle x\n', undefined, /itself is in ja/], [T, "en", /there is no @text en/], [T + EN + "R1 resistor\n", "en", /a line here is/]] as const) {
    const { diagnostics } = parse(text, lang);
    assert.equal(diagnostics.length, 1, String(why));
    assert.equal(diagnostics[0]!.severity, "warning");
    assert.match(diagnostics[0]!.message, why);
  }
});

test("a page is made in the language asked for, and holds the others", () => {
  const html = page(T + EN, { lang: "en" }).svg!;
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<h1>New title<\/h1>/);
  assert.match(html, /元の題/);
  assert.match(page(T + EN).svg!, /<html lang="ja">/);
});

test("every language says everything", () => {
  const keys = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v).map((s) => `${k}.${s}`) : [k])).sort();
  for (const lang of LANGS) {
    assert.deepEqual(keys(WORDS[lang]), keys(WORDS.ja), lang);
    if (lang !== "ja") assert.doesNotMatch(Object.values(WORDS[lang]).map(String).join(), /[\u3040-\u30ff\u4e00-\u9fff]/, lang);
  }
});
