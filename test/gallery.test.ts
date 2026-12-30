import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { endOf, parse } from "../src/parse.ts";
import { entries, GROUPS, TAGS } from "../tools/catalog.ts";
import { first, gallery } from "../tools/gallery.ts";
import { fold, wanted } from "../tools/search.ts";

test("the page of examples has each of them once, is as it is kept, and leads to files that are there", () => {
  assert.deepEqual(GROUPS.flatMap((g) => g.examples.trim().split("\n").map((l) => l.split(" ")[0]!)).sort(), readdirSync("examples").filter((f) => f.endsWith(".glyph")).map((f) => f.slice(0, -6)).sort());
  const html = gallery();
  assert.equal(html, readFileSync("examples/index.html", "utf8"), "npm run examples");
  const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]!);
  assert.ok(links.length >= entries().size);
  assert.ok(links.includes("https://github.com/Open-Embedded-Probe/wireglyph"));
  for (const to of links.filter((l) => !l.startsWith("https://"))) assert.ok(existsSync(`examples/${to.replace(/\?.*/, "")}`), to);
  assert.doesNotMatch(html, /<(h3|p)( [^>]*)?><\//, "a title or a sentence is missing");
});

test("every example says how hard it is, and every tag is of some use", () => {
  const all = [...entries().values()];
  for (const e of all) { assert.ok(e.level >= 1 && e.level <= 5, e.name); assert.ok(e.tags.length > 0, e.name); }
  for (const t of Object.keys(TAGS)) assert.ok(all.filter((e) => e.tags.includes(t)).length > 1, t);
  for (const level of [1, 2, 3, 4, 5]) assert.ok(all.some((e) => e.level === level));
});

test("circuits are found by words however they are written, by tags, by how hard they are", () => {
  assert.deepEqual(["ｌｅｄ", "もーたー", "モーターと", "モータ", "74HC-595"].map(fold), ["led", "モータ", "モータト", "モータ", "74hc595"]);
  const card = (name: string, level: number, tags: string[], words: string, notes = "") => ({ name, group: "g", level, tags, words: fold(words), notes: fold(notes) });
  const cards = [card("a", 1, ["led"], "LED を光らせる"), card("b", 3, ["led", "pwm"], "モーターと LED", "プルアップ"), card("c", 3, ["i2c"], "I2C の温度計")];
  const names = (find: string, more: object = {}) => { const { cards: c, inNotes } = wanted(cards, { find, group: "", levels: [], tags: [], ...more }); return [c.map((x) => x.name).join(""), inNotes]; };
  assert.deepEqual([names(""), names("led"), names("led もーた"), names("プルアップ"), names("ない")], [["abc", false], ["ab", false], ["b", false], ["b", true], ["", true]]);
  assert.deepEqual([names("", { levels: [3] }), names("", { levels: [1, 3], tags: ["led"] }), names("", { tags: ["led", "pwm"] }), names("", { group: "h" })], [["bc", false], ["ab", false], ["b", false], ["", true]]);
});

test("a sentence ends at its full stop, not at a decimal point", () => {
  assert.deepEqual([first("A pin gives 3.3 V. Then more."), first("端子は 3.3 V です。続き。"), first("no stop")], ["A pin gives 3.3 V.", "端子は 3.3 V です。", "no stop"]);
});

test("a part of the time to look at closer is long enough to be found in the whole, and shorter than that", () => {
  for (const f of readdirSync("examples").filter((f) => f.endsWith(".glyph"))) {
    const doc = parse(readFileSync(`examples/${f}`, "utf8"));
    for (const z of doc.show.zooms) assert.ok((z.to - z.from) / endOf(doc) > 0.0199 && (z.to - z.from) / endOf(doc) < 1, `${f}: ${z.name} is ${(((z.to - z.from) / endOf(doc)) * 100).toFixed(1)} % of the whole`);
  }
});
