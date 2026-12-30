import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { layout } from "../src/layout.ts";
import { logicOf, NUMBERS } from "../src/logic.ts";
import { valueAt } from "../src/measure.ts";
import { parse } from "../src/parse.ts";
import { fights, simulate } from "../src/sim.ts";
import { still } from "../src/still.ts";
import "../src/languages.ts";
import { clash } from "./clash.ts";

/** A part with these pins, each on a net of its own, the outputs with a resistor to ground. */
const circuit = (name: string, inputs: string[], outputs: string[], drive: string) => [
  "part MCU 5V", `part U1 5V ${name}`, ...inputs.flatMap((n, k) => [`pin MCU.${n} N${k} output`, `pin U1.${n} N${k} input`]),
  ...outputs.flatMap((n, k) => [`pin U1.${n} Q${k} output`, `R${k + 1} Q${k} GND 10k`]), "@drive", drive].join("\n");
const run = (text: string) => { const doc = parse(text); assert.deepEqual(doc.diagnostics.filter((d) => d.severity === "error"), [], text); return { doc, r: simulate(doc) }; };
/** The outputs at a time, as ones and noughts. */
const seen = ({ r }: ReturnType<typeof run>, many: number, t: number) => Array.from({ length: many }, (_, k) => (valueAt(r, r.v.get(`Q${k}`)!, t) > 2.5 ? 1 : 0)).join("");
const eight = ["QA", "QB", "QC", "QD", "QE", "QF", "QG", "QH"];

test("a shift register takes in one bit at a time and shows them all at once", () => {
  // 1 0 1 1 0 0 1 0, a millisecond each; the clock goes up in the middle of each
  const bits = [1, 0, 1, 1, 0, 0, 1, 0], data = bits.flatMap((b, k) => (b ? [`MCU.SER on ${k + 1}m..${k + 2}m`] : [])).join("\n");
  const c = run(circuit("74HC595", ["SER", "SRCLK", "RCLK"], eight, `time 14m\n${data}\nMCU.SRCLK on 1.5m..1.7m every 1m times 8\nMCU.RCLK on 10m..10.2m`));
  assert.equal(seen(c, 8, 9.9e-3), "00000000");
  assert.equal(seen(c, 8, 10.1e-3), "01001101"); // the one sent first has gone furthest
  // what is on the last one goes on to the next, and all of them take over what was there before the clock went up
  const two = run(["part MCU 5V", "part U1 5V 74HC595", "part U2 5V 74HC595", "pin MCU.D D output", "pin MCU.C C output", "pin MCU.L L output", "pin U1.SER D input", "pin U1.SRCLK C input", "pin U1.RCLK L input", "pin U1.QH' E output", "pin U2.SER E input", "pin U2.SRCLK C input", "pin U2.RCLK L input", "pin U2.QA Q0 output", "pin U2.QB Q1 output", "R1 Q0 GND 10k", "R2 Q1 GND 10k", "@drive", "time 14m", "MCU.D on 1m..2m", "MCU.C on 1.5m..1.7m every 1m times 9", "MCU.L on 11m..11.2m"].join("\n"));
  assert.equal(seen(two, 2, 12e-3), "10");
});

test("a shift register lets go of its outputs, and forgets what was shifted", () => {
  const c = run(circuit("74HC595", ["SER", "SRCLK", "RCLK", "OE", "SRCLR"], ["QA", "QB"], "time 10m\nMCU.SRCLR on 0..5m 5.5m..10m\nMCU.SER on 0..10m\nMCU.SRCLK on 1m..1.5m\nMCU.RCLK on 2m..2.5m 6m..6.5m\nMCU.OE on 3m..4m"));
  assert.deepEqual([1.8e-3, 2.8e-3, 3.5e-3, 4.5e-3, 5.8e-3, 6.8e-3].map((t) => seen(c, 2, t)), ["00", "10", "00", "10", "10", "00"]);
  assert.deepEqual(c.r.frees.get("U1.QA")!.map((e) => [Math.round(e[0] * 1e4) / 10, e[1]]), [[3, true], [4, false]]);
  assert.ok(Math.abs(valueAt(c.r, c.r.i.get("U1.QA")!, 3.5e-3)) < 1e-7);
  assert.ok(Math.abs(valueAt(c.r, c.r.i.get("U1.QA")!, 2.8e-3) - 5 / 10050) < 1e-7); // out of it, over its 50 Ω
});

test("one that takes in eight at once hands them on from the last", () => {
  const c = run(circuit("74HC165", ["SH/LD", "CLK", "INH", "A", "F", "H"], ["QH", "QH'"], "time 12m\nMCU.SH/LD on 0..1m 1.2m..12m\nMCU.A on 0..2m\nMCU.F on 0..2m\nMCU.H on 0..2m\nMCU.CLK on 2.5m..2.7m every 1m times 9\nMCU.INH on 11.2m..12m"));
  assert.equal(Array.from({ length: 9 }, (_, k) => seen(c, 1, (2.4 + k) * 1e-3)).join(""), "101000010"); // H G F E D C B A, and what is at SER
  assert.equal(seen(c, 2, 3e-3), "01");
});

test("one of eight is Low, by three bits, and none while it is off", () => {
  const Y = Array.from({ length: 8 }, (_, k) => `Y${k}`), c = run(circuit("74HC138", ["A", "B", "C", "G2A"], Y, "time 10m\nMCU.A on 1m..2m 3m..4m 5m..6m 7m..8m\nMCU.B on 2m..4m 6m..8m\nMCU.C on 4m..8m\nMCU.G2A on 9m..10m"));
  for (let k = 0; k < 8; k++) assert.equal(seen(c, 8, (k + 0.5) * 1e-3), "11111111".slice(0, k) + "0" + "11111111".slice(k + 1));
  assert.equal(seen(c, 8, 9.5e-3), "11111111");
});

test("one of ten is High, the next with each clock", () => {
  const Q = [...Array.from({ length: 10 }, (_, k) => `Q${k}`), "CO"], c = run(circuit("CD4017", ["CLK", "CLR"], Q, "time 16m\nMCU.CLK on 1m..1.5m every 1m times 14\nMCU.CLR on 15.2m..15.4m"));
  for (let k = 0; k < 15; k++) assert.equal(seen(c, 11, (k + 0.8) * 1e-3), Array.from({ length: 10 }, (_, j) => Number(j === k % 10)).join("") + Number(k % 10 < 5), `after ${k}`);
  assert.equal(seen(c, 11, 15.8e-3), "10000000001");
});

test("what cannot be such a part is told", () => {
  const errors = (text: string) => parse(text).diagnostics.map((d) => `${d.severity}: ${d.message}`);
  const pins = "pin U1.SER D input\npin U1.SRCLK C input\npin U1.RCLK L input";
  assert.deepEqual(errors(`part U1 74HCT595 5V\n${pins}`), []);
  assert.equal(parse(`part U1 74HCT595 5V max 6V\n${pins}`).pins[0]!.volts, 5);
  for (const [text, want] of [
    [`part U1 5V 74HC999\n${pins}`, "what is inside a 74HC999 is not known here"],
    [`part U1 5V 74HC595\n${pins}\npin U1.Q0 X output`, "a 74HC595 has no Q0: it has SER, SRCLK"],
    [`part U1 5V 74HC595\n${pins}\npin U1.QA X input`, "QA of a 74HC595 is an output"],
    ["part U1 5V 74HC595\npin U1.SER D input", "U1 needs its SRCLK, RCLK too"],
    [`part U1 5V 74HC595\n${pins}\npin U1.QA X output\n@drive\nU1.QA on 0..1m`, "U1.QA goes by the inputs of U1"],
  ] as const) assert.ok(errors(text).some((e) => e.includes(want)), `${want}: ${errors(text)}`);
  for (const n of NUMBERS) { const l = logicOf(`74HC${n}`)!; assert.equal(new Set([...l.inputs, ...l.outputs]).size, l.inputs.length + l.outputs.length); assert.ok(Object.keys(l.idle).every((k) => l.inputs.includes(k))); }
});

test("they are drawn right, whatever the length of their names, and do not fight", () => {
  for (const n of NUMBERS) {
    const l = logicOf(`74HC${n}`)!, name = `A_LONG_NAME`, text = [`part ${name} 3.3V 74HCT${n} max 6V 35mA`, "part MCU 3.3V", ...l.inputs.flatMap((p, k) => [`pin ${name}.${p} N${k} input`, `pin MCU.${p} N${k} output`]), ...l.outputs.flatMap((p, k) => [`pin ${name}.${p} Q${k} output`, `R${k} Q${k} A${k} 330`, `LED${k} A${k} GND 2V`]), "@drive", `MCU.${l.inputs[0]} on 1m..2m`].join("\n"), doc = parse(text);
    assert.deepEqual(doc.diagnostics, []);
    const { layout: drawn, diagnostics } = layout(doc, true);
    assert.deepEqual([diagnostics, connectionsHold(doc, drawn!), clash(drawn!), fights(doc)], [[], true, null, []]);
    assert.ok(!/NaN|undefined/.test(still(text).svg!));
  }
});
