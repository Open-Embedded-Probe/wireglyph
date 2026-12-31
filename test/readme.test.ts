import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { draw } from "../src/index.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";
import { entries, stars } from "../tools/catalog.ts";

// A circuit in which everything the tables name is there, for the lines of the tables to be tried on.
const BASE = "power VDD 3.3\npower VCC 5\nR1 VDD SDA 4.7k\nR2 VDD BTN 10k\nSW1 BTN GND\nC1 BTN GND 100n\nL1 VCC COIL 100m 70\npin MCU.IN BTN input\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL output\npin FLASH.DO MISO output\nR9 MISO GND 1k\npin SENSOR.SDA SDA input\nQ1 COIL B GND\nR3 SCL B 1k\npin MCU.TX TXD output\npin MCU.IR IRL output\npin MCU.RS LRS output\npin MCU.E LE output\npin MCU.D4 L4 output\npin MCU.D5 L5 output\npin MCU.D7 L7 output\npin MCU.SCK SCK output\npin MCU.MOSI MOSI output\npin MCU.D6 DATA output\npin MCU.BCK BCK output\npin MCU.LRCK LRCK output\npin MCU.DOUT DOUT output\npin MCU.DQ DQ open-drain\nR8 VDD DQ 4.7k\n";
// And one with just the words that the translations shown are of.
const WORDED = 'title T\npower VDD 3.3\nR1 VDD SDA 4.7k\nC1 SDA GND 100p "c"\npin MCU.SDA SDA open-drain "d"\n@show\nzoom 1m..2m "z"\nnote "n"\n';

// one that moves, for what is said about it
const LEARNT = "power VDD 3.3\nR2 VDD BTN 10k\nSW1 BTN GND\nC1 BTN GND 100n\n@drive\ntime 40m\nSW1 on 5m..25m\n@show\nslider R2 1k..100k\ntoggle C1\n";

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
    const elements = lines(`${connections}\n`, "\n### ").filter((l) => /^[A-Z]+1 |^p|^t|^f/.test(l));
    assert.equal(elements.length, 61);
    for (const l of elements) assert.deepEqual(parse(l.startsWith("frame") ? `D1 GND A 5V\nC1 A GND 1n\n${l}` : /^[EGHF]1 A B [CR]/.test(l) ? `${l}\n${l[0] === "H" || l[0] === "F" ? "R1 C D 1k" : "R2 C D 1k"}` : l.startsWith("part") ? `${l}\npin MCU.IN A input` : l.includes(" by ") ? `${l}\nL1 C D 1m\npin MCU.SEL SEL output` : l).diagnostics, [], l);
    const drives = lines("`@drive`\n", end), shows = lines("`@show`\n", end);
    assert.deepEqual([drives.length, shows.length], [16, 18]);
    for (const l of drives) assert.deepEqual(parse(`${BASE}@drive\n${l}`).diagnostics, [], l);
    const zooms = '@show\nzoom 20m..30m "離した所"\nzoom 20m..30m "let go"\n';
    for (const l of shows) assert.deepEqual(parse(`${BASE}V1 SWING GND ±1V 1kHz\nport OUT\npin MCU.PWM OUT output\n@drive\ntime 60m\nMCU.PWM on 0..1m every 2m times 10\nSW1 on 5m..25m\n${zooms}${l}`).diagnostics, [], l);
  });

  test(`${file}: every line about what helps to understand a circuit is understood`, () => {
    const told = lines("`@learn`\n", "\n## ");
    assert.equal(told.length, 8);
    for (const l of told) assert.deepEqual(page(`${LEARNT}@learn\n${/^need "/.test(l) || /"$/.test(l) || l.startsWith("need") ? l : `${l} "x"`}`).diagnostics, [], l);
  });

  test(`${file}: its other pieces of text are understood`, () => {
    assert.equal(blocks("text").length, 25);
    for (const b of blocks("text")) {
      if (b.startsWith("@learn")) { const { svg, diagnostics } = page(`${LEARNT}${b}`); assert.deepEqual(diagnostics, []); assert.match(svg!, /"V\(BTN\)":"[\d.]+ m?V"/); continue; }
      // translations stand beside a text in the other language, other fixed words in one of the same
      const to = /^@text (\w+)/.exec(b)?.[1], lang = b.includes("  word ") ? to : to === "ja" ? "en" : "ja";
      assert.deepEqual(draw(to ? `${WORDED}@style\nlang ${lang}\n${b}` : `${BASE.split("\n").filter((l) => !l.startsWith("pin") || !b.includes(l.split(" ").slice(0, 2).join(" "))).join("\n")}${b}`).diagnostics, [], b);
    }
  });

  test(`${file}: its files are there, and every example is named`, () => {
    // what stands between backquotes shows how a link is written, and leads nowhere
    for (const [, to] of text.replace(/`[^`\n]+`/g, "").matchAll(/\]\(([^)]+)\)/g)) assert.ok(to!.startsWith("https://") || existsSync(to!), to);
    for (const f of readdirSync("examples").filter((f) => f.endsWith(".glyph"))) assert.ok(text.includes(`(examples/${f})`), f);
    for (const row of text.match(/^\|.*\.glyph\)(?: \|.*)?$/gm)!.filter((r) => r.includes("★"))) { assert.equal(row.split(" | ").length, 4, row); if (file === "README.md") assert.doesNotMatch(row, /[ぁ-んァ-ヶ一-龠]/); }
    for (const e of entries().values()) assert.ok(text.includes(` | ${stars(e.level)} | [${e.name}.glyph]`), `${e.name}: node build/tools/list.js`);
  });
}

test("the two texts on how it works are alike, and what they name is there", () => {
  const [en, ja] = ["docs/inside.md", "docs/inside.ja.md"].map((f) => readFileSync(f, "utf8")) as [string, string];
  const links = (s: string) => [...s.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]!.replace(".ja.md", ".md")).filter((l) => !/inside/.test(l)), marks = (s: string) => [...s.matchAll(/^(#+ |\d\. |- |\|)/gm)].map((m) => m[1]);
  assert.deepEqual(links(ja), links(en));
  assert.deepEqual(marks(ja), marks(en));
  for (const l of links(en)) assert.ok(l.startsWith("https://") || existsSync(join("docs", l)), l);
  // names of files and functions in the running text
  const code = ["src", "test", "tools"].flatMap((d) => readdirSync(d).map((f) => readFileSync(join(d, f), "utf8"))).join("\n");
  for (const [, name] of en.matchAll(/`([A-Za-z]{4,})`/g)) assert.ok(code.includes(name!), name);
});
