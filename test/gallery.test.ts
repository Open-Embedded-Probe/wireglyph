import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { endOf, parse } from "../src/parse.ts";
import { first, gallery, GROUPS } from "../tools/gallery.ts";

test("the page of examples has each of them once, is as it is kept, and leads to files that are there", () => {
  assert.deepEqual(GROUPS.flatMap((g) => g.examples).sort(), readdirSync("examples").filter((f) => f.endsWith(".glyph")).map((f) => f.slice(0, -6)).sort());
  const html = gallery();
  assert.equal(html, readFileSync("examples/index.html", "utf8"), "npm run examples");
  const links = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]!);
  assert.ok(links.length >= GROUPS.flatMap((g) => g.examples).length);
  assert.ok(links.includes("https://github.com/Open-Embedded-Probe/wireglyph"));
  for (const to of links.filter((l) => !l.startsWith("https://"))) assert.ok(existsSync(`examples/${to}`), to);
  assert.doesNotMatch(html, /<(h3|p)[^>]*><\//, "a title or a sentence is missing");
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
