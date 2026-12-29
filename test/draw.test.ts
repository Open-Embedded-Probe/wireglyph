import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { draw } from "../src/index.ts";
import { layout } from "../src/layout.ts";
import { parse } from "../src/parse.ts";

const examples = readdirSync("examples").filter((f) => f.endsWith(".glyph"));
const laid = (text: string) => { const doc = parse(text), r = layout(doc); return { doc, l: r.layout!, diagnostics: [...doc.diagnostics, ...r.diagnostics] }; };

test("every example is drawn without a word, and as it is kept", () => {
  for (const f of examples) {
    const { svg, diagnostics } = draw(readFileSync(`examples/${f}`, "utf8"));
    assert.deepEqual(diagnostics, [], f);
    assert.equal(svg, readFileSync(`examples/${f.replace(".glyph", ".svg")}`, "utf8"), `${f}: npm run examples`);
  }
});

test("the check notices a drawing that is wrong", () => {
  const text = readFileSync("examples/i2c-pullup.glyph", "utf8");
  for (let k = 0; k < laid(text).l.wires.length; k++) {
    const { doc, l } = laid(text);
    l.wires.splice(k, 1);
    assert.equal(connectionsHold(doc, l), false, `without wire ${k}`);
  }
  const { doc, l } = laid(text);
  l.wires.push({ net: "SDA", x1: l.elements[0]!.x, y1: 50, x2: l.elements[0]!.x, y2: 180 });
  assert.equal(connectionsHold(doc, l), false, "R1 shorted");
});

test("a shift moves what it names; one too far stops, told", () => {
  const text = "power VDD 3.3\nR1 VDD SDA 4.7k\nC1 SDA GND 100p\npin MCU.SDA SDA open-drain\npin SENSOR.SDA SDA input\n", x = (t: string) => laid(t).l.elements[0]!.x;
  assert.equal(x(text + "@layout\nR1 shift 2,0"), x(text) + 20);
  const far = laid(text + "@layout\nR1 shift 500,0");
  assert.ok(connectionsHold(far.doc, far.l));
  assert.deepEqual(far.diagnostics.map((d) => [d.severity, d.line]), [["warning", 7]]);
  const gone = laid(text + "@layout\nR9 shift 1,0");
  assert.match(gone.diagnostics[0]!.message, /there is no R9/);
  assert.ok(gone.l);
});

test("what cannot be drawn yet is told, not drawn wrong", () => {
  for (const text of ["R1 A B 1k\nC1 A B 1n", "R1 A B 1k\nR2 B C 1k\nR3 B D 1k", "R1 A B 1k\nR2 B C 1k\npin U.B B output", "", "power V 5\nQ1 V B GND\nR1 A B 1k", "power V 5\nQ1 C B E\nR1 V C 1k", "power V 5\nM1 A G B\nR1 V A 1k\nR2 V B 1k\nport G", "power V 5\nQ1 A V B\nR1 V A 1k", "power V 5\nR1 A B 1k\nQ1 C B GND\nR2 V D 1k\nR3 D C 1k\npin U.A D input", "power V 5\nR1 A B 1k\nQ1 C B GND\nR2 V C 1k\npin U.A C input\npin W.A C input"]) {
    const { svg, diagnostics } = draw(text);
    assert.equal(svg, null, text);
    assert.equal(diagnostics.at(-1)!.severity, "error");
  }
});

test("text cannot become markup", () => {
  const { svg } = draw('title <script>x</script>\nR1 A GND 1k "<b onload=\'1\'>&"');
  assert.ok(svg && !/<script|<b /.test(svg));
});

test("the choice of a resistor's symbol changes only the symbol", () => {
  const text = readFileSync("examples/button.glyph", "utf8");
  const a = draw(text, { resistor: "zigzag" }).svg!.split("\n"), b = draw(text, { resistor: "box" }).svg!.split("\n");
  assert.equal(a.length, b.length);
  assert.equal(a.filter((s, i) => s !== b[i]).length, 1);
});

test("more parts than ends of a row: each is there once, with all of its pins, and joined to them", () => {
  for (const f of ["i2c-two", "spi-two"]) {
    const { doc, l, diagnostics } = laid(readFileSync(`examples/${f}.glyph`, "utf8"));
    assert.deepEqual(diagnostics, []);
    assert.equal(l.boxes.length, 3);
    for (const b of l.boxes) assert.equal(b.pins.length, doc.pins.filter((p) => p.part === b.part).length);
    // a line that goes down cut off is noticed
    for (const w of l.wires.filter((w) => !w.ref && w.x1 === w.x2)) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((v) => v !== w) }), false);
  }
});

test("a MOSFET between two lines lies in their row, its gate up to its supply, whichever end is on the left", () => {
  for (const ends of ["B VDD A", "A VDD B"]) {
    const { doc, l, diagnostics } = laid(`power VDD 3.3\nR1 VDD A 1k\nM1 ${ends}\nR2 VDD B 1k\npin U.X A open-drain\npin W.X B open-drain`);
    const m = l.elements.find((e) => e.el.ref === "M1")!, ends3 = l.terminals.filter((t) => t.ref === "M1");
    assert.deepEqual([diagnostics, m.vertical, m.flip, ends3.length], [[], false, ends[0] === "B", 3]);
    assert.ok(ends3.find((t) => t.net === "A")!.x < ends3.find((t) => t.net === "B")!.x && ends3.find((t) => t.net === "VDD")!.y < m.y);
    // without the line to its gate it is not what the text says
    assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((w) => w.ref !== "M1") }), false);
  }
});
