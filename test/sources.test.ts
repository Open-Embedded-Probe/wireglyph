import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { layout } from "../src/layout.ts";
import { valueAt } from "../src/measure.ts";
import { endOf, parse, slidOf } from "../src/parse.ts";
import { render } from "../src/render.ts";
import { contacts, doubts, isOn, MODEL, simulate, sweep, type Run } from "../src/sim.ts";
import { still } from "../src/still.ts";
import { ohmsAt, showOf } from "../src/value.ts";
import "../src/languages.ts";
import { clash } from "./clash.ts";
import { chips, chipTangle, circuit, others, tangle } from "./random.ts";

const errors = (text: string) => parse(text).diagnostics.map((d) => `${d.line} ${d.severity} ${d.message}`);
const run = (text: string): Run => { const doc = parse(text); assert.deepEqual(doc.diagnostics, [], text); return simulate(doc); };
const v = (r: Run, net: string, t = r.end / 2) => valueAt(r, r.v.get(net)!, t), i = (r: Run, id: string, t = r.end / 2) => valueAt(r, r.i.get(id)!, t);
const near = (a: number, b: number, by = 0.005, what = "") => assert.ok(Math.abs(a - b) <= by * Math.max(1e-3, Math.abs(b)), `${what} ${a}, not ${b}`);

test("sources, sensors and fuses are read and shown, and what is wrong with one is told", () => {
  const { elements } = parse("V1 A B 5V\nV2 A B 1.65V ±1V 1kHz\nV3 A B +-9V 50Hz 1\nBAT1 A B 3V 10\nI1 A B 2mA ±1mA 1kHz\nNTC1 A B 10k 50C B3950\nLDR1 A B 10k 100lx\nF1 A B 500mA\nD1 A B schottky\nC1 A B 100u polar\nQ1 A B GND pnp");
  assert.deepEqual(elements.slice(0, 8).map((e) => showOf(e, e.value!)), ["5 V", "1.65 V ±1 V 1 kHz", "±9 V 50 Hz", "3 V 10 Ω", "2 mA ±1 mA 1 kHz", "3.59 kΩ (50 °C)", "2 kΩ (100 lx)", "500 mA"]);
  assert.deepEqual(elements.map((e) => e.form), [undefined, undefined, undefined, "battery", undefined, undefined, undefined, undefined, "schottky", "polar", undefined]);
  assert.deepEqual([elements[2]!.ohms, elements[7]!.max.A, elements[8]!.p, elements[10]!.p], [1, 0.5, false, true]);
  for (const [text, want] of [["V1 A B", "V1 needs the voltage"], ["V1 A B ±1V", "V1 needs the voltage"], ["V1 A B 1kHz", "V1 needs the voltage"], ["I1 A B 5V", "I1 needs the current"], ["NTC1 A B", "NTC1 needs its resistance at 25"], ["LDR1 A B 10k 20C", "LDR1 needs its resistance at 10 lx"], ["F1 A B", "F1 needs the current"], ["D1 A B 5V schottky", "D1 is a Schottky diode or a Zener"]] as const) assert.match(errors(text)[0]!, new RegExp(`^1 error ${want}`));
  // a slider in Hz changes how often, one in volts how far
  const doc = parse("V1 A GND ±1V 1kHz\nV2 A GND ±1V 1kHz\nR1 A GND 1k\nNTC1 A GND 10k\n@show\nslider V1 100Hz..10kHz\nslider V2 0.5V..2V\nslider NTC1 -20C..60C");
  assert.deepEqual([doc.diagnostics, doc.elements[0]!.turn, doc.elements[0]!.value, doc.elements[1]!.value, doc.show.sliders.map((s) => s.from)], [[], "Hz", 1000, 1, [100, 0.5, -20]]);
  near(endOf(doc), 4e-3);
});

test("a low-pass filter passes a sine wave as its formula says", () => {
  for (const hz of [200, 1591.5, 10e3]) {
    const r = run(`V1 IN GND ±1V ${hz}Hz\nR1 IN OUT 1k\nC1 OUT GND 100n\n@drive\ntime ${10 / hz}`), wt = (2 * Math.PI * hz) / 1e4;
    const late = r.v.get("OUT")!.filter((_, k) => r.t[k]! > 6 / hz);
    near(Math.max(...late), 1 / Math.hypot(1, wt), 0.005, `${hz} Hz`);
    near(Math.min(...late), -1 / Math.hypot(1, wt), 0.005, `${hz} Hz`);
    near(v(r, "IN", 7.25 / hz), 1);
  }
});

test("sources give what they say", () => {
  near(v(run("BAT1 A GND 3V 10\nR1 A GND 20"), "A"), 2);
  near(i(run("BAT1 A GND 3V 10\nR1 A GND 20"), "BAT1"), -0.1); // as in SPICE, from its + end through it
  near(v(run("V1 A GND 5V\nV2 A B 2V\nR1 B GND 1k"), "B"), 3);
  const lit = run("I1 GND A 20mA\nLED1 A GND 2V");
  near(v(lit, "A"), 2);
  near(i(lit, "LED1"), 0.02);
  assert.ok(v(run("I1 GND A 1mA\nR1 A GND 1M"), "A") <= MODEL.sourceVolts * 1.01); // no further
  // around a middle that is there from the beginning, though a capacitor is in between
  const r = run("V1 A GND 1V ±10mV 1kHz\nR1 A B 1k\nC1 B GND 1u");
  near(v(r, "B", 0), 1);
  // two at once, one of them fast
  const two = run("V1 A GND ±1V 100Hz\nV2 B A ±1V 5kHz\nR1 B GND 1k");
  near(v(two, "B", 12.65e-3), Math.sin(2 * Math.PI * 1.265) + 1);
});

test("diodes of both kinds, a thermistor, a light sensor and a fuse", () => {
  near(v(run("V1 A GND 5V\nR1 A B 470\nD1 B GND schottky"), "B"), 0.29, 0.05);
  near(v(run("V1 A GND 5V\nR1 A B 470\nD1 B GND"), "B"), 0.69, 0.05);
  const at = (text: string) => { const e = parse(text).elements[0]!; return ohmsAt(e, e.value!); };
  near(at("NTC1 A B 10k"), 10e3);
  near(at("NTC1 A B 10k 0C"), 33.6e3, 0.01);
  near(at("NTC1 A B 10k 50C B3435"), 4.1e3, 0.01);
  near(at("LDR1 A B 10k 100lx"), 1995, 0.01);
  near(v(run("V1 A GND 1V\nR1 A B 10k\nNTC1 B GND 10k"), "B"), 0.5);
  near(v(run("V1 A GND 5V\nF1 A B 1A\nR1 B GND 10"), "B"), 5 * (10 / 10.11), 0.001);
});

test("a voltage is swept from nothing", () => {
  const doc = parse("V1 A GND 3V\nR1 A B 1k\nR2 B GND 1k\n@show\nslider V1 0V..5V"), r = sweep(doc, ["V1"], 0, 5);
  assert.deepEqual(doc.diagnostics, []);
  assert.equal(r.end, 5);
  for (const at of [0, 1.7, 5]) near(v(r, "B", at), at / 2);
});

test("their symbols are there in either standard", () => {
  const text = "V1 A GND 5V\nV2 A B ±1V 1kHz\nBAT1 B GND 3V\nI1 A C 1mA\nD1 C GND schottky\nC1 C GND 10u polar\nNTC1 A E 10k\nLDR1 E GND 10k\nF1 E F 1A\nR1 F GND 1k", doc = parse(text), { layout: l } = layout(doc);
  const [iec, ansi] = (["iec", "ansi"] as const).map((symbols) => render(doc, l!, { symbols }));
  assert.notEqual(iec, ansi);
  for (const svg of [iec!, ansi!]) assert.ok(!/NaN|undefined/.test(svg));
});

test("random circuits with these parts in them are drawn right, with nothing over anything else", () => {
  for (const [make, most] of [[chips, 200], [chipTangle, 200], [(s: number) => circuit(s, false), 300], [tangle, 300]] as const) for (let seed = 1; seed <= most; seed++) {
    const text = others(seed, make(seed)), doc = parse(text), { layout: l, diagnostics } = layout(doc, seed % 2 === 0);
    assert.deepEqual(doc.diagnostics.filter((d) => d.severity === "error"), [], text);
    if (!l) { assert.match(diagnostics.at(-1)!.message, /^there is nothing on /, text); continue; }
    assert.ok(connectionsHold(doc, l), text);
    assert.equal(clash(l), null, text);
  }
});

test("a JFET carries what its formula says, and with its gate at its source the most it can", () => {
  for (const [gate, ma] of [[0, 5], [0.5, 2.8125], [1, 1.25], [1.5, 0.3125], [3, 0]] as const) {
    near(i(run(`power VDD 9\nV1 S G ${gate}V\nJ1 VDD G S -2V 5mA\nV2 S GND 1V`), "J1"), ma / 1e3, 0.01, `N ${gate} V`);
    near(i(run(`power VDD 9\nV1 G S ${gate}V\nJ1 D G S 2V 5mA pjf\nV2 S GND 8V\nV3 D GND 1V`), "J1"), -ma / 1e3, 0.01, `P ${gate} V`);
  }
  const constant = (volts: number) => i(run(`V1 VIN GND ${volts}V\nR1 VIN D 100\nJ1 D GND GND`), "J1");
  near(constant(12), constant(5), 0.001);
  assert.ok(constant(1) < 0.8 * constant(5));
  near(-i(run("power VDD 9\nR1 VDD G 10k\nJ1 D G GND\nR2 VDD D 1k"), "R1"), -(9 - 0.65) / 10e3, 0.02); // its gate is a diode
  assert.deepEqual(parse("J1 D G S -2V 5mA\nJ2 A B C pjf\nT1 A B C D 10:1 1m\nT2 A B C D 1:2").elements.map((e) => showOf(e, e.value ?? MODEL.pinch)), ["Vp -2 V (5 mA)", "Vp 2 V", "10:1 1 mH", "1:2"]);
  for (const [text, want] of [["J1 D G S 0V", "J1 may say at what voltage"], ["J1 D G S 0A", "J1 may say what it carries"], ["J1 D G", "a net is missing"], ["T1 A B C D", "T1 needs how many turns"], ["T1 A B C D 0:1", "T1 needs how many turns"], ["T1 A A C D 1:1", "two ends of T1 are on A"], ["T1 A B C", "a net is missing"]] as const) assert.ok(errors(text)[0]?.includes(want), `${text}: ${errors(text)[0]}`);
});

test("a transformer goes by its turns, passes on what it takes, and no direct current", () => {
  const r = run("V1 P GND ±10V 1kHz\nT1 P GND S GND 5:1\nR1 S GND 100\n@drive\ntime 4m"), at = 1.25e-3;
  near(v(r, "S", at), 2);
  near(i(r, "R1", at), 0.02);
  near(i(r, "T1", at), 0.004 + 1e-3 / (2 * Math.PI)); // and what the coil itself takes: V / (2πfL)
  const across = run("V1 P GND ±10V 1kHz\nT1 P GND S1 S2 1:2\nR1 S1 S2 1k\nR2 S2 GND 1M\n@drive\ntime 4m");
  near(v(across, "S1", at) - v(across, "S2", at), 20);
  assert.ok(Math.abs(v(run("V1 P GND 5V\nR2 P Q 10\nT1 Q GND S GND 1:1\nR1 S GND 100"), "S")) < 1e-3);
  // what stands apart by its transformer is nothing to warn of; what is only let go of is
  const doubted = (text: string) => doubts(parse(text)).map((d) => d.message);
  assert.deepEqual(doubted("V1 L N ±10V 50Hz\nT1 L N S GND 1:1\nR1 S GND 1k"), []);
  assert.equal(doubted("V1 L N ±10V 50Hz\nC1 N GND 1n\nT1 L N S GND 1:1\nR1 S GND 1k").length, 2);
  // a flyback gives on what its coil has taken: 1/2 L I² each time
  const f = run("power VDD 12\nT1 VDD D GND S 1:1 100u\nM1 D G GND 1.5V 10m\nD1 S OUT schottky\nC1 OUT GND 10u\nR1 OUT GND 200\npin MCU.PWM G output 5V\n@drive\ntime 5m\nMCU.PWM on 2u..5u every 10u times 499"), top = (12 * 3e-6) / 100e-6;
  const out = v(f, "OUT", 4.9e-3);
  near((out * (out + 0.35)) / 200, 0.5 * 100e-6 * top ** 2 * 1e5, 0.03);
});

test("a changeover switch leads to one end, then to the other, and never to both", () => {
  const r = run("power VDD 5\nSPDT1 GND W VDD\nR1 W GND 1k\n@drive\ntime 40m\nSPDT1 on 10m..20m 30m..35m");
  for (const [t, volts] of [[5, 0], [15, 5], [25, 0], [32, 5], [38, 0]] as const) near(v(r, "W", t / 1e3), volts);
  near(i(r, "SPDT1/W", 15e-3), 0.005);
  assert.ok(Math.max(...r.i.get("SPDT1/b")!.map(Math.abs)) < 0.006); // no short on the way
  near(v(run("power VDD 5\nSPDT1 VDD W GND\nR1 W GND 1k"), "W"), 5); // where nothing moves it
  // one that bounces: a while at neither, then only at the one it comes to
  const { far, near: by } = contacts({ target: "SPDT1", on: [[0.01, 0.02]], bounce: true, line: 1 }), at = (ms: number) => [isOn(by, ms / 1e3), isOn(far, ms / 1e3)];
  assert.deepEqual([5, 10.5, 11.1, 11.3, 15, 20.5, 21.1, 21.3, 30].map(at), [[true, false], [false, false], [false, true], [false, false], [false, true], [false, false], [true, false], [false, false], [true, false]]);
  assert.deepEqual([errors("SPDT1 A B C 10k")[0], errors("SPDT1 A B C\nSW1 A B\n@show\nslider SPDT1 0%..100%").length], ["1 error 10k is not understood here: SPDT1 takes no value", 1]);
  // what it joins is held, as it is at one end or the other
  assert.deepEqual(doubts(parse("power VDD 5\nSPDT1 GND W VDD\nR1 W A 1k\npin MCU.IN A input\n@drive\nSPDT1 on 1m..2m\ntime 3m")), []);
  for (const symbols of ["iec", "ansi"]) for (const [ends, first] of [["VDD W GND", 1], ["GND W VDD", -1]] as const) { // it lies on the side of the one named first
    const doc = parse(`power VDD 5\nSPDT1 ${ends}\nR1 W GND 1k\n@style\nsymbols ${symbols}`), l = layout(doc).layout!, e = l.elements.find((e) => e.el.form === "spdt")!;
    assert.deepEqual([e.flip ? -1 : 1, connectionsHold(doc, l)], [first, true]);
    assert.match(render(doc, l), /L[\d-.]+ -1[02]/);
  }
});

test("a supply under ground is drawn at the foot, and op-amps go down to it", () => {
  const text = "power VCC 5\npower VEE -5\nR1 A VEE 1k\nR2 VCC A 1k\nQ1 C B VEE\nR3 VCC C 1k\nR4 B GND 10k\nOP1 OUT A OUT\nR5 OUT VEE 10k", doc = parse(text), l = layout(doc).layout!;
  assert.deepEqual(doc.diagnostics, []);
  assert.deepEqual([...doc.power], [["VCC", 5], ["VEE", -5]]);
  assert.ok(connectionsHold(doc, l) && !clash(l));
  for (const s of l.supplies) if (s.label) assert.equal(s.label.y > s.y, s.net === "VEE", `${s.net} at ${s.ref}`);
  assert.ok(l.elements.filter((e) => ["R1", "R5"].includes(e.el.ref)).every((e) => !e.flip));
  const r = run(text);
  near(v(r, "A"), 0); near(v(r, "OUT"), 0); near(i(r, "R5"), 0.5e-3, 0.001);
  near(v(run("power VEE -5\npower VCC 5\nR1 VEE A 1k\nR2 A GND 1k"), "A"), -2.5);
  // from one to the other, and no further
  const top = run("power VCC 5\npower VEE -5\nV1 IN GND ±1V 100Hz\nOP1 OUT IN N\nR1 N GND 1k\nR2 OUT N 9k\nR3 OUT GND 1k");
  near(Math.max(...top.v.get("OUT")!), 5, 0.02); near(Math.min(...top.v.get("OUT")!), -5, 0.02);
  assert.deepEqual([errors("power VEE -x\nR1 VEE GND 1k")[0]], ["1 error power VEE needs a voltage, such as 3.3 or -5"]);
});

test("square and triangle waves have their edges and corners where they belong", () => {
  const r = run("V1 S GND 0V..5V 1kHz square 30%\nR1 S GND 1k\nV2 T GND ±2V 500Hz triangle\nR2 T GND 1k\nV3 U GND -3V..-1V 1kHz square\nR3 U GND 1k\nI1 GND W 0A..2mA 1kHz square\nR4 W GND 1k\n@drive\ntime 4m");
  for (const [net, ms, volts] of [["S", 0.299, 5], ["S", 0.301, 0], ["S", 0.999, 0], ["S", 1.001, 5], ["S", 3.299, 5], ["T", 0.5, 2], ["T", 1, 0], ["T", 1.25, -1], ["T", 1.5, -2], ["T", 3.75, -1], ["U", 0.25, -1], ["U", 0.75, -3], ["W", 0.25, 2], ["W", 0.75, 0]] as const) near(v(r, net, ms / 1e3), volts, 0.005, `${net} at ${ms}`);
  const { elements } = parse("V1 A B 0V..5V 1kHz square 30%\nV2 A B ±2V 500Hz triangle\nI1 A B 0A..2mA 1kHz square\nV3 A B 5V..-5V 1kHz");
  assert.deepEqual(elements.map((e) => showOf(e, e.value!)), ["0 V–5 V 1 kHz 30 %", "±2 V 500 Hz", "0 A–2 mA 1 kHz"]);
  for (const text of ["V1 A B 5V square", "V1 A B ±1V 1kHz square 100%", "V1 A B ±1V 1kHz triangle 30%", "V1 A B 5V..0V 1kHz", "V1 A B 0V..5V", "V1 A B 5V x"]) assert.equal(errors(text).length, 1, text);
  // a slider for how long it is high
  const doc = parse("V1 S GND 0V..5V 1kHz square 30%\nR1 S OUT 10k\nC1 OUT GND 1u\n@drive\ntime 60m\n@show\nslider V1 0%..100%"), mean = (share: number) => valueAt(simulate(doc, new Map([["V1", share]])), simulate(doc, new Map([["V1", share]])).v.get("OUT")!, 60e-3);
  assert.deepEqual([doc.diagnostics, doc.elements[0]!.value], [[], 30]);
  for (const share of [0, 20, 80, 100]) near(mean(share), share / 20, 0.05, `${share} %`);
});

test("a slider changes for what share of its time a pin is on", () => {
  const text = (drive: string) => `power VDD 3.3\nR1 P OUT 1k\nC1 OUT GND 1u\npin MCU.PWM P output\n@drive\ntime 20m\n${drive}\n@show\nslider MCU.PWM 0%..100%`;
  const doc = parse(text("MCU.PWM on 0.1m..0.15m every 0.1m times 190")), late = (share: number) => { const r = simulate(doc, new Map([["MCU.PWM", share]])); return v(r, "OUT", 18e-3); };
  assert.deepEqual([doc.diagnostics, slidOf(doc, "MCU.PWM").value], [[], 50]);
  for (const share of [0, 25, 50, 90, 100]) near(late(share), 0.033 * share, 0.05, `${share} %`);
  assert.equal(simulate(doc, new Map([["MCU.PWM", 50]])).t.length, simulate(doc).t.length);
  for (const drive of ["MCU.PWM on 1m..2m", "MCU.PWM on 0.1m..0.2m 0.3m..0.4m every 1m times 3", ""]) assert.match(errors(text(drive)).join(), /MCU\.PWM does not go on once every so often/);
});

test("the contacts of a relay go by the current in its coil", () => {
  const text = "power V 12\nR1 V A 100\nSW1 A B\nL1 B GND 1 100\nD1 GND B\nSW2 V X by L1 40mA\nR2 X GND 1k\nSPDT1 N V O by L1 40mA\nR3 N GND 1k\nR4 O GND 1k\n@drive\ntime 60m\nSW1 on 10m..30m", r = run(text);
  // 60 mA times 1 - e^(-t/τ), with 201 Ω in all, comes to 40 mA; and dies away through the diode to 30 % of that
  const most = 12 / 201, up = 10e-3 - (1 / 201) * Math.log(1 - 0.04 / most), over = (ref: string) => r.drives.get(ref)!;
  assert.deepEqual(over("SW2").map((e) => e[1]), [true, false]);
  near(over("SW2")[0]![0], up, 0.002);
  near(valueAt(r, r.i.get("L1")!, over("SW2")[1]![0]), 0.012, 0.02);
  for (const [t, x, n, o] of [[5, 0, 1, 0], [25, 1, 0, 1], [58, 0, 1, 0]] as const) { near(v(r, "X", t / 1e3), 12 * x, 0.002); near(v(r, "N", t / 1e3), 12 * n, 0.002); near(v(r, "O", t / 1e3), 12 * o, 0.002); }
  // where nothing moves, it is as the current has it
  for (const [ohms, x] of [[100, 12], [1000, 0]] as const) near(v(run(`power V 12\nR1 V A ${ohms}\nL1 A GND 1 100\nSW2 V X by L1 40mA\nR2 X GND 1k`), "X"), x, 0.002);
  // one that opens its own coil goes on and off by itself
  const buzz = run("power V 12\nSPDT1 A V N by L1 40mA\nL1 A GND 100m 100\nD1 GND A\nR1 N GND 1k\n@drive\ntime 20m");
  assert.ok(buzz.drives.get("SPDT1")!.length > 4);
  for (const [line, want] of [["SW2 V X by L9 40mA", "L9 is no coil"], ["SW2 V X by L1", "by is followed by what moves"], ["SW2 V X by L1 40mA\n@drive\nSW2 on 1m..2m", "SW2 is moved by L1"]] as const) assert.match(errors(`power V 12\nL1 V A 1\nR1 A GND 1k\nR2 X GND 1k\n${line}`).join(), new RegExp(want));
});

test("a motor draws much as it starts, and makes a voltage as it turns", () => {
  const text = "power VM 6\nMOT1 VM D 6V 100mA 1A 50ms\nM1 D G GND 1.5V 1m\nD1 D VM\npin MCU.OUT G output\n@drive\ntime 800m\nMCU.OUT on 100m..600m", r = run(text), speed = (t: number) => i(r, "MOT1/made", t) / 6;
  // 6 Ω of winding, and 60 Ω in all once it turns; it comes up as a capacitor charges
  near(Math.max(...r.i.get("MOT1")!), 1, 0.05); near(i(r, "MOT1", 0.59), 0.1, 0.005); near(speed(0.59), 0.9, 0.005);
  const tau = 50e-3 * 0.9; near(i(r, "MOT1", 0.1 + tau), 0.1 + 0.9 * Math.exp(-1), 0.02);
  // switched off, it goes on turning: no current, and its voltage is still there
  near(i(r, "MOT1", 0.65), 0); near(v(r, "D", 0.65), 6 - 6 * speed(0.65), 0.005); near(speed(0.65), 0.9 * Math.exp(-0.05 / 0.45), 0.01);
  // held still, and with nothing to move
  const still = (amps: number) => simulate(parse(text), new Map([["MOT1", amps]]));
  near(i(still(1), "MOT1", 0.59), 1, 0.01); near(i(still(0.001), "MOT1/made", 0.59) / 6, 1, 0.01);
  // where nothing changes it is at its speed
  const steady = run("V1 A GND 6V\nMOT1 A GND 6V 100mA 1A"); near(i(steady, "MOT1"), 0.1); near(i(steady, "MOT1/made"), 5.4);
  assert.equal(parse("MOT1 A GND 6V 100mA 1A").elements[0]!.start, 50e-3);
  assert.equal(showOf(parse(text).elements[0]!, 0.1), "6 V 100 mA (1 A)");
  for (const values of ["", "6V", "6V 100mA", "6V 1A 100mA", "6V 100mA 1A 0s", "6V 100mA 1A 5Hz", "100mA 1A"]) assert.match(errors(`MOT1 A GND ${values}`)[0]!, /^1 error MOT1 needs its voltage/, values);
});

test("a lamp and a buzzer are loads, a speaker is a resistor, and a crystal is only drawn", () => {
  const r = run("V1 A GND 5V\nLAMP1 A GND 100mA 5V\nBZ1 A GND 20mA 5V\nSPK1 A GND 8");
  near(i(r, "LAMP1"), 0.1); near(i(r, "BZ1"), 0.02); near(i(r, "SPK1"), 5 / 8);
  const text = "power VDD 3.3\nX1 XI XO 16MHz\nC1 XI GND 22p\nC2 XO GND 22p\npin MCU.XI XI input\npin MCU.XO XO input\nR1 VDD A 1k\nC3 A GND 1u\nSW1 A GND\n@drive\ntime 5m\nSW1 on 1m..2m", doc = parse(text), l = layout(doc, true).layout!;
  assert.deepEqual([doc.diagnostics, doubts(doc), connectionsHold(doc, l), Boolean(clash(l))], [[], [], true, false]);
  const seen = still(text, { lang: "en" }).svg!; // nothing is said of how it swings, and that it is not is told
  assert.ok(!/X[IO] to GND|MCU\.X[IO] reads/.test(seen)); assert.match(seen, /a crystal is only drawn/);
  for (const line of ["wave XI", "wave X1", "wave MCU.XI", "measure high XO"]) assert.match(errors(`X1 XI XO 16MHz\npin MCU.XI XI input\nC1 XI XO 1p\n@show\n${line}`).join(), /how a crystal swings is not worked out/, line);
});

test("a thyristor stays on until its current is gone, and a triac does so either way", () => {
  const text = "V1 A GND ±34V 50Hz\nR1 A T 48\nTRIAC1 T G GND 5mA 10mA\nR2 P G 220\npower VDD 3.3\npin MCU.OUT P output\n@drive\ntime 40m\nMCU.OUT on 5m..5.5m every 10m times 4\n@show\nslider MCU.OUT 1m..9m", doc = parse(text), r = simulate(doc), left = (ms: number, run_ = r) => v(run_, "T", ms / 1e3);
  const wave = (ms: number) => 34 * Math.sin(2 * Math.PI * 50 * (ms / 1e3)), on = (ms: number) => Math.sign(wave(ms)) * (0.9 + (0.05 * (Math.abs(wave(ms)) - 0.9)) / 48.05);
  assert.deepEqual([doc.diagnostics, doubts(doc)], [[], []]);
  for (const ms of [3, 13, 23]) near(left(ms), wave(ms), 0.005, `off at ${ms}`);
  for (const ms of [7, 9, 17, 27]) near(left(ms), on(ms), 0.005, `on at ${ms}`);
  // the slider is when the pulse comes
  assert.deepEqual([slidOf(doc, "MCU.OUT").value, slidOf(doc, "MCU.OUT").turn], [5e-3, "s"]);
  const late = simulate(doc, new Map([["MCU.OUT", 8e-3]])); near(left(7, late), wave(7), 0.005); near(left(9, late), on(9), 0.005);
  // a thyristor only one way, not with too little for its gate, and for good on a steady supply
  const one = run(text.replace("TRIAC1 T", "SCR1 T").replace(/@show[^]*/, "")); near(left(7, one), on(7), 0.005); near(left(17, one), wave(17), 0.005);
  const weak = run(text.replace("5mA 10mA", "20mA").replace(/@show[^]*/, "")); near(left(7, weak), wave(7), 0.005);
  const held = (ohms: string) => run(`power VCC 5\nR1 VCC A ${ohms}\nSCR1 A G GND\nR2 P G 220\npin MCU.OUT P output\n@drive\ntime 10m\nMCU.OUT on 2m..3m`);
  near(v(held("100"), "A", 1e-3), 5); near(v(held("100"), "A", 9e-3), 0.9, 0.01); near(v(held("1k"), "A", 2.5e-3), 0.9, 0.01); near(v(held("1k"), "A", 9e-3), 5); // 4 mA are not enough to stay on
  for (const line of ["SCR1 A G", "SCR1 A G K 5V", "TRIAC1 A G K 5mA 3V", "SCR1 A G A"]) assert.equal(errors(line).filter((e) => e.includes("error")).length, 1, line);
});

test("a shunt reference holds its voltage by the current it takes", () => {
  const r = run("power VCC 5\nR1 VCC A 1k\nREF1 A GND\nR2 VCC B 1k\nREF2 B B GND 1.24V\nR3 VCC C 330\nREF3 C S GND 2.495V\nR4 C S 1k\nR5 S GND 2k\nR6 VCC D 1k\nREF4 D VCC GND");
  near(v(r, "A"), 2.5, 0.002); near(i(r, "REF1"), 2.5e-3, 0.005); near(v(r, "C"), 2.495 * 1.5, 0.002); near(v(r, "D"), 1.9, 0.01); // with its reference held high it goes down as far as it can
  near(v(r, "B"), 1.9, 0.01); // and no further, whatever it is asked for
  assert.deepEqual(parse("REF1 A A GND 2.5V").elements[0]!.nets, ["A", "GND"]);
  const doc = parse("power VCC 5\nR1 VCC A 1k\nREF1 A A GND"), l = layout(doc, true).layout!;
  assert.deepEqual([doubts(doc), connectionsHold(doc, l), Boolean(clash(l))], [[], true, false]);
});

test("an analog switch goes by the voltage of a net, and holds what it leaves", () => {
  const r = run("V1 C GND 0V..5V 1kHz triangle\nR9 C GND 1k\nV2 IN GND 3V\nSW1 IN W by C 2V 1k\nR1 W GND 1k\n@drive\ntime 1m"), of = r.drives.get("SW1")!;
  // from 2.5 V up to 5 V, down to 0 V and back: shut from the start, open under 1.8 V, shut again at 2 V
  assert.deepEqual(of.map((d) => d[1]), [true, false, true]);
  near(of[1]![0], 0.25e-3 + (5 - 1.8) / 10e3, 0.001); near(of[2]![0], 0.75e-3 + 2 / 10e3, 0.001);
  near(v(r, "W", 0.25e-3), 1.5); assert.ok(v(r, "W", 0.7e-3) < 1e-6);
  const mux = "power VDD 3.3\nR1 VDD A 1k\nR2 A GND 2k\nR3 B GND 1k\nSPDT1 A Y B by SEL 1.5V 70\nC1 Y GND 1n\npin MCU.SEL SEL output\npin MCU.ADC Y analog\n@drive\nMCU.SEL on 100u..200u\ntime 300u", m = run(mux);
  near(v(m, "Y", 90e-6), 2.2); assert.ok(v(m, "Y", 190e-6) < 1e-6); near(v(m, "Y", 290e-6), 2.2);
  assert.deepEqual(doubts(parse(mux)), []);
  const hold = "V1 IN GND 2.5V ±2V 100Hz\nSW1 IN H by S 1.5V 100\nC1 H GND 10n\nOP1 OUT H OUT 5V\npin MCU.S S output 3.3V\npin MCU.A OUT analog\n@drive\nMCU.S on 0..1m\ntime 8m", h = run(hold);
  near(v(h, "OUT", 7e-3), 2.5 + 2 * Math.sin(2 * Math.PI * 0.1)); // the voltage of the moment it opened
  assert.deepEqual(doubts(parse(hold)), []);
  const { elements } = parse("pin A.B SEL output\nSW1 A B by SEL 1.5V\nSW2 A B by SEL 1.5V 70");
  assert.deepEqual(elements.map((e) => [e.by, e.ohms]), [[{ of: "SEL", at: 1.5, unit: "V" }, null], [{ of: "SEL", at: 1.5, unit: "V" }, 70]]);
  for (const [text, want] of [["SW1 A B by SEL", "by is followed by what moves SW1"], ["SW1 A B by SEL 1.5V", "there is no net SEL"], ["SW1 A B by A 1.5V x", "SW1 may say what it has"], ["SW1 A B by L1 5mA 70", "70 is not understood"], ["SW1 A B by R1 5mA\nR1 A B 1k", "R1 is no coil"], ["SW1 A B by A 1V\n@drive\nSW1 on 0..1m\ntime 1m", "SW1 is moved by A"]] as const) assert.ok(errors(text)[0]?.includes(want), `${text}: ${errors(text)[0]}`);
});

test("an amplifier of a fixed gain gives so many times the difference, within its supply", () => {
  const amp = (amps: string, more = "") => run(`power VBAT 12\nR1 VBAT LOW 10m\nI1 LOW GND ${amps}\nAMP1 OUT VBAT LOW 50 3.3V\nR2 OUT GND 10k${more}`);
  near(v(amp("2A"), "OUT"), 1, 0.002); near(v(amp("20A"), "OUT"), 3.3, 0.002);
  near(v(run("power VCC 5\npower VEE -5\nV1 A GND 10mV\nAMP1 OUT GND A 100\nR1 OUT GND 1k"), "OUT"), -1, 0.02);
  // it follows up to 1 MHz, however many times it amplifies: there it is down to 0.7
  const top = (gain: number) => { const r = run(`V1 A GND ±10mV 1MHz\nAMP1 OUT A GND ${gain} ±5V\nR1 OUT GND 10k\n@drive\ntime 6u`), y = r.v.get("OUT")!; return Math.max(...y.filter((_, k) => r.t[k]! > 3e-6)) / (gain * 10e-3); };
  near(top(20), Math.SQRT1_2, 0.02); near(top(200), Math.SQRT1_2, 0.02);
  const doc = parse("R1 A OUT 1k\nAMP1 OUT A GND 50 3.3V\nOP1 B A B\n@show\nslider AMP1 20..200\nslider OP1 1..2");
  assert.deepEqual([doc.show.sliders.length, doc.diagnostics.length, showOf(doc.elements[1]!, 50)], [1, 1, "×50 (3.3 V)"]);
  for (const [text, want] of [["AMP1 OUT A B 5V", "AMP1 needs by how many times"], ["AMP1 OUT A B", "AMP1 needs by how many times"], ["AMP1 OUT A B 50 x", "x is not understood"]] as const) assert.ok(errors(text)[0]?.includes(want), `${text}: ${errors(text)[0]}`);
});

test("light sends a current through a phototransistor and a photodiode, evenly with it", () => {
  const pt = (light: string, ohms: string) => run(`power VDD 3.3\nPT1 VDD S 30uA ${light}\nR1 S GND ${ohms}`);
  near(v(pt("", "10k"), "S"), 0.3); near(i(pt("300lx", "10k"), "PT1"), 90e-6, 0.001); near(v(pt("10000lx", "10k"), "S"), 3.3, 0.01);
  const pd = run("power VDD 3.3\nPD1 GND FB 1uA 200lx\nOP1 OUT GND FB 3.3V\nR1 OUT FB 1M");
  near(v(pd, "OUT"), 2, 0.002); near(i(pd, "PD1"), -2e-6, 0.001);
  near(v(run("PD1 A GND 1uA\nR1 A GND 100M"), "A"), 0.0258 * Math.log(1e5), 0.03); // left to itself it is a small cell
  assert.deepEqual(parse("PT1 A B 30uA 300lx\nPD1 A B 1uA").elements.map((e) => showOf(e, e.value!)), ["90 µA (300 lx)", "1 µA (100 lx)"]);
  assert.equal(parse("PT1 A B 30uA\nR1 B GND 1k\n@show\nslider PT1 1lx..1000lx").diagnostics.length, 0);
  for (const text of ["PT1 A B", "PT1 A B 300lx", "PD1 A B 1uA 0lx", "PD1 A B 1V"]) assert.ok(errors(text)[0]?.includes("needs the current it gives at 100 lx"), text);
});

test("a TVS diode stops either way at its voltage", () => {
  const at = (volts: string) => v(run(`V1 A GND ${volts}\nR1 A B 1k\nTVS1 B GND 6V`), "B"), back = v(run("V1 GND A 11V\nR1 A B 1k\nTVS1 B GND 6V"), "B");
  near(at("11V"), 6, 0.002); near(back, -6, 0.002); near(at("4V"), 4, 0.001);
  assert.deepEqual(parse("TVS1 A B 6V").elements.map((e) => showOf(e, e.value!)), ["Vbr 6 V"]);
  for (const text of ["TVS1 A B", "TVS1 A B schottky"]) assert.ok(errors(text)[0]?.includes("TVS1 needs the voltage it holds back"), text);
  assert.ok(errors("TVS1 A B 0.5V")[0]?.includes("from 1 V to 60 V"));
});

test("a 555 timer goes round by the formula, and gives one pulse for a press", () => {
  const edges = (r: Run, net: string) => { const y = r.v.get(net)!; return r.t.filter((_, k) => k && Math.abs(y[k]! - y[k - 1]!) > 2); };
  const r = run("power VCC 5\nR1 VCC D 10k\nR2 D C 68k\nC1 C GND 10u\nTMR1 OUT C C D 5V\nR3 OUT GND 10k\n@drive\ntime 4"), on = Math.LN2 * 0.78, off = Math.LN2 * 0.68;
  [0.78 * Math.log(3), off, on, off, on].reduce((t, long, k) => { near(edges(r, "OUT")[k]!, t + long, 0.002); return t + long; }, 0); // the first from 0 V
  const once = run("power VCC 5\nR1 VCC T 10k\nSW1 T GND\nR2 VCC C 470k\nC1 C GND 10u\nTMR1 OUT T C C\nR3 OUT GND 10k\n@drive\nSW1 on 1..1.2\ntime 8");
  assert.equal(edges(once, "OUT").length, 2); near(edges(once, "OUT")[1]! - 1, 4.7 * Math.log(3), 0.001);
  assert.ok(Math.abs(v(once, "C", 0.5)) < 0.01);
});

test("a flip-flop takes over D as its clock goes up, and at no other time", () => {
  const drive = "@drive\nM.CLK on 10u..20u every 20u times 6\ntime 130u", at = (r: Run, net: string) => [15, 25, 35, 55, 75, 95, 115].map((us) => Number(v(r, net, us * 1e-6) > 1.6)).join("");
  const count = run(`power VDD 3.3\nDFF1 A NA CLK NA\nDFF2 B NB NA NB\npin M.CLK CLK output\nR1 A GND 10k\nR2 B GND 10k\n${drive}`);
  assert.deepEqual([at(count, "A"), at(count, "B")], ["1101010", "0011001"]);
  // both on one clock: the second gets what the first had before
  const row = run(`power VDD 3.3\nDFF1 A D CLK\nDFF2 B A CLK\npin M.CLK CLK output\npin M.D D output\nR1 A GND 10k\nR2 B GND 10k\n${drive}\nM.D on 5u..22u 65u..69u`);
  assert.deepEqual([at(row, "A"), at(row, "B")], ["1100000", "0010000"]);
  // a clock that is High from the start has not gone up
  assert.ok(v(run("power VDD 3.3\nDFF1 A VDD VDD\nR1 A GND 10k"), "A") < 0.01);
  for (const [text, want] of [["DFF1 A A B", "two ends of DFF1 are on A"], ["DFF1 A B", "a net is missing"], ["TMR1 A B C D x", "x is not understood"]] as const) assert.ok(errors(text)[0]?.includes(want), `${text}: ${errors(text)[0]}`);
  assert.deepEqual(parse("TMR1 OUT T T 5V\nDFF1 Q D C max 5V").elements.map((e) => e.nets.length), [3, 3]);
});

test("what goes back from the lower end of a box goes round under it", () => {
  for (const [text, dots] of [["DFF1 Q N C N", 0], ["DFF1 Q N C N\nR2 N GND 1k", 1], ["TMR1 Q C D D", 0], ["TMR1 Q C D D\nR2 D GND 1k", 1]] as const) {
    const doc = parse(`power VDD 5\nR1 VDD C 1k\nSW1 C GND\nR3 Q GND 1k\n${text}`), { layout: l } = layout(doc), chip = l!.elements.find((e) => e.el.chip)!;
    assert.ok(connectionsHold(doc, l!) && !clash(l!), text);
    assert.deepEqual([chip.el.block!.sides.filter((s) => s.as === "round").length, l!.dots.filter((d) => d.y > chip.y + 60).length], [2 - dots, dots], text);
  }
});

test("a ferrite bead has its value at 100 MHz, and lets a steady current through", () => {
  const top = (hz: string, end: string) => { const r = run(`V1 A GND ±1V ${hz}\nFB1 A B 600\nR1 B GND 1\n@drive\ntime ${end}`), y = r.i.get("FB1")!; const late = y.filter((_, k) => r.t[k]! > r.end * 0.75); return 2 / (Math.max(...late) - Math.min(...late)); };
  near(top("100MHz", "100n"), 600, 0.03); // the one ohm behind it counts for next to nothing
  assert.ok(top("1MHz", "4u") < 12);
  near(v(run("power VDD 3.3\nFB1 VDD A 600\nR1 A GND 1k"), "A"), 3.3, 0.001);
  assert.deepEqual(parse("FB1 A B 600").elements.map((e) => showOf(e, e.value!)), ["600 Ω (100 MHz)"]);
});

test("an IGBT keeps its voltage at a current, carries nothing backwards, and needs enough at its gate", () => {
  const at = (amps: number) => v(run(`power VBUS 140\nV1 G GND 15V\nR1 VBUS C ${(140 - 1.7) / amps}\nIGBT1 C G GND 5V 1.7V 20A`), "C");
  near(at(20), 1.7, 0.001);
  assert.ok(at(1) > 0.8 && at(1) < 0.95);
  const load = (gate: number, volts: number) => run(`V2 VBUS GND ${volts}V\nV1 G GND ${gate}V\nR1 VBUS C 14\nIGBT1 C G GND`);
  assert.ok(i(load(3.3, 140), "IGBT1") < 1e-6);
  near(i(load(7, 140), "IGBT1"), ((20 / 0.9 / 9.55) * 2 ** 2) / 2, 0.01); // held back by its gate
  assert.ok(Math.abs(i(run("V2 GND VBUS 100V\nV1 G GND 15V\nR1 VBUS C 14\nIGBT1 C G GND"), "IGBT1")) < 1e-6);
  assert.deepEqual(parse("IGBT1 C G E 5V 1.7V 20A\nIGBT2 C G E 4V\nIGBT3 C G E").elements.map((e) => (e.value === null ? "" : showOf(e, e.value))), ["Vth 5 V, 1.7 V (20 A)", "Vth 4 V", ""]);
  for (const line of ["IGBT1 C G", "IGBT1 C G E pmos", "IGBT1 C G E 5V 20A", "IGBT1 C G E 5V 0.5V 20A", "IGBT1 C G E 5V 1.7V", "IGBT1 C G E 5V 1.7V 20A 3"]) assert.equal(errors(line).filter((e) => e.includes("error")).length, 1, line);
});

test("a common-mode choke lets through what goes out on one line and back on the other, and holds back what goes the same way in both", () => {
  const lines = (drive: string) => { const doc = parse(`part H 0.8V\npin H.P DP output 45\npin H.M DM output 45\nCMC1 DP DM RP RM 1u\nR1 RP GND 45\nR2 RM GND 45\n@drive\ntime 300n\n${drive}`); assert.deepEqual(doc.diagnostics, []); return simulate(doc); };
  const at = (r: Run, id: string, t: number) => valueAt(r, r.v.get(id) ?? r.i.get(id)!, t);
  // the other way round at the same moment: there at once, however large the coils are
  const apart = lines("H.P on 100n..300n\nH.M on 0..100n");
  assert.ok(Math.abs(at(apart, "RP", 101e-9) - 0.4) < 2e-3 && Math.abs(at(apart, "RM", 101e-9)) < 2e-3);
  assert.ok(Math.abs(at(apart, "CMC1", 200e-9) - 0.8 / 90) < 1e-5 && Math.abs(at(apart, "CMC1/C", 200e-9)) < 1e-5);
  // both at once: each coil has the current of the two to bring up, 2 L over the 90 ohms of each line
  const alike = lines("H.P on 100n..300n\nH.M on 100n..300n"), lag = 2e-6 / 90;
  for (const id of ["RP", "RM"]) assert.ok(Math.abs(at(alike, id, 100e-9 + lag) - 0.4 * (1 - Math.exp(-1))) < 3e-3, id);
  assert.ok(Math.abs(at(alike, "CMC1", 100e-9 + lag) - at(alike, "CMC1/C", 100e-9 + lag)) < 1e-6);
  const wrong = (line: string) => parse(line).diagnostics.map((d) => d.message).join();
  assert.match(wrong("CMC1 A B C D"), /CMC1 needs the inductance of each of its two coils, such as 2uH/);
  assert.match(wrong("CMC1 A B A D 1u"), /two ends of CMC1 are on A/);
});

test("a diac turns on at its voltage, either way, and stays on until its current is gone", () => {
  const at = (volts: string) => v(run(`V1 A GND ${volts}\nR1 A B 10k\nDIAC1 B GND 32V`), "B");
  near(at("31V"), 31); near(at("-31V".slice(1)), 31); near(at("60V"), 27 + (5 * 33) / 10005, 0.001);
  near(v(run("V1 GND A 60V\nR1 A B 10k\nDIAC1 B GND 32V"), "B"), -27 - (5 * 33) / 10005, 0.001);
  // a capacitor fills up to its voltage and is emptied through it as far as it lets go, over and over
  const saw = run("V1 A GND 100V\nR1 A K 1M\nC1 K GND 100n\nDIAC1 K G 32V\nR2 G GND 100\n@drive\ntime 100m"), all = saw.v.get("K")!, went = all.slice(1).filter((x, k) => x < 30 && all[k]! >= 30).length;
  assert.ok(Math.max(...all.slice(5)) < 32.6 && went > 3, `${Math.max(...all)} V, ${went}`);
  // on the mains it turns a triac on, once in each half wave, later with more before the capacitor
  const dim = (ohms: string) => run(`V1 L GND ±141V 50Hz\nR3 L T 167\nTRIAC1 T G GND\nR1 T K ${ohms}\nC1 K GND 100n\nDIAC1 K G 32V\n@drive\ntime 40m`), one = dim("100k"), late = dim("150k");
  near(v(one, "T", 4e-3), 141 * Math.sin(0.4 * Math.PI), 0.01); near(v(one, "T", 7e-3), 0.93, 0.05); near(v(one, "T", 17e-3), -0.93, 0.05);
  near(v(late, "T", 5e-3), 141, 0.01); near(v(late, "T", 9e-3), 0.91, 0.05);
  assert.deepEqual(parse("DIAC1 A B 32V").elements.map((e) => showOf(e, e.value!)), ["Vbo 32 V"]);
  for (const text of ["DIAC1 A B", "DIAC1 A B 5V", "DIAC1 A B 32V schottky"]) assert.equal(errors(text).length > 0, true, text);
});

test("a varistor carries 1 mA at its voltage, either way, and far more a little beyond", () => {
  const amps = (volts: number) => { const r = run(`V1 A GND ${volts}V\nVDR1 A GND 270V`); return r.i.get("VDR1")!.at(-1)!; };
  near(amps(270), 1e-3, 0.02); assert.ok(amps(141) < 1e-6 && amps(460) > 40 && amps(460) < 90);
  near(run("V1 GND A 270V\nVDR1 A GND 270V").i.get("VDR1")!.at(-1)!, -1e-3, 0.02);
  assert.deepEqual(parse("VDR1 A B 270V").elements.map((e) => showOf(e, e.value!)), ["V1mA 270 V"]);
  for (const text of ["VDR1 A B", "VDR1 A B 3V", "VDR1 A B 5kV"]) assert.ok(errors(text)[0]?.includes("VDR1 needs the voltage at which it carries 1 mA"), text);
});

test("a sine wave can be ahead or late, and three a third of a round apart add up to nothing", () => {
  const three = run("V1 U GND ±10V 50Hz\nV2 V GND ±10V 50Hz -120deg\nV3 W GND ±10V 50Hz 120deg\nR1 U N 1k\nR2 V N 1k\nR3 W N 1k\n@drive\ntime 40m");
  for (const t of [0, 3e-3, 11e-3]) { near(v(three, "V", t) + 100, 100 + 10 * Math.sin(2 * Math.PI * (50 * t - 1 / 3)), 0.001); near(v(three, "N", t) + 10, 10, 0.001); }
  assert.deepEqual(parse("V1 A B ±10V 50Hz -120deg").elements.map((e) => showOf(e, e.value!)), ["±10 V 50 Hz −120°"]);
  for (const text of ["V1 A B 5V 30deg", "V1 A B ±5V 50Hz square 30deg", "V1 A B ±5V 50Hz 400deg"]) assert.ok(errors(text)[0]?.includes("how far it is ahead"), text);
});
