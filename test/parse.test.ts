import assert from "node:assert/strict";
import { test } from "node:test";
import { parse } from "../src/parse.ts";
import { parseValue, showValue } from "../src/value.ts";
import "../src/languages.ts";

test("values are read as people write them", () => {
  for (const [text, unit, want] of [["4.7k", "Ω", 4700], ["4k7", "Ω", 4700], ["330", "Ω", 330], ["1M", "Ω", 1e6], ["10kΩ", "Ω", 1e4], ["100nF", "F", 1e-7], ["1u", "F", 1e-6], ["3.3V", "V", 3.3]] as const) {
    const got = parseValue(text, unit);
    assert.ok(got !== null && Math.abs(got / want - 1) < 1e-12, `${text}: ${got}`);
  }
  for (const text of ["", "k", "4..7k", "10x", "1e", "4.7k5", "-1", "10V"]) assert.equal(parseValue(text, "Ω"), null, text);
  assert.deepEqual([showValue(4700, "Ω"), showValue(1e-7, "F"), showValue(1e6, "Ω"), showValue(3.3, "V"), showValue(330, "Ω")], ["4.7 kΩ", "100 nF", "1 MΩ", "3.3 V", "330 Ω"]);
});

test("a mistake is told with its line", () => {
  for (const [text, line, message] of [
    ["R1 A B 1k\nR1 B GND 1k", 2, /already on line 1/], ["R1 A A 1k", 1, /both ends/], ["R1 A", 1, /net is missing/], ["R1 A B 10x", 1, /not a value/],
    ["\nZ1 A B", 2, /is no part/], ["pin MCU A input", 1, /PART\.PIN/], ["pin MCU.A A in", 1, /kind is one of/], ["power VDD", 1, /needs a voltage/], ['R1 A B 1k "x', 1, /quote/], ["SW1 A B 10k", 1, /not understood/],
  ] as const) {
    const [d] = parse(text).diagnostics;
    assert.ok(d, text); assert.equal(d.line, line); assert.equal(d.severity, "error"); assert.match(d.message, message);
  }
});

test("what is wrong with the look is a warning", () => {
  const { diagnostics } = parse("R1 A B 1k\n@layout\nR1 up\n@style\nsymbols round\ncolour red\n@more\nx");
  assert.deepEqual(diagnostics.map((d) => [d.line, d.severity]), [[3, "warning"], [5, "warning"], [6, "warning"], [7, "warning"]]);
});

test("comments, 0 for ground, nets that differ in case", () => {
  const doc = parse('# all\nR1 SDA 0 1k # "one"\nC1 sda GND 1n assumed "a # b"');
  assert.deepEqual(doc.elements.map((e) => e.nets), [["SDA", "GND"], ["sda", "GND"]]);
  assert.equal(doc.elements[1]!.note, "a # b");
  assert.match(doc.diagnostics[0]!.message, /differ in case/);
});

test("more lines that drive the same thing add up", () => {
  const read = (lines: string) => parse(`R1 A GND 1k\nSW1 A GND\n@drive\ntime 9m\n${lines}`), on = (lines: string) => read(lines).drives.map((d) => d.on);
  assert.deepEqual(on("SW1 on 4..5 every 2 times 2\nSW1 on 1..2"), [[[1, 2], [4, 5], [6, 7]]]);
  for (const [lines, message] of [["SW1 on 1..3\nSW1 on 2..4", /overlap those of SW1 on line 5/], ["SW1 on 1..2\nSW1 on 3..5 4..6", /these times overlap: /], ["SW1 on 1..2 bounce\nSW1 on 3..4", /in all of its lines/]] as const) {
    const { drives, diagnostics } = read(lines);
    assert.equal(drives[0]!.on.length, 1);
    assert.match(diagnostics[0]!.message, message);
    assert.equal(diagnostics[0]!.line, 6);
  }
});
