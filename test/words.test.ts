import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { draw } from "../src/index.ts";
import { layout } from "../src/layout.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";
import { isLively } from "../src/sim.ts";
import { still } from "../src/still.ts";
import { textWidth } from "../src/layout.ts";
import { langFor, langOf, LANGS, placesIn, WORDS, wordsOf, type Words } from "../src/words.ts";
import { clash } from "./clash.ts";

const translated = readdirSync("examples").filter((f) => f.endsWith(".glyph")).map((f) => ({ f, text: readFileSync(`examples/${f}`, "utf8") })).filter(({ text }) => text.includes("@text en"));
const T = 'title 元の題\npower VDD 3.3\nR1 VDD A 1k "抵抗"\nSW1 A GND "釦"\npin U.X A input "入力"\n@drive\ntime 9m\nSW1 on 1m..2m\n@show\nwave A\nzoom 1m..3m "前"\nzoom 3m..5m "後"\nat 4m "後"\nmeasure low A "底"\nmeasure high A\nnote "説明"\n@style\nlang ja\n';
const EN = '@text en\ntitle New title\nR1 "resistor"\nSW1 "button"\nU.X "input"\nzoom "early"\nzoom "late"\nmeasure "bottom"\nnote "words"\n';

test("examples in English are drawn without a word, as they are kept, with nothing Japanese left and no label over another", () => {
  assert.ok(translated.length >= 7);
  for (const { f, text } of translated) {
    const moving = isLively(parse(text)), { svg, diagnostics } = (moving ? still : draw)(text, { lang: "en" });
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
  for (const [text, lang, why] of [[T + EN + 'R9 "x"\n', "en", /R9 has no words/], [T + EN + 'note "more"\n', "en", /more note lines/], [T + '@text klingon\ntitle x\n', undefined, /one of de, en/], [T + '@text ja\ntitle x\n', undefined, /itself is in ja/], [T, "en", /there is no @text en/], [T + EN + "R1 resistor\n", "en", /a line here is/]] as const) {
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

test("every language says everything, with the same places in it", () => {
  assert.deepEqual([...LANGS].sort(), ["de", "en", "es", "fr", "ja", "ko", "pt", "zh-Hans", "zh-Hant"]);
  for (const lang of LANGS) {
    const own = JSON.parse(readFileSync(`lang/${lang}.json`, "utf8")) as Words, L = own, all = Object.values(own).join();
    assert.deepEqual(Object.keys(own).sort(), Object.keys(WORDS.en!).sort(), lang);
    assert.equal([...readFileSync(`lang/${lang}.json`, "utf8").matchAll(/^  "[^"]+": /gm)].length, Object.keys(own).length, `${lang}: a key is there twice`);
    for (const [k, v] of Object.entries(own)) assert.equal(placesIn(v), placesIn(WORDS.en![k as "on"]), `${lang}: ${k}`);
    if (lang !== "ja") assert.doesNotMatch(all, /[\u3040-\u30ff]/, lang);
    if (!/^(ja|zh)/.test(lang)) assert.doesNotMatch(all, /[\u4e00-\u9fff]/, lang);
    // what has a place of a fixed size: beside a transistor in a part, and before the waves
    for (const s of [L.on, L.off]) assert.ok(textWidth(s, "state") <= 40, `${lang}: ${s}`);
    for (const s of [L.closed, L.open]) assert.ok(textWidth(s, "n") <= 56, `${lang}: ${s}`);
  }
});

test("a text says fixed words in its own way, in its own language and in others", () => {
  const own = '@text ja\nword volts "{0} の電位"\n', en = 'word volts "potential of {0}"\n';
  const a = parse(T + own + EN + en), b = parse(T + own + EN + en, "en");
  assert.deepEqual([a.diagnostics, b.diagnostics, a.langs], [[], [], ["ja", "en"]]);
  assert.deepEqual([wordsOf(a)("volts", "A"), wordsOf(b)("volts", "A"), wordsOf(b)("amps", "A")], ["A の電位", "potential of A", "A, current"]);
  assert.match(still(T + own).svg!, /A の電位/);
  const long = still(T + '@text ja\nword open "とても長い言葉です"\n').diagnostics[0]!;
  assert.match(long.message, /is long for the word open/); assert.equal(long.line, T.split("\n").length + 1);
  for (const [line, why] of [['word volt "x {0}"', /no fixed word volt/], ['word volts "x"', /has to hold \{0\}/], ['word on "{0}"', /has to hold no/], ["word volts", /word KEY/], ["word", /word KEY/]] as const) {
    const { diagnostics, words } = parse(T + EN + line, "en");
    assert.deepEqual([diagnostics.length, diagnostics[0]!.severity, words], [1, "warning", {}], line);
    assert.match(diagnostics[0]!.message, why);
  }
});

test("Latin letters stand off from Japanese ones, others do not", () => {
  const L = wordsOf({ lang: "ja", words: {} });
  assert.deepEqual([L("inside", "MCU", "OUT"), L("inside", "MCU", "中の信号"), L("assumedNote", "x")], ["MCU の OUT", "MCU の中の信号", "x（仮定）"]);
});

test("a page holds only the languages it can be read in", () => {
  const held = (html: string) => Object.keys((JSON.parse(/id="data">(.*?)<\/script>/s.exec(html)![1]!) as { words: object }).words).sort();
  assert.deepEqual(held(page(T + EN).svg!), ["en", "ja"]);
  assert.deepEqual(held(page(T).svg!), ["ja"]);
  assert.deepEqual(held(page(T + EN, { lang: "fr" }).svg!), ["en", "fr", "ja"]);
});

test("a reader gets a language of theirs, else English, else what the text is in", () => {
  assert.deepEqual(["zh-TW", "zh-HK", "zh-CN", "zh", "zh-Hant", "pt-BR", "en-GB", "ja-JP", "ru", "x", ""].map((t) => langOf(t)), ["zh-Hant", "zh-Hant", "zh-Hans", "zh-Hans", "zh-Hant", "pt", "en", "ja", undefined, undefined, undefined]);
  assert.equal(langFor(["fr-CA", "ja"], ["ja", "en"], "ja"), "ja");
  assert.equal(langFor(["fr-CA"], ["ja", "en"], "ja"), "en");
  assert.equal(langFor(["fr-CA"], ["ja"], "ja"), "ja");
  assert.equal(langFor(["zh-TW", "en"], ["en", "zh-Hans"], "en"), "zh-Hans");
  assert.equal(langFor([], ["ko", "en"], "ko"), "en");
});

test("what a language lacks is said in English where that is there", () => {
  const some = T + EN + '@text pt-BR\ntitle Novo\nR1 "resistor!"\n', d = parse(some, "pt");
  assert.deepEqual([d.lang, d.title, d.elements.map((e) => e.note), d.show.zooms.map((z) => z.name)], ["pt", "Novo", ["resistor!", "button"], ["early", "late"]]);
  assert.match(d.diagnostics[0]!.message, /@text pt has nothing for SW1, .*: shown in en/);
  assert.equal(parse(T + EN, "de").title, "New title");
  assert.equal(parse(some).title, "元の題");
});

test("a circuit with no words of its own is there in every language", () => {
  const d = parse("power VDD 3.3\nR1 VDD A 1k\nSW1 A GND\n@drive\nSW1 on 1m..2m", "ko");
  assert.deepEqual([d.lang, new Set(d.langs), d.diagnostics], ["ko", new Set(LANGS), []]);
});

test("examples with their parts named in every language: no label over another", () => {
  for (const { f, text } of translated) for (const lang of LANGS) assert.equal(clash(layout(parse(text, lang), isLively(parse(text))).layout!), null, `${f} in ${lang}`);
});

test("the pictures come out the same in each version of Node: nothing is worked out with ** but powers of two", () => {
  for (const f of readdirSync("src")) for (const line of readFileSync(`src/${f}`, "utf8").split("\n")) assert.doesNotMatch(line.replace(/\/\*\*|\b2 \*\* /g, "").replace(/\/\/ .*$|\/\*.*?\*\//g, ""), /\*\*|Math\.pow/, `${f}: ${line}`);
});
