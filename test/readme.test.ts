import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { draw } from "../src/index.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";

// A circuit in which everything the tables name is there, for the lines of the tables to be tried on.
const BASE = "power VDD 3.3\npower VCC 5\nR1 VDD SDA 4.7k\nR2 VDD BTN 10k\nSW1 BTN GND\nC1 BTN GND 100n\nL1 VCC COIL 100m 70\npin MCU.IN BTN input\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL output\npin FLASH.DO MISO output\nR9 MISO GND 1k\npin SENSOR.SDA SDA input\nQ1 COIL B GND\nR3 SCL B 1k\n";
// And one with just the words that the translations shown are of.
const WORDED = 'title T\npower VDD 3.3\nR1 VDD SDA 4.7k\nC1 SDA GND 100p "c"\npin MCU.SDA SDA open-drain "d"\n@show\nzoom 1m..2m "z"\nnote "n"\n';

for (const file of ["README.md", "README.ja.md"]) {
  const text = readFileSync(file, "utf8");
  const blocks = (kind: string) => [...text.matchAll(new RegExp("```" + kind + "\\n([^]*?)```", "g"))].map((m) => m[1]!);
  // the lines in the first column of the tables under a heading
  const lines = (from: string, to: string) => [...text.split(from)[1]!.split(to)[0]!.matchAll(/^\| `([^`]+)`/gm)].map((m) => m[1]!);

  test(`${file}: its circuit is drawn and moves, with nothing to warn of`, () => {
    assert.equal(blocks("glyph").length, 1);
    for (const b of blocks("glyph")) for (const make of [draw, page]) { const { svg, diagnostics } = make(b); assert.deepEqual(diagnostics, []); assert.ok(svg); }
  });

  test(`${file}: every line of its tables is understood`, () => {
    const end = "\n## ", connections = text.match(/^## .*/gm)![2]!;
    const elements = lines(`${connections}\n`, "\n### ").filter((l) => /^[A-Z]+1 |^p|^t/.test(l));
    assert.equal(elements.length, 13);
    for (const l of elements) assert.deepEqual(parse(l.startsWith("part") ? `${l}\npin MCU.IN A input` : l).diagnostics, [], l);
    const drives = lines("`@drive`\n", end), shows = lines("`@show`\n", end);
    assert.deepEqual([drives.length, shows.length], [5, 13]);
    for (const l of drives) assert.deepEqual(parse(`${BASE}@drive\n${l}`).diagnostics, [], l);
    const zooms = '@show\nzoom 20m..30m "離した所"\nzoom 20m..30m "let go"\n';
    for (const l of shows) assert.deepEqual(parse(`${BASE}port OUT\n@drive\ntime 60m\nSW1 on 5m..25m\n${zooms}${l}`).diagnostics, [], l);
  });

  test(`${file}: its other pieces of text are understood`, () => {
    assert.equal(blocks("text").length, 3);
    for (const b of blocks("text")) {
      // translations stand beside a text in the other language, other fixed words in one of the same
      const to = /^@text (\w+)/.exec(b)?.[1], lang = b.includes("  word ") ? to : to === "ja" ? "en" : "ja";
      assert.deepEqual(draw(to ? `${WORDED}@style\nlang ${lang}\n${b}` : `${BASE}${b}`).diagnostics, [], b);
    }
  });

  test(`${file}: its files are there, and every example is named`, () => {
    for (const [, to] of text.matchAll(/\]\(([^)]+)\)/g)) assert.ok(existsSync(to!), to);
    for (const f of readdirSync("examples").filter((f) => f.endsWith(".glyph"))) assert.ok(text.includes(`(examples/${f})`), f);
  });
}
