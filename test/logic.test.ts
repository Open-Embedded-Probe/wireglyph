import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { bytesOf } from "../src/decode.ts";
import { layout } from "../src/layout.ts";
import { isSink, logicOf, TYPES } from "../src/logic.ts";
import { oversOf, readingOf, reads, valueAt } from "../src/measure.ts";
import { momentOf } from "../src/moving.ts";
import { parse } from "../src/parse.ts";
import { fights, MODEL, pinId, simulate, type Run } from "../src/sim.ts";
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

test("gates, and those that let go of their lines, go by their tables", () => {
  const two = "time 4m\nMCU.1A on 1m..2m 3m..4m\nMCU.1B on 2m..4m", at = [0.5, 1.5, 2.5, 3.5].map((t) => t * 1e-3), of = (name: string, ins: string[], drive = two) => { const c = run(circuit(name, ins, ["1Y"], drive)); return at.map((t) => seen(c, 1, t)).join(""); };
  for (const [name, want] of [["74HC00", "1110"], ["74HC02", "1000"], ["74HC08", "0001"], ["74HC32", "0111"], ["74HC86", "0110"]] as const) assert.equal(of(name, ["1A", "1B"]), want, name);
  const one = "time 4m\nMCU.1A on 1m..2m 3m..4m";
  for (const [name, want] of [["74HC04", "1010"], ["74HC14", "1010"], ["74HC125", "0101"], ["74HC126", "0101"]] as const) assert.equal(of(name, ["1A"], one), want, name);
  for (const [name, away] of [["74HC125", "2m..4m"], ["74HC126", "0..2m"]] as const) assert.deepEqual(run(circuit(name, ["1A", "1OE"], ["1Y"], `${one}\nMCU.1OE on ${away}`)).r.frees.get("U1.1Y")!.map((e) => [Math.round(e[0] * 1e3), e[1]]), [[2, true]], name);
  const Y = Array.from({ length: 8 }, (_, k) => `Y${k + 1}`), A = Y.map((y) => `A${y[1]}`);
  for (const [name, want] of [["74HC541", "10000001"], ["74HC540", "01111110"]] as const) { const c = run(circuit(name, [...A, "OE2"], Y, "time 4m\nMCU.A1 on 0..4m\nMCU.A8 on 0..4m\nMCU.OE2 on 2m..4m")); assert.equal(seen(c, 8, 1e-3), want); assert.equal(seen(c, 8, 3e-3), "00000000"); }
});

test("eight lines go on the way they are told", () => {
  const text = (a: string, b: string, dir: string) => ["power VCC 5", "part MCU 5V", "part U1 5V 74HC245", `pin U1.DIR ${dir} input`, `pin U1.${a}3 IN input`, "pin MCU.D IN output", `pin U1.${b}3 Q0 output`, "R1 Q0 GND 10k", "@drive", "time 2m", "MCU.D on 1m..2m"].join("\n");
  for (const [a, b, dir] of [["A", "B", "VCC"], ["B", "A", "GND"]] as const) { const c = run(text(a, b, dir)); assert.equal([0.5e-3, 1.5e-3].map((t) => seen(c, 1, t)).join(""), "01"); assert.equal([0.5e-3, 1.5e-3].map((t) => seen(run(text(a, b, dir === "VCC" ? "GND" : "VCC")), 1, t)).join(""), "00"); }
  assert.ok(still(`title x\n${text("A", "B", "VCC")}`).svg);
});

test("an input goes by the levels of its kind", () => {
  // 0 V to 5 V and back in 10 ms: when the output of an inverter falls and when it rises again
  const at = (name: string) => { const c = run(["part U1 5V " + name, "V1 IN GND 2.5V ±2.5V 100Hz", "pin U1.1A IN input", "pin U1.1Y Q0 output", "R1 Q0 GND 10k", "@drive", "time 10m"].join("\n")); return c.r.drives.get("U1.1Y")!.filter((e) => e[0] > 0).slice(0, 3).map((e) => valueAt(c.r, c.r.v.get("IN")!, e[0])); };
  for (const [name, up, down] of [["74HC04", 2.5, 2.5], ["74HC14", 3, 1.75], ["74HCT04", 2, 0.8]] as const) { const v = at(name); assert.ok(v.some((x) => Math.abs(x - up) < 0.08) && v.some((x) => Math.abs(x - down) < 0.08), `${name} ${v}`); }
});

test("those that hold bits and those that count", () => {
  const D = Array.from({ length: 8 }, (_, k) => `D${k + 1}`), Q = D.map((d) => `Q${d[1]}`), data = "time 6m\nMCU.D1 on 0..2m\nMCU.D8 on 2m..6m";
  const latch = run(circuit("74HC573", ["LE", ...D], Q, `${data}\nMCU.LE on 1m..3m`)), edge = run(circuit("74HC574", ["CLK", ...D], Q, `${data}\nMCU.CLK on 1m..3m`));
  assert.deepEqual([0.5, 1.5, 2.5, 4].map((t) => seen(latch, 8, t * 1e-3)), ["00000000", "10000000", "00000001", "00000001"]);
  assert.deepEqual([0.5, 1.5, 2.5, 4].map((t) => seen(edge, 8, t * 1e-3)), ["00000000", "10000000", "10000000", "10000000"]);
  const clock = "time 20m\nMCU.CLK on 1m..1.5m every 1m times 18", number = (c: ReturnType<typeof run>, many: number, t: number) => parseInt([...seen(c, many, t)].reverse().join(""), 2), four = ["QA", "QB", "QC", "QD"];
  const c161 = run(circuit("74HC161", ["CLK", "CLR"], [...four, "RCO"], `${clock}\nMCU.CLR on 0..17.7m`)), c163 = run(circuit("74HC163", ["CLK", "CLR"], four, `${clock}\nMCU.CLR on 0..17.7m`));
  assert.deepEqual([0.5, 5.2, 15.2, 16.2, 17.2, 17.8].map((t) => number(c161, 4, t * 1e-3)), [0, 5, 15, 0, 1, 0]);
  assert.deepEqual([5.2, 15.2].map((t) => seen(c161, 5, t * 1e-3)[4]), ["0", "1"]);
  assert.deepEqual([17.2, 17.8, 18.2].map((t) => number(c163, 4, t * 1e-3)), [1, 1, 0]);
  const load = run(circuit("74HC161", ["CLK", "LOAD", "A", "D"], four, `${clock}\nMCU.LOAD on 0..2.8m 3.2m..20m\nMCU.A on 0..20m\nMCU.D on 0..20m`));
  assert.deepEqual([2.9, 3.1, 4.1].map((t) => number(load, 4, t * 1e-3)), [2, 9, 10]);
  const c393 = run(circuit("74HC393", ["1CLK"], ["1QA", "1QB", "1QC", "1QD"], clock.replace("MCU.CLK", "MCU.1CLK"))), c4040 = run(circuit("74HC4040", ["CLK", "CLR"], [...four, "QE", "QF", "QG", "QH", "QI", "QJ", "QK", "QL"], `${clock}\nMCU.CLR on 19m..19.2m`));
  assert.deepEqual([1.2, 1.7, 16.7].map((t) => number(c393, 4, t * 1e-3)), [0, 1, 0]); // as the clock goes down
  assert.deepEqual([1.2, 1.7, 16.7, 18.7, 19.1].map((t) => number(c4040, 12, t * 1e-3)), [0, 1, 16, 18, 0]);
  const shift = run(circuit("74HC164", ["A", "CLK", "CLR"], eight, "time 9m\nMCU.A on 0..2m\nMCU.CLK on 1m..1.5m every 1m times 4\nMCU.CLR on 0..7m"));
  assert.deepEqual([1.2, 2.2, 4.2, 7.5].map((t) => seen(shift, 8, t * 1e-3)), ["10000000", "01000000", "00010000", "00000000"]);
  const flip = run(circuit("74HC74", ["1D", "1CLK", "1PRE", "1CLR"], ["1Q", "1Q'"], "time 8m\nMCU.1D on 0.5m..1.5m\nMCU.1CLK on 1m..1.2m 2m..2.2m\nMCU.1PRE on 0..3m 3.5m..8m\nMCU.1CLR on 0..5m 5.5m..8m"));
  assert.deepEqual([0.8, 1.8, 2.8, 4, 6].map((t) => seen(flip, 2, t * 1e-3)), ["01", "10", "01", "10", "01"]);
});

test("those that choose, and the digits of a CD4511", () => {
  const four = ["1Y0", "1Y1", "1Y2", "1Y3"], bits = "time 5m\nMCU.1A on 1m..2m 3m..4m\nMCU.1B on 2m..4m", one = run(circuit("74HC139", ["1A", "1B", "1G"], four, `${bits}\nMCU.1G on 4m..5m`));
  assert.deepEqual([0.5, 1.5, 2.5, 3.5, 4.5].map((t) => seen(one, 4, t * 1e-3)), ["0111", "1011", "1101", "1110", "1111"]);
  const D = Array.from({ length: 8 }, (_, k) => `D${k}`), of8 = run(circuit("74HC151", ["A", "B", "C", "G", ...D], ["Y", "W"], "time 10m\nMCU.A on 1m..2m 3m..4m 5m..6m 7m..8m\nMCU.B on 2m..4m 6m..8m\nMCU.C on 4m..8m\nMCU.G on 8m..10m\nMCU.D0 on 0..10m\nMCU.D3 on 0..10m\nMCU.D6 on 0..10m"));
  assert.equal(Array.from({ length: 9 }, (_, k) => seen(of8, 2, (k + 0.5) * 1e-3)[0]).join(""), "100100100"); assert.equal(seen(of8, 2, 9e-3), "01");
  const of2 = run(circuit("74HC157", ["A/B", "1A", "1B"], ["1Y"], "time 4m\nMCU.A/B on 2m..4m\nMCU.1A on 0..1m\nMCU.1B on 3m..4m"));
  assert.equal([0.5, 1.5, 2.5, 3.5].map((t) => seen(of2, 1, t * 1e-3)).join(""), "1001");
  const digit = run(circuit("CD4511", ["A", "B", "C", "D"], [..."abcdefg"], "time 11m\nMCU.A on 1m..2m 3m..4m 5m..6m 7m..8m 9m..10m\nMCU.B on 2m..4m 6m..8m 10m..11m\nMCU.C on 4m..8m\nMCU.D on 8m..11m"));
  assert.deepEqual(Array.from({ length: 11 }, (_, k) => seen(digit, 7, (k + 0.5) * 1e-3)), ["1111110", "0110000", "1101101", "1111001", "0110011", "1011011", "0011111", "1110000", "1111111", "1110011", "0000000"]);
});

test("more of them: wide gates, buffers in fours, flip-flops, and those that go either way", () => {
  const ms = (c: ReturnType<typeof run>, many: number, at: number[]) => at.map((t) => seen(c, many, t * 1e-3)), D = Array.from({ length: 8 }, (_, k) => `D${k + 1}`);
  // all High from 1 ms, one of them Low again from 2 ms, none from 3 ms
  for (const [name, ins, out, want] of [["74HC10", ["1A", "1B", "1C"], "1Y", "1011"], ["74HC11", ["1A", "1B", "1C"], "1Y", "0100"], ["74HC27", ["1A", "1B", "1C"], "1Y", "1001"], ["74HC20", ["1A", "1B", "1C", "1D"], "1Y", "1011"], ["74HC21", ["2A", "2B", "2C", "2D"], "2Y", "0100"], ["74HC30", [..."ABCDEFGH"], "Y", "1011"], ["74HC132", ["1A", "1B"], "1Y", "1011"]] as const)
    assert.equal(ms(run(circuit(name, [...ins], [out], `time 4m\n${ins.map((n, k) => `MCU.${n} on 1m..${k ? 3 : 2}m`).join("\n")}`)), 1, [0.5, 1.5, 2.5, 3.5]).join(""), want, name);
  for (const [name, want] of [["74HC244", "10"], ["74HC240", "01"]] as const) { const c = run(circuit(name, ["1A1", "1A4", "1OE"], ["1Y1", "1Y4"], "time 4m\nMCU.1A1 on 0..4m\nMCU.1OE on 2m..4m")); assert.deepEqual(ms(c, 2, [1, 3]), [want, "00"], name); }
  const eight273 = run(circuit("74HC273", ["CLK", "CLR", ...D], D.map((d) => `Q${d[1]}`), "time 5m\nMCU.CLR on 0..4m\nMCU.CLK on 1m..2m 3m..3.5m\nMCU.D1 on 0..1.5m\nMCU.D8 on 1.5m..5m"));
  assert.deepEqual(ms(eight273, 8, [0.5, 1.8, 2.8, 3.8, 4.5]), ["00000000", "10000000", "10000000", "00000001", "00000000"]);
  assert.deepEqual(ms(run(circuit("74HC175", ["CLK", "1D", "4D"], ["1Q", "1Q'", "4Q", "4Q'"], "time 3m\nMCU.CLK on 1m..2m\nMCU.4D on 0..3m")), 4, [0.5, 1.5]), ["0101", "0110"]);
  const three = "MCU.A on 1m..2m 3m..4m 5m..6m 7m..8m\nMCU.B on 2m..4m 6m..8m", Y = Array.from({ length: 8 }, (_, k) => `Y${k}`), of8 = run(circuit("74HC238", ["A", "B", "C"], Y, `time 8m\n${three}\nMCU.C on 4m..8m`));
  for (let k = 0; k < 8; k++) assert.equal(seen(of8, 8, (k + 0.5) * 1e-3), Y.map((_, j) => Number(j === k)).join(""));
  assert.equal(ms(run(circuit("74HC153", ["A", "B", "1C1", "1C2", "2C3"], ["1Y", "2Y"], `time 4m\n${three}\nMCU.1C1 on 0..4m\nMCU.1C2 on 0..4m\nMCU.2C3 on 0..4m`.replace(" 5m..6m 7m..8m", "").replace(" 6m..8m", ""))), 2, [0.5, 1.5, 2.5, 3.5]).join(" "), "00 10 10 01");
  // up twice from 14, by 15 to 0, and down three times
  const four = ["QA", "QB", "QC", "QD"], updown = run(circuit("74HC193", ["UP", "DOWN", "LOAD", "B", "C", "D"], [...four, "CO", "BO"], "time 9m\nMCU.B on 0..9m\nMCU.C on 0..9m\nMCU.D on 0..9m\nMCU.LOAD on 0.5m..9m\nMCU.UP on 0..1m 1.5m..2m 2.5m..9m\nMCU.DOWN on 0..4m 4.5m..5m 5.5m..6m 6.5m..9m"));
  assert.deepEqual(ms(updown, 6, [0.2, 1.7, 2.2, 3, 4.2, 4.7, 5.7, 7]), ["011111", "111111", "111101", "000011", "000010", "111111", "011111", "101111"]);
  const either = run(circuit("74HC194", ["CLK", "S0", "S1", "A", "SL"], four, "time 7m\nMCU.CLK on 1m..1.5m every 1m times 6\nMCU.A on 0..7m\nMCU.SL on 5.5m..7m\nMCU.S0 on 0..3.5m\nMCU.S1 on 0..1.7m 4.5m..7m"));
  assert.deepEqual(ms(either, 4, [1.2, 2.2, 3.2, 4.2, 5.2, 6.2]), ["1000", "0100", "0010", "0010", "0100", "1001"]);
  // 0110 and 0111 is 1101; 1111 and 1 is 10000
  assert.deepEqual(ms(run(circuit("74HC283", ["C0", "A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"], ["S1", "S2", "S3", "S4", "C4"], "time 2m\nMCU.A1 on 1m..2m\nMCU.A2 on 0..2m\nMCU.A3 on 0..2m\nMCU.A4 on 1m..2m\nMCU.B1 on 0..1m\nMCU.B2 on 0..1m\nMCU.B3 on 0..1m\nMCU.C0 on 1m..2m")), 5, [0.5, 1.5]), ["10110", "00001"]);
  // eight bits, shown from 9.5 ms; the last one goes on with the clock, or half a clock later
  const store = run(circuit("74HC4094", ["DATA", "CP", "STROBE"], [...Array.from({ length: 8 }, (_, k) => `Q${k}`), "QS1", "QS2"], "time 11m\nMCU.DATA on 0.7m..1.7m 2.7m..3.7m\nMCU.CP on 1m..1.5m every 1m times 8\nMCU.STROBE on 9.5m..10m"));
  assert.deepEqual(ms(store, 10, [7.8, 8.2, 8.8, 9.7, 10.5]), ["0000000000", "0000000010", "0000000011", "0000010111", "0000010111"]);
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
  for (const n of TYPES) { const l = logicOf(n); if (!l || l.switcher || l.ports || l.feed || l.mux || l.pump || l.pair || l.both || l.asks || l.gives || l.follows || l.clocked || l.eye || l.keeps || l.chops || l.plain || (l.power && !isSink(l.power) && l.power.bare)) continue; assert.equal(new Set([...l.inputs, ...l.outputs]).size, l.inputs.length + l.outputs.length); assert.ok(Object.keys(l.idle).every((k) => l.inputs.includes(k))); }
});

test("they are drawn right, whatever the length of their names, and do not fight", () => {
  for (const n of TYPES) {
    const l = logicOf(n); if (!l || l.switcher || l.ports || l.feed || l.mux || l.pump || l.pair || l.both || l.asks || l.gives || l.follows || l.clocked || l.eye || l.keeps || l.chops || l.plain || (l.power && !isSink(l.power) && l.power.bare)) continue;
    const sinks = l.power && isSink(l.power), name = `A_LONG_NAME`, text = [`part ${name} 3.3V ${n.replace("74HC", "74HCT")} max 60V 3.5A`, "part MCU 3.3V", ...l.inputs.flatMap((p, k) => [`pin ${name}.${p} N${k} input`, `pin MCU.${p} N${k} output`]), ...l.outputs.flatMap((p, k) => [`pin ${name}.${p} Q${k} ${(sinks || l.drains?.includes(p) || p === l.guard?.flag || p === "DISCH") ? "open-drain" : "output"}`, `R${k} Q${k} A${k} 330`, (sinks || l.drains?.includes(p) || p === l.guard?.flag || p === "DISCH") ? `LED${k} VCC A${k} 2V` : `LED${k} A${k} GND 2V`]), ...(l.power ? ["power VCC 5", `pin ${name}.${l.power.from} VCC power`] : []), ...(l.guard ? ["power VCC 5", `pin ${name}.${l.guard.from} VCC power`, `pin ${name}.${l.guard.set} SET analog`, "R99 SET GND 56k"] : []), ...(l.reads?.pairs ? [`pin ${name}.${l.reads.pins[0]} SA analog`, `pin ${name}.${l.reads.pins[1]} SB analog`, "R98 SA GND 1k", "R97 SB GND 1k"] : []), "@drive", `MCU.${l.inputs[0]} on 1m..2m`].join("\n"), doc = parse(text);
    assert.deepEqual(doc.diagnostics, []);
    const { layout: drawn, diagnostics } = layout(doc, true);
    assert.deepEqual([diagnostics, connectionsHold(doc, drawn!), clash(drawn!), fights(doc)], [[], true, null, []]);
    assert.ok(!/NaN|undefined/.test(still(text).svg!));
  }
});

/** What is at the outputs of an IC after each of these: the inputs that are High, from what it held before. */
const after = (type: string, ...steps: string[]): string[] => {
  const l = logicOf(type)!; let held: boolean[] = Array(l.bits).fill(false), was = (n: string) => l.idle[n] ?? false;
  return steps.map((step) => {
    const high = step.split(" "), now = (n: string) => (high.includes(n) || (high.includes(`-${n}`) ? false : l.idle[n] ?? false)), before = was;
    held = l.next?.(held, now, (n) => now(n) && !before(n), (n) => !now(n) && before(n), () => 0) ?? held; was = now;
    return l.outputs.map((_, k) => { const v = l.out(held, now, k); return v === null ? "-" : Number(v); }).join("");
  });
};
test("the names of the other series, and of single gates, stand for the same", () => {
  for (const [name, same] of [["CD4011BE", "74HC00"], ["TC4001BP", "74HC02"], ["HEF4093BP", "74HC132"], ["CD40106BE", "74HC14"], ["CD4069UBE", "74HC04"], ["SN74HC595N", "74HC595"], ["TC74HC4051AP", "74HC4051"], ["TC7S08F", "74LVC1G08"], ["TC7SH14FU", "74LVC1G14"], ["74LVC2G14", "74HC14"], ["74LS06", "74LS05"]] as const) { assert.ok(logicOf(same), same); assert.equal(logicOf(name), logicOf(same), name); }
  assert.deepEqual([logicOf("74LS47")!.levels, logicOf("74AHCT1G14")!.levels, logicOf("74LVC1G14")!.levels], [[0.8, 2], [0.8, 2], undefined]);
  for (const [n, want] of [["1G00", "1110"], ["1G02", "1000"], ["1G08", "0001"], ["1G32", "0111"], ["1G86", "0110"]] as const) assert.equal(after(`74LVC${n}`, "", "A", "B", "A B").join(""), want, n);
  for (const [n, want] of [["1G04", "10"], ["1G14", "10"], ["1G17", "01"], ["1G34", "01"], ["1G06", "01"], ["1G07", "10"], ["1G125", "01"], ["1G126", "01"]] as const) assert.equal(after(`74LVC${n}`, "", "A").join(""), want, n); // where one pulls, that is a 1
  assert.deepEqual([after("74LVC1G125", "OE A"), after("74LVC1G126", "-OE A"), after("74LVC1G79", "D", "D CLK", "CLK", "", "CLK")], [["-"], ["-"], ["0", "1", "1", "1", "0"]]);
});
test("more of the logic ICs go by their tables", () => {
  const n4 = (x: string, v: number, from = 0) => [0, 1, 2, 3].filter((k) => (v >> k) & 1).map((k) => `${x}${k + from}`).join(" "), abc = (v: number) => ["A", "B", "C", "D"].filter((_, k) => (v >> k) & 1).join(" ");
  for (const [n, want] of [["74HC03", "0001"], ["74HC7266", "1001"]] as const) assert.equal(after(n, "", "1A", "1B", "1A 1B").map((x) => x[0]).join(""), want, n);
  assert.deepEqual([after("74HC4075", "", "1C")[1]!, after("CD4072", "", "2D")[1]!, after("74HC4002", "", "2D")[1]!, after("74HC4050", "3A")[0]!], ["100", "01", "10", "001000"]);
  // counts to 9
  assert.deepEqual(after("74HC160", ...Array.from({ length: 10 }, (_, k) => [`${k}`, "CLK"]).flat()).filter((_, k) => k % 2).slice(7), ["00010", "10011", "00000"]);
  assert.equal(after("74HC162", "A -LOAD", "A -LOAD CLK", "-CLR", "-CLR CLK").join(" "), "00000 10000 10000 00000"); // cleared with the clock
  assert.equal(after("74HC190", "", "CLK", "D/U", "D/U CLK", "D/U", "D/U CLK", "A D -LOAD", "").join(" "), "000001 100001 100001 000011 000010 100101 100110 100110");
  assert.equal(after("74HC191", "D/U", "D/U CLK", "CTEN D/U", "CTEN D/U CLK").join(" "), "000010 111101 111101 111101");
  // J and K, as the clock goes down
  assert.equal(after("74HC112", "1J 1CLK", "1J", "1K 1CLK", "1K", "1J 1K 1CLK", "1J 1K", "-1CLR", "-1PRE").map((x) => x[0]).join(""), "01100101");
  assert.equal(after("74HC73", "2J 2CLK", "2J", "2CLK", "", "-2CLR").map((x) => x[2]).join(""), "01110");
  assert.equal(after("CD4013", "D1", "D1 CLOCK1", "RESET1", "SET1", "SET1 RESET1").map((x) => x.slice(0, 2)).join(" "), "01 10 01 10 11");
  // which is the larger
  for (const [a, b, want] of [[5, 5, "010"], [6, 5, "001"], [7, 8, "100"], [0, 15, "100"]] as const) assert.equal(after("74HC85", `${n4("A", a)} ${n4("B", b)}`)[0], want, `${a} ${b}`);
  assert.deepEqual([after("74HC85", "IA<B -IA=B")[0], after("74HC85", "IA>B -IA=B")[0], after("74HC85", "IA<B IA>B -IA=B")[0], after("74HC85", "-IA=B")[0]], ["100", "001", "000", "101"]);
  assert.deepEqual([after("74HC688", "P3 Q3")[0], after("74HC688", "P3")[0], after("74HC688", "OE")[0]], ["0", "1", "1"]);
  // the highest that is Low
  const all = Array.from({ length: 8 }, (_, k) => `I${k}`), but = (...off: number[]) => all.filter((_, k) => !off.includes(k)).join(" ");
  assert.deepEqual([but(), but(0), but(2, 5), but(7), `EI ${but(3)}`].map((x) => after("74HC148", x)[0]), ["11110", "11101", "01001", "00001", "11111"]);
  assert.deepEqual([[], [1], [3, 9]].map((off: number[]) => after("74HC147", Array.from({ length: 9 }, (_, k) => k + 1).filter((k) => !off.includes(k)).map((k) => `A${k}`).join(" "))[0]), ["1111", "0111", "0110"]);
  assert.deepEqual([after("74HC42", n4("A", 7))[0], after("74HC42", n4("A", 12))[0]], ["1111111011", "1111111111"]);
  assert.deepEqual(after("74HC259", "S0 S1 D", "D G", "D", "", "-CLR G", "S1 D -CLR"), ["00010000", "00010000", "10010000", "00010000", "00000000", "00100000"]);
  assert.deepEqual([after("74HC158", "1A 2B")[0], after("74HC257", "1A 2B A/B")[0], after("74HC257", "1A G")[0]], ["0111", "0100", "----"]);
  assert.equal(after("CD4021", "PL D7 D5", "", "CP", "", "CP DS", "", "CP").map((x) => x[2]).join(""), "1100110");
  // a digit, where a 1 pulls: its segment is lit
  assert.deepEqual([0, 6, 9, 15].map((v) => after("74LS47", abc(v))[0]), ["1111110", "0011111", "1110011", "0000000"]);
  assert.deepEqual([after("74LS47", "-RBI")[0], after("74LS47", "A -RBI")[0], after("74LS47", "-LT")[0], after("74LS47", "-BI -LT")[0]], ["0000000", "0110000", "1111111", "0000000"]);
  assert.deepEqual([after("74HC4060", ...Array.from({ length: 16 }, () => ["CLKI", ""]).flat()).at(-3)!, after("74HC4060", ...Array.from({ length: 16 }, () => ["CLKI", ""]).flat()).at(-1)!.slice(0, 5), after("74HC4060", "CLR CLKI")[0]!.slice(0, 3)], ["011000000000", "01010", "010"]);
});

test("a 74HC4060 makes its own clock with a resistor and a capacitor, and a 74HC4066 lets a voltage through", () => {
  const c = run("power VCC 5\npart U1 5V 74HC4060\npin U1.CLKI X input\npin U1.CLKO' N1 output\npin U1.CLKO N2 output\npin U1.QD Q0 output\nR1 Q0 GND 10k\nR2 M X 100k\nR3 M N1 10k\nC1 M N2 100n\n@drive\ntime 40m"), turns = c.r.drives.get("U1.CLKO")!.map((e) => e[0]);
  assert.ok(Math.abs((turns.at(-1)! - turns.at(-3)!) / 2.2e-3 - 1) < 0.02, `${turns.at(-1)! - turns.at(-3)!}`); // 2.2 RC
  assert.equal(c.r.drives.get("U1.QD")!.length, 2);
  const s = run("power VCC 5\npart MCU 5V\npart U1 5V 74HC4066\npin MCU.D A output\npin U1.1C A input\npin U1.1A IN input\npin U1.1B Q0 output\nV1 IN GND 2V\nR1 Q0 GND 950\n@drive\ntime 2m\nMCU.D on 1m..2m"), at = (t: number) => valueAt(s.r, s.r.v.get("Q0")!, t);
  assert.ok(Math.abs(at(0.5e-3)) < 1e-6 && Math.abs(at(1.5e-3) - 1.9) < 1e-3);
});

test("a one-shot gives a pulse as long as its resistor and capacitor say, and begins anew when asked again", () => {
  const ends = (type: string, drive: string, more = "pin U1.1A A input") => run(`power VCC 5\npart MCU 5V\npart U1 5V ${type}\npin MCU.D A output\n${more}\npin U1.1RCEXT X open-drain\npin U1.1Q Q0 output\nR1 VCC X 100k\nC1 X GND 100n\nR2 Q0 GND 10k\n@drive\ntime 30m\n${drive}`).r.drives.get("U1.1Q")!.map((e) => e[0] * 1e3);
  const near = (got: number[], want: number[], what: string) => { assert.equal(got.length, want.length, `${what}: ${got}`); got.forEach((v, k) => assert.ok(Math.abs(v - want[k]!) < 0.02 * want[k]!, `${what}: ${got}`)); };
  near(ends("74HC4538", "MCU.D on 1m..1.2m"), [1, 7.94], "4538");
  near(ends("74HC4538", "MCU.D on 0..1m 1.2m..30m", "pin U1.1B A input"), [1, 7.94], "4538 by B");
  near(ends("74HC123", "MCU.D on 1m..1.2m"), [1.2, 5.71], "123");
  near(ends("74HC123", "MCU.D on 1m..1.2m", "pin U1.1B A input"), [1, 5.51], "123 by B");
  near(ends("74HC4538", "MCU.D on 1m..1.2m 5m..5.2m"), [1, 11.94], "again");
  near(ends("74HC123", "MCU.D on 1m..3m", "pin U1.1CLR A input"), [1, 3], "cut off"); // it begins as CLR goes up, too
});

test("a line goes on to one of another supply, and what flows in at one end of a switch comes out at the other", () => {
  const got = (part: string, volts: string, pins: string, more: string) => { const { r, doc } = run(`power V3 3.3\npower V5 5\npart MCU ${volts}\npart U1 3.3V ${part}\npin MCU.D X ${more.includes("RX") ? "open-drain" : "output"}\n${pins}\n${more}\n@drive\ntime 2m\nMCU.D on 1m..2m`); assert.deepEqual(doc.diagnostics, []); return { at: (id: string, t: number) => valueAt(r, (r.v.get(id) ?? r.i.get(id))!, t), r }; };
  const near = (a: number, b: number, by = 0.02) => assert.ok(Math.abs(a - b) < by, `${a} ${b}`), both = "pin U1.VCCA V3 power\npin U1.VCCB V5 power";
  for (const [part, a, b] of [["SN74LVC1T45", "A", "B"], ["74LVC8T245", "A3", "B3"]] as const) for (const up of [true, false]) {
    const { at } = got(part, up ? "3.3V" : "5V", `pin U1.${up ? a : b} X input\npin U1.${up ? b : a} Y output\npin U1.DIR ${up ? "V3" : "GND"} input\n${both}`, "R1 Y GND 1M");
    near(at("Y", 0.5e-3), 0); near(at("Y", 1.5e-3), up ? 5 : 3.3);
  }
  for (const part of ["TXS0102", "TXS0104E", "TXS0108E"]) { const { at } = got(part, "3.3V", `pin U1.A2 X input\npin U1.B2 Y output\n${both}`, "R1 Y GND 10M"); assert.ok(at("Y", 0.5e-3) < 0.1); near(at("Y", 1.5e-3), 5); near(at("X", 1.5e-3), 3.3); }
  const { at } = got("PCA9306", "3.3V", "pin U1.SDA1 X input\npin U1.SDA2 Y output\npin U1.VREF1 V3 power\npin U1.VREF2 V5 power", "RX V3 X 4.7k\nR2 V5 Y 4.7k".replace("RX", "R1") + "\nR3 RX GND 1k");
  near(at("X", 0.5e-3), 3.3); near(at("Y", 0.5e-3), 5); assert.ok(at("Y", 1.5e-3) < 0.12);
  near(at("U1.SDA1", 1.5e-3), 1.04e-3, 2e-5); near(at("U1.SDA1", 1.5e-3) + at("U1.SDA2", 1.5e-3), 0, 1e-9); // out towards what pulls
  assert.match(parse("power V3 3.3\npart U1 3.3V TXS0102\npin U1.A1 A input\npin U1.B1 B output\npin U1.VCCA V3 power\nR1 A GND 1k\nR2 B GND 1k").diagnostics.map((d) => d.message).join(), /U1 needs its VCCB/);
  // the ways of a switch for analog voltages too
  const { r } = run("power VCC 5\npart U1 5V 74HC4051\npin U1.A GND input\npin U1.B GND input\npin U1.C GND input\npin U1.X0 IN input\npin U1.X OUT output\nR1 VCC IN 1k\nR2 OUT GND 1k"), i = (id: string) => valueAt(r, r.i.get(id)!, 0);
  assert.ok(i("U1.X") > 2e-3 && Math.abs(i("U1.X0") + i("U1.X")) < 1e-9);
});

test("a switch for USB leads each of its common pins to the one that is chosen", () => {
  const on = (type: string, step: string) => { const l = logicOf(type)!, s = after(type, step)[0]!; return l.outputs.filter((_, k) => s[k] === "1").join(" "); };
  assert.deepEqual([on("CH442E", ""), on("CH442E", "IN"), on("CH442E", "EN# IN")], ["DB S1B DC S1C", "DB S2B DC S2C", ""]);
  assert.deepEqual([on("CH443K", "SEL"), on("CH444G", "IN1"), on("CH444G", "IN0 IN1"), on("CH440G", "IN")], ["COM CH1", "YA S3A YB S3B", "YA S4A YB S4B", "DA S2A DB S2B DC S2C DD S2D"]);
});

/** What two inputs make of a motor's ends: H, L or - for one that has let go; both have a resistor to half of the supply. */
const halves = (type: string, inputs: string[], outs: [string, string], levels: string) => {
  const drive = inputs.flatMap((n, k) => (levels[k] === "1" ? [`MCU.${n} on 0..1m`] : [])), text = ["power VM 6", "power VCC 3.3", "part MCU 3.3V", `part U1 3.3V ${type}`, "pin U1.VM VM power", ...inputs.flatMap((n, k) => [`pin MCU.${n} N${k} output`, `pin U1.${n} N${k} input`]),
    ...outs.flatMap((n, k) => [`pin U1.${n} Q${k} output`, `R${k}1 VM Q${k} 1k`, `R${k}2 Q${k} GND 1k`]), "@drive", "time 1m", ...drive].join("\n");
  const { r } = run(text), v = [0, 1].map((k) => valueAt(r, r.v.get(`Q${k}`)!, 5e-4));
  return v.map((x) => (x > 5.9 ? "H" : x < 0.1 ? "L" : Math.abs(x - 3) < 0.01 ? "-" : "?")).join("");
};
test("a driver of motors goes by the table in its datasheet", () => {
  const all = (type: string, inputs: string[], outs: [string, string], rows: Record<string, string>) => { for (const [levels, want] of Object.entries(rows)) assert.equal(halves(type, inputs, outs, levels), want, `${type} ${levels}`); };
  // the last two are PWM and STBY
  for (const x of ["A", "B"]) all("TB6612FNG", [`${x}IN1`, `${x}IN2`, `PWM${x}`, "STBY"], [`${x}O1`, `${x}O2`], { "1111": "LL", "1101": "LL", "0111": "LH", "0101": "LL", "1011": "HL", "1001": "LL", "0011": "--", "1110": "--", "1010": "--", "0000": "--" });
  for (const x of ["A", "B"]) all("DRV8835", [`${x}IN1`, `${x}IN2`, "MODE"], [`${x}OUT1`, `${x}OUT2`], { "000": "--", "010": "LH", "100": "HL", "110": "LL", "001": "LL", "101": "LL", "111": "LH", "011": "HL" });
  all("TB67H450FNG", ["IN1", "IN2"], ["OUT1", "OUT2"], { "00": "--", "10": "HL", "01": "LH", "11": "LL" });
});

test("a driver leads the current of a coil back to its supply, and needs that supply", () => {
  const text = ["power VM 6", "power VCC 3.3", "part MCU 3.3V", "part U1 3.3V TB67H450", "pin MCU.A N1 output", "pin U1.IN1 N1 input", "pin U1.IN2 GND input", "pin U1.VM VM power", "pin U1.OUT1 Q1 output", "pin U1.OUT2 Q2 output", "L1 Q1 Q2 10m 5.4", "@drive", "time 40m", "MCU.A on 0..20m"].join("\n"), { r } = run(text);
  assert.ok(Math.abs(valueAt(r, r.i.get("L1")!, 19.9e-3) - 1) < 1e-3); // 6 V over 5.4 Ω and twice 0.3 Ω
  assert.ok(Math.abs(valueAt(r, r.i.get("U1.OUT1")!, 19.9e-3) - 1) < 1e-3 && Math.abs(valueAt(r, r.i.get("U1.OUT2")!, 19.9e-3) + 1) < 1e-3);
  const after = valueAt(r, r.v.get("Q2")!, 20.05e-3), under = valueAt(r, r.v.get("Q1")!, 20.05e-3); // a diode each way
  assert.ok(after > 6.9 && after < 7.05 && under < -0.9 && under > -1.05, `${after} ${under}`);
  assert.ok(Math.abs(valueAt(r, r.i.get("U1.VM")!, 19.9e-3) + 1) < 1e-3 && valueAt(r, r.i.get("U1.VM")!, 20.05e-3) > 0.9); // out of its supply, and then back into it
  assert.match(parse(text.replace("pin U1.VM VM power\n", "")).diagnostics[0]!.message, /U1 needs its VM too/);
  assert.match(parse(text.replace("pin U1.IN2 GND input\n", "")).diagnostics[0]!.message, /U1 needs its IN2 too/);
});

test("a ULN2003 pulls to nearly ground, takes a little current, and its COM holds a coil's kick", () => {
  const text = ["power VCC 5", "part MCU 3.3V", "part U1 ULN2003", "pin MCU.A N1 output 0.001", "pin U1.1B N1 input", "pin U1.1C C1 open-drain", "L1 VCC C1 100m 70", "@drive", "time 40m", "MCU.A on 0..20m"], { r } = run(text.join("\n")), at = (id: string, t: number) => valueAt(r, r.i.get(id)!, t), top = (r: { v: Map<string, number[]> }) => Math.max(...r.v.get("C1")!);
  const left = valueAt(r, r.v.get("C1")!, 19.9e-3);
  assert.ok(left > 0.75 && left < 0.95 && Math.abs(at("L1", 19.9e-3) + at("U1.1C", 19.9e-3)) < 1e-6, `${left}`);
  assert.ok(Math.abs(at("U1.1B", 0.01) + 0.7e-3) < 0.02e-3 && Math.abs(at("U1.1B", 0.03)) < 1e-8, `${at("U1.1B", 0.01)}`); // 3.3 V less about 1.4, over 2.7 kΩ
  assert.ok(top(r) > 50);
  const held = top(run([...text.slice(0, 6), "pin U1.COM VCC power", ...text.slice(6)].join("\n")).r);
  assert.ok(held > 6 && held < 7, `${held}`);
  // 1.8 V is not enough for it
  assert.ok(valueAt(run(text.join("\n").replace("3.3V", "1.8V")).r, run(text.join("\n").replace("3.3V", "1.8V")).r.v.get("C1")!, 0.01) > 4.99);
  assert.ok(parse(text.join("\n").replace("open-drain", "output")).diagnostics.some((d) => /1C of a ULN2003 is an open-drain/.test(d.message)));
});

test("a current monitor reads the voltage across a resistor and that of the load, in its steps and up to its limits", () => {
  const reads = (load: number, r1 = 0.1) => {
    const doc = parse(`power VCC 12\nR1 VCC LOW ${r1}\nR2 LOW GND ${load}\npart U1 3.3V INA219\npin U1.VIN+ VCC analog\npin U1.VIN- LOW analog`), r = simulate(doc);
    assert.deepEqual(doc.diagnostics, []);
    return doc.pins.map((p) => readingOf(r, p.reads!, valueAt(r, r.v.get(p.net)!, 0), 0));
  };
  assert.deepEqual(reads(11.9), ["100.00 mV", "11.900 V"]);
  assert.deepEqual(reads(1), ["320.00 mV", "10.908 V"]); // 1.09 V across is more than it can read
  assert.deepEqual(reads(12345.6), ["0.10 mV", "12.000 V"]); // 97 µV
  const errors = (text: string) => parse(`power VCC 12\nR1 VCC LOW 1\npart U1 INA219\n${text}`).diagnostics.map((d) => d.message).join();
  assert.match(errors("pin U1.VIN+ VCC analog"), /needs both VIN\+ and VIN-/);
  assert.match(errors("pin U1.VIN+ VCC input\npin U1.VIN- LOW analog"), /VIN\+ of an INA219 is analog/);
  assert.match(errors("pin U1.OUT VCC analog"), /has no OUT: it has VIN\+, VIN-, SDA/);
  // finer, with a pin of its own for the voltage
  const fine = parse("power VCC 12\nR1 VCC LOW 10m\nR2 LOW GND 4.79\npart U1 3.3V INA226\npin U1.IN+ VCC analog\npin U1.IN- LOW analog\npin U1.VBUS LOW analog"), found = simulate(fine);
  assert.deepEqual([fine.diagnostics, ...fine.pins.map((p) => readingOf(found, p.reads!, valueAt(found, found.v.get(p.net)!, 0), 0))], [[], "25.000 mV", "11.975 V", "11.975 V"]);
  // the pin named first is over the other, though it is on a supply
  const doc = parse("power VCC 12\nR1 VCC LOW 1\nR2 LOW GND 10\npart U1 INA219\npin U1.VIN+ VCC analog\npin U1.VIN- LOW analog"), { layout: drawn } = layout(doc, true);
  assert.deepEqual(drawn!.boxes[0]!.pins.map((p) => p.pin.name), ["VIN+", "VIN-"]);
  assert.deepEqual([connectionsHold(doc, drawn!), clash(drawn!)], [true, null]);
});

test("a converter answers with its number, one bit at a time, for the input it is asked for", () => {
  // the four bits after the start: alone or against its neighbour, and which input
  const answer = (type: string, asked: string, more = "", clocks = 24, v0 = 1.32, v1 = 0.5) => {
    const sent = `000001${asked}`, text = ["power VCC 3.3", "part MCU 3.3V", `part U1 3.3V ${type}`, ...["CS", "CLK", "DIN"].flatMap((n) => [`pin MCU.${n} ${n} output`, `pin U1.${n} ${n} input`]), "pin U1.DOUT OUT output", "R1 VCC OUT 10k", `V1 A GND ${v0}V`, `V2 B GND ${v1}V`, "pin U1.CH0 A analog", "pin U1.CH1 B analog", more,
      "@drive", "time 50u", "MCU.CS on 0..1u 48u..50u", `MCU.CLK on 2.5u..3u every 1u times ${clocks}`, ...[...sent].flatMap((b, k) => (b === "1" ? [`MCU.DIN on ${k + 2}u..${k + 3}u`] : []))].join("\n"), { r, doc } = run(text);
    assert.deepEqual(doc.pins.filter((p) => p.kind === "analog").map((p) => p.bits), type.startsWith("MCP32") ? [12, 12] : [10, 10]);
    return Array.from({ length: clocks }, (_, k) => (valueAt(r, r.v.get("OUT")!, (k + 2.5) * 1e-6 - 5e-9) > 1.65 ? "1" : "0")).join(""); // as the clock goes up
  };
  const twelve = (n: number) => n.toString(2).padStart(12, "0"), free = "1".repeat(11); // the resistor holds it until the Low before the number
  assert.equal(answer("MCP3208", "1000"), `${free}0${twelve(1638)}`);
  assert.equal(answer("MCP3208", "1001"), `${free}0${twelve(620)}`);
  assert.equal(answer("MCP3208", "0000"), `${free}0${twelve(1017)}`); // 0.82 V between them
  assert.equal(answer("MCP3208", "0001"), `${free}0${twelve(0)}`); // the other way round there is nothing under 0
  assert.equal(answer("MCP3208", "1010"), `${free}0${twelve(0)}`); // nothing is wired there
  assert.equal(answer("MCP3204", "1100"), `${free}0${twelve(1638)}`); // four inputs: the first bit makes no difference
  assert.equal(answer("MCP3008", "1000", "", 22), `${free}0${(409).toString(2).padStart(10, "0")}`);
  assert.equal(answer("MCP3208", "1000", "power REF 2\npin U1.VREF REF power"), `${free}0${twelve(2703)}`);
  assert.equal(answer("MCP3208", "1000", "", 24, 5), `${free}0${twelve(4095)}`);
  // with more clocks the same again from the other end, and then nothing
  assert.equal(answer("MCP3208", "1000", "", 38, 1), `${free}0${twelve(1241)}${[...twelve(1241)].reverse().slice(1).join("")}000`);
});

test("a switch for the supply of USB holds the current back, and tells so when that goes on", () => {
  const text = (ohms: string, set = "60k", more = "", drive = "MCU.EN on 0..5m\nSW1 on 20m..40m") => ["power V5 5", "power V33 3.3", "part MCU 3.3V", "part U1 CH217K", "pin MCU.EN EN output", "pin U1.EN# EN input", "pin U1.VIN V5 power", "pin U1.VOUT VBUS output", "pin U1.FLAG# OVC open-drain", "pin U1.ISET SET analog", `R1 SET GND ${set}`, "R2 V33 OVC 10k", `R3 VBUS GND ${ohms}`, `SW1 VBUS GND`, more, "@drive", "time 60m", drive].join("\n");
  const { r } = run(text("10")), v = (net: string, t: number) => valueAt(r, r.v.get(net)!, t), out = (q: typeof r, t: number) => -valueAt(q, q.i.get("U1.VOUT")!, t) * Math.sign(-valueAt(q, q.i.get("U1.VOUT")!, t));
  assert.ok(Math.abs(v("VBUS", 2e-3)) < 1e-3 && Math.abs(v("VBUS", 15e-3) - (5 * 10) / 10.07) < 5e-3, `${v("VBUS", 15e-3)}`);
  const short = out(r, 30e-3), low = v("VBUS", 30e-3); // 60 % of 1 A, and a little for the voltage left over 1 Ω
  assert.ok(Math.abs(short - (0.6 + 0.08 * low)) < 2e-3 && Math.abs(low - short / 1.1) < 0.01, `${short} ${low}`);
  const told = r.drives.get("U1.FLAG#")!; // 8 ms after the short, and until it is over
  assert.deepEqual(told.map(([t, on]) => [Math.round(t * 1e4) / 10, on]), [[28, true], [40, false]]);
  assert.ok(v("OVC", 25e-3) > 3.29 && v("OVC", 35e-3) < 0.1);
  // a resistor too small counts as 22 kΩ; the voltage where a load asks for more than it gives
  const least = run(text("1", "1k", "", "MCU.EN on 0..1m")).r, amps = out(least, 0.05);
  assert.ok(Math.abs(amps - (60 / 22) * (0.6 + 0.08 * amps)) < 0.01, `${amps}`);
  // off with too little at its supply
  assert.ok(Math.abs(valueAt(run(text("10").replace("power V5 5", "power V5 2.1")).r, run(text("10").replace("power V5 5", "power V5 2.1")).r.v.get("VBUS")!, 15e-3)) < 1e-3);
  const errors = (t: string) => parse(t).diagnostics.map((d) => d.message).join();
  assert.match(errors(text("10").replace("R1 SET GND 60k\n", "")), /U1 needs a resistor from SET to GND/);
  assert.match(errors(text("10").replace("pin U1.VIN V5 power\n", "")), /VIN/);
  // names that long do not run into the symbols of the pins
  const doc = parse(text("10")), { layout: drawn } = layout(doc, true);
  assert.deepEqual([connectionsHold(doc, drawn!), clash(drawn!)], [true, null]);
});

test("a 555 with all of its pins goes round as the one drawn on its own, stops by RESET and goes by CONT", () => {
  const parts = "power VCC 5\nR1 VCC DIS 10k\nR2 DIS CAP 47k\nC1 CAP GND 10n\nR3 OUT GND 1k\n", drive = "@drive\ntime 10m", pins = (type: string, more = "") => `${parts}part U1 5V ${type}\npin U1.TRIG CAP input\npin U1.THRES CAP input\npin U1.DISCH DIS open-drain\npin U1.OUT OUT output\n${more}`;
  const rises = (r: ReturnType<typeof run>["r"], id: string) => r.drives.get(id)!.filter(([t, on]) => on && t > 0).map(([t]) => t), period = (t: number[]) => (t.at(-1)! - t[1]!) / (t.length - 2);
  for (const [type, high, empties] of [["NE555", 3.63, 19], ["LMC555", 5 / 1.15, 15]] as const) {
    const { r } = run(pins(type) + drive), alone = run(`${parts}TMR1 OUT CAP CAP DIS 5V ${type}\n${drive}`).r, all = rises(r, "U1.OUT");
    // R1 and R2 charge it from a third to two thirds; R2 and the pin, with what comes through R1, take it back
    const under = (5 * empties) / (10e3 + empties), want = Math.LN2 * 57e3 * 10e-9 + 47e3 * 10e-9 * Math.log((10 / 3 - under) / (5 / 3 - under));
    assert.ok(Math.abs(period(all) / want - 1) < 1e-3, `${type} ${period(all)} ${want}`);
    for (const t of [2.05e-3, 5.13e-3, 8.4e-3]) assert.ok(Math.abs(valueAt(r, r.v.get("CAP")!, t) - valueAt(alone, alone.v.get("CAP")!, t)) < 0.01);
    const v = r.v.get("OUT")!, top = Math.max(...v);
    assert.ok(Math.abs(top - high) < 0.02, `${type} ${top}`);
    assert.ok(Math.min(...v.slice(5)) < 1e-3);
  }
  // half a volt at RESET is Low, and it begins again from an empty capacitor
  const c = run(`${pins("NE555", "part MCU 3.3V\npin MCU.EN EN output\npin U1.RESET EN input\n")}${drive}\nMCU.EN on 1m..5m`).r, on = rises(c, "U1.OUT");
  assert.ok(Math.abs(on[0]! - 1e-3) < 1e-6 && on.at(-1)! < 5e-3 && Math.abs(valueAt(c, c.v.get("OUT")!, 9e-3)) < 1e-3);
  // 10 kΩ at CONT, with the 3.33 kΩ of what is inside: three quarters of two thirds; it goes round between that and half of it
  const at = run(`${pins("NE555", "pin U1.CONT CONT analog\nR4 CONT GND 10k\n")}${drive}`).r, cap = at.v.get("CAP")!.filter((_, k) => at.t[k]! > 3e-3);
  assert.ok(Math.abs(valueAt(at, at.v.get("CONT")!, 1e-3) - 2.5) < 1e-3 && Math.abs(Math.max(...cap) - 2.5) < 0.01 && Math.abs(Math.min(...cap) - 1.25) < 0.01);
  // the high end gives only what its junctions let through: 1.6 V are gone at 100 mA
  const full = simulate(parse("power VCC 5\npart U1 5V NE555\npin U1.TRIG GND input\npin U1.THRES GND input\npin U1.OUT OUT output\nR1 OUT GND 34")), out = full.v.get("OUT")![0]!;
  assert.ok(Math.abs(5 - out - 1.64) < 0.03 && Math.abs(out / 34 - 0.1) < 0.002, `${out}`);
  const errors = (t: string) => parse(t).diagnostics.map((d) => d.message).join();
  assert.match(errors(pins("NE555").replace("DIS open-drain", "DIS output")), /DISCH of a NE555 is an open-drain/);
  assert.match(errors(`${pins("NE555")}@drive\ntime 1m\n@show\nwave U1.TRIG`), /reads the voltage of CAP: that is the wave to ask for/);
  assert.match(errors("part U1 5V NE556\npin U1.OUT OUT output"), /what is inside a NE556 is not known/);
});

test("a switching regulator goes by its capacitor, holds its FB at 1.25 V, and ends a turn early when too much flows", () => {
  const file = (name: string) => readFileSync(`examples/${name}.glyph`, "utf8"), mean = (r: ReturnType<typeof run>["r"], y: number[], from: number) => { let s = 0, all = 0; for (let k = 1; k < y.length; k++) if (r.t[k - 1]! >= from) { const d = r.t[k]! - r.t[k - 1]!; s += (d * (y[k]! + y[k - 1]!)) / 2; all += d; } return s / all; };
  for (const [name, volts, from, id] of [["buck-ic", 1.25 * (1 + 3.6 / 1.2), 0.5e-3, "U1.SWE"], ["boost-ic", 1.25 * (1 + 47 / 5.6), 1e-3, "U1.SWC"]] as const) {
    const { r, doc } = run(file(name)), out = mean(r, r.v.get("VOUT")!, from);
    assert.ok(out > volts * 0.995 && out < volts * 1.02, `${name} ${out}`);
    // no turn is longer than half a volt over 20 µA, but where it begins from an empty capacitor
    const c = doc.elements.find((e) => e.ref === "C2")!.value!, ons = r.drives.get(id)!, turns = ons.flatMap(([t, on], k) => (on && ons[k + 1] && t > 1e-4 ? [ons[k + 1]![0] - t] : []));
    assert.ok(turns.length > 15 && Math.max(...turns) < ((0.5 * c) / 20e-6) * 1.01 && Math.max(...turns) > ((0.5 * c) / 20e-6) * 0.98, `${Math.max(...turns)}`);
    // the coil's current is cut at 0.3 V over R1, but for what goes on through the diode of the one that steps up
    if (name === "buck-ic") { const top = Math.max(...r.i.get("L1")!); assert.ok(top > 0.3 / 0.33 && top < 0.3 / 0.33 + 0.03, `${top}`); assert.ok(Math.abs(mean(r, r.i.get("U1.SWC")!, from) + mean(r, r.i.get("U1.SWE")!, from)) < 1e-9); }
  }
  // what is left over its switch: 1.05 V at 1 A to ground, 1.35 V at 0.1 A from a supply
  const still = (text: string, net: string) => { const { r } = run(`power VIN 5\npart U1 NJM2360\npin U1.VCC VIN power\npin U1.FB GND input\npin U1.CT CT analog\nC1 CT GND 1u\n${text}\n@drive\ntime 1m`); return valueAt(r, r.v.get(net)!, 0.9e-3); };
  assert.ok(Math.abs(still("R1 VIN C 3.95\npin U1.SWC C open-drain", "C") - 1.05) < 0.01 && Math.abs(5 - still("R1 E GND 36.5\npin U1.SWC VIN power\npin U1.SWE E output", "E") - 1.35) < 0.01);
  const errors = (t: string) => parse(t).diagnostics.map((d) => d.message).join(), buck = file("buck-ic");
  assert.match(errors(buck.replace("SW   output", "SW   open-drain")), /the switch of U1 is either between a line and GND/);
  assert.match(errors(buck.replace(/pin U1.CT.*/, "")), /U1 needs its CT/);
  assert.match(errors(buck.replace(/pin U1.VCC.*/, "")), /U1 needs its VCC/);
  assert.match(errors(buck.replace(/pin U1.FB.*/, "")), /U1 needs its FB too/);
  assert.match(errors(buck.replace("wave VOUT", "wave U1.FB")), /reads the voltage of FB: that is the wave to ask for/);
});

test("a load switch turns on slowly by its pin, empties its output, and does not hold back what comes from there", () => {
  const of = (type: string, more = "", drive = "MCU.EN on 0.5m..3m") => run(`power V33 3.3\nC1 OUT GND 4.7u\nR1 OUT GND 500\npart MCU 3.3V\npart U1 ${type}\npin MCU.EN EN output\npin U1.CONTROL EN input\npin U1.VIN V33 power\npin U1.VOUT OUT output\n${more}@drive\ntime 6m\n${drive}`).r, at = (r: ReturnType<typeof of>, n: string, t: number) => valueAt(r, r.v.get(n)!, t);
  const r = of("TCK107AF"), i = r.i.get("U1.VOUT")!;
  // 85 us with nothing, 160 us for the way up, and then all but what is lost over 63 mΩ
  assert.ok(Math.abs(at(r, "OUT", 0.58e-3)) < 1e-3 && Math.abs(at(r, "OUT", 0.665e-3) - 1.65) < 0.02 && Math.abs(at(r, "OUT", 2e-3) - (3.3 * 500) / 500.063) < 1e-4);
  // as in its datasheet: 4.7 uF takes some 100 mA
  assert.ok(Math.abs(Math.max(...i) - (4.7e-6 * 3.3) / 160e-6 - 6.6e-3) < 3e-3, `${Math.max(...i)}`);
  // what goes in is what comes out, but for 110 nA
  assert.ok(Math.abs(valueAt(r, r.i.get("U1.VIN")!, 2e-3) + valueAt(r, i, 2e-3) + 110e-9) < 20e-9);
  // 100 Ω beside the 500 Ω, or none, empty it
  for (const [type, ohms] of [["TCK107AF", 1 / (1 / 500 + 1 / 100)], ["TCK106AF", 500]] as const) assert.ok(Math.abs(at(of(type), "OUT", 3.4e-3) - 3.3 * Math.exp(-0.4e-3 / (ohms * 4.7e-6))) < 0.02, type);
  assert.ok(at(of("TCK108AF"), "OUT", 2.9e-3) < 0.02 && at(of("TCK108AF"), "OUT", 5e-3) > 3.29); // the other way round
  // off, but its output is higher: the diode inside
  const back = of("TCK106AF", "V1 HIGH GND 5V\nR2 HIGH OUT 10\n", "MCU.EN on 5.5m..6m");
  assert.ok(Math.abs(at(back, "OUT", 5e-3) - 3.3 - 0.67) < 0.1, `${at(back, "OUT", 5e-3)}`);
});

test("over a pair of lines what counts is the difference, whatever both of them do", () => {
  const { doc, r } = run(readFileSync("examples/rs485.glyph", "utf8")), read = (n: string, t: number) => reads(r, doc.pins.find((p) => pinId(p) === n)!.net).findLast((e) => e[0] <= t)![1];
  const sent = doc.drives.find((d) => d.target === "MCU.TX")!.on;
  for (let t = 7e-6; t < 200e-6; t += 5e-6) assert.equal(read("FAR.RX", t), sent.some(([a, b]) => t >= a && t < b), `${t}`);
  // 5 V over 30 + 60 + 30 Ω, and some of the noise on both
  const v = (n: string, t: number) => valueAt(r, r.v.get(n)!, t), all = Array.from({ length: 60 }, (_, k) => (60 + k) * 1e-6);
  assert.ok(all.every((t) => Math.abs(v("B", t) - v("A", t) - 2.5) < 0.02) && Math.max(...all.map((t) => v("A", t))) - Math.min(...all.map((t) => v("A", t))) > 1.5);
  const pins = (kind: string) => `part U1 5V LTC485CN8\npin U1.DI D input\npin U1.DE E input\npin U1.RE# E input\npin U1.A A ${kind}`, errors = (t: string) => parse(t).diagnostics.map((d) => d.message).join();
  assert.match(errors(pins("output")), /U1 needs both A and B/);
  assert.match(errors(`${pins("output")}\npin U1.B B input`), /U1 needs both A and B, two inputs or two outputs/);
});

test("on a CAN bus a Low of any wins", () => {
  const { doc, r } = run(readFileSync("examples/can.glyph", "utf8")), v = (n: string, t: number) => valueAt(r, r.v.get(n)!, t), read = (n: string, t: number) => reads(r, doc.pins.find((p) => pinId(p) === n)!.net).findLast((e) => e[0] <= t)![1];
  assert.deepEqual([1, 3, 5, 7, 9, 11, 13, 15].map((k) => [read("MCU.RX", k * 1e-6), read("FAR.RX", k * 1e-6)].map(Number).join("")), ["11", "00", "11", "00", "00", "11", "00", "11"]);
  assert.ok(Math.abs(v("CANH", 9e-6) - 3.5) < 0.01 && Math.abs(v("CANL", 9e-6) - 1.5) < 0.01 && Math.abs(v("CANH", 5.9e-6) - 2.5) < 0.01);
});

test("an analog switch joins the one that is chosen, either way", () => {
  const ways = Array.from({ length: 8 }, (_, k) => `R${k} V${k} S${k} 1k\npower V${k} ${(k + 1) / 2}\npin U1.X${k} S${k} input`).join("\n"), lines = "part MCU 5V\npart U1 5V CD4051BE\npin MCU.A A output\npin MCU.B B output\npin MCU.C C output\npin MCU.I I output\npin U1.A A input\npin U1.B B input\npin U1.C C input\npin U1.INH I input";
  const { r } = run(`${lines}\n${ways}\npin U1.X OUT output\nR10 OUT GND 1k\n@drive\ntime 9m\nMCU.A on 1m..2m 3m..4m 5m..6m 7m..8m\nMCU.B on 2m..4m 6m..8m\nMCU.C on 4m..8m\nMCU.I on 8m..9m`), at = (n: string, t: number) => valueAt(r, r.v.get(n)!, t);
  for (let k = 0; k < 8; k++) { const t = (k + 0.5) * 1e-3; assert.ok(Math.abs(at("OUT", t) - ((k + 1) / 2 / 2080) * 1000) < 1e-3, `${k}: ${at("OUT", t)}`); assert.ok(Math.abs(valueAt(r, r.i.get(`U1.X${k}`)!, t) + valueAt(r, r.i.get("U1.X")!, t)) < 1e-9); } // in at one, out at the other
  assert.ok(Math.abs(at("OUT", 8.5e-3)) < 1e-4);
  // out to one of two, each by a bit of its own
  const two = run("power V 3\npart MCU 5V\npart U1 5V 74HC4053\npin MCU.B B output\npin U1.B B input\npin U1.Y V1 input\nR3 V V1 100\npin U1.Y0 P output\npin U1.Y1 Q output\nR1 P GND 820\nR2 Q GND 820\n@drive\nMCU.B on 1m..2m\ntime 2m").r;
  assert.deepEqual([0.5e-3, 1.5e-3].map((t) => ["P", "Q"].map((n) => Number(valueAt(two, two.v.get(n)!, t).toFixed(2)))), [[2.46, 0], [0, 2.46]]);
  const errors = (t: string) => parse(t).diagnostics.map((d) => d.message).join();
  assert.match(errors("part U1 5V 74HC4051\npin U1.X A output\npin U1.X0 B output"), /U1 needs its X and some of X0 to X7/);
});

test("a charge pump makes a voltage below zero, with the resistance of its datasheet", () => {
  const of = (c: string, r: number) => run(`power VCC 5\nC1 CP CM ${c}\nC2 GND N ${c}\nR1 GND N ${r}\npart U1 ICL7660SCPAZ\npin U1.CAP+ CP output\npin U1.CAP- CM open-drain\npin U1.VOUT N output\npin U1.V+ VCC power\n@drive\ntime 10m`).r, mean = (r: Run, y: number[]) => { let s = 0, all = 0; for (let k = 1; k < y.length; k++) if (r.t[k - 1]! >= 0.008) { const d = r.t[k]! - r.t[k - 1]!; s += (d * (y[k]! + y[k - 1]!)) / 2; all += d; } return s / all; };
  const r = of("10u", 250), v = mean(r, r.v.get("N")!);
  assert.ok(Math.abs((5 + v) / (-v / 250) - 60) < 2, `${v}`);
  assert.ok(Math.abs(-mean(r, r.i.get("U1.V+")!) - 1e-4 + v / 250) < 2e-4); // as much goes in as comes out
  assert.match(parse("power VCC 5\npart U1 TJ7660\npin U1.V+ VCC power\npin U1.VOUT N output\nR1 N GND 1k").diagnostics.map((d) => d.message).join(), /U1 needs its V\+, as a power pin on a supply, and its CAP\+, CAP-, VOUT/);
});

test("a charger gives what its IC asks for by a resistor, and 20 V without one", () => {
  const of = (r: number | null) => { const doc = parse(readFileSync("examples/usb-pd.glyph", "utf8")), made = simulate(doc, new Map(r === null ? [] : [["R1", r]]), new Set(r === null ? ["R1"] : [])); return [0.05, 0.15].map((t) => [valueAt(made, made.v.get("VBUS")!, t) * (1 + 0.1 / 24), valueAt(made, made.v.get("PG")!, t)].map((v) => Number(v.toFixed(1)))); };
  for (const [r, volts] of [[6800, 9], [24e3, 12], [56e3, 15], [null, 20]] as const) assert.deepEqual(of(r), [[5, 3.3], [volts, 0]], `${r}`);
  const steady = parse("part U1 CH224K\npin U1.VBUS V output\nR1 V GND 1k"); // nothing at CFG1
  assert.deepEqual(steady.diagnostics, []);
  assert.ok(Math.abs(simulate(steady).v.get("V")!.at(-1)! - 20) < 0.01);
});

test("a regulator with EN gives the voltage in its name while that is High, and takes little else", () => {
  const of = (type: string, supply: number, load: number, names = ["VIN", "VOUT"]) => run(`power VB ${supply}\nR1 OUT GND ${load}\nC1 OUT GND 1u\npart MCU 3.3V\npart U1 ${type}\npin MCU.EN EN output\npin U1.EN EN input\npin U1.${names[0]} VB power\npin U1.${names[1]} OUT output\n@drive\ntime 4m\nMCU.EN on 0..2m`).r, at = (r: ReturnType<typeof of>, t: number) => valueAt(r, r.v.get("OUT")!, t), mic = ["IN", "OUT"];
  for (const [type, names, want] of [["RT9080-33GJ5", undefined, 3.3], ["RT9080-18GJ5", undefined, 1.8], ["3V RT9080", undefined, 3], ["MIC5219-3.3YM5", mic, 3.3], ["2.5V MIC5219", mic, 2.5], ["AP2112K-3.3TRG1", undefined, 3.3]] as const) assert.ok(Math.abs(at(of(type, 5, 100, names as string[]), 1e-3) - want) < 0.01, type);
  // with too low an input it gives what is left: 0.31 V at 600 mA for the one, 0.35 V at 500 mA for the other
  assert.ok(Math.abs(3.3 - at(of("RT9080-33GJ5", 3.3, 5), 1e-3) - 0.31) < 0.02);
  assert.ok(Math.abs(3.3 - at(of("MIC5219-3.3YM5", 3.3, 5.9, mic), 1e-3) - 0.35) < 0.02);
  assert.ok(Math.abs(3.3 - at(of("AP2112K-3.3", 3.3, 6.183), 1e-3) - 0.208) < 0.01); // 250 mV at 600 mA, and here 500 mA
  const r = of("RT9080-33GJ5", 5, 33e3), taken = (t: number) => -valueAt(r, r.i.get("U1.VIN")!, t);
  assert.ok(Math.abs(taken(1e-3) - 102e-6) < 1e-6 && Math.abs(taken(3.9e-3) - 100e-9) < 20e-9 && at(r, 3.9e-3) < 1e-3, `${taken(1e-3)} ${taken(3.9e-3)}`);
  const errors = (text: string) => parse(text).diagnostics.map((d) => d.message).join();
  assert.match(errors("power VB 5\npart U1 RT9080\npin U1.VIN VB power\npin U1.VOUT O output\npin U1.EN VB input\nR1 O GND 1k"), /U1 needs the voltage it gives/);
  assert.match(errors("power VB 5\npart U1 RT9080-33\npin U1.VOUT O output\npin U1.EN VB input\nR1 O GND 1k"), /U1 needs its VIN, as a power pin, and its VOUT/);
  assert.match(errors("power VB 5\npart U1 RT9080-33\npin U1.VIN VB power\npin U1.VOUT O output\nR1 O GND 1k"), /U1 needs its EN too/);
});

test("the same part under other names", () => {
  for (const [name, of] of [["LTC485", "MAX485"], ["MAX3485", "MAX485"], ["MCP2551", "MCP2561"], ["MCP2562", "MCP2561"], ["ICL7660", "TJ7660"], ["NJU7660", "TJ7660"], ["CD4051BE", "74HC4051"], ["PCM5102A", "PCM5102"], ["TJA1021", "TLIN1029"], ["MCP2003B", "TLIN1029"], ["SSD1306Z", "SSD1306"]] as const) assert.ok(logicOf(name) && logicOf(name) === logicOf(of), name);
});

test("a reset IC holds until its supply has been up for a while", () => {
  const of = (type: string, drive: string) => run(`BAT1 VDD GND 3V 3\nSW1 VDD M\nR1 M GND 12\npart U1 3V ${type}\npin U1.VDD VDD power\npin U1.RESET Q0 output\nR2 Q0 GND 100k\n@drive\ntime 1.5\n${drive}`);
  // 3 V falls to 2.32 V while the switch is on: under 2.625 V. It is down again before the time is up
  const low = of("MCP100-270", "SW1 on 100m..200m 400m..500m"), high = of("MCP101-270", "SW1 on 100m..200m");
  assert.deepEqual(low.r.drives.get("U1.RESET")!.filter((e) => e[0] > 0).map((e) => [Math.round(e[0] * 1e4) / 1e4, e[1]]), [[0.1, false], [0.85, true]]);
  assert.deepEqual(high.r.drives.get("U1.RESET")!.filter((e) => e[0] > 0).map((e) => [Math.round(e[0] * 1e4) / 1e4, e[1]]), [[0.1, true], [0.55, false]]);
  assert.ok(Math.abs(valueAt(high.r, high.r.v.get("Q0")!, 0.15) - valueAt(high.r, high.r.v.get("VDD")!, 0.15)) < 2e-3); // its High is its supply
  assert.deepEqual(of("MCP100-300", "SW1 on 0..1m").r.drives.get("U1.RESET")!.at(-1)![1], true);
  assert.match(parse("part U1 3V MCP100-270\npin U1.RESET Q output\nR1 Q GND 1k").diagnostics.map((d) => d.message).join(), /U1 needs its VDD, as a power pin/);
});

test("a TBD62083 leaves only what its resistance does, and takes nothing at its inputs", () => {
  const { r } = run(["power VCC 5", "part MCU 3.3V", "part U1 TBD62083", "pin MCU.A N1 output", "pin U1.I8 N1 input", "pin U1.O8 Q open-drain", "pin U1.COMMON VCC power", "L1 VCC Q 100m 48", "@drive", "time 40m", "MCU.A on 0..30m"].join("\n"));
  assert.ok(Math.abs(valueAt(r, r.v.get("Q")!, 29e-3) - 0.2) < 1e-3); // 100 mA through 2 Ω
  assert.ok(Math.max(...r.v.get("Q")!) < 7.2 && Math.max(...r.v.get("Q")!) > 6); // what the coil makes goes to its supply
  assert.ok(!r.i.has("U1.I8"));
});

test("an L298 leaves the voltage of its transistors, and has no diodes of its own", () => {
  const at = (load: string, inputs = "10", more = "") => run(`power VS 12\npower VCC 5\nR1 A B ${load}\npart U1 5V L298N\npin U1.IN1 ${inputs[0] === "1" ? "VCC" : "GND"} input\npin U1.IN2 ${inputs[1] === "1" ? "VCC" : "GND"} input\npin U1.ENA ${inputs[2] ?? "VCC"} input\npin U1.OUT1 A output\npin U1.OUT2 B output\npin U1.VS VS power\npin U1.VSS VCC power${more}`).r, end = (r: Run, net: string) => r.v.get(net)!.at(-1)!;
  // 1 A: the datasheet has 1.35 V and 1.2 V
  const one = at("9.45"), i = one.i.get("R1")!.at(-1)!; assert.ok(Math.abs(i - 1) < 0.01); assert.ok(Math.abs(12 - end(one, "A") - 1.35) < 0.02 && Math.abs(end(one, "B") - 1.2) < 0.02, `${end(one, "A")} ${end(one, "B")}`);
  assert.ok(Math.abs(one.i.get("U1.OUT1")!.at(-1)! - i) < 1e-3 && Math.abs(one.i.get("U1.OUT2")!.at(-1)! + i) < 1e-3);
  assert.ok(Math.abs(at("9.45", "01").i.get("R1")!.at(-1)! + i) < 1e-3); assert.ok(Math.abs(at("9.45", "11").i.get("R1")!.at(-1)!) < 1e-6);
  // through a resistor that the current is measured by
  const seen = at("9.45", "10", "\npin U1.SENSEA S analog\nR2 S GND 0.5"); assert.ok(Math.abs(end(seen, "S") - 0.5 * seen.i.get("R1")!.at(-1)!) < 1e-3 && end(seen, "S") > 0.45);
  // a coil that is let go of goes on through diodes beside it, and without them as far as is taken to be
  const coil = (more: string) => run(`power VS 12\npower VCC 5\nL1 A GND 10m 24\npart MCU 5V\npart U1 5V L298N\npin MCU.D EN output\npin U1.IN1 VCC input\npin U1.ENA EN input\npin U1.OUT1 A output\npin U1.VS VS power${more}\n@drive\ntime 4m\nMCU.D on 0..2m`).r.v.get("A")!.reduce((a, b) => Math.min(a, b));
  assert.ok(coil("\nD1 GND A schottky") > -0.6); assert.ok(coil("") < -30 && coil("") > -45);
});
test("a TPIC6B595 takes its bits as a 74HC595 does, and pulls to ground", () => {
  const doc = `power V12 12\npower VCC 5\nL1 V12 D0 100m 400\nR2 V12 D1 120\npart MCU 5V\npart U1 5V TPIC6B595\npin MCU.CS RCK output\npin MCU.SCK SCK output\npin MCU.MOSI MOSI output\npin MCU.G G output\npin U1.RCK RCK input\npin U1.SRCK SCK input\npin U1.SER MOSI input\npin U1.G G input\npin U1.DRAIN0 D0 open-drain\npin U1.DRAIN1 D1 open-drain\npin U1.SEROUT OUT output\n@drive\ntime 3m\nMCU.CS on 0..5u 0.2m..1u`.replace("0.2m..1u", "0.2m..1.9m 2m..3m"), { r } = run(`${doc}\nMCU.SCK MCU.MOSI spi 20u 1MHz 0x83\nMCU.SCK MCU.MOSI spi 1.92m 1MHz 0x02\nMCU.G on 1m..1.2m`), at = (net: string, t: number) => valueAt(r, r.v.get(net)!, t);
  assert.ok(at("D1", 0.1e-3) > 11.9 && Math.abs(at("D1", 0.9e-3) - (12 * 4.2) / 124.2) < 1e-3); assert.ok(at("D1", 1.1e-3) > 11.9 && at("D1", 1.5e-3) < 0.5); // G lets go of all
  assert.ok(at("OUT", 0.5e-3) > 4.9); assert.ok(at("OUT", 2.5e-3) < 0.1);
  assert.ok(at("D0", 1.8e-3) < 0.2); assert.ok(Math.max(...r.v.get("D0")!) > 49 && Math.max(...r.v.get("D0")!) < 51); // the coil, held inside
});
test("a MAX7219 lights one digit after the other, by what it was told over SPI", () => {
  const told = (words: number[]) => ["time 1.2m", `MCU.CS on 0..5u ${words.map((_, k) => `${25 * k + 25}u..${k === words.length - 1 ? "1.2m" : `${25 * k + 30}u`}`).join(" ")}`, ...words.map((w, k) => `MCU.SCK MCU.MOSI spi ${25 * k + 7}u 1MHz 0x${(w >> 8).toString(16).padStart(2, "0")} 0x${(w & 255).toString(16).padStart(2, "0")}`)].join("\n");
  const lit = (words: number[], more = "", ohms = "28k") => run(`power V5 5\nR1 V5 ISET ${ohms}\n${["A", "B", "G"].flatMap((x, k) => [0, 1].map((d) => `LED${k}${d} ${x} D${d} 1.8V`)).join("\n")}\npart MCU 5V\npart U1 5V MAX7219\npin MCU.CS LOAD output\npin MCU.SCK SCK output\npin MCU.MOSI MOSI output\npin U1.LOAD LOAD input\npin U1.CLK SCK input\npin U1.DIN MOSI input\npin U1.V+ V5 power\npin U1.ISET ISET analog\npin U1.SEGA A output\npin U1.SEGB B output\npin U1.SEGG G output\npin U1.DIG0 D0 output\npin U1.DIG1 D1 output${more}\n@drive\n${told(words)}`).r;
  const at = (r: Run, t: number) => ["LED00", "LED10", "LED20", "LED01", "LED11", "LED21"].map((n) => Math.round(valueAt(r, r.i.get(n)!, t) * 1e3) || 0), slot = 156.25e-6;
  // 1 in digit 0 and 4 in digit 1, which are read as numbers; half as bright as can be
  const r = lit([0x0b01, 0x0903, 0x0a07, 0x0101, 0x0204, 0x0c01]);
  assert.deepEqual([at(r, 2.3 * slot), at(r, 3.3 * slot)], [[0, 20, 0, 0, 0, 0], [0, 0, 0, 0, 20, 20]]);
  assert.deepEqual([at(r, 2.01 * slot), at(r, 2.6 * slot), at(r, 100e-6)], Array(3).fill([0, 0, 0, 0, 0, 0])); // dark between two, for the rest of its time, and before it is told to be on
  // what a pin gives is what goes through its LED
  assert.ok(Math.abs(valueAt(r, r.i.get("U1.SEGB")!, 2.3 * slot) - valueAt(r, r.i.get("LED10")!, 2.3 * slot)) < 1e-6);
  // bit by bit as it is sent (D6 is A, D0 is G), as bright as can be, with more current; and all of them as a test
  const bare = lit([0x0b00, 0x0a0f, 0x0141, 0x0c01], "", "11.8k"); assert.deepEqual([at(bare, 1.99 * slot), at(bare, 2.99 * slot)], [[40, 0, 40, 0, 0, 0], [40, 0, 40, 0, 0, 0]]);
  assert.deepEqual(at(lit([0x0f01]), 1.5 * slot), [0, 0, 0, 20, 20, 20]);
  // what it gives on is what came 16 clocks before
  const next = lit([0x1234, 0x0000], "\npin U1.DOUT OUT output"); assert.deepEqual(Array.from({ length: 16 }, (_, k) => Number(valueAt(next, next.v.get("OUT")!, 32.2e-6 + k * 1e-6) > 2.5)).join(""), (0x1234).toString(2).padStart(16, "0"));
  assert.match(parse("power V5 5\npart U1 5V MAX7219\npin U1.V+ V5 power\npin U1.ISET I analog\nR1 I GND 28k\npin U1.SEGA A output\nR2 A GND 100").diagnostics.map((d) => d.message).join(), /U1 needs a resistor from its ISET to its V\+/);
});
test("what an output gives that goes with its supply is told once", () => {
  const { r } = run("BAT1 VDD GND 3V\nR1 RST GND 1k\npart U1 3V MCP100-270\npin U1.VDD VDD power\npin U1.RESET RST output\n@drive\ntime 500m"), i = r.i.get("U1.RESET")!;
  assert.ok(i.every((x) => Number.isFinite(x))); assert.ok(Math.abs(i.at(-1)! - r.i.get("R1")!.at(-1)!) < 1e-6 && i.at(-1)! > 2.5e-3);
});
test("a TP4056 charges while CE is High, and has an output for each of charging and done", () => {
  const at = (volts: number, { supply = 5, ohms = "2k", ce = "VBUS" } = {}) => { const { r } = run(`power VBUS ${supply}\nR1 PROG GND ${ohms}\nBAT1 VB GND ${volts}V 0.1\nR2 VBUS CH 10k\nR3 VBUS ST 10k\npart U1 TP4056\npin U1.VCC VBUS power\npin U1.CE ${ce} input\npin U1.CHRG CH open-drain\npin U1.STDBY ST open-drain\npin U1.PROG PROG analog\npin U1.BAT VB output`); return [Math.round(r.i.get("U1.BAT")!.at(-1)! * 1e3), ...["CH", "ST"].map((n) => r.v.get(n)!.at(-1)! < 0.5)]; };
  assert.deepEqual([at(2.5), at(3.7), at(3.7, { ohms: "1.2k" })], [[60, true, false], [600, true, false], [1000, true, false]]);
  assert.deepEqual(at(4.199), [0, false, true]);
  assert.deepEqual([at(3.7, { ce: "GND" }), at(3, { supply: 3.7 })], [[0, false, false], [0, false, false]]);
  assert.match(parse("power VBUS 5\nR1 P GND 2k\nC1 B GND 1u\npart U1 TP4056\npin U1.VCC VBUS power\npin U1.PROG P analog\npin U1.BAT B output").diagnostics.map((d) => d.message).join(), /U1 needs its CE too/);
});
test("a DW01A cuts a battery off when it is too full, too empty or gives too much, and lets it back", () => {
  const cell = (volts: string, drive: string, more = "R3 PP A 10\nSW1 A PM\nR4 PP B 0.5\nSW2 B PM", ohms = "50m") => run(`BAT1 PP GND ${volts} 50m\nR1 PP VC 470\nC1 VC GND 100n\nM1 MID OD GND 1V ${ohms}\nM2 MID OC PM 1V ${ohms}\nR2 PM CS 1k\n${more}\npart U1 DW01A\npin U1.VCC VC power\npin U1.CS CS analog\npin U1.OD OD output\npin U1.OC OC output\n@drive\n${drive}`).r;
  const turns = (r: Run, pin: string) => r.drives.get(`U1.${pin}`)!.map(([t, on]) => [Math.round(t * 1e4) / 10, on]), near = (r: Run, net: string, t: number) => valueAt(r, r.v.get(net)!, t);
  // 10 ms of too much, and back as soon as both loads are gone
  const much = cell("3.7V", "time 100m\nSW1 on 10m..60m 80m..100m\nSW2 on 30m..60m");
  assert.deepEqual(turns(much, "OD").filter(([t]) => (t as number) > 0), [[40, false], [60, true]]); assert.deepEqual(turns(much, "OC").filter(([t]) => (t as number) > 0), []);
  assert.ok(Math.abs(much.i.get("BAT1")![much.t.findIndex((t) => t > 0.05)]!) < 1e-3); // the 20 kΩ inside take some
  // a short cuts off long before that
  const short = cell("3.7V", "time 5m\nSW2 on 1m..3m", "R4 PP B 0.1\nSW2 B PM", "500m").drives.get("U1.OD")!.filter(([t]) => t > 0); assert.ok(Math.abs(short[0]![0] - 1e-3 - 5e-6) < 1e-6 && !short[0]![1], `${short}`);
  // too empty: 40 ms after the beginning, whatever flows, and it stays so
  const empty = cell("2.3V", "time 100m\nSW1 on 10m..60m"); assert.deepEqual(turns(empty, "OD").filter(([t]) => (t as number) > 0), [[40, false]]);
  // too full: 80 ms after the beginning; the gate then has the voltage at CS, and it is back once something is taken out
  const full = cell("4.305V", "time 150m\nSW1 on 120m..150m"), at = turns(full, "OC").filter(([t]) => (t as number) > 0); assert.deepEqual(at.slice(0, 2), [[80, false], [120, true]]);
  assert.ok(near(full, "OC", 0.1) < 0.1); assert.ok(near(full, "PM", 0.13) < 0.1);
  assert.match(parse("BAT1 PP GND 3.7V\npart U1 DW01A\npin U1.VCC PP power\npin U1.OD G output\nM1 A G GND\nR1 PP A 10").diagnostics.map((d) => d.message).join(), /U1 needs its CS too/);
});
test("a charger goes by the voltage of the battery, and tells when it is done", () => {
  const at = (volts: number, type = "MCP73831", supply = 5, ohms = "5k") => { const { r } = run(`power VBUS ${supply}\nR1 PROG GND ${ohms}\nBAT1 VB GND ${volts}V 0.2\nR2 VBUS STAT 10k\npart U1 ${type}\npin U1.VDD VBUS power\npin U1.STAT STAT ${type === "MCP73831" ? "output" : "open-drain"}\npin U1.PROG PROG analog\npin U1.VBAT VB output`); return [Math.round(r.i.get("U1.VBAT")!.at(-1)! * 1e4) / 10, r.v.get("STAT")!.at(-1)! > supply / 2]; };
  assert.deepEqual([2.5, 3.7].map((v) => at(v)), [[20, false], [200, false]]);
  const [last, busy] = at(4.18); assert.ok(Math.abs((last as number) - 20 / (0.2 + MODEL.regulatorOhms)) < 1 && busy === false, `${last}`); // held at 4.2 V: 20 mV over the battery and the IC
  assert.deepEqual(at(4.199), [0, true]);
  assert.deepEqual([at(3.7, "MCP73832"), at(4.199, "MCP73832")], [[200, false], [0, true]]);
  assert.deepEqual(at(3.7, "MCP73831", 5, "2k"), [500, false]);
  assert.equal(at(3, "MCP73831", 3.3)[0], 0); // with too low a supply it does not begin
  assert.match(parse("power VBUS 5\npart U1 MCP73831\npin U1.VDD VBUS power\npin U1.PROG P analog\npin U1.VBAT B output\nC1 B GND 1u\nC2 P GND 1n").diagnostics.map((d) => d.message).join(), /U1 needs a resistor from P to GND/);
});

test("an A4988 steps the currents of its windings, and holds each by the resistor under it", () => {
  const text = (drive: string, more = "") => ["power VM 24", "power VCC 5", "power REF 0.8", "L1 A1 B1 2.8m 1.5", "L2 A2 B2 2.8m 1.5", "R1 S1 GND 0.1", "R2 S2 GND 0.1", "part MCU 5V", "part DR1 5V A4988", ...["STEP", "DIR", "ENABLE", "RESET"].flatMap((n) => [`pin MCU.${n} ${n} output`, `pin DR1.${n} ${n} input`]),
    "pin DR1.SLEEP VCC input", "pin DR1.REF REF analog", ...["OUT1A A1", "OUT1B B1", "OUT2A A2", "OUT2B B2"].map((n) => `pin DR1.${n} output`), "pin DR1.SENSE1 S1 analog", "pin DR1.SENSE2 S2 analog", "pin DR1.VBB VM power", more, "@drive", "time 2.4m", drive].join("\n");
  // the most in the last fifth of each step, by the table of its datasheet: 1 A at 100 %
  const tops = (drive: string, more = "") => { const { r } = run(text(drive, more)); return Array.from({ length: 4 }, (_, n) => ["L1", "L2"].map((l) => { const y = r.i.get(l)!, own = r.t.flatMap((t, k) => (t > (n + 0.8) * 6e-4 && t < (n + 0.99) * 6e-4 ? [y[k]!] : [])); return Math.round(100 * own.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a))); })); };
  const steps = "MCU.RESET on 0..2.4m\nMCU.STEP on 600u..700u every 600u times 3", on = "MCU.DIR on 0..2.4m\n";
  const close = (is: number[][], want: number[][]) => is.forEach((p, n) => p.forEach((v, k) => assert.ok(Math.abs(v - want[n]![k]!) <= 2, `${is.join(" ")}: ${want.join(" ")}`)));
  close(tops(on + steps, "pin DR1.MS1 VCC input"), [[71, 71], [0, 100], [-71, 71], [-100, 0]]); // half steps
  close(tops(steps, "pin DR1.MS1 VCC input"), [[71, 71], [100, 0], [71, -71], [0, -100]]); // the other way round
  close(tops(on + steps), [[71, 71], [-71, 71], [-71, -71], [71, -71]]); // whole ones
  close(tops(on + steps, "pin DR1.MS2 VCC input"), [[71, 71], [38, 92], [0, 100], [-38, 92]]); // quarters
  // not told to go on, or held at its beginning, it lets go; and then it begins where it was, or at the beginning
  close(tops(`${on}${steps}\nMCU.ENABLE on 650u..1.9m`, "pin DR1.MS1 VCC input"), [[71, 71], [0, 0], [0, 0], [-100, 0]]);
  close(tops("MCU.RESET on 0..1.3m 1.8m..2.4m\nMCU.STEP on 600u..700u", "pin DR1.MS1 VCC input"), [[71, 71], [100, 0], [0, 0], [71, 71]]);
  // it is off for 30 µs at a time, once the voltage is that of REF ÷ 8 × 71 %
  const { r } = run(text("MCU.RESET on 0..2.4m")), ons = r.drives.get("DR1.OUT1A")!.filter(([t]) => t > 1e-3), first = ons.findIndex(([, up]) => !up);
  assert.ok(Math.abs(ons[first + 1]![0] - ons[first]![0] - 30e-6) < 2e-8); assert.ok(Math.abs(valueAt(r, r.v.get("S1")!, ons[first]![0] - 1e-9) - 0.0707) < 2e-4);
  assert.match(parse(text("").replace("pin DR1.SENSE1 S1 analog\n", "")).diagnostics.map((d) => d.message).join(), /DR1 needs its SENSE1 too, as analog pins/);
});

test("a DRV8825 does the same with steps down to 1/32, and turns its currents on at a beat", () => {
  const text = (modes: string, times: number, volts = 12) => [`power VM ${volts}`, "power VCC 3.3", "power REF 0.5", "L1 A1 B1 2.8m 1.5", "L2 A2 B2 2.8m 1.5", "R1 S1 GND 0.1", "R2 S2 GND 0.1", "part MCU 3.3V", "part DR1 DRV8825", "pin MCU.STEP STEP output", "pin DR1.STEP STEP input", ...["DIR", "nSLEEP", "nRESET", ...modes.split(" ").filter(Boolean)].map((n) => `pin DR1.${n} VCC input`),
    ...["AVREF", "BVREF"].map((n) => `pin DR1.${n} REF analog`), ...["AOUT1 A1", "AOUT2 B1", "BOUT1 A2", "BOUT2 B2"].map((n) => `pin DR1.${n} output`), "pin DR1.ISENA S1 analog", "pin DR1.ISENB S2 analog", "pin DR1.VMA VM power", "@drive", "time 1.2m", `MCU.STEP on 200u..205u every 10u times ${times}`].join("\n");
  const top = (modes: string, times: number) => { const { r } = run(text(modes, times)); return ["L1", "L2"].map((l) => { const y = r.i.get(l)!; return Math.round(100 * r.t.flatMap((t, k) => (t > 1e-3 ? [y[k]!] : [])).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a))); }); };
  // so many steps of each size, each of which comes to the same: 45° on, where the first winding has none and the second all
  for (const [modes, times] of [["MODE0", 1], ["MODE1", 2], ["MODE0 MODE1", 4], ["MODE2", 8], ["MODE0 MODE2", 16]] as const) { const [one, two] = top(modes, times) as [number, number]; assert.ok(Math.abs(one) <= 1 && Math.abs(two - 100) <= 2, `${modes}: ${one} ${two}`); }
  const [one, two] = top("", 1) as [number, number]; assert.ok(Math.abs(one + 71) <= 2 && Math.abs(two - 71) <= 2, `${one} ${two}`);
  // what it lets through before it looks can be more than what goes away until the next beat
  assert.ok(Math.max(...run(text("MODE0", 1, 24)).r.i.get("L2")!) > 1.15);
  const { r } = run(text("MODE0", 1)), ons = r.drives.get("DR1.BOUT1")!.filter(([t, up]) => up && t > 6e-4).map(([t]) => t);
  assert.ok(ons.length > 10 && ons.every((t) => Math.abs(t * 30e3 - Math.round(t * 30e3)) < 1e-3), `${ons}`);
});

test("a TBD62783 lets its supply through to what is on, and takes over the current of a coil", () => {
  const doc = parse("power VDD 3.3\npower V12 12\npart MCU 3.3V\npart U1 3.3V TBD62783APG\npin MCU.A A output\npin MCU.B B output\npin U1.I1 A input\npin U1.I2 B input\npin U1.VCC V12 power\npin U1.O1 P output\npin U1.O2 Q output\nR1 P GND 100\nL1 Q GND 100m 120\n@drive\ntime 20m\nMCU.A on 5m..15m\nMCU.B on 1m..10m");
  assert.deepEqual(doc.diagnostics, []);
  const r = simulate(doc), at = (id: string, t: number) => valueAt(r, (r.v.get(id) ?? r.i.get(id))!, t);
  assert.equal(at("P", 4e-3), 0); assert.ok(Math.abs(at("P", 12e-3) - (12 * 100) / 101.6) < 1e-3);
  assert.ok(Math.abs(at("U1.VCC", 12e-3) + at("U1.O1", 12e-3)) < 1e-4);
  assert.ok(at("Q", 9.9e-3) > 11.8 && at("Q", 10.05e-3) < -0.8 && at("Q", 10.05e-3) > -2.2); // the diode in it
  // 3.3 V is High for it, though its supply is 12 V; what it takes from there is shown, and the most one output stands is no limit for that
  const twelve = parse("power V12 12\npart MCU 3.3V\npart U1 12V TBD62783 max 500mA\npin MCU.A A output\npin U1.I1 A input\npin U1.I2 A input\npin U1.VCC V12 power\npin U1.O1 P output\npin U1.O2 Q output\nR1 P GND 40\nR2 Q GND 40\n@drive\ntime 10m\nMCU.A on 5m..10m"), { layout: l } = layout(twelve, true), own = simulate(twelve);
  assert.deepEqual(twelve.diagnostics, []); assert.deepEqual(oversOf(twelve, own), []);
  const read = (t: number) => momentOf(twelve, l!, own, t).live.join("").replace(/<[^>]*>/g, " ");
  assert.equal(read(2e-3).match(/High/g), null); assert.equal(read(8e-3).match(/High/g)!.length, 3);
  assert.ok(valueAt(own, own.i.get("U1.VCC")!, 8e-3) < -0.55);
});

test("counters, selectors and flip-flops of the 4000 series and beside it go by their tables", () => {
  const clocks = (n: number, high: string, low = "") => Array.from({ length: n }, () => [high, low]).flat(), last = (type: string, ...steps: string[]) => after(type, ...steps).at(-1)!;
  assert.deepEqual([last("74HC4024", ...clocks(5, "CP")), last("74HC4024", ...clocks(128, "CP")), last("CD4024", "CP", "", "MR")], ["1010000", "0000000", "0000000"]);
  assert.deepEqual([last("CD4020", ...clocks(9, "CLK")), last("74HC4020", ...clocks(8, "CLK"))], ["110000000000", "010000000000"]); // QB and QC have no pin
  assert.deepEqual([last("CD4518", ...clocks(9, "CLOCKA ENABLEA", "ENABLEA")), last("CD4518", ...clocks(10, "CLOCKA ENABLEA", "ENABLEA")), last("CD4520", ...clocks(10, "CLOCKB ENABLEB", "ENABLEB"))], ["10010000", "00000000", "00000101"]);
  assert.deepEqual([last("CD4520", "ENABLEA", ""), last("CD4520", "CLOCKA ENABLEA", "CLOCKA"), last("CD4520", "CLOCKA", ""), last("CD4520", "ENABLEA", "", "RESETA")], ["10000000", "10000000", "00000000", "00000000"]);
  assert.deepEqual(after("CD4027", "J1 CLOCK1", "", "K1 CLOCK1", "", "J1 K1 CLOCK1", "", "J1 K1 CLOCK1", "SET1", "RESET1", "SET1 RESET1").map((x) => x.slice(0, 2)), ["10", "10", "01", "01", "10", "10", "01", "10", "01", "11"]);
  assert.deepEqual(after("74HC173", "D0 D3 CP", "D1", "E1 D1 CP", "OE2", "MR"), ["1001", "1001", "1001", "----", "0000"]);
  assert.deepEqual(after("74HC251", "A C D5", "A D5", "G D5"), ["10", "01", "--"]);
  assert.deepEqual(after("74HC253", "A 1C1 2C2", "B 1C1 2C2", "1G A 1C1"), ["10", "01", "-0"]);
});

test("an MCP3002 is asked by three bits, and gives its number once more only if that is wanted", () => {
  const answer = (asked: string, clocks = 16) => { const { r } = run(["power VCC 3.3", "part MCU 3.3V", "part U1 3.3V MCP3002", ...["CS", "CLK", "DIN"].flatMap((n) => [`pin MCU.${n} ${n} output`, `pin U1.${n} ${n} input`]), "pin U1.DOUT OUT output", "R1 VCC OUT 10k", "V1 A GND 1.32V", "V2 B GND 0.5V", "pin U1.CH0 A analog", "pin U1.CH1 B analog",
    "@drive", "time 50u", "MCU.CS on 0..1u 48u..50u", `MCU.CLK on 2.5u..3u every 1u times ${clocks}`, ...[...`01${asked}`].flatMap((b, k) => (b === "1" ? [`MCU.DIN on ${k + 2}u..${k + 3}u`] : []))].join("\n")); return Array.from({ length: clocks }, (_, k) => (valueAt(r, r.v.get("OUT")!, (k + 2.5) * 1e-6 - 5e-9) > 1.65 ? "1" : "0")).join(""); };
  const ten = (n: number) => n.toString(2).padStart(10, "0"), back = (n: number) => [...ten(n)].reverse().slice(1).join("");
  assert.equal(answer("101"), `111110${ten(409)}`);
  assert.equal(answer("111"), `111110${ten(155)}`);
  assert.equal(answer("001"), `111110${ten(254)}`); // 0.82 V between them
  assert.equal(answer("011"), `111110${ten(0)}`);
  assert.equal(answer("100", 27), `111110${ten(409)}${back(409)}00`);
  assert.equal(answer("101", 27), `111110${ten(409)}${"0".repeat(11)}`);
});

test("an HX711 measures by itself, and is read and told what to measure by clocks alone", () => {
  // clocks of 1 µs, and what is there after each of them went up
  const read = (volts: string, starts: [number, number][], rate = "VCC", time = 0.12) => {
    const { r } = run(["power VCC 5", "part MCU 5V", "part U1 5V HX711", "pin MCU.SCK SCK output", "pin U1.PD_SCK SCK input", "pin U1.DOUT DAT output", `pin U1.RATE ${rate} input`, "pin U1.AVDD VCC power", "R1 VCC DAT 1M", `V1 A GND ${volts}V`, "V2 B GND 2.5V", "pin U1.INA+ A analog", "pin U1.INA- B analog", "pin U1.INB+ A analog", "pin U1.INB- B analog",
      "@drive", `time ${time}`, ...starts.map(([at, n]) => `MCU.SCK on ${at}..${Number((at + 1e-6).toPrecision(9))} every 2u times ${n}`)].join("\n"));
    const high = (t: number) => valueAt(r, r.v.get("DAT")!, t) > 2.5, of = ([at]: [number, number]) => { const v = Array.from({ length: 24 }, (_, k) => Number(high(at + k * 2e-6 + 0.9e-6))).reduce((s, b) => 2 * s + b, 0); return v << 8 >> 8; };
    return { high, got: starts.map(of) };
  };
  const full = (v: number, times: number) => Math.round((v / 5) * times * 2 ** 24);
  const one = read("2.505", [[51e-3, 25]]); // 5 mV of the 20 mV it can
  assert.deepEqual([one.high(49.9e-3), one.high(50.1e-3), one.high(51.1e-3), one.high(63e-3)], [true, false, true, false]);
  assert.ok(Math.abs(one.got[0]! - full(5e-3, 128)) < 10, `${one.got}`);
  assert.ok(Math.abs(read("2.495", [[51e-3, 25]]).got[0]! + full(5e-3, 128)) < 10);
  assert.deepEqual([read("2.6", [[51e-3, 25]]).got, read("2.4", [[51e-3, 25]]).got], [[0x7fffff], [-0x800000]]); // beyond what it can
  // 27 clocks ask for A 64 times and 26 for B 32 times: there is nothing for four turns
  for (const [n, times] of [[27, 64], [26, 32]] as const) { const two = read("2.505", [[51e-3, n], [113e-3, 25]]); assert.ok(two.high(99.9e-3) && !two.high(100.1e-3)); assert.ok(Math.abs(two.got[1]! - full(5e-3, times)) < 10, `${n}: ${two.got}`); }
  // ten times a second with RATE Low, and off with its clock left High
  const slow = read("2.505", [[0.41, 25]], "GND", 0.45); assert.deepEqual([slow.high(0.39), slow.high(0.401)], [true, false]);
  const { r } = run("power VCC 5\npart MCU 5V\npart U1 5V HX711\npin MCU.SCK SCK output\npin U1.PD_SCK SCK input\npin U1.DOUT DAT output\npin U1.RATE VCC input\npin U1.INA+ VCC analog\nR1 VCC DAT 1M\n@drive\ntime 0.13\nMCU.SCK on 60m..70m"), dat = (t: number) => valueAt(r, r.v.get("DAT")!, t) > 2.5;
  assert.deepEqual([dat(59e-3), dat(65e-3), dat(119e-3), dat(121e-3)], [false, true, true, false]);
});

test("a DRV8833 turns a motor either way, and holds its current back by a resistor", () => {
  const text = (one: string, two: string, more = "", sense = "0.4") => `power VM 6\npower VCC 3.3\nL1 A B 1m 3\nR1 S GND ${sense}\npart MCU 3.3V\npart U1 DRV8833\npin MCU.D1 D1 output\npin MCU.D2 D2 output\npin U1.AIN1 D1 input\npin U1.AIN2 D2 input\npin U1.nSLEEP VCC input\npin U1.AOUT1 A output\npin U1.AOUT2 B output\npin U1.AISEN S analog\npin U1.VM VM power${more}\n@drive\ntime 1m\n${one ? `MCU.D1 on ${one}\n` : ""}${two ? `MCU.D2 on ${two}` : ""}`;
  const amps = (r: Run, t: number) => valueAt(r, r.i.get("L1")!, t), held = run(text("0..1m", "")).r;
  // up to 0.2 V ÷ 0.4 Ω, and then on once in 20 µs
  const late = held.t.flatMap((t, k) => (t > 0.5e-3 ? [held.i.get("L1")![k]!] : [])), least = Math.min(...late), most = Math.max(...late);
  assert.ok(most > 0.495 && most < 0.525 && least > 0.42 && least < 0.495, `${least} ${most}`);
  const s = held.v.get("S")!, ends = held.t.filter((t, k) => k > 0 && t > 0.4e-3 && s[k - 1]! < 0.05 && s[k]! >= 0.05); for (const t of ends) assert.ok(Math.abs(t / 20e-6 - Math.round(t / 20e-6)) < 0.02, `${t}`);
  assert.ok(ends.length > 20);
  assert.ok(amps(run(text("", "0..1m")).r, 0.9e-3) < -0.4);
  const free = run(text("0..1m", "", "", "0.01")).r; assert.ok(Math.abs(amps(free, 1e-3) - (6 / 3.37) * (1 - Math.exp(-3.37))) < 0.01, `${amps(free, 1e-3)}`); // nothing held back: 3 Ω, twice 0.18 Ω and R1
  // both High is a brake; both Low lets go, against the supply through the diodes
  const brake = run(text("0..1m", "0.3m..1m")).r, coast = run(text("0..0.3m", "")).r; assert.ok(amps(brake, 0.4e-3) > 0.3 && Math.abs(amps(coast, 0.4e-3)) < 1e-3);
  assert.ok(Math.abs(amps(run(text("0..1m", "").replace("nSLEEP VCC", "nSLEEP GND")).r, 1e-3)) < 1e-6);
  assert.match(parse(text("0..1m", "").replace("pin U1.AISEN S analog\n", "")).diagnostics[0]!.message, /needs its AISEN too/);
});

test("an L293D leaves the voltage of its transistors, and has diodes for a coil", () => {
  const at = (type: string, ohms: string) => run(`power VS 12\npower VCC 5\nR1 A B ${ohms}\npart U1 5V ${type}\npin U1.1A VCC input\npin U1.2A GND input\npin U1.1,2EN VCC input\npin U1.1Y A output\npin U1.2Y B output\npin U1.VCC2 VS power`).r, end = (r: Run, net: string) => r.v.get(net)!.at(-1)!;
  const r = at("L293DNE", "15.667"); assert.ok(Math.abs(end(r, "A") - 10.6) < 0.02 && Math.abs(end(r, "B") - 1.2) < 0.02, `${end(r, "A")} ${end(r, "B")}`); // 0.6 A
  assert.ok(Math.abs(r.i.get("U1.1Y")!.at(-1)! + r.i.get("R1")!.at(-1)!) < 1e-3 || Math.abs(r.i.get("U1.1Y")!.at(-1)! - r.i.get("R1")!.at(-1)!) < 1e-3, `${r.i.get("U1.1Y")!.at(-1)} ${r.i.get("R1")!.at(-1)}`);
  const one = at("L293", "9.4"); assert.ok(Math.abs(end(one, "A") - 10.6) < 0.02 && Math.abs(end(one, "B") - 1.2) < 0.02);
  const coil = run("power VS 12\npower VCC 5\nL1 A GND 10m 17\npart MCU 5V\npart U1 5V L293D\npin MCU.D EN output\npin U1.1A VCC input\npin U1.1,2EN EN input\npin U1.1Y A output\npin U1.VCC2 VS power\n@drive\ntime 4m\nMCU.D on 0..2m").r;
  const low = coil.v.get("A")!.reduce((a, b) => Math.min(a, b)); assert.ok(low < -1.2 && low > -1.35, `${low}`);
});

test("an SN65HVD230 drives the lines of a CAN bus from 3.3 V, and listens with RS High", () => {
  const { r } = run("power VCC 3.3\nR1 CANH CANL 60\npart MCU 3.3V\npart U1 3.3V SN65HVD230DR\npart U2 3.3V SN65HVD230\npin MCU.TX TXD output\npin U1.D TXD input\npin U1.RS GND input\npin U1.R RX1 output\npin U1.CANH CANH output\npin U1.CANL CANL output\npin U2.D GND input\npin U2.RS VCC input\npin U2.R RX2 output\npin U2.CANH CANH output\npin U2.CANL CANL output\n@drive\ntime 20u\nMCU.TX on 0..5u 10u..20u"), v = (n: string, t: number) => valueAt(r, r.v.get(n)!, t);
  assert.ok(Math.abs(v("CANH", 8e-6) - v("CANL", 8e-6) - 1.98) < 0.03 && Math.abs(v("CANH", 3e-6) - 2.31) < 0.02 && Math.abs(v("CANL", 3e-6) - 2.31) < 0.02);
  for (const [t, want] of [[3e-6, true], [8e-6, false], [15e-6, true]] as const) for (const n of ["RX1", "RX2"]) assert.equal(v(n, t) > 1.65, want, `${n} ${t}`);
});

test("a driver for the gates of MOSFETs has the voltage of its supply behind an input of 3.3 V", () => {
  for (const [type, want] of [["TC4427ACPA", [12, 0]], ["TC4426", [0, 12]], ["TC4428", [0, 0]]] as const) {
    const { r } = run(`power VG 12\npower VCC 3.3\nR1 A GND 1k\nR2 B GND 1k\npart U1 12V ${type}\npin U1.INA VCC input\npin U1.INB GND input\npin U1.OUTA A output\npin U1.OUTB B output\npin U1.VDD VG power`);
    for (const [k, n] of ["A", "B"].entries()) assert.ok(Math.abs(r.v.get(n)!.at(-1)! - want[k]!) < 0.1, `${type} ${n} ${r.v.get(n)!.at(-1)}`);
  }
});

test("a TPS2553 goes on with what it lets through into a short, and an SN754410 leaves what its datasheet says", () => {
  const text = (type: string, set: string, load: string, en = "V33") => `power V5 5\npower V33 3.3\npart U1 ${type}\npin U1.${type.startsWith("TPS2552") ? "EN#" : "EN"} ${en} input\npin U1.IN V5 power\npin U1.OUT VBUS output\npin U1.FAULT# OVC open-drain\npin U1.ILIM SET analog\nR1 SET GND ${set}\nR2 V33 OVC 10k\nR3 VBUS GND ${load}`, end = (r: Run, net: string) => r.v.get(net)!.at(-1)!;
  const amps = (set: string) => end(run(text("TPS2553DBVR", set, "0.1")).r, "VBUS") / 0.1;
  for (const [set, want] of [["20k", 1.295], ["49.9k", 0.52], ["15k", 1.727], ["210k", 0.123]] as const) assert.ok(Math.abs(amps(set) - want) < 0.01, `${set} ${amps(set)}`);
  assert.ok(Math.abs(end(run(text("TPS2553", "20k", "10")).r, "VBUS") - 50 / 10.085) < 2e-3);
  assert.ok(Math.abs(end(run(text("TPS2553", "20k", "10", "GND")).r, "VBUS")) < 1e-3 && end(run(text("TPS2552", "20k", "10", "GND")).r, "VBUS") > 4.9);
  const at = (ohms: string) => run(`power VS 12\npower VCC 5\nR1 A B ${ohms}\npart U1 5V SN754410NE\npin U1.1A VCC input\npin U1.2A GND input\npin U1.1,2EN VCC input\npin U1.1Y A output\npin U1.2Y B output\npin U1.VCC2 VS power`).r;
  for (const [ohms, high, low] of [["19.8", 1.1, 1], ["9.4", 1.4, 1.2]] as const) { const r = at(ohms); assert.ok(Math.abs(12 - end(r, "A") - high) < 0.02 && Math.abs(end(r, "B") - low) < 0.02, `${end(r, "A")} ${end(r, "B")}`); }
});

test("a MAX31855 adds its own temperature to that of a thermocouple, and is read with nothing sent to it", () => {
  const got = (volts: string, own: string) => { const doc = parse(`power VDD 3.3\nV1 TP TM ${volts}\npart MCU 3.3V\npart U1 3.3V MAX31855KASA ${own}\npin MCU.SCK SCK output\npin MCU.CS CS output\npin MCU.MISO MISO input\npin U1.SCK SCK input\npin U1.CS CS input\npin U1.SO MISO output\npin U1.T+ TP analog\npin U1.T- TM analog\n@drive\nMCU.SCK - MCU.CS spi 2u 1MHz 0 0 0 0`); assert.deepEqual(doc.diagnostics, []); return bytesOf(doc, simulate(doc)).get("MISO")!.reduce((s, b) => s * 256 + parseInt(b.told[0]!), 0); };
  const word = (hot: number, own: number) => ((hot * 4) & 0x3fff) * 2 ** 18 + ((own * 16) & 0xfff) * 16;
  for (const [volts, own, hot] of [["4.13mV", "25C", 125], ["0V", "25C", 25], ["0V", "-10.5C", -10.5], ["65mV", "25.0625C", 1599.75]] as const) assert.equal(got(volts, own), word(hot, parseFloat(own)), `${volts} ${own}`);
  assert.match(parse("part MCU 3.3V\npin MCU.A A output\npin MCU.B B output\nR1 A B 1k\n@drive\nMCU.A - spi 0 1MHz 1\n- MCU.B spi 0 1MHz 1").diagnostics.map((d) => d.message).join(), /a line like this is SCK MOSI/);
});

test("an INA180 amplifies as its letters say, and an ACS712 tells the current that goes through it, either way", () => {
  const end = (r: Run, net: string) => r.v.get(net)!.at(-1)!;
  for (const [type, gain] of [["INA180A1", 20], ["INA180A2IDBVR", 50], ["INA180A3", 100], ["INA180A4", 200]] as const) assert.ok(Math.abs(end(run(`power VB 12\nR1 VB LOW 10m\nR2 LOW GND 11.99\nAMP1 OUT VB LOW ${type} 5V\nR3 OUT GND 100k`).r, "OUT") - gain * 0.01) < 2e-3, type);
  assert.match(parse("AMP1 OUT A B INA999 5V").diagnostics.map((d) => d.message).join(), /INA180A2/);
  const at = (type: string, amps: string) => run(`power V5 5\nI1 ${amps}\nR1 IN GND 1\nR2 LOW GND 1\npart U1 5V ${type}\npin U1.IP+ IN input\npin U1.IP- LOW output\npin U1.VCC V5 power\npin U1.VIOUT OUT output`).r;
  for (const [type, per] of [["ACS712ELCTR-05B-T", 0.185], ["ACS712-20A", 0.1], ["ACS712ELCTR-30A-T", 0.066], ["ACS712", 0.185]] as const) for (const [amps, much] of [["GND IN 4A", 2], ["GND LOW 4A", -2]] as const) { const r = at(type, amps), through = (end(r, "IN") - end(r, "LOW")) / 1.2e-3; assert.ok(Math.abs(through - much) < 0.01 && Math.abs(end(r, "OUT") - 2.5 - per * through) < 1e-3, `${type} ${amps} ${end(r, "OUT")} ${through}`); }
  // both ends are joined by a line inside
  const doc = parse(readFileSync("examples/current-hall.glyph", "utf8")); assert.deepEqual(doc.pins.filter((p) => p.through).map((p) => p.name), ["IP+", "IP-"]);
});

test("a CD74HC4067 joins one of sixteen, a ULN2803 is a ULN2003 with eight, and an MCP3201 answers without being asked", () => {
  const { r } = run(["power VCC 5", "part MCU 5V", "part U1 5V CD74HC4067", "pin MCU.A S0 output", "pin U1.S0 S0 input", "pin U1.S1 GND input", "pin U1.S2 GND input", "pin U1.S3 VCC input", "pin MCU.E OFF output", "pin U1.E OFF input", "pin U1.I8 A input", "pin U1.I9 B input", "pin U1.COM O output", "R1 O GND 10k", "V1 A GND 1V", "V2 B GND 2V", "@drive", "time 3m", "MCU.A on 1m..3m", "MCU.E on 2m..3m"].join("\n")), at = (t: number) => valueAt(r, r.v.get("O")!, t);
  assert.ok(Math.abs(at(0.5e-3) - 1 / 1.007) < 1e-3 && Math.abs(at(1.5e-3) - 2 / 1.007) < 1e-3 && Math.abs(at(2.5e-3)) < 1e-3);
  const eight = run("power VCC 5\npart U1 ULN2803APG\npin U1.8B VCC input\npin U1.8C C open-drain\nR1 VCC C 50").r, seven = run("power VCC 5\npart U1 ULN2003\npin U1.7B VCC input\npin U1.7C C open-drain\nR1 VCC C 50").r;
  assert.equal(valueAt(eight, eight.v.get("C")!, 0), valueAt(seven, seven.v.get("C")!, 0));
  assert.ok(logicOf("TD62083APG") === logicOf("ULN2803") && logicOf("TD62003AP") === logicOf("ULN2003") && !logicOf("ULN2003")!.inputs.includes("8B"));
  const { doc, r: one } = run(["power REF 3", "power VDD 3.3", "part MCU 3.3V", "part U1 3.3V MCP3201", "pin U1.VREF REF power", "pin MCU.SCK CK output", "pin MCU.CS CS output", "pin MCU.MISO DI input", "pin U1.CLK CK input", "pin U1.CS CS input", "pin U1.DOUT DI output", "pin U1.IN+ A analog", "pin U1.IN- B analog", "V1 A GND 1.25V", "V2 B GND 0.25V", "R1 VDD DI 10k", "@drive", "time 40u", "MCU.SCK - MCU.CS spi 1u 1MHz 0 0 0 0"].join("\n"));
  // two that say nothing, a 0, the twelve, and the same from the lowest on
  const bits = (1365).toString(2).padStart(12, "0"), all = `110${bits}${[...bits].reverse().slice(1).join("")}000000`;
  assert.equal(bytesOf(doc, one).get("DI")!.map((b) => Number(b.told[0]).toString(2).padStart(8, "0")).join(""), all);
});

test("ECHO of an HC-SR04 is High for as long as a sound takes, and an SG90 turns no faster than it can", () => {
  const go = (cm: string, long: string, far?: number) => { const doc = parse(`part MCU 3.3V\npart U1 5V HC-SR04 ${cm}\npin MCU.T T output\npin U1.TRIG T input\npin U1.ECHO E output\nR1 E GND 10k\n@drive\ntime 30m\nMCU.T on 100u..${long}`); assert.deepEqual(doc.diagnostics, []); return simulate(doc, new Map(far ? [["U1", far]] : [])).drives.get("U1.ECHO")!.filter(([t]) => t > 0).map(([t]) => Math.round(t * 1e6)); };
  assert.deepEqual(go("100cm", "110u"), [310, 6110]);
  assert.deepEqual(go("", "120u"), [320, 1480]); // 20 cm
  assert.deepEqual(go("100cm", "110u", 50), [310, 3210]); // as a slider has it
  assert.deepEqual(go("100cm", "105u"), []);
  assert.match(parse("part U1 5V HC-SR04 5000cm").diagnostics[0]!.message, /5000cm is not what a HC-SR04 can measure/);
  const doc = parse("part MCU 3.3V\npart S1 5V SG90\npin MCU.P P output\npin S1.PWM P input\n@drive\ntime 100m\nMCU.P on 1m..3m 21m..22m 41m..41.1m 61m..62.25m"), r = simulate(doc);
  assert.deepEqual(r.codes.get("S1.PWM")!.map(([t, a]) => [Math.round(t * 1e5) / 100, a]), [[0, 0], [3, 90], [22, -90], [62.25, -45]]); // one that is too short says nothing
});
