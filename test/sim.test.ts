import assert from "node:assert/strict";
import { test } from "node:test";
import { holds, measure, oversOf, reads, valueAt, valueBefore } from "../src/measure.ts";
import { parse } from "../src/parse.ts";
import { readFileSync } from "node:fs";
import { layout } from "../src/layout.ts";
import { alertsOf, axisOf, momentOf, readersOf, stripOf, wavesOf } from "../src/moving.ts";
import { doubts, endOf, floating, isLively, isSteady, pinId, simulate, sweep } from "../src/sim.ts";
import { still } from "../src/still.ts";
import { showOf, wiperAt } from "../src/value.ts";
import "../src/languages.ts";

const run = (text: string, values = {}) => { const doc = parse(text); assert.deepEqual(doc.diagnostics, [], text); return { doc, r: simulate(doc, new Map(Object.entries(values))) }; };
const near = (got: number, want: number, off: number, what = "") => assert.ok(Math.abs(got - want) <= off, `${what}: ${got}, not ${want}`);

test("RC: charging and discharging as the formula has it", () => {
  const { r } = run("R1 IN OUT 1k\nC1 OUT GND 100n\nport IN\n@drive\nIN on 100u..600u\ntime 1200u"), v = r.v.get("OUT")!, tau = 1e-4;
  for (let t = 1.01e-4; t < 1.2e-3; t += 7e-6) near(valueAt(r, v, t), t < 6e-4 ? 3.3 * (1 - Math.exp(-(t - 1e-4) / tau)) : 3.3 * (1 - Math.exp(-5)) * Math.exp(-(t - 6e-4) / tau), 1e-3, `at ${t}`);
  near(valueAt(r, r.i.get("R1")!, 2e-4), (3.3 / 1000) * Math.exp(-1), 5e-6, "the current");
});

test("RL: the current's time constant", () => {
  const { r } = run("R1 IN A 100\nL1 A GND 10m\nport IN\n@drive\nIN on 100u..900u\ntime 1m");
  for (const k of [0.5, 1, 2, 4]) near(valueAt(r, r.i.get("L1")!, 1e-4 + k * 1e-4), 0.033 * (1 - Math.exp(-k)), 4e-5, `after ${k} time constants`);
});

test("RLC: ringing, its frequency and its damping", () => {
  const { r } = run("R1 IN A 20\nL1 A B 1m\nC1 B GND 100n\nport IN\n@drive\nIN on 50u..500u\ntime 500u");
  const a = 20 / 2e-3, w = Math.sqrt(1 / (1e-3 * 1e-7) - a * a);
  for (let t = 1e-6; t < 4.4e-4; t += 5e-6) near(valueAt(r, r.v.get("B")!, 5e-5 + t), 3.3 * (1 - Math.exp(-a * t) * (Math.cos(w * t) + (a / w) * Math.sin(w * t))), 0.03, `at ${t}`);
});

test("divider and LED: the currents agree with each other", () => {
  const { r } = run("power VDD 5\nR1 VDD A 1k\nR2 A GND 2k\nSW1 A GND\n@drive\nSW1 on 1m..2m");
  near(r.v.get("A")![0]!, 10 / 3, 1e-6, "5 V over 1k and 2k");
  const led = run("R1 OUT A 330\nLED1 A GND 2V\npin MCU.OUT OUT output 50 3.3V\n@drive\nMCU.OUT on 1m..2m").r, at = (m: Map<string, number[]>, k: string) => valueAt(led, m.get(k)!, 1.5e-3);
  const i = at(led.i, "LED1");
  near(i, 0.02 * Math.exp((at(led.v, "A") - 2) / 0.0517), 1e-6, "the LED's own curve");
  near(i, (3.3 - at(led.v, "A")) / 380, 1e-6, "through 330 and 50 ohms");
  near(at(led.i, "MCU.OUT"), i, 1e-6, "out of the pin");
  near(valueAt(led, led.i.get("LED1")!, 0.5e-3), 0, 1e-9, "off");
});

test("a diode takes the kick of a coil let go", () => {
  const coil = "power VDD 5\nR1 VDD A 100\nL1 A B 10m\nSW1 B GND\n@drive\nSW1 on 1m..3m\ntime 5m";
  assert.ok(Math.max(...run(coil.replace("@drive", "R2 B GND 100k\n@drive")).r.v.get("B")!) > 500, "without");
  assert.ok(Math.max(...run(coil.replace("@drive", "D1 B VDD\n@drive")).r.v.get("B")!) < 6.5, "with");
});

test("the I2C pull-up and the button as their first, hand-made pages had them", () => {
  const i2c = "power VDD 3.3\nR1 VDD SDA 4.7k\nC1 SDA GND 100p\npin MCU.SDA SDA open-drain\n@drive\nMCU.SDA on 2.5u..5u 10u..12.5u\ntime 15u\n@show\nmeasure rise SDA max 300n";
  for (const R of [470, 4700, 22000]) { const { doc, r } = run(i2c, { R1: R }); near(measure(doc, r, doc.show.measures[0]!)! / (Math.log(7 / 3) * R * 1e-10), 1, 3e-3, `rise with ${R}`); }
  const button = "power VDD 3.3\nR1 VDD BTN 10k\nSW1 BTN GND\nC1 BTN GND 100n\npin MCU.IN BTN input\n@drive\nSW1 on 5m..25m bounce\ntime 60m\n@show\nmeasure falls MCU.IN is 1\nmeasure settle SW1 MCU.IN max 20m";
  const bare = parse(button);
  assert.equal(measure(bare, simulate(bare, new Map(), new Set(["C1"])), bare.show.measures[0]!), 8, "without C1");
  for (const [nF, count, ms] of [[1, 8, 1.7], [4.7, 8, 1.8], [10, 8, 1.8], [22, 6, 2.0], [47, 2, 2.3], [100, 1, 2.9], [220, 1, 4.3], [470, 1, 7.4], [1000, 1, 13.7]] as const) {
    const { doc, r } = run(button, { C1: nF * 1e-9 }), [falls, settle] = doc.show.measures.map((m) => measure(doc, r, m)!);
    assert.equal(falls, count, `${nF} nF`);
    near(settle! * 1e3, ms, 0.051, `${nF} nF settles`);
  }
});

const RELAY = "power VCC 5\nR1 OUT BASE 1k\nQ1 COIL BASE GND 100\nL1 VCC COIL 100m 70\nD1 COIL VCC\npin MCU.OUT OUT output 3.3V\n@drive\nMCU.OUT on 5m..25m\ntime 40m";
test("a transistor and a relay's coil: fully on, half on, and let go with and without the diode", () => {
  const doc = parse(RELAY), at = (r: ReturnType<typeof simulate>, id: string, t = 0.0249) => valueAt(r, (r.i.get(id) ?? r.v.get(id))!, t);
  assert.deepEqual(doc.diagnostics, []);
  const on = simulate(doc);
  near(at(on, "Q1/B"), (3.3 - at(on, "BASE")) / 1050, 1e-6, "the base's current");
  assert.ok(at(on, "COIL") < 0.2 && at(on, "COIL") > 0.01, `fully on: ${at(on, "COIL")} V`);
  near(at(on, "L1"), (5 - at(on, "COIL")) / 70, 1e-5, "the coil's current");
  near(at(on, "Q1"), at(on, "L1"), 1e-5, "all of it through the transistor");
  near(at(on, "L1", 5e-3 + 1e-1 / 70), 0.0714 * (1 - Math.exp(-1)), 1.5e-3, "after one L/R");
  assert.ok(Math.max(...on.v.get("COIL")!) < 6.2);
  const weak = simulate(doc, new Map([["R1", 10e3]]));
  near(at(weak, "Q1") / at(weak, "Q1/B"), 100, 1, "half on: hFE times the base's current");
  near(at(simulate(doc, new Map([["R1", 10e3], ["Q1", 50]])), "Q1") / at(weak, "Q1"), 0.5, 0.01, "half the hFE");
  const kick = simulate(doc, new Map(), new Set(["D1"])), y = kick.v.get("COIL")!;
  assert.ok(Math.max(...y) > 39 && Math.max(...y) < 42, `the kick: ${Math.max(...y)} V`);
  near(kick.t[y.findLastIndex((v) => v > 30)]! - 0.025, (0.1 / 70) * Math.log(1 + (70 * at(on, "L1")) / 35.15), 3e-6, "how long it lasts");
});

test("a net that nothing holds is named", () => {
  assert.deepEqual(floating(parse("SW1 BTN GND\nC1 BTN GND 1n\npin MCU.IN BTN input")), ["BTN"]);
  assert.deepEqual(floating(parse("power VDD 3.3\nR1 VDD BTN 10k\nSW1 BTN GND\npin MCU.IN BTN input")), []);
});

test("an input stays as it was between its two thresholds", () => {
  const r = { t: [0, 1, 2, 3, 4], v: new Map([["A", [3.3, 1.5, 0.5, 2, 3]]]), i: new Map(), end: 4, vdd: 3.3, highs: new Map([["A", 3.3]]), drives: new Map(), frees: new Map(), screens: new Map(), colours: new Map(), codes: new Map() };
  assert.deepEqual(reads(r, "A").map((e) => e[1]), [true, false, true]);
});

test("what moves is told wrong as a warning", () => {
  const { diagnostics } = parse("R1 A GND 1k\nSW1 A GND\n@drive\nSW2 on 1m..2m\nSW1 on 2m..1m\nR1 on 1m..2m\n@show\nwave B\nslider R1 1k\nmeasure rise Z\nmeasure falls A");
  assert.deepEqual(diagnostics.map((d) => d.line).sort((a, b) => a - b), [4, 5, 6, 8, 9, 10, 11]);
  assert.ok(diagnostics.every((d) => d.severity === "warning"));
});

test("an open drain reads too, where it is asked for", () => {
  const text = readFileSync("examples/i2c-bus.glyph", "utf8"), with_ = text.replace("wave SDA SCL", "wave SDA SCL MCU.SDA\n  measure falls MCU.SDA").replace(/@text en[^]*/, "");
  const doc = parse(with_);
  assert.deepEqual(doc.diagnostics, []);
  assert.deepEqual([readersOf(parse(text)).map(pinId), readersOf(doc).map(pinId)], [["SENSOR.SCL"], ["MCU.SDA"]]);
  assert.match(still(with_).svg!, /MCU\.SDA の読み/);
  // Low from 2, 6 and 13.6 us on; the short spike before the reply is too low to be read
  assert.equal(measure(doc, simulate(doc), doc.show.measures.find((m) => m.what === "falls")!), 3);
  assert.match(parse("power V 5\npin A.X V power\nR1 V GND 1k\n@show\nwave A.X").diagnostics[0]!.message, /reads nothing/);
  assert.match(parse("pin A.X N input\nR1 N GND 1k\n@show\nmeasure current A.X").diagnostics[0]!.message, /one that only reads, is not worked out/);
});

test("a PNP is an NPN the other way up", () => {
  const low = parse("power V 5\nport IN\nR1 IN B 1k\nQ1 C B GND 100\nR2 V C 220\n@drive\ntime 2m\nIN on 1m..2m"), high = parse("power V 5\nport IN\nR1 IN B 1k\nQ1 C B V 100 pnp\nR2 C GND 220\n@drive\ntime 2m\nIN on 0..1m");
  assert.deepEqual([low.diagnostics, high.diagnostics], [[], []]);
  const a = simulate(low), b = simulate(high);
  for (const t of [0.5e-3, 1.5e-3]) {
    near(valueAt(a, a.v.get("C")!, t), 5 - valueAt(b, b.v.get("C")!, t), 1e-6);
    near(valueAt(a, a.i.get("Q1")!, t), -valueAt(b, b.i.get("Q1")!, t), 1e-9);
    near(valueAt(a, a.i.get("Q1/B")!, t), -valueAt(b, b.i.get("Q1/B")!, t), 1e-9);
  }
  assert.ok(valueAt(a, a.v.get("C")!, 1.5e-3) < 0.2 && valueAt(a, a.v.get("C")!, 0.5e-3) > 4.99);
});

test("a MOSFET: its resistance when on, its current when half on, the diode in it, and a P-channel one", () => {
  const text = (load: string, gate: string) => `power V 5\npower G ${gate}\nport IN\nR9 G GND 1k\nM1 D IN GND 1.5V 0.5\n${load}\n@drive\ntime 2m\nIN on 1m..2m`;
  // the gate is at V = 5: 3.5 over the threshold; at 2 over it the channel is 0.5 ohm, so here it is 0.5 * 2 / 3.5
  const on = simulate(parse(text("R1 V D 100", "1"))), r = (0.5 * 2) / 3.5, i = valueAt(on, on.i.get("M1")!, 1.5e-3);
  near(i, 5 / (100 + r), 1e-5);
  near(valueAt(on, on.v.get("D")!, 1.5e-3), i * r, 1e-4);
  near(valueAt(on, on.v.get("D")!, 0.5e-3), 5, 1e-5);
  // half on, a current of k / 2 * (vgs - vt)^2 with k = 1 / (0.5 * 2), whatever the drain is at
  const half = parse("power V 12\npower G 2\nR1 G B 1k\nM1 D B GND 1.5V 0.5\nR2 V D 10\nSW1 X GND\nR3 V X 1k\n@drive\ntime 1m\nSW1 on 0.2m..0.4m"), h = simulate(half);
  near(valueAt(h, h.i.get("M1")!, 0.5e-3), 0.5 * 0.5 * 0.5, 1e-4);
  // P-channel: the same, seen from the supply
  const p = simulate(parse("power V 5\nport IN\nM1 D IN V pmos 1.5V 0.5\nR1 D GND 100\n@drive\ntime 2m\nIN on 0..1m"));
  near(valueAt(p, p.v.get("D")!, 1.5e-3), 5 - i * r, 1e-4);
  near(valueAt(p, p.v.get("D")!, 0.5e-3), 0, 1e-5);
  // the diode inside: a coil let go on the ground side pulls the drain of a P-channel switch under 0, up to where it gives way
  const kick = simulate(parse("power V 5\nport IN\nM1 D IN V pmos 1.5V\nL1 D GND 1m 10\n@drive\ntime 2m\nIN on 1m..2m")), least = Math.min(...kick.v.get("D")!);
  assert.ok(least < -34 && least > -37, String(least));
});

test("outputs that let go one after the other hold each other's lines; when all of them do, those are named", () => {
  const go = (free: string) => doubts(parse(`R1 P1 A 100\nLED1 A P2 2V\nLED2 P2 A 2V\npart U 3.3V\npin U.X P1 output\npin U.Y P2 output\n@drive\ntime 4m\nU.X on 1m..2m\n${free}`)).map((d) => d.message.split(" ")[2]).sort();
  assert.deepEqual(go("U.X free 2m..3m\nU.Y free 3m..4m"), []);
  assert.deepEqual(go("U.X free 2m..4m\nU.Y free 3m..4m"), ["A", "P1", "P2"]);
});
test("a gate that nothing holds is named", () => assert.deepEqual(floating(parse("power V 5\nM1 D G GND\nR1 V D 1k\npin U.X G open-drain")), ["G"]));

test("a MOSFET between two lines: either side pulls both Low, and each comes up to its own supply", () => {
  const text = (vth: string) => `power VDD 3.3\npower VCC 5\nR1 VDD A 4.7k\nR2 VCC B 4.7k\nM1 B VDD A ${vth} 1\nC1 A GND 50p\nC2 B GND 50p\npin MCU.X A open-drain\npin SENSOR.X B open-drain\n@drive\ntime 20u\nMCU.X on 2u..5u\nSENSOR.X on 10u..13u\n@show\nwave MCU.X SENSOR.X`;
  const doc = parse(text("1.5V")), run = simulate(doc), at = (net: string, t: number) => valueAt(run, run.v.get(net)!, t);
  assert.ok(Math.max(...run.v.get("A")!) < 3.31, "5 V stays on its side");
  for (const t of [1e-6, 9e-6, 19e-6]) { near(at("A", t), 3.3, 0.01); near(at("B", t), 5, 0.01); }
  for (const t of [4e-6, 12e-6]) for (const net of ["A", "B"]) near(at(net, t), 50 * (3.3 / 4750 + 5 / 4750), 0.03);
  // its levels go by its own supply: 70 % of 5 V and of 3.3 V
  assert.deepEqual([run.highs.get("A"), run.highs.get("B")], [3.3, 5]);
  // the current goes through it towards the side that pulls
  assert.ok(valueAt(run, run.i.get("M1")!, 4e-6) > 1e-3 && valueAt(run, run.i.get("M1")!, 12e-6) < -0.6e-3);
  const states = (d: typeof doc, t: number) => momentOf(d, layout(d, true).layout!, simulate(d), t).live.join();
  assert.match(states(doc, 1e-6), />off</);
  // with a threshold that the gate never reaches, only the diode in it is left: from the source to the drain
  const high = parse(text("4V")), weak = simulate(high);
  assert.ok(valueAt(weak, weak.v.get("B")!, 4e-6) > 4.9 && valueAt(weak, weak.v.get("A")!, 12e-6) > 0.4);
  assert.match(states(high, 12e-6), />via its diode</);
});

test("the levels of a pin that reads go by the voltage it is given", () => {
  const run = simulate(parse("power V 3.3\nR1 A B 1k\nport A\npin U.X B input 5V\n@drive\ntime 2m\nA on 1m..2m"));
  assert.deepEqual([run.highs.get("A"), run.highs.get("B"), reads(run, "B").length], [3.3, 5, 1]);
});

test("a transistor drives a MOSFET on the side of a supply that is higher than the pin's High", () => {
  const { doc, r } = run("power VDD 3.3\npower V12 12\nR1 OUT B 10k\nQ1 G B GND 200\nR3 V12 G 10k\nM1 L G V12 pmos 2V 50m\nR4 L GND 24\npin MCU.OUT OUT output\n@drive\ntime 200u\nMCU.OUT on 20u..100u"), at = (net: string, t: number) => valueAt(r, r.v.get(net)!, t);
  near(at("L", 6e-5), 12, 0.05); near(at("G", 6e-5), 0, 0.1); near(at("L", 1.9e-4), 0, 0.01); near(at("G", 1.9e-4), 12, 0.01);
  assert.match(momentOf(doc, layout(doc, true).layout!, r, 6e-5).live.join(), />on<.*>on</);
});

test("the current through an element beside another is drawn round, along its own way", () => {
  const { doc, r } = run("R1 A B 1k\nD1 B A\nC1 B GND 1n\nport A\n@drive\ntime 20u\nA on 1u..10u"), l = layout(doc, true).layout!, d = l.elements.find((e) => e.el.ref === "D1")!.round!;
  const way = (t: number) => momentOf(doc, l, r, t).flows.some((f) => f.includes(`M${d.x1} ${d.y}V`));
  assert.deepEqual([way(1.2e-6), way(10.05e-6)], [false, true]);
});

test("a pin held at a supply or ground reads that, without a wave of its own unless asked for", () => {
  const base = "power V 3.3\nR1 V A 1k\nSW1 A GND\npin U.A A input\npin U.L GND input\npin U.H V input\npin U.V V power\n@drive\ntime 2m\nSW1 on 1m..2m", { doc, r } = run(base);
  assert.deepEqual([reads(r, "GND"), reads(r, "V")], [[[0, false]], [[0, true]]]);
  assert.deepEqual([readersOf(doc), readersOf(parse(base + "\n@show\nwave U.L"))].map((ps) => ps.map(pinId)), [["U.A"], ["U.L"]]);
  assert.match(momentOf(doc, layout(doc, true).layout!, r, 5e-4).live.join(), />Low<.*>High</);
  assert.deepEqual(parse(base + "\n@show\nwave U.V").diagnostics.length, 1);
});

test("a button without its capacitor: what it settles from is what was read before it was let go", () => {
  const text = readFileSync("examples/button.glyph", "utf8"), doc = parse(text), m = doc.show.measures.find((m) => m.what === "settle")!;
  near(measure(doc, simulate(doc, new Map(), new Set(["C1"])), m)!, 1.7e-3, 1e-6);
  // and with nothing that bounces it is there at once
  const plain = parse(text.replace(" bounce", ""));
  near(measure(plain, simulate(plain, new Map(), new Set(["C1"])), m)!, 0, 1e-9);
});

test("a net's voltage is followed where it bends: a diode that lets go of a coil, a MOSFET whose gate moves slowly", () => {
  // half the steps' length changes nothing that could be seen: held against ngspice in test/compare.ts
  const relay = parse(readFileSync("examples/relay.glyph", "utf8")), r = simulate(relay), i = (t: number) => valueAt(r, r.i.get("D1")!, t);
  for (const t of [26e-3, 27e-3, 27.5e-3, 27.8e-3]) near(valueAt(r, r.v.get("COIL")!, t), 5 + 1.752 * 0.02585 * Math.log(1 + i(t) / 2.52e-9), 0.01, `${t}`);
  const gate = parse(readFileSync("examples/high-side.glyph", "utf8")), g = simulate(gate), y = g.v.get("LOAD")!;
  for (let k = 1; k < y.length; k++) if (g.t[k]! > 1.01e-4) assert.ok(Math.abs(y[k]! - y[k - 1]!) < 1.5, `a step of ${y[k]! - y[k - 1]!} V at ${g.t[k]}`);
});

test("an output that lets go: another drives the line, or the pull-up has it; both at once are told", () => {
  const text = (free: string) => `power V 3.3\nR1 V M 10k\nC1 M GND 30p\npin A.DO M output\npin B.DO M output\npin U.IN M input\n@drive\ntime 10u\nA.DO on 2u..3u\nA.DO free 4u..10u\nB.DO on 7u..8u\nB.DO free ${free}\n`;
  const { doc, r } = run(text("0..6u 9u..10u")), at = (t: number) => valueAt(r, r.v.get("M")!, t);
  for (const [t, v] of [[1, 0.016], [2.5, 3.3], [3.5, 0.016], [5.9, 3.3], [6.5, 0.016], [7.5, 3.3], [8.5, 0.016]] as const) near(at(t * 1e-6), v, 0.01, `${t}`);
  assert.deepEqual(doubts(doc), []);
  const now = (t: number) => { const m = momentOf(doc, layout(doc, true).layout!, r, t); return [[...m.loose], (m.live.join().match(/>let go</g) ?? []).length]; };
  assert.deepEqual([now(1e-6), now(5e-6), now(7.5e-6)], [[["B.DO"], 1], [["A.DO", "B.DO"], 2], [["A.DO"], 1]]);
  // High against Low, but not Low against Low
  assert.deepEqual(doubts(parse(text("0..1u"))).map((d) => d.message), ["A.DO and B.DO drive M against each other at 2 µs: one of them has to let go (free)"]);
  // without its pull-up nothing holds the line
  const bare = text("0..6u 9u..10u").replace("R1 V M 10k\n", ""), [d] = doubts(parse(bare));
  assert.match(d!.message, /^nothing holds M /);
  assert.equal(d!.line, 1 + bare.split("\n").findIndex((l) => l.split(" ").includes("M"))); // the first line with it
  assert.match(parse("pin U.X A input\nR1 A GND 1k\n@drive\nU.X free 1u..2u").diagnostics[0]!.message, /no output pin/);
});

test("waves asked for together share a frame and its scale, and are told apart by more than colour", () => {
  const text = "V1 A GND -5V..5V 1kHz triangle\nR1 A B 10k\nR2 B GND 10k\n@show\nwave ", drawn = (asked: string) => { const { doc, r } = run(text + asked); return wavesOf(doc, layout(doc, true).layout!, r, r, 0.25e-3, { a: 0, b: 1e-3 }, 640).inner; };
  const both = drawn("A B together"), highest = (cls: string) => Math.min(...new RegExp(`class="${cls}" d="(M[^"]+L[^"]+)"`).exec(both)![1]!.slice(1).split("L").map((p) => Number(p.split(" ")[1])));
  assert.equal(both.match(/class="lane t"/g)!.length, 1);
  assert.deepEqual([...both.matchAll(/class="key said"[^>]*>([^<]+)/g)].map((m) => m[1]), ["A: 5.00 V", "B: 2.50 V"]);
  const zero = Number(/class="trace" d="M[\d.]+ ([\d.]+)L/.exec(both)![1]);
  near((zero - highest("trace two")) / (zero - highest("trace")), 0.5, 0.01);
  assert.equal(drawn("A B").match(/class="lane t"/g)!.length, 2);
  const told = (asked: string) => parse(text + asked).diagnostics.map((d) => d.message);
  assert.match(told("A R1 together")[0]!, /^R1 cannot be drawn together with A: /);
  assert.match(told("A together")[0]!, /^two to four waves/);
});

test("between two transistors a net needs nothing to hold it, not even with the capacitance of one of them drawn", () => {
  const text = "power V 12\nR1 V OUT 4.7k\nR2 V VB 10k\nR3 VB GND 5k\nR4 V B 82k\nR5 B GND 10k\nR6 E GND 680\nQ2 OUT VB M 200\nQ1 M B E 200\n";
  for (const more of ["", "C1 M B 10p\n"]) assert.deepEqual(doubts(parse(text + more)), []);
  assert.deepEqual(doubts(parse("power V 5\nI1 GND B 10uA\nQ1 V B GND")), []); // nor does a base that a source of current feeds
  assert.deepEqual(doubts(parse("power V 5\npin U.X B output\nQ1 V B OUT\nQ2 GND B OUT pnp\nC1 OUT SP 100u\nSPK1 SP GND 8")), []); // nor do two that push and pull
  // a capacitor behind a single transistor keeps what it has, and nothing says how much that is
  assert.deepEqual(doubts(parse("power V 5\npin U.X G output\nM1 V G D\nC1 D GND 1u")).map((d) => d.message.split(" ")[2]), ["D"]);
});

test("pins named after wave are the only ones whose readings are shown", () => {
  const text = "pin U.A A output\npin W.A A input\npin W.B B input\nR1 A B 1k\n@drive\nU.A on 1u..2u\n@show\n";
  assert.deepEqual([text, text + "wave A", text + "wave A W.B"].map((t) => readersOf(parse(t)).map(pinId)), [["W.A", "W.B"], ["W.A", "W.B"], ["W.B"]]);
});

test("a wave that is cut off at a change ends as it was before it", () => {
  const { doc, r } = run("R1 IN OUT 1k\nC1 OUT GND 100n\nport IN\n@drive\nIN on 1m..2m 3m..4m\ntime 5m\n@show\nwave IN");
  assert.deepEqual([valueBefore(r, r.v.get("IN")!, 3e-3), valueAt(r, r.v.get("IN")!, 3e-3)].map((v) => Number(v.toFixed(6))), [0, 3.3]);
  const d = /class="trace" d="([^"]+)"/.exec(wavesOf(doc, layout(doc, true).layout!, r, r, 2.5e-3, { a: 2.2e-3, b: 3e-3 }, 640).inner)![1]!, ys = d.slice(1).split("L").map((p) => p.split(" ")[1]);
  assert.equal(new Set(ys).size, 1, d);
});

test("swing: from the lowest to the highest in the time asked for", () => {
  const text = readFileSync("examples/rc.glyph", "utf8"), doc = parse(text), m = doc.show.measures.find((m) => m.what === "swing")!;
  assert.deepEqual(m.within, { from: 6e-3, to: 8e-3 });
  // a square wave through R and C, half of the time High: 3.3 V tanh(T / 4RC)
  const at = (C: number) => measure(doc, simulate(doc, new Map([["C1", C]])), m)!;
  near(at(100e-9), 3.3 * Math.tanh(1e-4 / (4 * 1050 * 100e-9)), 5e-3);
  // too little and too much are both told
  assert.deepEqual([47e-9, 100e-9, 1e-6, 10e-6].map((C) => holds(m, at(C))), [false, false, true, false]);
});

test("a part's supply is what its pins go by, but for a pin with a voltage of its own", () => {
  const doc = parse("part MCU 3.3V max 3.6V 30mA\npart S 5V\npin MCU.A X output 25\npin MCU.B Y input 1.8V\npin S.C Y output\nR1 X Y 1k");
  assert.deepEqual(doc.diagnostics, []);
  assert.deepEqual(doc.pins.map((p) => p.volts), [3.3, 1.8, 5]);
  assert.deepEqual(doc.parts.get("MCU")!.max, { V: 3.6, A: 0.03 });
  for (const wrong of ["part MCU", "part MCU 3.3V max", "part MCU 3.3V max 3", "part MCU 3.3V max 1W", "part M.X 3V", "LED1 A K max", "LED1 A K max 30", "LED1 A K 2V 3V", "R1 A B 1k max 1A 2A"])
    assert.equal(parse(wrong).diagnostics.filter((d) => d.severity === "error").length, 1, wrong);
  const led = parse('LED1 A K 2V 20mA max 30mA 5V assumed "x"').elements[0]!;
  assert.deepEqual([led.value, led.amps, led.max, led.assumed, led.note], [2, 0.02, { A: 0.03, V: 5 }, true, "x"]);
});

test("what is beyond its rating is told, marked from then on, and nothing else", () => {
  const text = readFileSync("examples/led.glyph", "utf8"), doc = parse(text), l = layout(doc, true).layout!;
  const at = (R1: number) => { const r = simulate(doc, new Map([["R1", R1]])); return { r, ids: oversOf(doc, r).map((o) => o.id) }; };
  assert.deepEqual(at(330).ids, []);
  assert.deepEqual([27, 22, 18, 15].map((R) => at(R).ids), [[], ["STM32.PA5"], ["STM32.PA5"], ["LED1", "STM32.PA5"]], "the pin first");
  const { r, ids } = at(1), marks = (t: number) => momentOf(doc, l, r, t).flows.filter((p) => p.includes("burst")).length;
  assert.deepEqual(ids, ["LED1", "STM32.PA5"]);
  assert.deepEqual([marks(5e-3), marks(15e-3), marks(25e-3)], [0, 2, 2], "it does not heal");
  assert.match(alertsOf(doc, r)[0]!, /LED1 は 4\d(\.\d)? mA で、最大の 30 mA/);
});

test("ratings: a voltage counts at once, a short pulse of current does not", () => {
  const overs = (max: string, on: string) => { const { doc, r } = run(`R1 IN A 10 max ${max}\nR2 A GND 10\nport IN\n@drive\nIN on ${on}\ntime 10m`); return oversOf(doc, r).map((o) => `${o.id} ${o.unit} ${o.most.toFixed(3)}`); };
  assert.deepEqual(overs("100mA", "1m..2m"), ["R1 A 0.165"]);
  assert.deepEqual(overs("0.25W", "1m..2m"), ["R1 W 0.272"]);
  assert.deepEqual(overs("100mA 0.25W", "1m..1.04m"), []);
  assert.deepEqual(overs("1V", "1m..1.04m"), ["R1 V 1.650"]);
  assert.deepEqual(overs("0.2A 2V 0.5W", "1m..2m"), []);
});

test("what is driven stands over the waves in the order it has in the circuit", () => {
  const doc = parse(readFileSync("examples/i2c-bus.glyph", "utf8")), l = layout(doc, true).layout!, r = simulate(doc);
  assert.equal(doc.drives[0]!.target, "MCU.SCL");
  const lanes = [...wavesOf(doc, l, r, r, 1e-5, { a: 0, b: 3e-5 }, 640).inner.matchAll(/class="lane g"[^>]*>([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(lanes.slice(0, 3), ["MCU のデータ", "SENSOR の返事", "MCU のクロック"]);
});

test("the whole of the time marks the parts to look at closer; over such a part the whole stays in little", () => {
  const text = readFileSync("examples/button.glyph", "utf8"), doc = parse(text), l = layout(doc, true).layout!, r = simulate(doc);
  const names = (svg: string) => [...svg.matchAll(/class="named"[^>]*>([^<]+)/g)].map((m) => m[1]);
  assert.deepEqual(names(wavesOf(doc, l, r, r, 4.8e-3, { a: 0, b: 60e-3 }, 760, true).inner), ["押した所", "離した所"]);
  // where two names would lie over each other the second is left out: there are buttons for them too
  const near = parse(text.replace("zoom 24.5m..30.5m", "zoom 8.5m..12m"));
  assert.deepEqual(names(wavesOf(near, l, r, r, 4.8e-3, { a: 0, b: 60e-3 }, 360, true).inner), ["押した所"]);
  const [, x, w] = /class="seen" x="([\d.]+)"[^>]* width="([\d.]+)"/.exec(stripOf(doc, r, 27e-3, { a: 24e-3, b: 30e-3 }, 666))!.map(Number);
  near_(x!, 54 + 600 * 0.4); near_(w!, 60);
  assert.ok(still(text).svg!.includes('class="seen"'), "a still picture of a part has the whole over it");
  assert.ok(!still(text.replace('at 4.8m "押した所"', "at 4.8m")).svg!.includes('class="seen"'));
});
const near_ = (got: number, want: number) => near(got, want, 0.11);

test("a wave of many ups and downs is drawn thinner than one of few", () => {
  const doc = parse(readFileSync("examples/rc.glyph", "utf8")), l = layout(doc, true).layout!, r = simulate(doc);
  const widths = (b: number) => [...wavesOf(doc, l, r, r, 1e-3, { a: 0, b }, 360).inner.matchAll(/class="(?:dig|trace)" [^>]*?(?:stroke-width:([\d.]+)|\/>)/g)].map((m) => Number(m[1] ?? 9));
  assert.ok(widths(8e-3).every((w) => w < 1), String(widths(8e-3)));
  assert.ok(widths(0.5e-3).every((w) => w === 9), String(widths(0.5e-3)));
});

test("the current of a pin has a limit for each direction: out while High, in while Low", () => {
  const doc = parse(readFileSync("examples/led-low.glyph", "utf8")), over = (d: typeof doc, R1: number) => { const r = simulate(d, new Map([["R1", R1]])); return oversOf(d, r).map((o) => `${o.id} ${o.limit}`); };
  assert.deepEqual(doc.parts.get("STM32")!.max, { low: 3e-3 });
  assert.deepEqual([510, 470, 390].map((R) => over(doc, R)), [[], [], ["STM32.PC13 0.003"]]);
  // the same LED on the other side: only the limit of High counts
  const high = parse("part M 3.3V max High 10mA Low 1mA\nR1 OUT A 330\nLED1 A GND 2V\npin M.P OUT output 25\n@drive\nM.P on 1m..2m");
  assert.deepEqual([330, 68].map((R) => over(high, R)), [[], ["M.P 0.01"]]);
  for (const wrong of ["max High", "max High 3V", "max 20mA High 10mA", "max Low 1mA Low 2mA"]) assert.equal(parse(`part M 3.3V ${wrong}\npin M.P A output`).diagnostics.filter((d) => d.severity === "error").length, 1, wrong);
});

test("a load takes its current at its voltage, and is a box with a word in it", () => {
  const { doc, r } = run("power VM 12\nSW1 VM A\nLOAD1 A GND 500mA 12V \"pump\"\n@drive\nSW1 on 1m..2m"), i = r.i.get("LOAD1")!;
  near(valueAt(r, i, 1.5e-3), 12 / (24 + 1), 1e-6); near(valueAt(r, i, 0.5e-3), 0, 1e-9);
  assert.equal(doc.elements[1]!.note, "pump");
  assert.match(still("LOAD1 A GND 10mA 3.3V\npin M.P A output\n@drive\nM.P on 1m..2m\n@style\nlang ja").svg!, />負荷</);
  for (const wrong of ["LOAD1 A GND", "LOAD1 A GND 10mA", "LOAD1 A GND 5V", "LOAD1 A GND 10 5V 3V"]) assert.ok(parse(wrong).diagnostics.some((d) => d.severity === "error"), wrong);
});

test("the circuit tells the voltage of each net at the time that is looked at, and has no place for it where nothing moves", () => {
  const doc = parse(readFileSync("examples/rc.glyph", "utf8")), l = layout(doc, true).layout!, r = simulate(doc);
  const told = (t: number) => momentOf(doc, l, r, t).live.flatMap((s) => /class="amp"[^>]*>(-?[\d.]+ V)</.exec(s)?.[1] ?? []);
  assert.deepEqual(told(0), ["0.00 V", "0.00 V"]);
  const [pwm, out] = told(7.03e-3).map(parseFloat);
  near(pwm!, valueAt(r, r.v.get("PWM")!, 7.03e-3), 0.005); near(out!, valueAt(r, r.v.get("OUT")!, 7.03e-3), 0.005);
  assert.deepEqual(l.netLabels.filter((t) => t.of !== undefined).map((t) => t.of), ["PWM", "OUT"]);
  assert.ok(layout(doc).layout!.netLabels.every((t) => t.of === undefined));
  assert.ok(!still(readFileSync("examples/rc.glyph", "utf8")).svg!.includes("88.88 V"));
  for (const f of ["led", "spi"]) { const d = parse(readFileSync(`examples/${f}.glyph`, "utf8")), m = layout(d, true).layout!, q = simulate(d); for (let k = 0; k <= 40; k++) { const at = (endOf(d) * k) / 40; assert.ok(!(momentOf(d, m, q, at).live.join("") + wavesOf(d, m, q, q, at, { a: 0, b: endOf(d) }, 640).inner).includes("-0.00 V")); } }
});

test("the current of an output is that of all it feeds: as a wave and measured, and too much of it is told", () => {
  const doc = parse(readFileSync("examples/led-three.glyph", "utf8")), l = layout(doc, true).layout!, at = (ohms: number) => simulate(doc, new Map(["R1", "R2", "R3"].map((r) => [r, ohms])));
  const [one, all] = doc.show.measures.map((m) => measure(doc, at(220), m)!);
  near(all!, 3 * one!, 1e-6);
  assert.match(wavesOf(doc, l, at(220), at(220), 15e-3, { a: 0, b: endOf(doc) }, 640).inner, /STM32\.PA5 の電流/);
  assert.deepEqual([100, 82].map((r) => oversOf(doc, at(r)).map((o) => o.id)), [[], ["STM32.PA5"]]);
  // it goes along the line and down each branch
  assert.equal(momentOf(doc, l, at(220), 15e-3).flows.filter((f) => /class="head"/.test(f)).length, 7);
});

test("the current through LEDs over a transistor with a resistor under it stays as it is, whatever they are", () => {
  const doc = parse(readFileSync("examples/led-constant.glyph", "utf8")), amps = [1.8, 3.2, 4].map((v) => { const r = simulate(doc, new Map([["LED1", v], ["LED2", v]])); return valueAt(r, r.i.get("LED1")!, 20e-3); });
  for (const i of amps) near(i, amps[0]!, 1e-5);
  near(amps[0]!, 13.85e-3, 1e-4);
});

test("an analog pin reads a voltage as a number, of as many bits as it has, and never more than that", () => {
  const read = (rest: string, ohms: string) => { const doc = parse(`power V 5\nSW1 V N\nR1 N GND ${ohms}\npin U.A N analog ${rest}\npart U 3.3V\n@drive\ntime 10m\nSW1 on 2m..8m`), r = simulate(doc), l = layout(doc, true).layout!; return [1e-3, 5e-3].map((t) => /class="state"[^>]*>([^<]+)</.exec(momentOf(doc, l, r, t).live.at(-1)!)![1]); };
  assert.deepEqual(read("", "1"), ["0", "3103"]); // half of 5 V is 0.7576 of 3.3 V
  assert.deepEqual(read("10bit", "1k"), ["0", "1023"]);
  assert.match(parse("pin U.A N analog 50\nR1 N GND 1k").diagnostics[0]!.message, /its bits, such as 12bit/);
  assert.match(parse("pin U.A N analog\nR1 N GND 1k\n@show\nwave U.A").diagnostics[0]!.message, /reads the voltage of N/);
  assert.match(still(readFileSync("examples/current-sense.glyph", "utf8")).svg!, /MCU\.ADC 12 bit: 0–3\.3 V → 0–4095/);
});

test("a circuit in which nothing changes with time has a page and a picture: curves over the values of a slider", () => {
  const warm = readFileSync("examples/thermistor.glyph", "utf8"), text = warm.replace(/\n@learn[^]*?(?=\n@style)/, "").replace(/\n@text[^]*/, "").replaceAll("NTC1", "R2").replace("-20C..100C", "1k..100k"), doc = parse(text), l = layout(doc, true).layout!, r = simulate(doc);
  assert.deepEqual([isSteady(doc), isLively(doc), isLively(parse("R1 A GND 1k")), isSteady(parse(readFileSync("examples/rc.glyph", "utf8")))], [true, true, false, false]);
  near(r.v.get("ADC")![0]!, 1.65, 1e-6);
  // two in series tell the same current, and half of the supply is half of the numbers
  assert.deepEqual(momentOf(doc, l, r, 0.5).live.flatMap((s) => /class="(?:amp|state)"[^>]*>([^<]+)</.exec(s)?.[1] ?? []), ["0.17 mA", "0.17 mA", "1.65 V", "2048"]);
  const all = sweep(doc, ["R2"], 1e3, 100e3), at = (ohms: number) => valueAt(all, all.v.get("ADC")!, Math.log10(ohms / 1e3));
  for (const ohms of [1e3, 3.6e3, 34e3, 100e3]) near(at(ohms), (3.3 * ohms) / (ohms + 10e3), 1e-3);
  const axis = axisOf(doc, 0, 640);
  assert.deepEqual([axis.name, axis.ticks.map((k) => k[1])], ["R2 サーミスター", ["1 kΩ", "2 kΩ", "5 kΩ", "10 kΩ", "20 kΩ", "50 kΩ", "100 kΩ"]]);
  assert.deepEqual(axisOf(parse(warm), 0, 640).ticks.map((k) => k[1]), ["-20 °C", "0 °C", "20 °C", "40 °C", "60 °C", "80 °C", "100 °C"]);
  const { svg, diagnostics } = still(text);
  assert.deepEqual(diagnostics, []);
  assert.ok(svg!.includes('class="trace"') && svg!.includes("R2 サーミスター") && !svg!.includes("ms<"));
  // a coil lets all through and a capacitor nothing
  const dc = simulate(parse("power V 5\nL1 V A 1m\nR1 A GND 1k\nR2 V B 1k\nC1 B GND 1u"));
  near(dc.i.get("R1")![0]!, 5e-3, 1e-6); near(dc.v.get("B")![0]!, 5, 1e-6); near(dc.i.get("C1")![0]!, 0, 1e-12);
});

test("a bridge sends the current either way, and stops it while both of its sides are the same", () => {
  const { doc, r } = run("power V 5\nM1 A G V pmos 1.5V 50m\nM2 A G GND 1.5V 50m\nM3 B H V pmos 1.5V 50m\nM4 B H GND 1.5V 50m\nL1 A B 1m 10\npart U 5V\npin U.G G output\npin U.H H output\n@drive\ntime 8m\nU.H on 1m..3m\nU.G on 5m..7m"), i = (t: number) => valueAt(r, r.i.get("L1")!, t);
  // each of the two on its way has 50 milliohms or less, for its gate is far over the threshold
  for (const [t, way] of [[2.9e-3, 1], [6.9e-3, -1]] as const) assert.ok(way * i(t) > 5 / 10.1 && way * i(t) < 0.5, `at ${t}`);
  for (const t of [0.9e-3, 4.9e-3, 7.99e-3]) near(i(t), 0, 1e-4);
  const l = layout(doc, true).layout!, right = l.elements.find((e) => e.el.ref === "M4")!;
  assert.ok(right.mirror && right.x > l.elements.find((e) => e.el.ref === "M2")!.x);
  // one of a pair always holds the line between them; two that are driven apart may both let go
  assert.deepEqual(floating(doc), []);
});

test("an output pin made of its two switches: under the supply while it gives a current, over ground while it takes one", () => {
  const { r } = run("power V 3.3\nport I\nM1 O I V pmos 1V 50\nM2 O I GND 1V 50\nR1 O A 330\nLED1 A GND 2V\nR2 V K 330\nLED2 K O 2V\n@drive\ntime 4m\nI on 2m..4m"), at = (m: Map<string, number[]>, k: string, t: number) => valueAt(r, m.get(k)!, t);
  near(3.3 - at(r.v, "O", 1e-3), at(r.v, "O", 3e-3), 1e-3, "as far from the one as from the other");
  near(at(r.i, "LED1", 1e-3), at(r.i, "LED2", 3e-3), 1e-5); assert.ok(at(r.v, "O", 3e-3) > 0.1 && at(r.i, "LED1", 3e-3) < 1e-5);
});

test("a transistor is told to give way only near the voltage at which it does, not where its base takes little next to its peaks", () => {
  const { doc, r } = run("power V 5\nport I\nC1 I B 1u\nR1 V B 47k\nR2 B GND 10k\nQ1 C B E\nR3 V C 4.7k\nR4 E GND 1k\nC2 E GND 10u\nport C\n@drive\nI on 1m..2m\ntime 4m"), l = layout(doc, true).layout!;
  for (let t = 0; t < 4e-3; t += 1e-4) assert.doesNotMatch(momentOf(doc, l, r, t).live.join(), /gives way/, `at ${t}`);
});

test("a step-down converter: its output is the average of what is switched, with less of a swing for more capacitance", () => {
  const source = readFileSync("examples/buck.glyph", "utf8"), at = (c: number) => { const { doc, r } = run(source, { C1: c }); return { high: valueAt(r, r.v.get("OUT")!, 3.8e-4), swing: measure(doc, r, doc.show.measures[1]!)! }; };
  const [small, large] = [at(1e-6), at(1e-5)];
  for (const { high } of [small, large]) near(high, 5 * 0.67, 0.12);
  assert.ok(small.swing > 3 * large.swing);
});

test("a net between transistors is told to be held by nothing only where they are all off at some time", () => {
  const source = readFileSync("examples/h-bridge-12v.glyph", "utf8"), doc = parse(source);
  assert.deepEqual(floating(doc), ["A", "B"]); assert.deepEqual(doubts(doc), []);
  assert.deepEqual(doubts(parse(source.replace("0..1.9m 8.1m..20m", "12m..18m").replace("0..11.9m 18.1m..20m", "2m..8m"))).map((d) => d.message.split(" ")[2]), ["A", "B"]);
  // while both of one side are off the current goes on through the diode in the lower one, and a pin at 3.3 V turns 12 V off through another transistor
  const { r } = run(source), at = (m: Map<string, number[]>, k: string, t: number) => valueAt(r, m.get(k)!, t);
  near(at(r.v, "A", 8.05e-3), -0.7, 0.05); assert.ok(at(r.i, "L1", 8.05e-3) > 0.8);
  near(at(r.v, "G1", 1e-3), 12, 0.01); assert.ok(at(r.v, "G1", 5e-3) < 0.2 && at(r.i, "L1", 5e-3) > 1.1 && at(r.i, "L1", 15e-3) < -1.1);
});

test("a leak that is cut off in a coil does not show as a kick, and what is under nothing by a little has a place of its own beside the wave", () => {
  const { doc, r } = run(readFileSync("examples/h-bridge-12v.glyph", "utf8")), seen = r.t.flatMap((t, k) => (t < 1.95e-3 ? [Math.abs(r.v.get("A")![k]!)] : []));
  assert.ok(Math.max(...seen) < 0.01);
  const { inner } = wavesOf(doc, layout(doc, true).layout!, r, r, 5e-3, { a: 0, b: r.end }, 640), at = (s: string) => Number(new RegExp(`y="([\\d.]+)"[^>]*>${s}</text>`).exec(inner)![1]);
  assert.ok(at("-719 mV") - at("0 V") >= 13);
});

test("under a bridge the current goes the same way whichever way it goes in the bridge", () => {
  const { r } = run(readFileSync("examples/h-bridge-sense.glyph", "utf8")), at = (m: Map<string, number[]>, k: string, t: number) => valueAt(r, m.get(k)!, t);
  assert.ok(at(r.i, "LOAD1", 5e-3) > 0.19 && at(r.i, "LOAD1", 15e-3) < -0.19);
  near(at(r.v, "ADC", 5e-3), 0.19, 0.01); near(at(r.v, "ADC", 15e-3), at(r.v, "ADC", 5e-3), 1e-3); near(at(r.v, "ADC", 10e-3), 0, 1e-3);
});

test("a Zener diode holds a voltage backwards, and is a diode forwards", () => {
  const at = (volts: number, turned = false) => { const r = simulate(parse(`power V ${volts}\nR1 V A 1k\nD1 ${turned ? "A GND" : "GND A"} 5.1V`)); return { v: r.v.get("A")![0]!, i: r.i.get("D1")![0]! }; };
  near(at(10.1).v, 5.1, 0.01); near(at(10.1).i, -5e-3, 1e-4);
  near(at(3).v, 3, 0.01); near(at(10, true).v, 0.7, 0.1); assert.ok(at(10, true).i > 9e-3);
  assert.equal(showOf(parse("D1 A GND 5.1V").elements[0]!, 5.1), "Vz 5.1 V");
  assert.match(parse("D1 A K 100V").diagnostics[0]!.message, /from 1 V to 60 V/);
});

test("a potentiometer divides by where its wiper is, and along its slider the scale is even", () => {
  const doc = parse(readFileSync("examples/pot.glyph", "utf8")), l = layout(doc, true).layout!, at = (p: number) => simulate(doc, new Map([["VR1", p]])).v.get("POT")![0]!;
  for (const p of [10, 50, 90]) near(at(p), 3.3 * p / 100, 0.002);
  near(at(0), 0, 0.001); near(at(100), 3.3, 0.001);
  const all = sweep(doc, ["VR1"], 0, 100);
  assert.equal(all.end, 100); near(valueAt(all, all.v.get("POT")!, 25), 0.825, 0.002);
  assert.deepEqual(axisOf(doc, 0, 640).ticks.map((t) => t[1]), ["0 %", "20 %", "40 %", "60 %", "80 %", "100 %"]);
  assert.ok(momentOf(doc, l, simulate(doc), 0.5).live.join("").includes(">0.33 mA<"));
  // a current out of the wiper goes through one part of it only
  const loaded = parse("power V 5\nVR1 V W GND 1k 50%\nR1 W GND 100"), r = simulate(loaded);
  near(r.i.get("VR1/W")![0]!, r.i.get("R1")![0]!, 1e-9); near(r.i.get("VR1")![0]!, 5 / (500 + 1 / (1 / 500 + 1 / 100)), 1e-6);
});

test("the taper of a potentiometer says how its resistance goes with the angle", () => {
  for (const taper of ["A", "B", "C", undefined] as const) { near(wiperAt(taper, 0), 0, 1e-12); near(wiperAt(taper, 1), 1, 1e-12); for (let p = 0; p < 1; p += 0.1) assert.ok(wiperAt(taper, p + 0.1) > wiperAt(taper, p)); }
  near(wiperAt("A", 0.5), 0.15, 1e-3); near(wiperAt("B", 0.5), 0.5, 1e-12); near(wiperAt("C", 0.5), 0.85, 1e-3); near(wiperAt("C", 0.2), 1 - wiperAt("A", 0.8), 1e-12);
  const of = (more: string) => parse(`power V 10\nVR1 V W GND 10k ${more}`), at = (more: string) => simulate(of(more)).v.get("W")![0]!;
  near(at("50% A"), 1.5, 0.01); near(at("50% B"), 5, 0.01); near(at("C"), 8.5, 0.01); near(at("50%"), 5, 0.01); near(at("100% A"), 10, 0.01);
  assert.equal(showOf(of("50% A").elements[0]!, 50), "10 kΩ (A) 50 %"); assert.equal(showOf(of("50%").elements[0]!, 50), "10 kΩ 50 %");
  assert.match(parse("power V 10\nVR1 V W GND 10k 50% D").diagnostics[0]!.message, /taper/);
});

test("changes that are the same time but for the last digit are one", () => {
  // 30 times 0.1 ms does not come to quite 3 ms
  const at = (end: string) => simulate(parse(`power V 5\nR1 A B 1k\nC1 B GND 10n\npin U.O A output\n@drive\ntime ${end}\nU.O on 50u..100u every 100u times 30`));
  assert.ok(at("3m").t.length < 5000); assert.ok(at("2.95m").t.length < 5000);
  const two = simulate(parse("R1 A B 1k\nC1 B GND 10n\npin U.O A output 50 5V\npin U.P B open-drain\n@drive\ntime 1m\nU.O on 0.1m..0.2m every 0.1m times 3\nU.P on 0.3m..0.4m"));
  assert.ok(two.t.length < 5000);
});

test("two transistors that drive each other go over at once, stay where they are, or go to and fro as their capacitors have it", () => {
  // two buttons and a memory: what was pressed last stays, long after it is let go
  const { r: held } = run("power V 5\nR1 V P 1k\nR2 V N 1k\nR3 N A 10k\nR4 P B 10k\nQ1 P A GND\nQ2 N B GND\nSW1 A GND\nSW2 B GND\n@drive\ntime 60m\nSW1 on 5m..10m 45m..50m\nSW2 on 25m..30m"), at = (net: string, t: number) => valueAt(held, held.v.get(net)!, t);
  for (const [t, up] of [[8e-3, "P"], [20e-3, "P"], [28e-3, "N"], [40e-3, "N"], [55e-3, "P"]] as const) { assert.ok(at(up, t) > 4, `${up} at ${t}`); assert.ok(at(up === "P" ? "N" : "P", t) < 0.2, `not ${up} at ${t}`); }
  // two that take turns: a base that was pushed down comes up through its resistor, and the next turn begins when it is there
  for (const [ohms, farads] of [[47_000, 10e-6], [68_000, 10e-6], [22_000, 47e-6]] as const) {
    const { r } = run(readFileSync("examples/blink-two.glyph", "utf8"), { R2: ohms, R3: ohms, C1: farads, C2: farads }), a = r.v.get("OUT1")!, b = r.v.get("B2")!;
    const falls = r.t.flatMap((t, k) => (k && a[k - 1]! > 1.5 && a[k]! < 1.5 ? [k] : [])), rises = r.t.flatMap((t, k) => (k && a[k - 1]! < 1.5 && a[k]! > 1.5 ? [k] : []));
    assert.ok(falls.length > 1);
    for (const k of falls) {
      const next = rises.find((m) => m > k);
      if (next === undefined) continue;
      const from = Math.min(...b.slice(k, next)), until = r.t.findIndex((_, m) => m > k && b[m]! > 0.55);
      // the other end of the capacitor comes up a little meanwhile, and takes the base with it
      near((r.t[until]! - r.t[k]!) / (ohms * farads * Math.log((5 - from - valueAt(r, a, (r.t[k]! + r.t[until]!) / 2) + a[k]!) / (5 - 0.55))), 1, 0.015, `the turn that begins at ${r.t[k]}`);
    }
  }
});

test("how a small wave gets through is told for every frequency, as the waves themselves have it", () => {
  const gain = (text: string, net: string, hz: number, values = {}) => {
    const { r } = run(`${text}\n@drive\ntime ${20 / hz}\n@show\nresponse V1 ${net} ${hz / 10}Hz..${hz * 10}Hz`, values), { hz: f, of } = r.response!, k = f.findIndex((x) => x >= hz * 0.9999), v = r.v.get(net)!;
    const late = r.t.flatMap((t, j) => (t > 15 / hz ? [v[j]!] : [])), { gain: g, turn } = of.get(net)!;
    return { g: 10 ** (g[k]! / 20), turn: turn[k]!, wave: (Math.max(...late) - Math.min(...late)) / 2 };
  };
  // by the formula: at the corner of an RC filter 0.707 and 45 degrees late
  const corner = 1 / (2 * Math.PI * 1e3 * 1e-7), rc = gain(`V1 IN GND ±1V ${corner}Hz\nR1 IN OUT 1k\nC1 OUT GND 100n`, "OUT", corner);
  near(rc.g, Math.SQRT1_2, 0.02, "RC"); near(rc.wave, Math.SQRT1_2, 0.02, "its wave");
  // against the waves: a coil, a transformer, an op-amp at its limit, a transistor
  for (const [name, text, net, hz, high] of [
    ["LC", "V1 IN GND ±1V 5kHz\nR1 IN A 10\nL1 A OUT 1m\nC1 OUT GND 1u\nR2 OUT GND 100", "OUT", 5000, 1],
    ["transformer", "V1 IN GND ±1V 1kHz\nR1 IN A 100\nT1 A GND OUT GND 1:2 10m\nR2 OUT GND 1k", "OUT", 1000, 1],
    ["op-amp", "power VP 5\nV1 IN GND ±10mV 100kHz\nR1 IN N 1k\nR2 OUT N 10k\nOP1 OUT GND N ±5V", "OUT", 1e5, 0.01],
    ["transistor", "power VCC 5\nV1 IN GND ±1mV 1kHz\nC1 IN B 10u\nR1 VCC B 47k\nR2 B GND 10k\nR3 VCC C 4.7k\nR4 E GND 470\nQ1 C B E 200", "C", 1000, 1e-3],
  ] as const) { const { g, wave } = gain(text, net, hz); near(wave / high / g, 1, 0.03, name); }
});

test("an oscillator in balance is set off by itself, and grows or dies as its gain has it", () => {
  const swing = (name: string, values = {}) => { const doc = parse(readFileSync(`examples/${name}.glyph`, "utf8")), r = simulate(doc, new Map(Object.entries(values))), v = r.v.get("OUT")!, of = v.filter((_, k) => r.t[k]! > r.end * 0.7); return Math.max(...of) - Math.min(...of); };
  assert.ok(swing("wave-sine") > 1);
  assert.ok(swing("wave-sine", { R4: 9000 }) < 0.01, "a gain under 3 is too little");
  // what rests as it should is not disturbed
  const { r } = run("power VDD 5\nR1 VDD OUT 1k\nC1 OUT GND 1u\nQ1 OUT B GND\nR2 VDD B 1M\n@drive\ntime 10m"), v = r.v.get("OUT")!;
  near(v.at(-1)!, v[0]!, 1e-3);
});

test("a source that goes by a voltage or a current elsewhere gives so many times that, as in SPICE", () => {
  const at = (line: string, values = {}) => { const { r } = run(`V1 IN GND 100mV\nR1 IN GND 1k\nR2 OUT GND 500\n${line}`, values); return [r.v.get("OUT")!.at(-1)!, r.i.get(line.split(" ")[0]!)!.at(-1)!] as const; };
  near(at("E1 OUT GND IN GND 10")[0], 1, 1e-3); near(at("E1 OUT GND GND IN 10")[0], -1, 1e-3);
  near(at("E1 OUT GND IN GND 10")[1], -2e-3, 1e-5, "out of its first end");
  near(at("G1 OUT GND IN GND 40mS")[0], -2, 1e-3); near(at("G1 OUT GND IN GND 40m")[1], 4e-3, 1e-6);
  near(at("H1 OUT GND R1 5k")[0], 0.5, 1e-3); near(at("F1 GND OUT R1 20")[0], 1, 1e-3);
  near(at("F1 GND OUT R1 20", { R1: 2000 })[0], 0.5, 1e-3, "with another resistor there");
  assert.deepEqual(["E1 A B IN GND 10", "G1 A B IN C 40mS", "H1 A B R1 5k", "F1 A B R1 20"].map((l) => { const e = parse(`R1 IN C 1k\n${l}`).elements[1]!; return showOf(e, e.value!); }), ["×10 V(IN)", "40 mS × V(IN, C)", "5 kΩ × I(R1)", "×20 I(R1)"]);
  assert.equal(parse("F1 A B 500mA").elements[0]!.kind, "F");
  for (const [line, message] of [["E1 A B IN GND", /needs the two nets/], ["E1 A B IN IN 3", /needs the two nets/], ["G1 A B Z GND 1mS", /there is no net Z/], ["H1 A B 5k", /needs the resistor/], ["F1 A B C1 5", /C1 is no resistor/], ["F1 A B R9 5", /R9 is no resistor/], ["G1 A B IN GND 5V", /5V is not a value in S/]] as const) assert.match(parse(`R1 IN GND 1k\nC1 IN GND 1n\n${line}`).diagnostics[0]!.message, message, line);
});

test("an LM386 rests at half its supply, amplifies 20 to 200 times, and stops short of its supply", () => {
  const out = (more: string, top: string) => { const { r } = run(`power VCC 5\nV1 IN GND ±${top} 1kHz\nAMP1 OUT IN GND LM386${more}\nR1 OUT GND 1M\n@drive\ntime 2m`), v = r.v.get("OUT")!; return [Math.min(...v), Math.max(...v)] as const; };
  near(out("", "50mV")[0], 1.5, 0.01); near(out("", "50mV")[1], 3.5, 0.01);
  near(out(" 100", "10mV")[1], 3.5, 0.01); near(out("", "1V")[0], 0.8, 0.01); near(out("", "1V")[1], 4.2, 0.01);
  near(out(" 9V", "1mV")[1], 4.52, 0.01);
  for (const [line, message] of [["LM386 3.3V", /needs a supply from 4 V to 12 V/], ["LM386 ±5V", /over ground/], ["LM386 300 5V", /amplifies 20 times, or up to 200/], ["INA180A1 50 5V", /amplifies 20 times: not 50/]] as const) assert.match(parse(`R1 OUT IN 1k\nAMP1 OUT IN GND ${line}`).diagnostics[0]!.message, message, line);
});

test("a long line brings what goes in to its other end later, and throws back what is not taken there", () => {
  const T = "V1 S GND 0V..2V 1MHz square\nR1 S A 50\nTL1 A B 50 10ns\n", at = (rest: string) => { const { r } = run(`${T}${rest}\n@drive\ntime 900n`); return (net: string, t: number) => valueAt(r, r.v.get(net) ?? r.i.get(net)!, t); };
  const same = at("R2 B GND 50"), open = at("R2 B GND 1G"), short = at("R2 B GND 1m"), J = 500e-9; // it goes down there, and up at once at the beginning
  near(same("A", 5e-9), 1, 1e-3); near(same("B", 9.9e-9), 0, 1e-3); near(same("B", 10.2e-9), 1, 1e-3); near(same("A", 400e-9), 1, 1e-3);
  near(open("A", 19.8e-9), 1, 1e-3); near(open("B", 10.2e-9), 2, 1e-3); near(open("A", 20.2e-9), 2, 1e-3); near(open("TL1", 5e-9), 0.02, 1e-5); near(open("TL1", 30e-9), 0, 1e-5);
  near(short("B", 15e-9), 0, 1e-3); near(short("A", 5e-9), 1, 1e-3); near(short("A", 20.2e-9), 0, 1e-3); near(short("TL1", 30e-9), 0.04, 1e-5);
  near(open("B", J + 9.8e-9), 2, 1e-3); near(open("B", J + 10.2e-9), 0, 1e-3);
  // while nothing moves it is a wire
  const { r } = run("V1 A GND 5V\nTL1 A B 50 10ns\nR1 B GND 100"); near(r.v.get("B")![0]!, 5, 1e-3); near(r.i.get("TL1")![0]!, 0.05, 1e-4);
  // a quarter of a wave long and open at its end it is a short at the other, and half a wave long it is as if it were not there
  const { r: tone } = run("V1 S GND ±1V 1MHz\nR1 S A 50\nTL1 A B 50 10ns\nR2 B GND 1M\n@drive\ntime 2u\n@show\nresponse V1 A B 1MHz..100MHz"), { hz, of } = tone.response!, k = hz.reduce((m, f, i) => (Math.abs(f - 25e6) < Math.abs(hz[m]! - 25e6) ? i : m), 0);
  assert.ok(of.get("A")!.gain[k]! < -25, String(of.get("A")!.gain[k])); near(of.get("B")!.gain[k]!, 0, 0.1); near(of.get("A")!.gain[0]!, 0, 0.1);
  for (const [line, message] of [["TL1 A B 50", /needs its impedance and how long/], ["TL1 A B 5ns", /needs its impedance/]] as const) assert.match(parse(line).diagnostics[0]!.message, message);
});

test("a fuse melts by its own heat, sooner with more current, and stays that way", () => {
  const melts = (amps: number, time: number) => run(`I1 GND A ${amps}A\nF1 A B 1A\nR1 B GND 100m\nR2 A GND 1k\n@drive\ntime ${time}`).r.drives.get("F1")?.[0]![0];
  assert.equal(melts(1, 20), undefined); assert.equal(melts(1.5, 20), undefined);
  // a fuse that blows is there for that: no warning, but one that carries too much and holds gets it
  const warned = (amps: number) => { const { doc, r } = run(`I1 GND A ${amps}A\nF1 A B 1A\nR1 B GND 100m\n@drive\ntime 1`); return alertsOf(doc, r).length; };
  assert.deepEqual([0.9, 1.4, 4].map(warned), [0, 1, 0]);
  near(melts(2.75, 2)!, 0.6 * Math.log(2.75 ** 2 / (2.75 ** 2 - 2.56)), 2e-3, "2.75 times"); near(melts(10, 1)!, 0.0156, 2e-4, "ten times"); assert.ok(melts(4, 1)! < 0.3 && melts(4, 1)! > 0.01);
  const { r } = run("V1 S GND 12V\nR1 S A 200m\nF1 A B 500mA\nR2 B GND 60\nSW1 B GND\n@drive\ntime 2\nSW1 on 0.5..1"), i = (t: number) => valueAt(r, r.i.get("F1")!, t);
  near(i(0.4), 0.199, 2e-3, "as made for"); assert.ok(i(0.502) > 5); near(i(0.8), 0, 1e-6, "melted"); near(i(1.9), 0, 1e-6, "for good");
});

test("a resettable fuse trips by its own heat, sooner with more current, and comes back once it is cool", () => {
  const with_ = (amps: number) => { const { r } = run(`I1 GND A 0A..${amps}A 10mHz square\nR1 A B 1m\nPTC1 B GND 500mA\n@drive\ntime 40s`); return r; }, volts = (amps: number, t: number) => { const r = with_(amps); return valueAt(r, r.v.get("A")!, t); };
  assert.ok(volts(0.5, 39) < 0.4, "what it is made for it lets through for ever"); assert.ok(volts(0.7, 39) < 0.6); assert.ok(volts(1, 39) > 1.2, "twice that trips it");
  const { r } = run("V1 S GND 5V\nR1 S A 100m\nPTC1 A B 500mA\nSW1 B GND\nR2 B GND 100\n@drive\ntime 30s\nSW1 on 1s..5s"), i = (t: number) => valueAt(r, r.i.get("PTC1")!, t);
  assert.ok(i(1.05) > 2.5 && i(4.9) < 0.2 && i(4.9) > 0.05, `${i(1.05)} ${i(4.9)}`); near(i(29), 0.0497, 5e-4, "as before");
  assert.match(parse("PTC1 A B").diagnostics[0]!.message, /needs the current it lets through/);
});

test("a lamp with a filament takes many times its current until it glows", () => {
  const { r } = run("V1 S GND 5V\nSW1 S A\nLAMP1 A GND 100mA 5V 50ms\n@drive\ntime 400m\nSW1 on 10m..200m 250m..400m"), i = (t: number) => valueAt(r, r.i.get("LAMP1")!, t);
  assert.ok(i(10.02e-3) > 0.95 && i(10.02e-3) < 1.3, `cold: ${i(10.02e-3)}`); near(i(0.199), 0.1, 2e-3, "as made for");
  near(i(60e-3), 0.1 / 0.95 ** 1.2, 0.004, "nearly there after 50 ms"); assert.ok(i(251e-3) > 0.12 && i(251e-3) < i(10.1e-3), "still warm");
  // at half its voltage it takes more than half its current, being cooler
  near(valueAt(run("V1 A GND 2.5V\nLAMP1 A GND 100mA 5V 50ms\n@drive\ntime 1").r, run("V1 A GND 2.5V\nLAMP1 A GND 100mA 5V 50ms\n@drive\ntime 1").r.i.get("LAMP1")!, 0.9), 0.1 * 0.5 ** (2.8 / 5.2), 1e-3, "at half");
  assert.match(parse("LAMP1 A B 100mA 5V 0s").diagnostics[0]!.message, /how long its filament takes to glow/); near(valueAt(run("V1 A GND 5V\nLAMP1 A GND 100mA 5V\n@drive\ntime 1").r, [0.1, 0.1], 0), 0.1, 0);
});

test("the output of an op-amp changes no faster than it can", () => {
  const { r } = run("V1 IN GND 0V..4V 10kHz square\nOP1 OUT IN OUT 5V slew 0.5V/us\nR1 OUT GND 10k\n@drive\ntime 100u"), v = r.v.get("OUT")!;
  const up = r.t.findIndex((_, k) => v[k]! > 1), later = r.t.findIndex((_, k) => v[k]! > 3); near((v[later]! - v[up]!) / (r.t[later]! - r.t[up]!) / 1e6, 0.5, 0.01, "volts a microsecond");
  near(Math.max(...v), 4, 0.02, "it gets there");
  // a sine that asks for less is not changed
  const top = (slew: string) => { const { r } = run(`V1 IN GND ±1V 20kHz\nOP1 OUT IN OUT ±5V${slew}\nR1 OUT GND 10k\n@drive\ntime 200u`); return Math.max(...r.v.get("OUT")!.filter((_, k) => r.t[k]! > 1e-4)); };
  near(top(" slew 0.5V/us"), top(""), 5e-3); assert.ok(top(" slew 0.05V/us") < 0.75);
  assert.match(parse("OP1 O A O 5V slew 3").diagnostics[0]!.message, /slew is followed by how fast/);
});

test("the output of an op-amp gives no more than its current", () => {
  const top = (load: string, more = " short 20mA") => { const { r } = run(`V1 IN GND 0V..4V 1kHz square\nOP1 OUT IN OUT 5V${more}\nR1 OUT GND ${load}\n@drive\ntime 1m`); return Math.max(...r.v.get("OUT")!); };
  near(top("1k"), 4, 0.02, "a light load gets all of it");
  near(top("100"), 2, 0.1, "20 mA through 100 ohms");
  assert.ok(top("100", "") > 3.6, "without a limit it nearly gets there");
  assert.match(parse("OP1 O A O 5V short 3V").diagnostics[0]!.message, /short is followed by the most current/);
});

test("a net that never gets to 0.1 V is told in mV, one that only comes down there in V", () => {
  const told = (text: string, t: number) => { const d = parse(text), m = layout(d, true).layout!, q = simulate(d); assert.deepEqual(d.diagnostics, []); return [momentOf(d, m, q, t).live.join(""), wavesOf(d, m, q, q, t, { a: 0, b: endOf(d) }, 640).inner].map((s) => [...s.matchAll(/>([−-]?[\d.]+ m?V)</g)].map((x) => x[1]!)); };
  assert.deepEqual(told("V1 A GND 5mV\nR1 A B 1k\nR2 B GND 1k", 0.5)[0], ["5.00 mV", "2.50 mV"]);
  assert.deepEqual(told("V1 A GND 0.2V\nR1 A B 1k\nR2 B GND 1k", 0.5)[0], ["0.20 V", "0.10 V"]);
  assert.deepEqual(told("V1 A GND 0V\nR1 A B 1k\nR2 B GND 1k", 0.5)[0], ["0.00 V", "0.00 V"]);
  const falls = "power V 5\nR1 V A 1k\nC1 A GND 1u\nR2 A GND 1k\nSW1 A GND\n@drive\ntime 10m\nSW1 on 5m..10m\n@show\nwave A";
  for (const s of told(falls, 9e-3)) assert.ok(!s.some((x) => /mV/.test(x)), s.join(", "));
});
