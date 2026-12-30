import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { clash } from "./clash.ts";
import { draw } from "../src/index.ts";
import { layout } from "../src/layout.ts";
import { momentOf } from "../src/moving.ts";
import { still } from "../src/still.ts";
import { parse } from "../src/parse.ts";
import { simulate } from "../src/sim.ts";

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

test("where the shifts keep a circuit from being drawn, it is drawn without them, and that is told", () => {
  const { diagnostics } = laid("R17 K16 N8 4.7k\nR19 N8 GND 4.7k\nR20 N8_2 N8 4.7k\nSW1 ROW0 KEY00\nD1 COL0 KEY00\nSW2 COL1 ROW0\nSW3 ROW1 COL0\nSW4 ROW1 KEY11\nD2 KEY11 COL1\npin MCU.P6 N8 output\n@layout\nR19 shift 26,2\nR20 shift -12,8");
  assert.deepEqual(diagnostics.map((d) => [d.severity, /drawn without them/.test(d.message)]), [["warning", true]]);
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
  for (const text of ["", "power V 5\nQ1 V B GND\nR1 A B 1k", "power V 5\nQ1 C B E\nR1 V C 1k", "power V 5\nQ1 A V B\nR1 V A 1k", "R1 _a B 1k\nR2 B C 1k\nR3 C _a 1k"]) {
    const { svg, diagnostics } = draw(text);
    assert.equal(svg, null, text);
    assert.equal(diagnostics.at(-1)!.severity, "error");
  }
});

test("a line that goes on more ways than one parts: what is on it from there is under it, on a line of its own", () => {
  for (const [text, offs] of [
    ["power V 5\nQ1 A B GND\nQ2 C A GND\nQ3 D A GND\nR1 V A 1k\nport B", 1],
    ["power V 5\nQ1 A B GND\nQ2 C A GND\nR1 V A 1k\nport B\npin U.A A input", 1],
    ["R1 A B 1k\nR2 B C 1k\nR3 B D 1k", 1],
    ["R1 A B 1k\nR2 B C 1k\npin U.B B output", 1],
    ["power V 5\nQ1 A B E\nR1 V A 1k\nR2 E GND 1k\npin U.A A input\npin U.E E input\nport B", 1],
    ["power V 5\nQ1 A B GND\nR1 A D 1k\nR2 A E 1k\nC1 D GND 1n\nR4 D V 1k\nC2 E GND 1n\nR5 E V 1k\nport B", 1],
    ["power V 5\nR1 A B 1k\nQ1 C B GND\nR2 V C 1k\npin U.A C input\npin W.A C input", 1],
    // one pin for two transistors, a transistor for two more, and branches of a branch
    ["power V 5\npin U.O IN output\nR1 IN B 1k\nR2 IN C 1k\nQ1 X B GND\nQ2 Y C GND\nLOAD1 V X 5V 50mA\nLOAD2 V Y 5V 50mA", 1],
    ["power V 5\nport B\nQ1 A B GND\nR1 V A 1k\nR2 A C 1k\nR3 A D 1k\nQ2 X C GND\nQ3 Y D GND\nLOAD1 V X 5V 50mA\nLOAD2 V Y 5V 50mA\npin U.I A input", 2],
    ["pin U.O A output\nR1 A B 1k\nR2 B C 1k\nR3 B D 1k\nR4 D E 1k\nR5 D F 1k\npin U.X C input\npin U.Y E input\npin U.Z F input", 2],
    ["power V 5\nQ1 V B E\nR1 E GND 1k\nR2 E C 100\nQ2 X C GND\nLOAD1 V X 5V 50mA\npin U.O B output", 1],
  ] as const) {
    const { doc, l, diagnostics } = laid(text);
    assert.deepEqual(diagnostics, [], text);
    assert.equal(l.offs.length, offs, text);
    assert.equal(l.elements.length, doc.elements.length, text);
    for (const o of l.offs) {
      assert.ok(o.to > o.y, text);
      const down = l.wires.find((w) => w.net === o.net && w.x1 === o.x && w.x2 === o.x && w.y2 === o.to)!;
      assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((w) => w !== down) }), false, text);
    }
  }
  // what is on a branch is right of where it goes down, and another below it passes left of it
  const { l } = laid("pin U.O A output\nR1 A B 1k\nR2 A C 1k\nR3 A D 1k\nR4 A E 1k\npin U.B B input\npin U.C C input\npin U.D D input\npin U.E E input"), downs = l.offs.toSorted((a, b) => a.to - b.to);
  assert.equal(downs.length, 3);
  for (const [k, o] of downs.entries()) for (const below of downs.slice(k + 1)) assert.ok(below.x < o.x);
});

test("what the rows leave apart is joined by a line round what is there, not by its name", () => {
  const pair = (n: number, net: string, gate = "G", low = "GND") => `M${n}1 ${net} ${gate}${n} V pmos\nM${n}2 ${net} ${gate}${n} ${low}\npin U.G${n} ${gate}${n} output`, two = `${pair(1, "A")}\n${pair(2, "B")}`;
  for (const text of [
    // rings, and transistors that drive each other
    "R1 A B 1k\nR2 B C 1k\nR3 C A 1k",
    "Q1 A B GND\nQ2 B A GND\nR1 V A 1k\nR2 V B 1k",
    "Q1 Q A GND\nQ2 R B GND\nR1 V Q 1k\nR2 V R 1k\nR3 R A 10k\nR4 Q B 10k\nSW1 A GND\nSW2 B GND\npin U.Q Q input",
    "Q1 A B E\nR1 V A 1k\nR2 E B 1k",
    "Q1 A B GND\nR1 A N 1k\nR2 N V 1k\nQ2 D E GND\nR3 D N 1k\nport B\nport E",
    "M1 V G A\nM2 A H GND\nport G\nport H",
    "M1 A V B\nM2 A V B",
    // round a bridge: a pin, a port, what goes on from there, more in series, a third pair, two resistors under it
    `${two}\nL1 A B 1m\npin W.I A input`,
    `${two}\nL1 A B 1m\nport B`,
    `${two}\nL1 A B 1m\nR1 A D 1k\nC1 D GND 1n\npin W.I D input`,
    `${two}\nL1 A N 1m\nR1 N B 1`,
    `${two}\n${pair(3, "C")}\nR1 A B 100\nR2 B C 100\nR3 C A 100`,
    `${pair(1, "A", "G", "S")}\n${pair(2, "B", "G", "T")}\nR1 S GND 1\nR2 T GND 1\nL1 A B 1m`,
    `${pair(1, "A")}\nM21 B G2 V pmos\nM22 B H2 GND\npin U.G2 G2 output\npin U.H2 H2 output\nL1 A B 1m`,
    `${two}\nL1 A B 1m\nR1 G1 X 1k\nR2 G1 Y 1k\nC1 X GND 1n\nC2 Y GND 1n\npin W.X X input\npin W.Y Y input`,
  ]) {
    const { doc, l, diagnostics } = laid(`power V 5\n${text}`);
    assert.deepEqual(diagnostics, [], text);
    assert.equal(l.aka.size, 0, text); assert.ok(l.joined.length, text);
    assert.equal(l.elements.length, doc.elements.length, text);
    assert.deepEqual(l.ports.map((p) => p.net).sort(), [...doc.ports.keys()].sort(), text); // no circle is left where its name went on
    for (const net of l.joined) {
      assert.equal(l.netLabels.filter((t) => t.text === net).length, 1, `${text}: ${net} has one name`);
      for (const w of l.wires.filter((w) => w.net === net)) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((v) => v !== w) }), false, `${text}: each line of ${net} is needed`);
    }
    assert.equal(clash(l), null, text);
    for (const w of l.wires) assert.ok(!w.net.includes("\u2060"), text);
  }
});

test("where there is no room for a line from one to the other, or it would go across too many, both have the name of the net", () => {
  // a net in many pieces is easier to read by its names than by lines all over the drawing
  const text = "pin U.O A output\n" + [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `VR${k} A W${k} GND 10k\npin U.A${k} W${k} analog`).join("\n"), { doc, l } = laid(text);
  assert.ok(l.aka.size > 5 && [...l.aka.values()].every((n) => n === "A")); assert.ok(connectionsHold(doc, l));
  const labels = l.netLabels.filter((t) => t.text === "A");
  assert.ok(labels.length > 6);
  for (const t of labels) assert.equal(connectionsHold(doc, { ...l, netLabels: l.netLabels.filter((o) => o !== t) }), false);
  assert.equal(connectionsHold(doc, { ...l, netLabels: l.netLabels.map((o) => (o === labels[0] ? { ...o, text: "else" } : o)) }), false);
});

test("the current goes along a line that was led round, too", () => {
  const { doc, l } = laid("power V 5\nR1 A B 1k\nR2 B C 1k\nR3 C A 1k\nV1 A GND 5V\nR4 B GND 1k"), run = simulate(doc), net = l.joined[0]!, m = momentOf(doc, l, run, run.t.at(-1)!);
  for (const w of l.wires.filter((w) => w.net === net && !w.ref && w.y1 !== w.y2)) assert.ok(m.flows.some((f) => f.includes(`M${w.x1} ${w.y1}V${w.y2}`) || f.includes(`M${w.x1} ${w.y2}V${w.y1}`)), `${net}: ${JSON.stringify(w)}`);
});

test("keys between lines that are pulled and lines that are read are drawn as a matrix, by themselves or with a diode each", () => {
  const cells = [1, 2, 3].flatMap((r) => [1, 2].map((c) => [r, c] as const)), text = (key: (r: number, c: number) => string) => ["power V 5", ...cells.map(([r, c]) => key(r, c)), "R1 V C1 10k", "R2 V C2 10k", ...[1, 2, 3].map((r) => `pin U.R${r} R${r} open-drain`), "pin U.C1 C1 input", "pin U.C2 C2 input"].join("\n");
  for (const key of [(r: number, c: number) => `SW${r}${c} R${r} C${c}`, (r: number, c: number) => `SW${r}${c} C${c} R${r}`, (r: number, c: number) => `SW${r}${c} R${r} _${r}${c}\nD${r}${c} C${c} _${r}${c}`]) {
    const { doc, l, diagnostics } = laid(text(key)), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
    assert.deepEqual(diagnostics, []);
    for (const [r, c] of cells) { assert.equal(at(`SW${r}${c}`).x, at(`SW1${c}`).x); assert.equal(at(`SW${r}${c}`).y, at(`SW${r}1`).y); }
    assert.ok(at("SW11").y < at("SW21").y && at("SW21").y < at("SW31").y && at("SW11").x < at("SW12").x);
    // lines that only cross are not joined, and each that goes down is needed
    for (const w of l.wires.filter((w) => l.webs.includes(w.net))) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((v) => v !== w) }), false);
  }
  // LEDs in a grid stand in the same way, whichever way round their lines are
  const lit = laid([...cells.map(([r, c]) => `LED${r}${c} R${r} C${c} 1.8V`), ...[1, 2, 3].map((r) => `pin U.R${r} R${r} output`), ...[1, 2].map((c) => `pin U.C${c} C${c} open-drain`)].join("\n")), one = (ref: string) => lit.l.elements.find((e) => e.el.ref === ref)!;
  for (const [r, c] of cells) { assert.equal(one(`LED${r}${c}`).x, one(`LED1${c}`).x); assert.equal(one(`LED${r}${c}`).y, one(`LED${r}1`).y); }
  // and with a resistor between each line down and its pin, which is on the way to that
  const led = laid([...cells.map(([r, c]) => `LED${r}${c} C${c} R${r} 2V`), "R1 P1 C1 220", "R2 C2 P2 220", ...[1, 2, 3].map((r) => `pin U.R${r} R${r} output`), "pin U.C1 P1 output", "pin U.C2 P2 output"].join("\n")), stands = (ref: string) => led.l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual([led.diagnostics, connectionsHold(led.doc, led.l), led.l.aka.size], [[], true, 0]);
  for (const [r, c] of cells) { assert.equal(stands(`LED${r}${c}`).x, stands(`LED1${c}`).x); assert.equal(stands(`LED${r}${c}`).y, stands(`LED${r}1`).y); }
  for (const [k, ref] of ["R1", "R2"].entries()) assert.ok(stands(ref).x > stands(`LED3${k + 1}`).x && stands(ref).y > stands("LED31").y && !stands(ref).vertical);
  // so it is with keys that have a diode each
  const both = laid(["power V 5", ...cells.map(([r, c]) => `SW${r}${c} R${r} _${r}${c}\nD${r}${c} C${c} _${r}${c}`), "R1 V C1 10k", "R2 V C2 10k", "R3 C1 P1 220", ...[1, 2, 3].map((r) => `pin U.R${r} R${r} open-drain`), "pin U.C1 P1 input", "pin U.C2 C2 input"].join("\n")), key = (ref: string) => both.l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual([both.diagnostics, both.l.aka.size], [[], 0]);
  for (const [r, c] of cells) { assert.equal(key(`SW${r}${c}`).x, key(`SW1${c}`).x); assert.equal(key(`D${r}${c}`).y, key(`SW${r}1`).y); }
  // the current finds its way round over three keys that are pressed, and what comes to each parting leaves it
  const doc = parse(readFileSync("examples/key-ghost.glyph", "utf8")), { layout: l } = layout(doc, true), { flows } = momentOf(doc, l!, simulate(doc), 1.5e-3), x = (ref: string) => l!.elements.find((e) => e.el.ref === ref)!.x;
  const rail = l!.rails.get("ROW1")!, tap = (ref: string) => l!.wires.find((w) => w.net === "ROW1" && w.x1 === w.x2 && w.x1 < x(ref) && w.x1 > x(ref) - 90)!.x1;
  assert.ok(flows.some((f) => f.includes(`M${tap("SW2")} ${rail}H${tap("SW1")}`) || f.includes(`M${tap("SW1")} ${rail}H${tap("SW2")}`)));
  assert.ok(!flows.some((f) => f.includes(`M0 ${rail}H`) || f.includes(`${rail}H0"`)));
});

test("what is between two supplies stands on the lower one, whichever is written first", () => {
  for (const ends of ["LOW HIGH", "HIGH LOW"]) {
    const { doc, l, diagnostics } = laid(`power LOW 3.3\npower HIGH 5\nR1 ${ends} 1k`), at = (net: string) => l.supplies.find((s) => s.net === net)!;
    assert.deepEqual(diagnostics, []);
    assert.ok(at("HIGH").y < at("LOW").y && at("LOW").label!.y > at("LOW").y);
    assert.ok(connectionsHold(doc, l));
  }
});

test("the current of a branch goes down to it, and what comes to the parting is what leaves it", () => {
  const doc = parse("power V 5\npin U.O A output\nR1 A GND 1k\nR2 A B 1k\nR3 A C 1k\nR4 B GND 1k\npin U.I B input\nR5 C GND 1k\nQ1 X C GND\nR6 V X 1k\n@drive\ntime 1m\nU.O on 0..1m"), { layout: l } = layout(doc, true), run = simulate(doc), o = l!.offs.find((o) => o.net === "A")!;
  const { flows } = momentOf(doc, l!, run, 0.5e-3);
  assert.ok(flows.some((f) => f.includes(`M${o.x} ${o.y}V${o.to}`)));
  assert.ok(flows.some((f) => f.includes(`M${o.x} ${o.to}H`)));
});

test("chains from a line with no other way on stand on it or hang from it, and leave the row to the rest", () => {
  const { l, diagnostics } = laid("power V 5\npin U.O N output\nR1 N A 1k\nLED1 A GND\nR2 V B 1k\nLED2 B N\nR3 N F 1k\nC1 F GND 1n\npin W.I F input"), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(["R1", "LED1", "R2", "LED2", "R3"].map((r) => at(r).vertical), [true, true, true, true, false]);
  assert.equal(at("R1").x, at("LED1").x); assert.equal(at("R2").x, at("LED2").x);
  assert.ok(at("R2").y < at("LED2").y && at("LED2").y < at("R3").y && at("R3").y < at("R1").y && at("R1").y < at("LED1").y);
  // where the row has room for it, it stays there
  assert.equal(laid("pin U.O N output\nR1 N A 1k\nLED1 A GND").l.elements[0]!.vertical, false);
});

test("what is under the emitter of a transistor goes on from there as a line of its own; of a PNP, over it", () => {
  for (const [q, up, down, way] of [["Q1 C B E", "V", "GND", 1], ["Q1 C B E pnp", "GND", "V", -1], ["M1 C B E", "V", "GND", 1]] as const) {
    const { doc, l, diagnostics } = laid(`power V 5\npin U.O B output\n${q}\nLED1 ${way > 0 ? "V C" : "C GND"}\nR1 E ${down} 100\nR2 E F 1k\nC1 F GND 1n\npin U.I F input`), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!, t = at(q.slice(0, 2)), pin = (n: string) => l.boxes.flatMap((b) => b.pins).find((p) => p.pin.name === n)!;
    assert.deepEqual(diagnostics, []);
    assert.equal(at("R1").x, t.x); assert.equal(at("LED1").x, t.x);
    assert.ok(way * (t.y - at("LED1").y) > 0 && way * (at("R1").y - t.y) > 0);
    assert.equal(at("R2").y, pin("I").y); assert.ok(way * (pin("I").y - pin("O").y) > 0);
    // and with its collector straight on the supply
    const bare = laid(`power V 5\npin U.O B output\n${q.replace(" C ", ` ${up} `)}\nR1 E ${down} 100\nport E`);
    assert.deepEqual(bare.diagnostics, []); assert.equal(bare.l.ports.length, 1);
    assert.ok(connectionsHold(doc, l));
  }
});

test("text cannot become markup", () => {
  const { svg } = draw('title <script>x</script>\nR1 A GND 1k "<b onload=\'1\'>&"');
  assert.ok(svg && !/<script|<b /.test(svg));
});

test("the choice of a standard changes only the symbols: of resistors, switches and transistors", () => {
  for (const [f, changed] of [["button", ["R1", "SW1"]], ["relay", ["R1", "R2", "Q1", "D1"]], ["i2c-shift", ["R1", "R2", "M1"]]] as const) {
    const text = readFileSync(`examples/${f}.glyph`, "utf8");
    const a = draw(text, { symbols: "ansi" }).svg!.split("\n"), b = draw(text, { symbols: "iec" }).svg!.split("\n");
    assert.equal(a.length, b.length);
    const refs = a.flatMap((s, i) => (s === b[i] ? [] : [/id="([^"]+)"/.exec(a.slice(0, i + 1).findLast((t) => t.startsWith("<g id"))!)![1]!]));
    assert.deepEqual([...new Set(refs)].sort(), changed.filter((r) => text.includes(`\n${r} `)).sort(), f);
  }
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

test("elements between the same two lines hang one under another, and each is joined at both ends", () => {
  const { doc, l, diagnostics } = laid("R1 A B 1k\nC1 B A 1n\nD1 A B\nR2 B GND 1k\nport A\nport B");
  const [r, c, d] = ["R1", "C1", "D1"].map((n) => l.elements.find((e) => e.el.ref === n)!);
  assert.deepEqual([diagnostics, r!.x === c!.x && c!.x === d!.x, r!.y < c!.y && c!.y < d!.y, r!.round, c!.flip, d!.flip], [[], true, true, undefined, true, false]);
  for (const ref of ["C1", "D1"]) for (const w of l.wires.filter((w) => w.ref === ref)) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((v) => v !== w) }), false);
});

test("a transistor that drives another: the second one's base is at the height of the first one's collector", () => {
  const { l, diagnostics } = laid("power V 5\nR1 IN B1 10k\nQ1 X B1 GND\nR2 V X 10k\nQ2 Y X GND\nR3 V Y 1k\nM3 D Y V pmos\nR4 D GND 100\nport IN\npin U.OUT D input");
  const at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual([diagnostics, at("Q2").y, at("M3").y, l.boxes[0]!.pins[0]!.y], [[], l.rails.get("X"), l.rails.get("Y"), l.rails.get("D")]);
  assert.ok(at("Q1").x < at("Q2").x && at("Q2").x < at("M3").x);
});

test("pins at a supply or at ground: each beside its part, after the others, with the parts still in one piece", () => {
  const { doc, l, diagnostics } = laid("power V 3.3\nR1 V A 1k\nR2 V B 1k\npin U.A A open-drain\npin U.B B open-drain\npin U.G GND power\npin W.V V power\npin W.A A input\npin W.B B input\npin W.AD GND input\npin X.G GND power\npin X.A A input\npin X.V V power");
  assert.deepEqual([diagnostics, l.boxes.map((b) => [b.id, b.pins.map((p) => p.pin.name).join()])], [[], [["U", "A,B,G"], ["W", "A,B,V,AD"], ["X", "A,G,V"]]]);
  for (const id of ["U.G", "W.V", "W.AD", "X.G", "X.V"]) {
    const s = l.supplies.find((s) => s.ref === id)!, t = l.terminals.find((t) => t.ref === id)!, b = l.boxes.find((b) => b.part === id.split(".")[0])!;
    assert.ok(t.x === b.edge && (s.x - t.x) * b.dir < 0 && (s.net === "GND" ? s.y > t.y : s.y < t.y), id);
    assert.equal(connectionsHold(doc, { ...l, supplies: l.supplies.filter((v) => v !== s) }), false, id);
  }
  // a part with nothing else is drawn too; what drives is not put on a supply
  assert.equal(laid("power V 5\npin U.V V power\npin U.G GND power").l.boxes.length, 1);
  assert.match(draw("power V 5\nR1 V A 1k\npin U.A V output").diagnostics[0]!.message, /nothing can drive/);
});

const BRIDGE = "power V 5\nM1 A G V pmos\nM2 A G GND\nM3 B H V pmos\nM4 B H GND\nL1 A B 1m 10\npin U.G G output\npin U.H H output";

test("two transistors on one net, from a supply and from ground, stand one over the other", () => {
  for (const q of ["M1 A G V pmos\nM2 A G GND\npin U.G G output", "M1 A G V pmos\nM2 A H GND\npin U.G G output\npin U.H H output", "Q1 A G V pnp\nQ2 A H GND\nR1 I G 1k\nR2 J H 1k\npin U.G I output\npin U.H J output"]) {
    const { doc, l, diagnostics } = laid(`power V 5\n${q}\nR3 A B 1k\nC1 B GND 1n\npin W.I A input`), [over, under] = l.elements.filter((e) => /^[QM]/.test(e.el.ref));
    assert.deepEqual(diagnostics, []);
    assert.equal(over!.x, under!.x); assert.ok(over!.y < l.rails.get("A")! && l.rails.get("A")! < under!.y);
    assert.ok(connectionsHold(doc, l));
  }
});

test("a bridge is a letter H: its right half the left one mirrored, with what is between them in the middle", () => {
  const { doc, l, diagnostics } = laid(BRIDGE), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual(diagnostics, []);
  assert.deepEqual(["M1", "M2", "M3", "M4"].map((r) => Boolean(at(r).mirror)), [false, false, true, true]);
  assert.deepEqual([at("M1").x, at("M3").x, at("M1").y, at("M2").y], [at("M2").x, at("M4").x, at("M3").y, at("M4").y]);
  assert.ok(Math.abs(at("L1").x - (at("M1").x + at("M3").x) / 2) <= 5, "in the middle, but for the grid");
  for (let k = 0; k < l.wires.length; k++) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((_, i) => i !== k) }), false, `without wire ${k}`);
});

test("what is on the ends of what is in a bridge: side by side with it under it, or between it and the transistors", () => {
  const { doc, l, diagnostics } = laid(`${BRIDGE}\nC1 B A 1n\nR1 A B 1k\nD1 A V\nD2 GND A\nD3 B V\nR2 B N 10\nC2 N GND 1n`), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual(diagnostics, []); assert.ok(connectionsHold(doc, l));
  for (let k = 0; k < l.wires.length; k++) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((_, i) => i !== k) }), false, `without wire ${k}`);
  assert.ok(at("C1").x === at("L1").x && at("R1").x === at("L1").x && at("L1").y < at("C1").y && at("C1").y < at("R1").y);
  assert.ok(at("M1").x < at("D1").x && at("D1").x === at("D2").x && at("D1").x < at("C1").x && at("C1").x < at("D3").x && at("D3").x < at("M3").x);
  assert.ok(at("D1").y < at("L1").y && at("L1").y < at("D2").y && at("R2").y < at("C2").y);
});

test("what goes on from a collector is a line at its height: to a part, or to the base of another transistor", () => {
  for (const [q, up, down] of [["Q1 C B GND", "V", "GND"], ["Q1 C B V pnp", "GND", "V"]] as const) {
    const { doc, l, diagnostics } = laid(`power V 5\npin U.O B output\n${q}\nR1 ${up} C 1k\nR2 C D 1k\nC1 D GND 1n\nR3 ${down} C 10k\npin W.I D input`), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
    assert.deepEqual(diagnostics, []); assert.ok(connectionsHold(doc, l));
    assert.deepEqual([at("R2").vertical, at("R2").y, l.boxes.find((b) => b.part === "W")!.pins[0]!.y, l.rails.get("D")], [false, l.rails.get("C"), l.rails.get("C"), l.rails.get("C")]);
    assert.ok(at("R1").x < at("R3").x && at("R3").x < at("R2").x && at("R2").x < at("C1").x);
  }
  const two = laid("power V 12\npin U.O A output\nR1 A B 1k\nQ1 C B GND\nR2 V D 10k\nR3 C D 4.7k\nQ2 E D V pnp\nR4 E GND 1k\npin W.I E input"), y = (ref: string) => two.l.elements.find((e) => e.el.ref === ref)!.y;
  assert.deepEqual(two.diagnostics, []); assert.ok(y("Q2") === y("R3") && y("Q2") < y("Q1"));
  // with a line under its emitter too, that one is clear of what hangs from the other
  const both = laid("power V 5\nport I\nC1 I B 1u\nR1 V B 47k\nR2 B GND 10k\nQ1 C B E\nR3 V C 4.7k\nR4 E GND 1k\nC2 E GND 10u\nC3 C O 1u\nR5 O GND 100k\nport O");
  assert.deepEqual(both.diagnostics, []); assert.equal(both.l.ports.length, 2);
});

test("another transistor drives one of a pair, or both, and in a bridge the same on either side", () => {
  const half = (n: number, net: string, both: boolean) => `Q${n} G${n} B${n} GND\nR${n} I${n} B${n} 1k\nR${n}0 V G${n} 1k\nM${n}1 ${net} G${n} V pmos\nM${n}2 ${net} ${both ? `G${n}` : `H${n}`} GND\npin U.P${n} I${n} output${both ? "" : `\npin U.H${n} H${n} output`}`;
  for (const both of [false, true]) {
    const one = laid(`power V 12\n${half(1, "A", both)}\nR9 A GND 1k`), at = (l: typeof one.l, ref: string) => l.elements.find((e) => e.el.ref === ref)!;
    assert.deepEqual(one.diagnostics, []); assert.ok(connectionsHold(one.doc, one.l));
    assert.equal(at(one.l, "M11").x, at(one.l, "M12").x); assert.ok(at(one.l, "Q1").x < at(one.l, "M11").x && at(one.l, "M11").y < at(one.l, "M12").y);
    const two = laid(`power V 12\n${half(1, "A", both)}\n${half(2, "B", both)}\nL1 A B 1m`);
    assert.deepEqual(two.diagnostics, []); assert.ok(connectionsHold(two.doc, two.l));
    for (const k of ["1", "2", "11", "12"]) { const kind = k.length > 1 ? "M" : "Q", [a, b] = k.length > 1 ? [at(two.l, `M1${k[1]}`), at(two.l, `M2${k[1]}`)] : [at(two.l, "Q1"), at(two.l, "Q2")]; assert.ok(a.y === b.y && !a.mirror && b.mirror, kind + k); }
  }
});

test("the line under both halves of a bridge is a row right under it, from one to the other and on to a part", () => {
  const text = BRIDGE.replaceAll(" GND", " S") + "\nR1 S GND 1", { doc, l, diagnostics } = laid(text + "\nR2 S D 1k\nC1 D GND 1n\npin U.A D analog"), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual(diagnostics, []); assert.ok(connectionsHold(doc, l));
  for (const m of ["M2", "M4"]) assert.equal(at(m).span[1], l.rails.get("S"));
  assert.ok(Math.abs(at("R1").x - (at("M2").x + at("M4").x) / 2) <= 5 && at("R1").y > l.rails.get("S")! && at("M4").x < at("R2").x && at("R2").x < at("C1").x);
  assert.deepEqual(l.boxes.map((b) => [b.dir, b.pins.map((p) => p.pin.name).join()]), [[-1, "G"], [1, "H,A"]]);
  assert.deepEqual(laid(text).diagnostics, []);
  // what the rows have no place for is drawn all the same
  for (const more of ["R3 V S 1k", "R2 S D 1k\nport D\npin U.A S analog", "R2 S D 1k\nQ1 E D GND\nR3 V E 1k"]) { const r = laid(`${text}\n${more}`); assert.deepEqual(r.diagnostics, [], more); assert.ok(connectionsHold(r.doc, r.l), more); }
});

test("a potentiometer stands at the beginning of the line of its wiper, the higher of its ends up", () => {
  for (const [ends, flip] of [["V W GND", false], ["GND W V", true], ["V W VV", true]] as const) {
    const { doc, l, diagnostics } = laid(`power V 5\npower VV 12\nVR1 ${ends} 10k 30%\nR1 W B 1k\nC1 B GND 1n\npin U.A B analog`), [vr, r] = l.elements;
    assert.deepEqual(diagnostics, []); assert.ok(connectionsHold(doc, l));
    assert.equal(vr!.flip, flip); assert.ok(vr!.x < r!.x && vr!.y === l.rails.get("W"));
    for (let k = 0; k < l.wires.length; k++) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((_, i) => i !== k) }), false, `without wire ${k}`);
  }
  for (const [text, told] of [["VR1 V W GND", /from end to end/], ["VR1 V W GND 10k 120%", /from end to end/]] as const) assert.match(draw(`power V 5\n${text}`).diagnostics.at(-1)!.message, told, text);
});

test("a base, a gate or a wiper on a supply, on ground or on another end of its own is drawn, too", () => {
  for (const text of ["VR1 V GND W 10k\nR1 W GND 1k", "R1 V A 1k\nVR1 A A B 10k\nR2 B GND 1k", "VR1 V W W 10k\nR1 W GND 1k", "J1 D S S\nR1 V D 1k\nR2 S GND 1k", "J1 V GND S\nR1 S GND 1k", "Q1 B B GND\nR1 V B 1k", "Q1 C GND E\nR1 V C 1k\nR2 E N 1k\nV1 GND N 3V", "M1 D V GND\nR1 V D 1k"]) for (const live of [false, true]) {
    const doc = parse(`power V 5\n${text}`), { layout: l, diagnostics } = layout(doc, live);
    assert.deepEqual([...doc.diagnostics, ...diagnostics], [], text);
    assert.ok(connectionsHold(doc, l!), text);
    assert.equal(l!.aka.size + l!.joined.length, 1, text); assert.ok([...l!.aka.values()].every((n) => n === "GND" || n === "V"), text); // only those that have their symbol there
    for (const k of l!.wires.keys()) if (l!.wires[k]!.x1 !== l!.wires[k]!.x2 || l!.wires[k]!.y1 !== l!.wires[k]!.y2) assert.equal(connectionsHold(doc, { ...l!, wires: l!.wires.filter((_, i) => i !== k) }), false, `${text}: without wire ${k}`);
  }
  assert.match(parse("Q1 C B C").diagnostics[0]!.message, /two ends of Q1 are on C/);
});

test("what goes on from an end of a potentiometer to a supply or to ground is in line with it; anything else has a line round it", () => {
  const text = "power V 5\nR1 V A 1k\nVR1 A W B 10k 40%\nR2 B GND 2.2k\npin U.A W analog", { doc, l, diagnostics } = laid(text), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual(diagnostics, []); assert.equal(l.aka.size, 0);
  assert.ok(at("R1").y < at("VR1").y && at("VR1").y < at("R2").y && at("R1").x === at("VR1").x && at("R2").x === at("VR1").x);
  for (let k = 0; k < l.wires.length; k++) assert.equal(connectionsHold(doc, { ...l, wires: l.wires.filter((_, i) => i !== k) }), false, `without wire ${k}`);
  // the higher end is up, however it is written
  const other = laid("power V 5\nR1 V A 1k\nVR1 GND W A 10k 40%\npin U.A W analog"), vr = other.l.elements.find((e) => e.el.ref === "VR1")!;
  assert.ok(vr.flip && other.l.elements.find((e) => e.el.ref === "R1")!.y < vr.y);
  for (const more of ["R1 V A 1k\nR3 A GND 1k\nVR1 A W GND 10k", "pin U.O A output\npin U.P B output\nVR1 A W B 10k", "C1 B GND 100n\nVR1 B W GND 10k"]) {
    const r = laid(`power V 5\n${more}\npin U.A W analog`);
    assert.deepEqual(r.diagnostics, [], more); assert.equal(r.l.aka.size, 0, more); assert.ok(r.l.joined.length, more);
  }
});

test("a port that is not drawn is told with the line it is on", () => {
  const { diagnostics } = laid("power V 5\nR1 V C 1k\nR2 A B 1k\nQ1 C B GND npn\nport C\nport B\nport A");
  assert.deepEqual(diagnostics, [{ line: 6, severity: "warning", message: "B is not at an end of the row: its port is not drawn" }]);
});

test("a frame goes round what is one part in truth, with its name, and round nothing else", () => {
  const T = "power VDD 3.3\npart MCU 3.3V\npin MCU.A SIG output\nR1 SIG OUT 1k\nD1 GND OUT 5V\nC1 OUT GND 100p\nR2 OUT GND 10k\n";
  const { l, diagnostics } = laid(`${T}frame "guard" D1 C1`), [f] = l.frames, at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.deepEqual(diagnostics, []);
  for (const ref of ["D1", "C1"]) assert.ok(at(ref).x > f!.x1 && at(ref).x < f!.x2 && at(ref).y > f!.y1 && at(ref).y < f!.y2, ref);
  for (const ref of ["R1", "R2"]) assert.ok(!(at(ref).x > f!.x1 && at(ref).x < f!.x2 && at(ref).y > f!.y1 && at(ref).y < f!.y2), ref);
  assert.equal(clash(l), null);
  assert.match(draw(`${T}frame "guard" D1 C1`).svg!, /<g class="frame"><rect [^>]*><text [^>]*>guard</);
  // the circuit is where it was
  assert.deepEqual(l.elements, laid(T).l.elements);
  const among = laid(`${T}frame "guard" D1 R2`);
  assert.deepEqual([among.l.frames.length, among.diagnostics.map((d) => d.message)], [0, ['C1 stands among what the frame "guard" is round: it is left out']]);
  assert.match(parse(`${T}frame "guard" D9`).diagnostics[0]!.message, /there is no D9/);
  assert.match(parse(`${T}frame "a" D1\nframe "b" D1 C1`).diagnostics[0]!.message, /D1 is in a frame already/);
  assert.match(parse(`${T}frame D1`).diagnostics[0]!.message, /a frame is/);
  const put = `${T}frame "guard" D1 C1\n@text ja\nframe "保護"`;
  assert.deepEqual([parse(put).diagnostics, parse(put, "ja").frames[0]!.name], [[], "保護"]);
});

test("the frames of the examples have nothing of others on them, whether they move or not", () => {
  for (const f of examples) for (const lang of ["ja", "en"] as const) for (const live of [false, true]) {
    const doc = parse(readFileSync(`examples/${f}`, "utf8"), lang);
    if (doc.frames.length) assert.equal(clash(layout(doc, live).layout!), null, `${f} ${lang} ${live}`);
  }
});

test("what begins with a source that goes by the line before it stands beside that line", () => {
  const { l } = laid("V1 IN GND 1V\nR1 IN B 1k\nR2 B GND 1k\nG1 C GND B GND 40mS\nR3 C GND 1k"), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!;
  assert.ok(at("G1").x > at("R2").x && at("G1").y === at("R2").y && l.rails.get("C") === l.rails.get("B"));
  assert.equal(clash(l), null);
  // not where a pin is at the end of one of them
  const { l: apart } = laid("part MCU 3.3V\npin MCU.A OUT analog\nV1 IN GND 1V\nR1 IN GND 1k\nG1 OUT GND IN GND 1mS\nR3 OUT GND 1k");
  assert.notEqual(apart.rails.get("OUT"), apart.rails.get("IN"));
});

test("one voltage or current is drawn over another where that is asked for", () => {
  const T = "V1 IN GND ±1V 1kHz\nR1 IN OUT 1k\nC1 OUT GND 160n\n@drive\ntime 4m\n@show\n", graph = (line: string) => { const { svg, diagnostics } = still(`${T}${line}`); return { said: diagnostics.map((d) => d.message), way: svg!.match(/class="dot way"/g)?.length ?? 0, titles: [...svg!.matchAll(/<text class="lane t"[^>]*>([^<]*)</g)].slice(-2).map((m) => m[1]) }; };
  const loop = graph("xy IN OUT 2m..4m");
  assert.deepEqual([loop.said, loop.way], [[], 4], "a loop, with the way it goes round");
  assert.match(loop.titles.join(), /OUT.*,.*IN/);
  assert.deepEqual([graph("xy IN R1 2m..4m").said, graph("xy IN IN").way], [[], 0]);
  assert.match(graph("xy IN Z").said[0]!, /^Z is no net and no element/);
  assert.match(graph("xy IN OUT 9m..10m").said[0]!, /after the end/);
  assert.match(still("V1 IN GND 5V\nR1 IN GND 1k\n@show\nxy IN R1").diagnostics[0]!.message, /nothing moves here/);
});

test("two transistors that share only the line of their emitters face each other", () => {
  const half = (k: number, more = "") => `R${k} VCC C${k} 10k\nR${k + 4} IN${k} B${k} 1k\nQ${k} C${k} B${k} E 100\nV${k} IN${k} GND 1V\n${more}`, T = "power VCC 5\npower VEE -5\n";
  const pair = (text: string) => { const { l } = laid(text), at = (ref: string) => l.elements.find((e) => e.el.ref === ref)!; return { l, one: at("Q1"), other: at("Q2") }; };
  for (const tail of ["R3 E VEE 10k", "I1 E VEE 1mA", "Q3 E B3 VEE 100\nR9 GND B3 10k", "R3 E VEE 10k\nC1 E GND 1u"]) for (const live of [false, true]) {
    const doc = parse(`${T}${half(1)}${half(2)}${tail}`), { layout: l } = layout(doc, live), at = (ref: string) => l!.elements.find((e) => e.el.ref === ref)!;
    assert.deepEqual(doc.diagnostics, []); assert.ok(l && connectionsHold(doc, l), tail); assert.equal(clash(l), null, tail);
    assert.ok(at("Q2").mirror && !at("Q1").mirror && at("Q1").y === at("Q2").y && at("Q1").x < at("Q2").x && l.aka.size === 0, tail);
  }
  // not where something else goes from one side to the other, nor where they are of two kinds
  for (const text of [`${T}${half(1)}${half(2)}R3 E VEE 10k\nR4 C1 C2 1k`, `${T}${half(1)}${half(2).replace("E 100", "E 100 pnp")}R3 E VEE 10k`]) assert.ok(!pair(text).other.mirror, text);
});
