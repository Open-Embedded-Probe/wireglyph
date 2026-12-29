import assert from "node:assert/strict";
import { layout } from "../src/layout.ts";
import { parse } from "../src/parse.ts";
import { LANGS } from "../src/words.ts";
import "../src/languages.ts";
import { clash } from "./clash.ts";
import { circuit } from "./random.ts";

/** The random circuits from one seed to another, none of which has a label over another, a wire, a symbol or a part. */
export function labelsClear(from: number, to: number): void {
  const bad: string[] = [];
  for (let seed = from; seed <= to; seed++) {
    const text = circuit(seed, false), c = clash(layout(parse(text, LANGS[(seed >> 1) % LANGS.length]), seed % 2 === 0).layout!);
    if (c) bad.push(`${seed}: ${c}\n${text}`);
  }
  assert.equal(bad.length, 0, `${bad.length} of ${to - from + 1}; the first:\n${bad.slice(0, 3).join("\n\n")}`);
}
