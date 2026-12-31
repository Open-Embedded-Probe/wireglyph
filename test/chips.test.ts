import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { layout } from "../src/layout.ts";
import { valueAt } from "../src/measure.ts";
import { momentOf } from "../src/moving.ts";
import { GND, parse } from "../src/parse.ts";
import { render } from "../src/render.ts";
import { doubts, MODEL, simulate, type Run } from "../src/sim.ts";
import { showOf } from "../src/value.ts";
import "../src/languages.ts";
import { clash } from "./clash.ts";
import { chips, chipTangle } from "./random.ts";

const errors = (text: string) => parse(text).diagnostics.map((d) => `${d.line} ${d.severity} ${d.message}`);
const run = (text: string): Run => { const doc = parse(text); assert.deepEqual(doc.diagnostics, [], text); return simulate(doc); };
const v = (r: Run, net: string, t = r.end / 2) => valueAt(r, r.v.get(net)!, t), i = (r: Run, id: string, t = r.end / 2) => valueAt(r, r.i.get(id)!, t);
const near = (a: number, b: number, by = 0.005, what = "") => assert.ok(Math.abs(a - b) <= by * Math.max(1e-3, Math.abs(b)), `${what} ${a}, not ${b}`);

test("chips are read, and what is wrong with one is told", () => {
  const [op, cmp, reg, pc, nand] = parse("OP1 O P N ±12V\nCMP1 C P N 5V open-drain\nREG1 V I 3.3V drop 1V\nPC1 A K C2 E 50%\nNAND1 X A B 3.3V schmitt").elements;
  assert.deepEqual([op!.chip!.low, op!.chip!.high, cmp!.chip!.openDrain, reg!.nets, reg!.value, reg!.chip!.drop, pc!.value, nand!.chip!.schmitt], [-12, 12, true, ["V", "I", GND], 3.3, 1, 50, true]);
  assert.deepEqual(["OP1 O P N -5V 5V", "OP1 O P N +-5V"].map((t) => { const c = parse(t).elements[0]!.chip!; return [c.low, c.high]; }), [[-5, 5], [-5, 5]]);
  assert.deepEqual(errors("OP1 O P O\nNAND1 X A A\nPC1 A K C E"), []); // a follower, a gate that is a NOT, and the usual share
  assert.match(errors("OP1 A A B")[0]!, /^1 error two ends of OP1 are on A/);
  assert.match(errors("NOT1 X X")[0]!, /^1 error two ends of NOT1 are on X/);
  assert.match(errors("REG1 V I")[0]!, /^1 error REG1 needs the voltage it gives/);
  assert.match(errors("OP1 O P N 5V open-drain")[0]!, /^1 error open-drain is not understood here: OP1 takes its supply/);
  assert.match(errors("OP1 O P N 5V out x")[0]!, /^1 error out is followed by a voltage/);
  assert.match(errors("OP1 O P N 5V max 3")[0]!, /^1 error max is followed by/);
});

test("op-amps do what the formulas say", () => {
  const held = "power S 0.3\npower S2 2\npower S5 2.1\npower REF 2.5\n";
  near(v(run(`${held}OP1 O S O 5V\nR1 O GND 1k`), "O"), 0.3);
  near(v(run(`${held}OP1 O S FB 5V\nR1 O FB 10k\nR2 FB GND 1k`), "O"), 0.3 * 11);
  near(v(run(`${held}OP1 O REF FB 5V\nR1 S2 FB 1k\nR2 FB O 2k`), "O"), 2.5 - 2 * (2 - 2.5));
  near(v(run(`${held}OP1 O P N ±12V\nR1 S5 P 10k\nR2 P GND 100k\nR3 S2 N 10k\nR4 N O 100k`), "O"), 10 * 0.1);
  near(v(run(`${held}OP1 O GND N ±12V\nR1 S2 N 10k\nR2 S5 N 10k\nR3 N O 10k`), "O"), -4.1);
  // as far as its supply lets it, or as is said of it
  near(v(run(`${held}OP1 O S2 FB 5V\nR1 O FB 10k\nR2 FB GND 1k`), "O"), 5);
  near(v(run(`${held}OP1 O S2 FB 5V out 3.5V\nR1 O FB 10k\nR2 FB GND 1k`), "O"), 3.5);
  near(v(run("power VDD 5\nOP1 O VDD FB\nR1 O FB 10k\nR2 FB GND 1k"), "O"), 5); // without one of its own, the circuit's
  // so many times less fast as it amplifies more: up to 63 % in 11 / (2 pi 1 MHz)
  const r = run("OP1 O S FB 5V\nR1 O FB 10k\nR2 FB GND 1k\npin D.A S output 0.2V\n@drive\ntime 40u\nD.A on 10u..30u"), tau = 11 / (2 * Math.PI * MODEL.bandOp);
  near(v(r, "O", 10e-6 + tau), 2.2 * (1 - Math.exp(-1)), 0.02);
  near(v(r, "O", 29e-6), 2.2);
});

test("a low-pass filter of the second order goes by its formula", () => {
  const w = 1e4, q = run("OP1 O P O 5V\nR1 S X 10k\nR2 X P 10k\nC1 X O 10n\nC2 P GND 10n\npin D.A S output 3V\n@drive\ntime 1m\nD.A on 0.1m..1m");
  for (const t of [1e-4, 3e-4, 6e-4]) near(v(q, "O", 1e-4 + t), 3 * (1 - (1 + w * t) * Math.exp(-w * t)), 0.01, `at ${t}`);
});

test("comparators, with an output that only pulls down and with hysteresis", () => {
  const held = "power A 2\npower B 3\npower VDD 5\n";
  assert.deepEqual([["A B", 0], ["B A", 5]].map(([ins, want]) => Math.abs(v(run(`${held}CMP1 O ${ins} 5V`), "O") - (want as number)) < 0.01), [true, true]);
  near(v(run(`${held}CMP1 O B A 5V open-drain\nR1 VDD O 10k`), "O"), 5);
  near(v(run(`${held}CMP1 O A B 5V open-drain\nR1 VDD O 10k`), "O"), (5 * MODEL.pullOhms) / (10e3 + MODEL.pullOhms));
  // a ramp by a capacitor: it goes over at other voltages up than down
  const r = run("power VDD 5\nCMP1 O P REF 5V\nR1 IN P 10k\nR2 O P 90k\nR3 VDD REF 1k\nR4 REF GND 1k\nR5 S IN 1k\nC1 IN GND 1u\npin D.A S output 5V\n@drive\ntime 20m\nD.A on 0..10m"), at: number[] = [];
  r.t.forEach((t, k) => { if (k && (r.v.get("O")![k]! > 2.5) !== (r.v.get("O")![k - 1]! > 2.5) && t > 1e-3) at.push(r.v.get("IN")![k]!); });
  near(at.at(-1)!, (2.5 - 0.1 * 5) / 0.9, 0.02);
});

test("gates: every one by its table", () => {
  const tables = { NAND: [1, 1, 1, 0], NOR: [1, 0, 0, 0], AND: [0, 0, 0, 1], OR: [0, 1, 1, 1], XOR: [0, 1, 1, 0], XNOR: [1, 0, 0, 1] };
  for (const [kind, table] of Object.entries(tables)) for (const how of ["", " schmitt", " open-drain"]) {
    const r = run(`power VDD 3.3\n${kind}1 X A B 3.3V${how}\nR1 X VDD 100k\npin D.A A output\npin D.B B output\n@drive\ntime 10u\nD.A on 3u..5u 7u..9u\nD.B on 5u..9u`);
    assert.deepEqual([2e-6, 4e-6, 6e-6, 8e-6].map((t) => Number(v(r, "X", t) > 1.65)), table, kind + how);
  }
  const latch = run("NOR1 Q R N 3.3V\nNOR2 N S Q 3.3V\npin D.R R output\npin D.S S output\n@drive\ntime 7u\nD.R on 1u..2u 5u..6u\nD.S on 3u..4u");
  assert.deepEqual([2.5e-6, 4.5e-6, 6.5e-6].map((t) => Math.round(v(latch, "Q", t) / 3.3)), [0, 1, 0]);
  assert.doesNotThrow(() => run("XNOR1 X A A 3.3V\nR1 X GND 1k\npin D.A A input"));
});

test("a gate with hysteresis, a resistor and a capacitor go on by themselves, as often as the formula says", () => {
  const r = run("NOT1 O IN 3.3V schmitt\nR1 O IN 10k\nC1 IN GND 100n\n@drive\ntime 10m"), y = r.v.get("O")!, ups: number[] = [];
  y.forEach((u, k) => { if (k && u > 1.65 && y[k - 1]! <= 1.65 && r.t[k]! > 1e-3) ups.push(r.t[k]!); });
  const [low, high] = MODEL.schmitt as [number, number], one = (10e3 + MODEL.pullOhms) * 100e-9 * Math.log(((1 - low) / (1 - high)) * (high / low));
  assert.ok(ups.length >= 7);
  near((ups.at(-1)! - ups[0]!) / (ups.length - 1), one, 0.01);
});

test("a regulator holds its voltage, until its input is too low", () => {
  const of = (volts: number) => run(`power VIN ${volts}\nREG1 O VIN 3.3V drop 0.5V\nR1 O GND 33`), full = of(5);
  near(v(full, "O"), 3.3); near(i(full, "REG1"), 0.1); near(v(of(3), "O"), 2.5);
  const doc = parse("REG1 O IN 3.3V\nR1 O GND 100\nC1 O GND 1u\npin D.A IN output 5V\n@drive\ntime 1m\nD.A on 0..0.5m");
  near(valueAt(simulate(doc), simulate(doc).v.get("IN")!, 0.9e-3), 0, 0.01); // nothing goes back through it
});

test("an optocoupler carries so much of the current through its LED", () => {
  const on = (more: string) => run(`power V24 24\npower VDD 3.3\nR1 V24 A 11.4k\nPC1 A GND O GND ${more}\nR2 VDD O 330`);
  near(i(on("100%"), "PC1"), 2e-3, 0.02); near(i(on("50%"), "PC1/C"), 1e-3, 0.02);
  assert.ok(v(run("power VDD 3.3\nPC1 A GND O GND\nR1 A GND 1k\nR2 VDD O 10k"), "O") > 3.29);
  assert.ok(v(run("power V24 24\npower VDD 3.3\nR1 V24 A 2.2k\nPC1 A GND O GND 100%\nR2 VDD O 10k"), "O") < 0.1);
});

test("an SSR with a triac turns on by its LED and off where its current ends; one that waits for 0 V does not turn on at the top of a wave", () => {
  const on = (more: string, volts = "±34V 50Hz") => run(`V1 L N ${volts}\nR1 L T 24\nSSR1 A GND T N ${more}\nR2 OUT A 220\npart MCU 3.3V\npin MCU.OUT OUT output\n@drive\ntime 60m\nMCU.OUT on 4m..33m`), lit = 1 / 270;
  const any = on("5mA"), zero = on("5mA zero"), less = on("20mA"), top = 34 - 0.9;
  near(i(any, "SSR1", 20e-3), (3.3 - 1.19) * lit, 0.02); near(i(any, "SSR1/C", 5e-3), top / 24.05, 0.01); near(i(any, "SSR1/C", 15e-3), -top / 24.05, 0.01);
  near(i(zero, "SSR1/C", 5e-3), 0); near(i(zero, "SSR1/C", 15e-3), -top / 24.05, 0.01); near(i(less, "SSR1/C", 15e-3), 0);
  near(i(any, "SSR1/C", 35e-3), -top / 24.05, 0.01); near(i(any, "SSR1/C", 45e-3), 0); // the LED is out, but the half wave goes on to its end
  near(v(any, "N", 15e-3), 0); near(v(any, "L", 15e-3), -34, 0.01); // of what is kept apart, all is counted from the far end of its source
  near(i(on("5mA", "24V"), "SSR1/C", 50e-3), 23.1 / 24.05, 0.01); // on DC it never turns off
  const mos = on("5mA 1", "24V"); near(i(mos, "SSR1/C", 20e-3), 24 / 25, 0.01); near(i(mos, "SSR1/C", 50e-3), 0); near(i(on("5mA 1"), "SSR1/C", 15e-3), -34 / 25, 0.01);
  assert.match(errors("SSR1 A K C D 5mA 1 zero")[0]!, /SSR1 may say at what current/); assert.match(errors("SSR1 A K C C 5mA")[0]!, /two ends of SSR1 are on C/);
});

test("chips wired as they usually are, among anything and on any net: all are drawn, right and with nothing over anything", () => {
  for (let seed = 1; seed <= 700; seed++) {
    const text = chips(seed), doc = parse(text), { layout: l, diagnostics } = layout(doc, seed % 2 === 0);
    assert.deepEqual([...doc.diagnostics, ...diagnostics].filter((d) => d.severity === "error"), [], text);
    assert.ok(connectionsHold(doc, l!), text);
    assert.equal(clash(l!), null, text);
  }
  for (const seed of [...Array.from({ length: 1000 }, (_, k) => k + 1), 1128, 1446, 1926, 4139, 4152, 4459]) {
    const text = chipTangle(seed), doc = parse(text), { layout: l, diagnostics } = layout(doc, seed % 2 === 0);
    assert.deepEqual(doc.diagnostics, [], text);
    if (!l) { assert.match(diagnostics.at(-1)!.message, /^there is nothing on /, text); continue; }
    assert.ok(connectionsHold(doc, l), text);
    assert.equal(clash(l), null, text);
  }
});

test("circuits with chips are worked out, what flows into a net flows out of it, and they are drawn at any time in both kinds of symbols", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const bare = parse(chips(seed)), driven = bare.pins.filter((p) => p.kind === "output" || p.kind === "open-drain");
    const text = `${chips(seed)}\n@drive\ntime 10m\n${driven.map((p, k) => `${p.part}.${p.name} on ${1 + k * 0.7}m..${5 + k}m`).join("\n")}`, doc = parse(text), r = simulate(doc), sum = new Map<string, number[]>();
    const add = (net: string, id: string, way: number) => { const all = sum.get(net) ?? sum.set(net, r.t.map(() => 0)).get(net)!; r.i.get(id)!.forEach((x, k) => { all[k]! += way * x; }); };
    for (const e of doc.elements) {
      const [a, b, c, d] = e.nets as [string, string, string, string];
      if (e.kind === "Q" || e.kind === "M") { add(a, e.ref, 1); add(b, `${e.ref}/B`, 1); add(c, e.ref, -1); add(c, `${e.ref}/B`, -1); }
      else if (e.kind === "PC" || e.kind === "SSR") { add(a, e.ref, 1); add(b, e.ref, -1); add(c, `${e.ref}/C`, 1); add(d, `${e.ref}/C`, -1); }
      else if (e.chip) { add(a, e.ref, -1); if (e.kind === "REG") add(b, e.ref, 1); }
      else { add(a, e.ref, 1); add(b, e.ref, -1); }
    }
    for (const p of driven) add(p.net, `${p.part}.${p.name}`, -1);
    for (const [net, all] of sum) if (net !== GND && !doc.power.has(net) && !doc.elements.some((e) => e.kind === "C" && e.nets.includes(net)))
      assert.ok(all.filter((x, k) => k && Math.abs(x) > 2e-4 && r.t[k]! - r.t[k - 1]! > 1e-7).length < 4, `${net}\n${text}`);
    const l = layout(doc, true).layout!;
    for (const t of [0, 2e-3, 6e-3]) assert.doesNotMatch(Object.values(momentOf(doc, l, r, t)).flatMap((x) => (Array.isArray(x) ? x : [])).join(""), /NaN|undefined/, text);
    for (const symbols of ["iec", "ansi"] as const) assert.doesNotMatch(render(doc, layout(doc).layout!, { symbols }), /NaN|undefined/, text);
  }
});

test("a temperature sensor gives a voltage for how warm it is", () => {
  const out = (which: string, load = "") => { const doc = parse(`power VDD 5\nTS1 O VDD ${which}\n${load}pin MCU.ADC O analog 3.3V`); assert.deepEqual(doc.diagnostics, [], which); return simulate(doc).v.get("O")![0]!; };
  near(out("MCP9700"), 0.75); near(out("MCP9700A 0C"), 0.5); near(out("MCP9700 -40C"), 0.1); near(out("MCP9701 25C"), 0.8875); near(out("LM35DZ 25C"), 0.25); near(out("LM61 -10C"), 0.5); near(out("TMP36 25C"), 0.75);
  assert.ok(Math.abs(out("LM35 -10C")) < 1e-6); // no lower than ground
  assert.match(errors("TS1 O VDD 25C")[0]!, /TS1 needs which sensor it is, one of MCP9700/);
  assert.match(errors("TS1 O VDD MCP9999")[0]!, /TS1 needs which sensor/);
  const doc = parse("power VDD 5\nTS1 O VDD MCP9700\npin MCU.ADC O analog 3.3V\n@show\nslider TS1 -40C..125C");
  assert.deepEqual([doc.diagnostics, doc.show.sliders[0]!.from], [[], -40]);
  assert.equal(showOf(doc.elements[0]!, 100), "MCP9700 1.5 V (100 °C)");
});

test("an ideal diode loses hardly any voltage, holds a current back and blocks the other way", () => {
  const at = (volts: number, load: string) => { const doc = parse(`V1 ${volts < 0 ? "GND IN" : "IN GND"} ${Math.abs(volts)}V\nID1 OUT IN CH213K\nR1 OUT GND ${load}\n@show\nslider V1 -5V..5V`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc); return [r.v.get("OUT")![0]!, r.i.get("ID1")![0]!, r.v.get("IN")![0]!] as const; };
  const [out, amps, from] = at(5, "24.84"); near(amps, 0.2, 1e-3); near(from - out, 0.032, 2.5e-3);
  near(at(5, "2")[1], 1.3, 0.02); near(at(5, "1m")[1], 0.25, 1e-3);
  assert.ok(Math.abs(at(-5, "10")[0]) < 1e-3);
  assert.match(errors("ID1 OUT IN CH999")[0]!, /ID1/);
});

test("a digital transistor is one with its two resistors beside it, NPN or PNP", () => {
  const at = (one: string, volts: number, out: string[] = []) => { const doc = parse(`power VCC 5\nV1 IN GND 0V\nR9 VCC C 330\n${one}\n@show\nslider V1 0V..5V`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc, new Map([["V1", volts]]), new Set(out)); return [r.v.get("C")![0]!, r.i.get("Q1")![0]!, r.i.get("Q1/B")![0]!, r.v.size] as const; };
  for (const [name, a, b] of [["DTC143EKA", "4.7k", "4.7k"], ["DTC114YU3", "10k", "47k"], ["DTC123J", "2.2k", "47k"]] as const) for (const volts of [0.4, 1.4, 3.3]) {
    const own = at(`Q1 C IN GND ${name}`, volts), apart = at(`R1 IN B ${a}\nR2 B GND ${b}\nQ1 C B GND 100`, volts);
    near(own[0], apart[0], 1e-6); near(own[1], apart[1], 1e-9);
  }
  const on = at("Q1 C IN GND DTC143E", 3.3); assert.ok(on[0] < 0.1); near(on[2], (3.3 - 0.716) / 4.7e3, 0.01); assert.equal(on[3], 3); // no net that is not written
  assert.ok(at("Q1 C IN GND DTC143E", 0.5)[1] < 1e-6); assert.equal(at("Q1 C IN GND DTC143E", 3.3, ["Q1"])[1], 0);
  const high = (volts: number) => { const r = simulate(parse("power VCC 5\nV1 IN GND 0V\nQ1 C IN VCC DTA143E\nR9 C GND 330\n@show\nslider V1 0V..5V"), new Map([["V1", volts]])); return r.v.get("C")![0]!; };
  assert.ok(high(0) > 4.8 && high(4.6) < 1e-3);
  assert.match(errors("Q1 C B GND DTC999")[0]!, /DTC999 is not known/); assert.match(errors("Q1 C B GND DTC143E pnp")[0]!, /NPN/);
  // the resistors inside hold a net too, so one driving the other leaves nothing floating
  const two = parse("power VCC 5\nQ2 OUT G VCC DTA143E\nQ1 G IN GND DTC143E\nR1 OUT GND 100\npart MCU 3.3V\npin MCU.D2 IN output\n@drive\ntime 40m\nMCU.D2 on 10m..30m");
  assert.deepEqual(two.diagnostics, []); assert.deepEqual(doubts(two), []);
});

test("an ideal diode with EN goes one way only while it is on, and neither way while it is off", () => {
  const at = (more: string, ohms: string, t = 4e-3) => { const doc = parse(`power V33 3.3\nR1 OUT GND ${ohms}\nC1 OUT GND 1u\npart U1 MAX40200\npin U1.VDD V33 power\npin U1.OUT OUT output\n${more}`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc); return [valueAt(r, r.v.get("OUT")!, t), valueAt(r, r.i.get("U1.OUT")!, t)] as const; };
  const drive = (on: string) => `part MCU 3.3V\npin MCU.D1 EN output\npin U1.EN EN input\n@drive\ntime 5m\nMCU.D1 on ${on}`;
  for (const [ohms, lost] of [["32.7", 0.032], ["6.4", 0.097]] as const) near(3.3 - at(drive("0..5m"), ohms)[0], lost, 0.05);
  const [off, none] = at(drive("0..1m"), "100"); assert.ok(off < 1e-3 && Math.abs(none) < 1e-9);
  for (const on of ["0..5m", "0..1m"]) { const [out, back] = at(`V1 HIGH GND 5V\nR2 HIGH OUT 1\n${drive(on)}`, "100"); assert.ok(out > 4.9 && Math.abs(back) < 1e-6, `${back}`); } // from a higher output nothing goes back
  assert.ok(at("part MCU 3.3V\npin MCU.D1 OTHER output\nR3 OTHER GND 10k\n@drive\ntime 5m\nMCU.D1 on 0..1m", "100")[0] > 3.2); // its EN left open
});

test("a regulator set by two resistors holds its output 1.25 V over its ADJ, wherever that is", () => {
  const at = (name: string, r1: string, r2: string, vin = 9, load = "1k") => { const doc = parse(`V1 IN GND ${vin}V\nREG1 OUT IN ADJ ${name}\nR1 OUT ADJ ${r1}\nR2 ADJ GND ${r2}\nR3 OUT GND ${load}`); assert.deepEqual(doc.diagnostics, []); assert.ok(connectionsHold(doc, layout(doc).layout!)); const r = simulate(doc), v = (n: string) => r.v.get(n)![0]!, i = (n: string) => r.i.get(n)![0]!; return { out: v("OUT"), over: v("OUT") - v("ADJ"), i }; };
  for (const [name, own] of [["LM317", 50e-6], ["LM317T", 50e-6], ["NJM317F", 50e-6], ["AMS1117-ADJ", 60e-6], ["LM1117MPX-ADJ", 60e-6]] as const) {
    const { out, over, i } = at(name, "240", "720"); near(over, 1.25, 1e-3); near(out, 1.25 * 4 + own * 720, 2e-3);
    near(i("R2") - i("R1"), own, 1e-3); near(-i("V1"), i("R2") + i("R3"), 1e-3); // what goes in comes out again
  }
  assert.ok(at("LM317", "240", "720", 6, "50").out < 4.5); // too low an input
  assert.ok(at("LM317", "2.4k", "7.2k", 9, "1M").out > 8); near(at("LM317", "2.4k", "7.2k", 9, "1k").out, 5.36, 0.01); // with too little to feed, what it needs to work lifts the output
  assert.ok(parse("power VIN 9\nREG1 OUT VIN ADJ LM317\nR1 OUT ADJ 240\nR2 ADJ GND 720\nC1 VIN GND 1u\n").diagnostics.length === 0);
  const fed = parse("power VIN 9\nREG1 OUT VIN ADJ LM317\nR1 OUT ADJ 240\nR2 ADJ GND 720\nC1 VIN GND 1u\n"); assert.ok(connectionsHold(fed, layout(fed).layout!)); // its input on a supply, and its ADJ still at its foot
  assert.match(errors("REG1 OUT IN LM317")[0]!, /its output, its input and its ADJ before LM317/); assert.match(errors("REG1 OUT IN ADJ LM317 5V")[0]!, /leave out 5V/); assert.ok(errors("REG1 OUT IN ADJ LM317L")[0]);
});

test("a regulator with a name has the limits of its datasheet, and uses a current itself", () => {
  const at = (which: string, volts: number, load: string) => { const doc = parse(`power VIN ${volts}\nREG1 O VIN ${which}\nR1 O GND ${load}`); assert.deepEqual(doc.diagnostics, [], which); const r = simulate(doc), i = (id: string) => r.i.get(id)![0]!; return { out: r.v.get("O")![0]!, i: i("REG1"), own: i("REG1/G"), all: i("REG1/I") }; };
  for (const [which, own] of [["3.3V AMS1117", 5e-3], ["3.3V MCP1703A", 2e-6], ["LP2950L 3.3V", 75e-6], ["3.3V NJU7223F33", 30e-6], ["L7805CV", 5e-3], ["NJM7805", 5e-3]] as const) {
    const full = at(which, 9, "1k"), volts = which.includes("78") ? 5 : 3.3;
    near(full.out, volts, 1e-3); near(full.own, own, 1e-3); near(full.all, full.i + own, 1e-6);
  }
  // how much higher its input has to be: 1.15 V at 500 mA, 0.525 V at 250 mA
  near(at("3.3V LM1117", 4, "5.7").out, 4 - 1.15, 0.01); near(at("3.3V MCP1703", 3.3, "11.1").out, 3.3 - 0.525, 0.01);
  near(at("3.3V LM1117", 9, "10m").i, 1.2, 0.01); near(at("3.3V LP2950", 9, "1").i, 0.16, 0.01);
  assert.ok(Math.abs(at("3.3V LM1117", 0, "1k").all) < 1e-9);
  assert.match(errors("REG1 O I 3.3V LM1117 drop 1V")[0]!, /leave out drop/);
  assert.match(errors("REG1 O I LM1117")[0]!, /REG1 needs the voltage it gives/);
  assert.equal(showOf(parse("REG1 O I 7812").elements[0]!, 12), "7812 12 V");
});
