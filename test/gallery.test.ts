import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { endOf, parse } from "../src/parse.ts";
import { entries, GROUPS, TAGS } from "../tools/catalog.ts";
import { first, gallery } from "../tools/gallery.ts";
import { CHAPTERS, GLOSSARY } from "../tools/guide.ts";
import { around, guide, path, ways } from "../tools/leaf.ts";
import { before, GOALS, namesIn, needsOf, newIn, STAGES, WAY } from "../tools/path.ts";
import { WAYS } from "../tools/ways.ts";
import { KNOWLEDGE } from "../src/knowledge.ts";
import { draw } from "../src/index.ts";
import { fold, inOrder, wanted } from "../tools/search.ts";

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

test("the order to learn in has every circuit once, and no stage before what it leads on from", () => {
  assert.deepEqual(WAY.map((x) => x.name).sort(), [...entries().keys()].sort());
  STAGES.forEach((s, k) => {
    for (const id of s.after) assert.ok(STAGES.slice(0, k).some((b) => b.id === id), `${s.id} after ${id}`);
    assert.ok(s.ground ? s.after.length === Math.min(k, 1) : s.after.length > 0, s.id);
    assert.ok(newIn(s).length > 0, `${s.id}: nothing new`);
    for (const p of s.parts) assert.ok(namesIn(p.core).length + namesIn(p.more).length > 0, `${s.id}: ${p.title.en}`);
  });
  for (const g of GOALS) { const way = namesIn(g.way); assert.ok(way.length > 4 && new Set(way).size === way.length && way.every((n) => entries().has(n)), g.title.en); }
  assert.match(around("wire-only"), /href="path.html#wire-only".*Next:/s); assert.doesNotMatch(around("wire-only"), /Before this/); assert.doesNotMatch(around(WAY.findLast((x) => x.stage.ground)!.name), /Next:/);
});

test("nothing is met first in a hard circuit where there is an easy one: neither on the way, nor in a category, nor among the ways", () => {
  const level = (name: string) => entries().get(name)!.level, kindsOf = (name: string) => [...new Set(parse(readFileSync(`examples/${name}.glyph`, "utf8")).elements.map((e) => ["D", "L", "TH", "M"].includes(e.kind) && e.form ? `${e.kind} ${e.form}` : e.kind))];
  for (const [of, more] of [[kindsOf, 0], [needsOf, 1]] as const) {
    const met = new Map<string, string[]>(); for (const { name } of WAY) for (const key of of(name)) met.set(key, [...(met.get(key) ?? []), name]);
    for (const [key, names] of met) { const easy = names.reduce((a, b) => (level(b) < level(a) ? b : a)); assert.ok(level(names[0]!) <= level(easy) + more, `${key} is met first in ${names[0]}, though ${easy} is easier`); }
  }
  const climbs = (names: string[], where: string) => names.forEach((n, k) => { if (k) assert.ok(level(n) >= level(names[k - 1]!) && level(n) <= level(names[k - 1]!) + 1, `${where}: ${names[k - 1]} then ${n}`); });
  for (const g of GROUPS) climbs([...entries().values()].filter((e) => e.group === g.id).map((e) => e.name), g.id);
  for (const s of STAGES) for (const p of s.parts) {
    const [core, more] = [namesIn(p.core), namesIn(p.more)]; more.forEach((n, k) => assert.ok(!k || level(n) >= level(more[k - 1]!), `${p.title.en}: ${n}`));
    core.forEach((n, k) => assert.ok(!k || level(n) <= level(core[k - 1]!) + 1, `${p.title.en}: ${core[k - 1]} then ${n}`));
  }
  for (const x of WAYS.flatMap((g) => g.ways)) { const names = x.rows.filter((r) => !/避ける/.test(r.says.ja)).map((r) => r.name); names.forEach((n, k) => assert.ok(!k || level(n) >= level(names[k - 1]!), `${x.id}: ${n}`)); }
  // and each page leads to the easier circuits that show what it asks for
  for (const { name } of WAY) for (const [to, keys] of before(name)) { assert.ok(level(to) < level(name) && keys.length > 0); assert.ok(around(name).includes(`href="${to}.html"`) || before(name).size > 6, `${name}: ${to}`); }
  assert.ok(before("bldc").has("motor-one"));
});

test("the ways compared are of circuits that are there, each told in both languages", () => {
  for (const x of WAYS.flatMap((g) => g.ways)) {
    const names = x.rows.map((r) => r.name); assert.ok(names.length > 1 && new Set(names).size === names.length && names.every((n) => entries().has(n)), x.id);
    for (const { says } of [{ says: x.title }, ...x.rows]) assert.ok(says.ja && says.en && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(says.en) && /[\u3040-\u30ff\u4e00-\u9fff]/.test(says.ja), says.en);
  }
  assert.match(around("led-series"), /href="ways.html#led-many"/); assert.doesNotMatch(around("thevenin"), /ways.html/);
});

test("the guide tells every word once, and its circuits can be drawn", () => {
  assert.deepEqual(GLOSSARY.flatMap((g) => namesIn(g.keys)).sort(), Object.keys(KNOWLEDGE.ja!).sort());
  for (const p of CHAPTERS.flatMap((c) => c.pieces)) for (const source of "symbols" in p ? p.symbols.map((s) => s.source) : "circuit" in p ? [p.circuit] : []) assert.deepEqual(draw(source).diagnostics, [], source);
  // what is said in one language is said in the other
  const say = (x: unknown): void => { if (Array.isArray(x)) x.forEach(say); else if (x && typeof x === "object") { if ("ja" in x) { const { ja, en } = x as { ja: string; en: string }; assert.ok(ja && en && !/[\u3040-\u30ff]/.test(en), en); assert.deepEqual([...ja.matchAll(/\]\((.*?)\)/g)].map((m) => m[1]).sort(), [...en.matchAll(/\]\((.*?)\)/g)].map((m) => m[1]).sort(), en); } else Object.values(x).forEach(say); } };
  say(CHAPTERS); say(STAGES); say(GOALS); say(GLOSSARY);
});

test("the order to learn in and the guide are as they are kept, and lead to places that are there", () => {
  const pages: Record<string, string> = { "path.html": path(), "ways.html": ways(), "guide.html": guide(), "index.html": gallery() }, idsOf = (html: string) => new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!));
  for (const [name, whole] of Object.entries(pages)) {
    if (name !== "index.html") assert.equal(whole, readFileSync(`examples/${name}`, "utf8"), "npm run examples");
    const html = whole.replace(/ src='[^']*'/g, ""); // the pictures have names of their own
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!); assert.equal(new Set(ids).size, ids.length, `${name}: one place has the name of another: ${ids.filter((x, i) => ids.indexOf(x) !== i).join()}`);
    for (const [, to] of html.matchAll(/<a [^>]*href="([^"]+)"/g)) if (!to!.startsWith("https://")) {
      const [file, at] = to!.split("#") as [string, string?], page = file.replace(/\?.*/, "") || name;
      assert.ok(existsSync(`examples/${page}`), `${name}: ${to}`); if (at) assert.ok(pages[page] && idsOf(pages[page]).has(at), `${name}: ${to}`);
    }
  }
});

test("every example says how hard it is, and every tag is of some use", () => {
  const all = [...entries().values()];
  for (const e of all) { assert.ok(e.level >= 1 && e.level <= 5, e.name); assert.ok(e.tags.length > 0, e.name); }
  for (const t of Object.keys(TAGS)) assert.ok(all.filter((e) => e.tags.includes(t)).length > 1, t);
  for (const level of [1, 2, 3, 4, 5]) assert.ok(all.some((e) => e.level === level));
});

test("circuits are found by words however they are written, by tags, by how hard they are", () => {
  assert.deepEqual(["ｌｅｄ", "もーたー", "モーターと", "モータ", "74HC-595"].map(fold), ["led", "モータ", "モータト", "モータ", "74hc595"]);
  const card = (name: string, level: number, tags: string[], words: string, notes = "") => ({ name, group: "g", level, at: "bca".indexOf(name), tags, words: fold(words), notes: fold(notes) });
  const cards = [card("a", 1, ["led"], "LED を光らせる"), card("b", 3, ["led", "pwm"], "モーターと LED", "プルアップ"), card("c", 3, ["i2c"], "I2C の温度計")];
  const names = (find: string, more: object = {}) => { const { cards: c, inNotes } = wanted(cards, { find, group: "", levels: [], tags: [], ...more }); return [c.map((x) => x.name).join(""), inNotes]; };
  assert.deepEqual([names(""), names("led"), names("led もーた"), names("プルアップ"), names("ない")], [["abc", false], ["ab", false], ["b", false], ["b", true], ["", true]]);
  assert.deepEqual([names("", { levels: [3] }), names("", { levels: [1, 3], tags: ["led"] }), names("", { tags: ["led", "pwm"] }), names("", { group: "h" })], [["bc", false], ["ab", false], ["b", false], ["", true]]);
  assert.deepEqual([inOrder(cards, "easy"), inOrder(cards, "path")].map((l) => l.map((c) => c.name).join("")), ["abc", "bca"]);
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
