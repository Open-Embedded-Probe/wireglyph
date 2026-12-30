import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { layout } from "../src/layout.ts";
import { parse } from "../src/parse.ts";
import "../src/languages.ts";
import { clash } from "./clash.ts";
import { circuit, tangle } from "./random.ts";

test("random circuits, shifted at random: the drawing's connections are the text's", () => {
  for (let seed = 1; seed <= 1500; seed++) {
    const text = circuit(seed, seed % 2 === 0), doc = parse(text), { layout: l, diagnostics } = layout(doc);
    assert.deepEqual([...doc.diagnostics, ...diagnostics].filter((d) => d.severity === "error"), [], text);
    assert.ok(l && connectionsHold(doc, l), text);
  }
});

test("anything on any net: nearly all is drawn, right and with nothing over anything else, and what is not has a reason", () => {
  let drawn = 0;
  const most = 1500, once = [2361, 3584, 4117, 7843, 8461, 8618, 13652, 16971, 22471, 24658, 25256, 44419, 46133, 49585, 49977, 64671, 65756, 95831]; // those that once were not, or came out with something over something else
  for (const seed of [...Array.from({ length: most }, (_, k) => k + 1), ...once]) {
    const text = tangle(seed), doc = parse(text), { layout: l, diagnostics } = layout(doc, seed % 2 === 0);
    assert.deepEqual(doc.diagnostics, [], text);
    if (!l) { assert.match(diagnostics.at(-1)!.message, /^there is nothing on /, text); assert.ok(diagnostics.at(-1)!.line, text); continue; }
    drawn++;
    assert.ok(connectionsHold(doc, l), text);
    assert.equal(clash(l), null, text);
  }
  assert.ok(drawn > most * 0.95 + once.length, `${drawn} of ${most}`);
});

test("the same with sources that go by what is elsewhere", () => {
  let beside = 0;
  for (let seed = 1; seed <= 400; seed++) {
    let k = seed;
    const bare = parse(tangle(seed)), nets = [...new Set(bare.elements.flatMap((e) => e.nets))];
    const text = tangle(seed).split("\n").map((line) => { const m = /^[RCL](\d+) (\S+) (\S+) /.exec(line), [c, d] = [nets[k * 7 % nets.length], nets[(k * 7 + 1 + k % 3) % nets.length]]; return !m || ++k % 3 || c === d ? line : `${"EG"[k % 2]}${m[1]}0 ${m[2]} ${m[3]} ${c} ${d} ${k % 2 ? "1mS" : "2"}`; }).join("\n");
    const doc = parse(text), { layout: l } = layout(doc, seed % 2 === 0);
    assert.deepEqual(doc.diagnostics, [], text);
    if (!l) continue;
    if (doc.elements.some((e) => e.from)) beside++;
    assert.ok(connectionsHold(doc, l), text);
    assert.equal(clash(l), null, text);
  }
  assert.ok(beside > 100, String(beside));
});
