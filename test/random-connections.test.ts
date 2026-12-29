import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { layout } from "../src/layout.ts";
import { parse } from "../src/parse.ts";
import "../src/languages.ts";
import { circuit } from "./random.ts";

test("random circuits, shifted at random: the drawing's connections are the text's", () => {
  for (let seed = 1; seed <= 1500; seed++) {
    const text = circuit(seed, seed % 2 === 0), doc = parse(text), { layout: l, diagnostics } = layout(doc);
    assert.deepEqual([...doc.diagnostics, ...diagnostics].filter((d) => d.severity === "error"), [], text);
    assert.ok(l && connectionsHold(doc, l), text);
  }
});
