import assert from "node:assert/strict";
import { test } from "node:test";
import { connectionsHold } from "../src/check.ts";
import { bytesOf, tellsBytes } from "../src/decode.ts";
import { layout } from "../src/layout.ts";
import { DOTS } from "../src/logic.ts";
import { dotsPath } from "../src/moving.ts";
import { valueAt } from "../src/measure.ts";
import { parse } from "../src/parse.ts";
import { fights, highOf, simulate, type Run } from "../src/sim.ts";
import { still } from "../src/still.ts";
import "../src/languages.ts";
import { readFileSync } from "node:fs";
import { clash } from "./clash.ts";

const PINS = "part MCU 3.3V\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin MCU.TX TXD output\npin MCU.CK CK output\npin MCU.DO DO output\npin MCU.CS CS output\npower VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\n@drive\n";
const on = (lines: string, pin: string) => { const doc = parse(PINS + lines); assert.deepEqual(doc.diagnostics, [], lines); return doc.drives.find((d) => d.target === pin)!.on.map((r) => r.map((t) => Number((t * 1e6).toFixed(2)))); };

test("bytes on one line become the times at which the wires of a bus are on", () => {
  // the A of examples/uart.glyph: a Low, 1 0 0 0 0 0 1 0, and High from then on
  const a = [[0, 20], [28.68, 37.36], [80.76, 89.44], [98.12, 220]];
  for (const what of ['"A"', "65", "0x41", "0b01000001"]) assert.deepEqual(on(`time 220u\nMCU.TX uart 20u 115200 ${what}`, "MCU.TX").map((r) => r.map((t) => Math.round(t * 10))), a.map((r) => r.map((t) => Math.round(t * 10))));
  // the clock goes up in the middle of each bit, and CS is Low all along
  const spi = "time 20u\nMCU.CK MCU.DO MCU.CS spi 1u 1MHz 0x06 1";
  assert.deepEqual(on(spi, "MCU.CK"), Array.from({ length: 16 }, (_, k) => [1.5 + k, 2 + k]));
  assert.deepEqual(on(spi, "MCU.DO"), [[6, 8], [16, 17]]);
  assert.deepEqual(on(spi, "MCU.CS"), [[0, 1], [17.5, 20]]);
  // an open drain is on while the line is Low: the start, 1001 0000, and a stop; the answer is left to the other end
  assert.deepEqual(on("MCU.SCL MCU.SDA i2c 5u 100kHz write 0x48", "MCU.SDA"), [[5, 11.25], [21.25, 41.25], [51.25, 91.25], [101.25, 110.5]]);
  assert.equal(on("MCU.SCL MCU.SDA i2c 5u 100kHz write 0x48 1 read 0x48 2", "MCU.SCL").length, 9 * 5 + 2);
  // more lines for the same wires add up, and an end is found where none is given
  assert.equal(on("MCU.TX uart 0 9600 1\nMCU.TX uart 2m 9600 2", "MCU.TX").at(-1)![1], parse(`${PINS}MCU.TX uart 0 9600 1\nMCU.TX uart 2m 9600 2`).time! * 1e6);
});

test("SDA changes only while SCL is Low, but for a start and a stop", () => {
  for (const rate of ["100kHz", "400kHz", "1MHz"]) {
    const doc = parse(`${PINS}MCU.SCL MCU.SDA i2c 5u ${rate} write 0x55 0xAA 0x0F read 0x55 2`), of = (n: string) => doc.drives.find((d) => d.target === n)!.on, low = of("MCU.SCL");
    const high = of("MCU.SDA").flatMap(([from, to]) => [["down", from], ["up", to]] as const).filter(([, t]) => !low.some(([a, b]) => t > a && t < b));
    assert.deepEqual(high.map(([way]) => way), ["down", "down", "up"], rate); // it starts, starts again, and stops
  }
});

test("a line of bytes that cannot be is told", () => {
  for (const [line, want] of [
    ["MCU.TX uart 0 9600", "a line like this is TX uart START"], ["MCU.TX uart 0 9600 0x100", "0x100 is no byte"], ["MCU.TX uart 0 0 1", "a line like this"], ["MCU.SCL i2c 0 100kHz write 0x48", "a line like this is SCL SDA i2c"],
    ["MCU.SCL MCU.SDA i2c 0 100kHz write 0x90", "0x90 is no address"], ["MCU.SCL MCU.SDA i2c 0 100kHz read 0x48 1 2", "read needs an address and how many"], ["MCU.CK MCU.CK spi 0 1MHz 1", "a line like this is SCK MOSI [CS]"],
    ["MCU.TX uart 0 9600 1\nMCU.TX uart 1m 9600 2", "line 12 still goes on over MCU.TX then"], ["MCU.TX on 0..1m\nMCU.TX uart 2m 9600 2", "MCU.TX is on at the times of line 12 already"], ["MCU.XX uart 0 9600 1", "MCU.XX is no switch, output pin or port"],
    ["MCU.CK MCU.TX spi 0 1MHz 1\nMCU.TX uart 1m 9600 2", "MCU.TX rests at another level on line 12"],
  ] as const) { const told = parse(PINS + line).diagnostics; assert.ok(told.some((d) => d.severity === "warning" && d.message.includes(want)), `${line}: ${told.map((d) => d.message)}`); }
});

/** An MCP23017 with a button at some of its pins and a resistor at others, and what the MCU says to it. */
const expander = (own: string, says: string, address = "") => parse(`power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\npart MCU 3.3V\npart U1 3.3V MCP23017\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\n${address}${own}\n@drive\n${says}`);
/** What comes back over SDA in the n-th byte, looked at in the middle of each High of SCL; null where it is not answered. */
const byteAt = (doc: ReturnType<typeof parse>, n: number): [number, boolean] => {
  const r = simulate(doc), low = doc.drives.find((d) => d.target === "MCU.SCL")!.on, bits = Array.from({ length: 9 }, (_, k) => { const j = 9 * n + k; return valueAt(r, r.v.get("SDA")!, (low[j]![1] + low[j + 1]![0]) / 2) > 1.65; });
  return [bits.slice(0, 8).reduce((s, b) => 2 * s + Number(b), 0), !bits[8]];
};

test("an MCP23017 answers at its address and sets the pins it is told to", () => {
  const out = "pin U1.GPA0 QA output\nR3 QA GND 1k\npin U1.GPB7 QB output\nR4 QB GND 1k", say = (lines: string) => { const doc = expander(out, lines); assert.deepEqual(doc.diagnostics, [], lines); const r = simulate(doc); return ["QA", "QB"].map((n) => Number(r.v.get(n)!.at(-1)! > 2)).join(""); };
  const line = (at: string, ...bytes: string[]) => `MCU.SCL MCU.SDA i2c ${at} 400kHz write 0x20 ${bytes.join(" ")}\n`;
  assert.equal(say(line("5u", "0x12", "0x01", "0x80")), "00"); // all of them are inputs at first
  assert.equal(say(line("5u", "0", "0", "0") + line("200u", "0x12", "0x01", "0x80")), "11"); // one register after the other
  assert.equal(say(line("5u", "0", "0", "0") + line("200u", "0x14", "0x01")), "10");
  assert.equal(say(line("5u", "0", "0", "0") + line("200u", "0x12", "1", "0x80") + line("400u", "0x12", "0")), "01");
  const reset = expander(`${out}\npin U1.RESET RST input\npin MCU.R RST output`, `MCU.R on 0..400u\n${line("5u", "0", "0", "0")}${line("200u", "0x12", "1", "0x80")}time 500u`), r = simulate(reset);
  assert.deepEqual([3.9e-4, 4.5e-4].map((t) => valueAt(r, r.v.get("QA")!, t) > 2), [true, false]);
  // there is an answer only at its own address, which A0 to A2 choose
  for (const [address, a2, yes] of [["0x20", "GND", true], ["0x24", "GND", false], ["0x24", "VDD", true], ["0x20", "VDD", false]] as const)
    assert.equal(byteAt(expander("pin U1.GPA0 QA output\nR3 QA GND 1k", `MCU.SCL MCU.SDA i2c 5u 400kHz write ${address} 0`, `pin U1.A2 ${a2} input\n`), 0)[1], yes, `${address} ${a2}`);
});

test("an MCP23017 tells what is at its pins, and holds them High where it is told to", () => {
  const own = "pin U1.GPB0 BA input\npin U1.GPB1 BB input\nSW1 BA GND\nSW2 BB GND", read = "MCU.SCL MCU.SDA i2c 200u 400kHz write 0x20 0x13 read 0x20 2\ntime 400u";
  const ask = (before: string, closed: string) => { const doc = expander(own, `${closed}MCU.SCL MCU.SDA i2c 5u 400kHz write 0x20 ${before}\n${read}`); assert.deepEqual(doc.diagnostics, []); return doc; };
  const seen = (doc: ReturnType<typeof parse>, before: number, k: number) => { // the clocks of what was written first, then two bytes, a new start and an address
    const r = simulate(doc), low = doc.drives.find((d) => d.target === "MCU.SCL")!.on.slice(9 * before + 1 + 18 + 1 + 9 + 9 * k);
    return low.slice(0, 8).reduce((s, x, j) => 2 * s + Number(valueAt(r, r.v.get("SDA")!, (x[1] + low[j + 1]![0]) / 2) > 1.65), 0);
  };
  assert.equal(seen(ask("0x0D 0x03", ""), 3, 0), 3);
  assert.equal(seen(ask("0x0D 0x03", "SW2 on 0..400u\n"), 3, 0), 1);
  assert.equal(seen(ask("0x0D 0x01", ""), 3, 0), 1); // nothing holds the other
  assert.equal(seen(ask("0x03 0x03", "SW1 on 0..400u\n"), 3, 0), 3); // turned over: neither is High
  assert.equal(seen(ask("0x14 0x5A", ""), 3, 1), 0x5a); // the register after GPIOB is OLATA
});

test("an MCP23017 is drawn right with all of its pins, and errors about them are told", () => {
  const all = ["A", "B"].flatMap((x, j) => Array.from({ length: 8 }, (_, k) => (j ? `pin U1.GP${x}${k} I${k} input\nSW${k} I${k} GND` : `pin U1.GP${x}${k} O${k} output\nR1${k} O${k} GND 1k`))).join("\n");
  const doc = expander(all, "MCU.SCL MCU.SDA i2c 5u 400kHz write 0x20 0 0", "pin U1.A0 VDD input\npin U1.A1 GND input\n"), { layout: drawn, diagnostics } = layout(doc, true);
  assert.deepEqual([doc.diagnostics, diagnostics, connectionsHold(doc, drawn!), clash(drawn!), fights(doc)], [[], [], true, null, []]);
  const errors = (text: string) => expander(text, "time 1m").diagnostics.map((d) => d.message).join();
  assert.match(errors("pin U1.GPA0 X open-drain"), /GPA0 of a MCP23017 is an input or an output/);
  assert.match(errors("pin U1.GPA8 X output"), /has no GPA8/);
  assert.match(parse("part U1 3.3V MCP23017\npin U1.SDA X input\npin U1.SCL Y input").diagnostics.map((d) => d.message).join(), /SDA of a MCP23017 is an open-drain/);
  assert.ok(still("title x\n" + ["part MCU 3.3V", "part U1 3.3V MCP23017", "pin MCU.SCL SCL output", "pin U1.SCL SCL input", "pin U1.GPA0 Q output", "R1 Q GND 1k", "@drive", "MCU.SCL on 0..1u"].join("\n")).svg);
});

/** The bytes that come back in the last of these lines. */
const answers = (chip: string, own: string, lines: string[], values: [string, number][] = []): number[] => {
  const doc = parse(`power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\n${own}\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\n@drive\n${lines.map((l, k) => `MCU.SCL MCU.SDA i2c ${5 + 150 * k}u 400kHz ${l}`).join("\n")}`);
  assert.deepEqual(doc.diagnostics, []);
  const r = simulate(doc, new Map(values)), low = doc.drives.find((d) => d.target === "MCU.SCL")!.on.filter((o) => o[0] > (5 + 150 * (lines.length - 1)) * 1e-6), bit = (j: number) => Number(valueAt(r, r.v.get("SDA")!, (low[j]![1] + low[j + 1]![0]) / 2) > 1.65);
  return Array.from({ length: (low.length - 1) / 9 - 1 }, (_, n) => Array.from({ length: 8 }, (_, k) => bit(9 * (n + 1) + k)).reduce((s, b) => 2 * s + b, 0));
};

test("an ADT7410 tells how warm it is, with a sign, and whether that is beyond its limits", () => {
  for (const [warm, want] of [["25C", 0x0c80], ["-10C", 0xfb01], ["100C", 0x3202], ["150C", 0x4b06], ["10.0625C", 0x0508]] as const) { const [high, low] = answers(`ADT7410 ${warm}`, "", ["read 0x48 2"]); assert.equal((high! << 8) | low!, want, warm); }
  assert.deepEqual(answers("ADT7410", "", ["read 0x48 2"], [["U1", -40]]), [0xec, 1]); // as a slider has it
  assert.deepEqual(answers("ADT7410 25.5C", "", ["write 0x48 3 0x80", "write 0x48 0", "read 0x48 4"]), [0x0c, 0xc0, 0, 0x80]); // with 16 bits, and one register after the other
  assert.deepEqual(answers("ADT7410", "pin U1.A1 VDD input", ["write 0x4A 0x0B", "read 0x4A 1"]), [0xcb]);
  assert.deepEqual(answers("ADT7410", "", ["write 0x48 4 0x0A 0", "write 0x48 0", "read 0x48 3"]), [0x0c, 0x82, 0x20]); // over 20 °C
  assert.match(parse("part U1 3.3V MCP3425 25C").diagnostics[0]!.message, /a part is PART VOLTS/);
  assert.match(parse("part U1 ADT7410 300C").diagnostics[0]!.message, /300C is not what a ADT7410 can measure/);
});

test("an MCP3425 tells the voltage between its pins, by the bits and the gain it is told", () => {
  const bridge = (a: string, b: string) => `R3 VDD A ${a}\nR4 A GND ${b}\nR5 VDD B 1k\nR6 B GND 1k\npin U1.VIN+ A analog\npin U1.VIN- B analog`, of = (own: string, ...lines: string[]) => { const [high, low, set] = answers("MCP3425", own, [...lines, "read 0x68 3"]); return [((high! << 8) | low!) << 16 >> 16, set]; };
  assert.deepEqual(of(bridge("1k", "500")), [-550, 0x10]);
  assert.deepEqual(of(bridge("500", "1k")), [550, 0x10]);
  assert.deepEqual(of(bridge("1k", "500"), "write 0x68 0x18"), [-8800, 0x18]);
  assert.deepEqual(of(bridge("1k", "500"), "write 0x68 0x15"), [-4400, 0x15]);
  assert.deepEqual(of(bridge("1k", "500"), "write 0x68 0x1B"), [-32768, 0x1b]); // beyond what it can
  assert.deepEqual(of("R3 VDD A 2k\nR4 A GND 1k\npin U1.VIN+ A analog"), [1100, 0x10]);
});

test("an MCP4725 makes a voltage of its number, however it is told, and can be off", () => {
  const of = (...lines: string[]) => { const doc = parse(`power VDD 4.096\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\nR3 OUT GND 1k\npart MCU 4.096V\npart U1 4.096V MCP4725\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\npin U1.VOUT OUT output\n@drive\ntime ${20 + 150 * lines.length}u\n${lines.map((l, k) => `MCU.SCL MCU.SDA i2c ${5 + 150 * k}u 400kHz ${l}`).join("\n")}`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc); return Math.round((r.v.get("OUT")!.at(-1)! * 1001)); };
  assert.equal(of("write 0x55 1 2"), 2048);
  assert.equal(of("write 0x60 0x04 0x00"), 1024);
  assert.equal(of("write 0x60 0x04 0x00 0x0F 0xFF"), 4095); // one after the other
  assert.equal(of("write 0x60 0x40 0x12 0x30"), 0x123);
  assert.equal(of("write 0x60 0x60 0xAB 0xC0"), 0xabc);
  assert.equal(of("write 0x60 0x04 0x00", "write 0x60 0x14 0x00"), 0); // off
  assert.equal(of("write 0x60 0x14 0x00", "write 0x60 0x04 0x00"), 1024);
  assert.deepEqual(answers("MCP4725", "pin U1.VOUT OUT output\nR3 OUT GND 10k", ["write 0x60 0x0A 0xBC", "read 0x60 3"]).slice(1), [0xab, 0xc0]);
  assert.deepEqual(answers("MCP4725", "pin U1.VOUT OUT output\nR3 OUT GND 10k\npin U1.A0 VDD input", ["read 0x61 3"]).slice(1), [0x80, 0]);
});

test("a DAC on SPI makes a voltage of the last 16 bits, as LDAC and its settings have it", () => {
  const of = (type: string, own: string, drive: string, outs: string[]) => { const doc = parse(`power VDD 5\npower REF 4.096\npart MCU 5V\npart U1 5V ${type}\npin MCU.C C output\npin MCU.D D output\npin MCU.S S output\npin U1.SCK C input\npin U1.SDI D input\npin U1.CS S input\n${outs.map((n, k) => `pin U1.${n} O${k} output\nR${k + 1} O${k} GND 10k`).join("\n")}\n${own}\n@drive\ntime 200u\n${drive}`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc); return (t: number) => outs.map((_, k) => Math.round(valueAt(r, r.v.get(`O${k}`)!, t) * 1000)); };
  const spi = (at: number, ...bytes: string[]) => `MCU.C MCU.D MCU.S spi ${at}u 1MHz ${bytes.join(" ")}`;
  const one = of("MCP4921", "pin U1.VREF REF power", [spi(5, "0x34", "0x00"), spi(45, "0x14", "0x00"), spi(85, "0xB1", "0x00"), spi(125, "0x21", "0x00"), spi(165, "0x32")].join("\n"), ["VOUT"]);
  // off at first; 1024; twice that; one for the other output is left alone; off again
  assert.deepEqual([4e-6, 40e-6, 80e-6, 120e-6, 160e-6].map((t) => one(t)[0]), [0, 1024, 2048, 2048, 0]);
  assert.deepEqual(of("MCP4911", "pin U1.VREF REF power", spi(5, "0x34", "0x00"), ["VOUT"])(1e-4), [1024]);
  assert.deepEqual(of("MCP4822", "", [spi(5, "0x34", "0x00"), spi(45, "0x9F", "0xFF")].join("\n"), ["VOUTA", "VOUTB"])(1e-4), [512, 4095]);
  assert.deepEqual(of("MCP4821", "", [spi(5, "0x34", "0x00"), spi(45, "0x1F", "0xFF")].join("\n"), ["VOUT"])(1e-4), [4095]);
  assert.deepEqual(of("MCP4821", "pin U1.SHDN GND input", spi(5, "0x34", "0x00"), ["VOUT"])(1e-4), [0]);
  assert.deepEqual(of("MCP4921", "pin U1.VREF VDD power", spi(5, "0x1F", "0xFF"), ["VOUT"])(1e-4), [5000]); // never over its supply
  const both = of("MCP4922", "pin U1.VREFA REF power\npin U1.VREFB VDD power\npin U1.LDAC L input\npin MCU.L L output", ["MCU.L on 0..100u", spi(5, "0x34", "0x00"), spi(45, "0xB8", "0x00")].join("\n"), ["VOUTA", "VOUTB"]);
  assert.deepEqual([both(9e-5), both(1.5e-4)], [[0, 0], [1024, 2500]]);
  assert.match(parse("part U1 5V MCP4921\npin U1.SCK C input\npin U1.SDI D input\npin U1.CS S input\npin U1.VOUT O output\nR1 O GND 1k").diagnostics.map((d) => d.message).join(), /U1 needs its VREF, as a power pin on a supply/);
});

test("the pins of a PCF8574 are let go of or pulled down, and INT tells of a change", () => {
  const text = (type: string, address: string) => `power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\nR3 VDD INT 10k\nR4 Q GND 1M\nSW1 B GND\npart MCU 3.3V\npart U1 3.3V ${type}\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\npin U1.INT INT open-drain\npin U1.P0 Q output\npin U1.P7 B input\n@drive\ntime 600u\nSW1 on 100u..450u\nMCU.SCL MCU.SDA i2c 5u 400kHz write ${address} 0xFE\nMCU.SCL MCU.SDA i2c 200u 400kHz read ${address} 1\nMCU.SCL MCU.SDA i2c 300u 400kHz write ${address} 0xFF`;
  for (const [type, address] of [["PCF8574", "0x20"], ["PCF8574A", "0x38"]] as const) {
    const doc = parse(text(type, address)); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc), high = (net: string, t: number) => valueAt(r, r.v.get(net)!, t) > 1.65;
    assert.deepEqual([4e-6, 9e-5, 3.9e-4].map((t) => high("Q", t)), [true, false, true]);
    assert.ok(Math.abs(valueAt(r, r.v.get("Q")!, 3.9e-4) - (3.3 * 1000) / 1033) < 1e-3);
    // Low from when the button is pressed until it is read, and again once it is let go of
    assert.deepEqual([9e-5, 1.5e-4, 2.8e-4, 4e-4, 5e-4].map((t) => high("INT", t)), [true, false, true, true, false], type);
    assert.deepEqual(bytesOf(doc, r).get("SDA")!.map((b) => b.told.at(-1)), [`${address} W`, "0xFE", `${address} R`, "0x7E", `${address} W`, "0xFF"]);
  }
});

test("a PCA9685 gives its pulses on its own, once it is awake", () => {
  const text = (lines: string[], own = "") => `power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\nR3 VDD Q 10k\nR4 P GND 10k\npart MCU 3.3V\npart U1 3.3V PCA9685\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\npin U1.LED0 P output\npin U1.LED15 Q output\n${own}\n@drive\ntime 5m\n${lines.map((l, k) => `MCU.SCL MCU.SDA i2c ${5 + 150 * k}u 1MHz write 0x40 ${l}`).join("\n")}`;
  const of = (lines: string[], own = "") => { const doc = parse(text(lines, own)); assert.deepEqual(doc.diagnostics, []); return simulate(doc); }, turns = (r: ReturnType<typeof of>, pin: string) => r.drives.get(pin)!.filter((e) => e[0] > 1e-3).slice(0, 5);
  const WAKE = ["0xFE 0x03", "0x00 0x20"], step = 4 / 25e6, round = 4096 * step; // about 1.5 kHz
  const r = of([...WAKE, "0x06 0x00 0x00 0x00 0x04", "0x42 0x00 0x0C 0x00 0x04"]); // from 0 to 1024; from 3072 on to 1024
  for (const [t, high] of turns(r, "U1.LED0")) { const c = (t / step) % 4096, want = high ? 0 : 1024; assert.ok(Math.min(Math.abs(c - want), 4096 - Math.abs(c - want)) < 0.01, `${c}`); }
  for (const [t, high] of turns(r, "U1.LED15")) assert.ok(Math.abs(((t / step) % 4096) - (high ? 3072 : 1024)) < 0.01);
  assert.ok(Math.abs(turns(r, "U1.LED0")[2]![0] - turns(r, "U1.LED0")[0]![0] - round) < 1e-9);
  assert.deepEqual(turns(of(["0xFE 0x03", "0x06 0x00 0x00 0x00 0x04"]), "U1.LED0"), []); // it sleeps
  const on = of([...WAKE, "0x07 0x10 0x00 0x00", "0x01 0x00"]), at = (net: string, t: number) => valueAt(on, on.v.get(net)!, t); // always on; and with outputs that only pull
  assert.ok(at("P", 4.4e-4) > 3.2 && at("Q", 4.4e-4) < 0.1 && at("P", 4e-3) < 0.1);
  const all = of([...WAKE, "0xFB 0x10 0x00 0x00"]); assert.ok(["P", "Q"].every((n) => valueAt(all, all.v.get(n)!, 4e-3) > 3.2));
});

test("a 24LC256 keeps what is written to it, a page at a time, and is busy for a while", () => {
  const of = (chip: string, own: string, time: string, lines: string[]) => { const doc = parse(`power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\n${own}\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\n@drive\ntime ${time}\n${lines.map((l) => `MCU.SCL MCU.SDA i2c ${l}`).join("\n")}`); assert.deepEqual(doc.diagnostics, []); return bytesOf(doc, simulate(doc)).get("SDA")!.map((b) => b.told[0]!); };
  // over the end of a page it goes on at its beginning; nothing answers for 5 ms; what was never written is 0xFF
  assert.deepEqual(of("24LC256", "", "6m", ["5u 400kHz write 0x50 0x00 0x3F 0x11 0x22", "4.9m 400kHz write 0x50", "5.2m 400kHz write 0x50 0x00 0x3F read 0x50 2", "5.5m 400kHz write 0x50 0x00 0x00 read 0x50 2"]).slice(5),
    ["0x50 W ×", "0x50 W", "0x00", "0x3F", "0x50 R", "0x11", "0xFF ×", "0x50 W", "0x00", "0x00", "0x50 R", "0x22", "0xFF ×"]);
  // to say where is not to write: it answers at once. With WP High it keeps what it has, and is never busy
  assert.deepEqual(of("24LC64", "pin U1.WP VDD input\npin U1.A0 VDD input", "600u", ["5u 400kHz write 0x51 0x00 0x01 0x33", "200u 400kHz write 0x51 0x00 0x01 read 0x51 1"]).slice(4), ["0x51 W", "0x00", "0x01", "0x51 R", "0xFF ×"]);
  // a small one is told in one byte where to write, eight of them a page, or sixteen
  const small = ["5u 400kHz write 0x50 0x07 0x11 0x22", "5.5m 400kHz write 0x50 0x07 read 0x50 2", "5.8m 400kHz write 0x50 0x00 read 0x50 1"];
  assert.deepEqual(of("AT24C02", "", "6m", small).slice(4), ["0x50 W", "0x07", "0x50 R", "0x11", "0xFF ×", "0x50 W", "0x00", "0x50 R", "0x22 ×"]);
  assert.deepEqual(of("24LC16B", "", "6m", small).slice(4), ["0x50 W", "0x07", "0x50 R", "0x11", "0x22 ×", "0x50 W", "0x00", "0x50 R", "0xFF ×"]);
});

test("LEDs in a row each take a colour, and hand on what is left", () => {
  const row = (volts: string, type: string, drive: string) => { const doc = parse(`part MCU ${volts}\npart A 5V ${type}\npart B 5V ${type}\npin MCU.D N0 output\npin A.DIN N0 input\npin A.DOUT N1 output\npin B.DIN N1 input\n@drive\ntime 300u\n${drive}`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc); return { doc, r, said: ["A", "B"].map((n) => r.colours.get(n)!.map((c) => c[1].toString(16))) }; };
  const one = row("5V", "WS2812B", "MCU.D ws2812 5u 0x123456 0xFF8001\nMCU.D ws2812 150u 0x00FF00");
  assert.deepEqual(one.said, [["123456", "ff00"], ["ff8001"]]);
  const read = bytesOf(one.doc, one.r);
  assert.deepEqual([read.get("N0")!, read.get("N1")!].map((all) => all.map((b) => b.told[0])), [["0x123456", "0xFF8001", "0x00FF00"], ["0xFF8001"]]);
  assert.deepEqual(row("3.3V", "SK6812", "MCU.D ws2812 5u 0x123456").said, [[], []]); // under 70 % of 5 V
  assert.deepEqual(row("5V", "WS2812B", "MCU.D ws2812 5u 0x000001\nMCU.D ws2812 60u 0x000002").said, [["1"], ["2"]]); // too soon after the first to begin anew
  for (const [line, want] of [["MCU.D ws2812 5u red", /red is no colour/], ["MCU.D ws2812 5u", /a line like this is DIN ws2812/], ["MCU.D ws2812 5u 0xFFF", /0xFFF is no colour/]] as const) assert.match(parse(`part MCU 5V\npin MCU.D N0 output\nR1 N0 GND 1k\n@drive\n${line}`).diagnostics.map((d) => d.message).join(), want);
});

test("the bytes on a line are read back from its voltage, and what comes back is among them", () => {
  const told = (name: string, net: string, values: [string, number][] = []) => { const doc = parse(readFileSync(`examples/${name}.glyph`, "utf8")); return (bytesOf(doc, simulate(doc, new Map(values))).get(net) ?? []).map((b) => b.told[0]); };
  assert.deepEqual(told("temperature-i2c", "SDA"), ["0x48 R", "0x0C", "0x80 ×"]);
  assert.deepEqual(told("temperature-i2c", "SDA", [["U1", -40]]), ["0x48 R", "0xEC", "0x01 ×"]);
  assert.deepEqual(told("adc-i2c", "SDA"), ["0x68 W", "0x1B", "0x68 R", "0x04", "0x1A ×"]);
  assert.deepEqual(told("adc-spi", "MISO"), ["0xFF", "0xE6", "0x66"]); // 40 % of 4096
  assert.deepEqual(told("uart", "TXD"), ['"A" 0x41']);
  assert.deepEqual(told("rs485", "DI"), ['"A" 0x41']);
  // nobody is there; and with a pull-up that is far too weak there is nothing to be read
  const alone = parse(`${PINS}time 100u\nMCU.SCL MCU.SDA i2c 5u 400kHz write 0x55 0x0F`);
  assert.deepEqual(bytesOf(alone, simulate(alone)).get("SDA")!.map((b) => b.told[0]), ["0x55 W ×", "0x0F ×"]);
  const weak = parse(readFileSync("examples/i2c-bus.glyph", "utf8"));
  assert.notDeepEqual((bytesOf(weak, simulate(weak, new Map([["R1", 47e3], ["R2", 47e3], ["C1", 4e-10], ["C2", 4e-10]]))).get("SDA") ?? []).map((b) => b.told[0]), ["0x48 W"]);
  assert.equal(tellsBytes(parse(readFileSync("examples/rs485.glyph", "utf8").replace("wave A B", "wave DI A B"))), true);
  assert.equal(tellsBytes(parse(readFileSync("examples/led.glyph", "utf8"))), false);
});

/** What is read by the last of some lines, each `every` seconds after the one before. */
const later = (chip: string, own: string, lines: [number, string][], time: number): { read: number[]; r: Run } => {
  const doc = parse(`power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\n${own}\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\n@drive\ntime ${time}\n${lines.map(([at, l]) => `MCU.SCL MCU.SDA i2c ${at} 400kHz ${l}`).join("\n")}`);
  assert.deepEqual(doc.diagnostics, []);
  const r = simulate(doc), all = bytesOf(doc, r).get("SDA")!, from = all.findLastIndex((b) => b.told[0]!.includes(" R"));
  return { read: all.slice(from + 1).map((b) => parseInt(b.told[0]!)), r };
};

test("an SHT31 answers once it has measured, with bytes to check it by, and only once", () => {
  const got = (chip: string, lines: [number, string][], own = "") => later(chip, own, lines, 25e-3).read, tell = "write 0x44 0x24 0x00";
  assert.deepEqual(got("SHT31", [[1e-3, tell], [17e-3, "read 0x44 6"]]), [0x66, 0x66, 0x93, 0x80, 0, 0xa2]); // 25 °C and 50 %; the CRC is that of the datasheet
  assert.deepEqual(got("SHT31 -45C 100%", [[1e-3, tell], [17e-3, "read 0x44 6"]]), [0, 0, 0x81, 0xff, 0xff, 0xac]);
  assert.deepEqual(got("SHT31", [[1e-3, tell], [15e-3, "read 0x44 1"]]), [0xff]); // too early: nobody pulls
  assert.deepEqual(got("SHT31", [[1e-3, "write 0x44 0x24 0x16"], [6e-3, "read 0x44 2"]]), [0x66, 0x66]); // roughly, but soon
  assert.deepEqual(got("SHT31", [[1e-3, tell], [17e-3, "read 0x44 2"], [19e-3, "read 0x44 2"]]), [0xff, 0xff]); // it is gone
  assert.deepEqual(got("SHT35", [[1e-3, "write 0x45 0x24 0x00"], [17e-3, "read 0x45 2"]], "pin U1.ADDR VDD input"), [0x66, 0x66]);
  assert.match(parse("part U1 SHT31 120%").diagnostics[0]!.message, /120% is not how damp it can be/);
});

test("an AHT20 says that it is still measuring, and then gives two numbers of twenty bits", () => {
  const got = (chip: string, lines: [number, string][]) => later(chip, "", lines, 90e-3).read, tell = "write 0x38 0xAC 0x33 0x00";
  assert.deepEqual(got("AHT20", [[1e-3, tell], [85e-3, "read 0x38 7"]]), [0x08, 0x80, 0, 0x06, 0, 0, 0xa6]); // 25 °C and 50 %
  assert.deepEqual(got("DHT20 -50C 100%", [[1e-3, tell], [85e-3, "read 0x38 6"]]), [0x08, 0xff, 0xff, 0xf0, 0, 0]);
  assert.deepEqual(got("AHT25", [[1e-3, tell], [40e-3, "read 0x38 1"]]), [0x88]);
  assert.deepEqual(got("AHT20", [[1e-3, "write 0x38 0x71"], [2e-3, "read 0x38 1"]]), [0x08]);
});

test("an LM75B tells how warm it is, and pulls its OS between two temperatures", () => {
  for (const [warm, want] of [["25C", [0x19, 0]], ["126.875C", [0x7e, 0xe0]], ["-0.125C", [0xff, 0xe0]], ["-54.875C", [0xc9, 0x20]]] as const) assert.deepEqual(answers(`LM75B ${warm}`, "", ["read 0x48 2"]), [...want], warm); // as in the table of its datasheet
  assert.deepEqual(answers("LM75B", "pin U1.A2 VDD input", ["write 0x4C 3", "read 0x4C 2"]), [0x50, 0]);
  const os = (warm: string, ...lines: string[]) => { const { r } = later(`LM75B ${warm}`, "R3 VDD Q 10k\npin U1.OS Q open-drain", lines.map((l, k): [number, string] => [(k + 1) * 1e-3, l]), 5e-3); return valueAt(r, r.v.get("Q")!, 4.9e-3) < 0.5; };
  const any = "write 0x48 0";
  assert.deepEqual([os("81C", any), os("78C", any), os("25C", "write 0x48 3 0x14 0x00"), os("25C", "write 0x48 1 0x04")], [true, false, true, true]); // over 80 °C; or over what it is told; or the other way round
  // once it is on, it stays so down to the lower one
  assert.deepEqual([os("25C", "write 0x48 2 0x0A 0x00", "write 0x48 3 0x14 0x00", "write 0x48 3 0x50 0x00"), os("25C", "write 0x48 3 0x14 0x00", "write 0x48 3 0x50 0x00")], [true, false]);
});

test("a TMP102 tells how warm it is a little finer, and pulls its ALERT", () => {
  for (const [warm, want] of [["25C", [0x19, 0]], ["127.9375C", [0x7f, 0xf0]], ["-0.25C", [0xff, 0xc0]], ["-55C", [0xc9, 0]]] as const) assert.deepEqual(answers(`TMP102 ${warm}`, "", ["read 0x48 2"]), [...want], warm); // as in the table of its datasheet
  assert.deepEqual(answers("TMP102", "pin U1.ADD0 VDD input", ["write 0x49 1", "read 0x49 2"]), [0x60, 0xa0]);
  assert.deepEqual(answers("TMP102", "", ["write 0x48 3", "read 0x48 2"]), [0x50, 0]);
  const pulls = (warm: string, ...lines: string[]) => { const { r } = later(`TMP102 ${warm}`, "R3 VDD Q 10k\npin U1.ALERT Q open-drain", lines.map((l, k): [number, string] => [(k + 1) * 1e-3, l]), 5e-3); return valueAt(r, r.v.get("Q")!, 4.9e-3) < 0.5; };
  assert.deepEqual([pulls("80C", "write 0x48 0"), pulls("79C", "write 0x48 0"), pulls("25C", "write 0x48 3 0x14 0x00")], [true, false, true]);
});

test("a BH1750 tells how much light there is, once it has measured", () => {
  const got = (lux: string, lines: [number, string][], time: number, more = "") => later(`BH1750 ${lux}`, more, lines, time).read, begin = "write 0x23 0x10", read = "read 0x23 2";
  assert.deepEqual(got("28067lx", [[1e-3, begin], [0.13, read]], 0.14), [0x83, 0x90]); // the sum in its datasheet
  assert.deepEqual(got("300lx", [[1e-3, begin], [0.1, read]], 0.11), [0, 0]); // not yet
  assert.deepEqual(got("100lx", [[1e-3, "write 0x23 0x21"], [0.13, read]], 0.14), [0, 240]);
  assert.deepEqual(got("100lx", [[1e-3, "write 0x23 0x23"], [0.02, read]], 0.03), [0, 120]);
  assert.deepEqual(got("100lx", [[1e-3, "write 0x23 0x44"], [2e-3, "write 0x23 0x6A"], [3e-3, begin], [0.26, read]], 0.27), [0, 240]); // twice as long
  assert.deepEqual(got("100lx", [[1e-3, "write 0x5C 0x10"], [0.13, "read 0x5C 2"]], 0.14, "pin U1.ADDR VDD input"), [0, 120]);
  assert.deepEqual(got("90000lx", [[1e-3, begin], [0.13, read]], 0.14), [0xff, 0xff]);
});

test("a TCA9548A joins its lines to those that are written to it, once that has stopped", () => {
  const text = (lines: string[], more = "", type = "TCA9548A 3.3V") => `power VDD 3.3\nR1 VDD A 4.7k\nR2 VDD B 4.7k\nR3 VDD A0 4.7k\nR4 VDD B0 4.7k\nR5 VDD A3 4.7k\nR6 VDD B3 4.7k\npart MCU 3.3V\npart U1 ${type}\npart U2 LM75B 3.3V 20C\npart U3 LM75B 3.3V 30C\npin MCU.SDA A open-drain\npin MCU.SCL B open-drain\npin U1.SDA A open-drain\npin U1.SCL B input\npin U1.SD0 A0 output\npin U1.SC0 B0 output\npin U1.SD3 A3 output\npin U1.SC3 B3 output\npin U2.SDA A0 open-drain\npin U2.SCL B0 input\npin U3.SDA A3 open-drain\npin U3.SCL B3 input${more}\n@drive\ntime ${lines.length}m\n${lines.map((l, k) => `MCU.SCL MCU.SDA i2c ${k}.1m 100kHz ${l}`).join("\n")}`;
  const answer = (lines: string[], more?: string, type?: string) => { const doc = parse(text(lines, more, type)); assert.deepEqual(doc.diagnostics, []); const all = bytesOf(doc, simulate(doc)).get("A")!; let on = false; return all.flatMap((b) => { const told = b.told[0]!, reads = on && !/ [RW]/.test(told); on = / R/.test(told) || reads; return reads ? [parseInt(told)] : []; }); };
  assert.deepEqual(answer(["write 0x70 0x01", "read 0x48 1", "write 0x70 0x08", "read 0x48 1", "read 0x70 1"]), [20, 30, 8]);
  assert.deepEqual(answer(["read 0x48 1", "read 0x70 1"]), [255, 0]);
  assert.deepEqual(answer(["write 0x73 0x08", "read 0x48 1"], "\npin U1.A0 VDD input\npin U1.A1 VDD input", "PCA9546A 3.3V"), [30]);
  // what goes in at one of its ends comes out at the other
  const doc = parse(text(["write 0x70 0x01", "read 0x48 1"])), r = simulate(doc), sum = (t: number) => ["U1.SDA", "U1.SD0", "U1.SD3"].reduce((s, id) => s + valueAt(r, r.i.get(id)!, t), 0);
  const pulls = doc.drives.find((d) => d.target === "MCU.SDA")!.on.filter((o) => o[0] > 1.1e-3);
  assert.ok(pulls.length > 1);
  for (const [a, b] of pulls) { assert.ok(Math.abs(sum((a + b) / 2)) < 1e-6); assert.ok(valueAt(r, r.i.get("U1.SD0")!, (a + b) / 2) < -5e-4); }
});

test("an ADS1115 measures one of its voltages, or between two, and tells when it is done", () => {
  const own = "R3 VDD A 1k\nR4 A GND 1k\nR5 VDD B 2k\nR6 B GND 1k\npin U1.AIN0 A analog\npin U1.AIN1 B analog", got = (lines: [number, string][], more = "") => later("ADS1115", own + more, lines, 12e-3).read, result = "write 0x48 0 read 0x48 2", begin = (how: string) => `write 0x48 1 ${how} 0x83`;
  assert.deepEqual(got([[1e-3, "write 0x48 1 read 0x48 2"]]), [0x85, 0x83]);
  assert.deepEqual(got([[1e-3, begin("0xC3")], [10e-3, result]]), [0x33, 0x90]); // 1.65 V of 4.096 V
  assert.deepEqual(got([[1e-3, begin("0xD3")], [10e-3, result]]), [0x22, 0x60]); // 1.1 V
  assert.deepEqual(got([[1e-3, begin("0x85")], [10e-3, result]]), [0x22, 0x60]); // 0.55 V between them, of 2.048 V
  assert.deepEqual(got([[1e-3, begin("0xC5")], [10e-3, result]]), [0x67, 0x20]);
  assert.deepEqual(got([[1e-3, begin("0xCB")], [10e-3, result]]), [0x7f, 0xff]); // too much
  assert.deepEqual(got([[1e-3, begin("0xC3")], [5e-3, "write 0x48 1 read 0x48 1"]]), [0x43]);
  assert.deepEqual(got([[1e-3, begin("0xC3")], [5e-3, result]]), [0, 0]);
  assert.deepEqual(got([[1e-3, "write 0x48 1 0x42 0x83"], [2e-3, result]]), [0x33, 0x90]); // on and on
  assert.deepEqual(got([[1e-3, "write 0x49 1 read 0x49 1"]], "\npin U1.ADDR VDD input"), [0x85]);
  // the one with 12 bits has zeros at the end, and is done sooner
  const rough = (how: string, late: number) => later("ADS1015", own, [[1e-3, `write 0x48 1 ${how} 0x83`], [1e-3 + late, result]], 12e-3).read;
  assert.deepEqual([rough("0xC3", 2e-3), rough("0xD3", 2e-3)], [[0x33, 0x90], [0x22, 0x60]]);
  assert.match(parse("part U1 3.3V ADS1115\npin U1.SDA A open-drain\npin U1.SCL B input").diagnostics.map((d) => d.message).join(), /U1 needs one of its AIN0, AIN1, AIN2, AIN3/);
});

test("a DS3231 counts on, over midnight and the end of a month, and tells by its pin", () => {
  const set = (...r: number[]) => `write 0x68 0 ${r.join(" ")}`, own = "R3 VDD Q 10k\npin U1.INT/SQW Q open-drain", got = (lines: [number, string][], time = 1.2) => later("DS3231 25.25C", own, lines, time);
  assert.deepEqual(got([[1e-3, "write 0x68 0"], [2e-3, "read 0x68 19"]], 4e-3).read, [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0x1c, 0x88, 0, 25, 0x40]);
  for (const [from, to] of [
    [[0x59, 0x59, 0x23, 7, 0x28, 2, 0x24], [0, 0, 0, 1, 0x29, 2, 0x24]], // there is a 29th in 2024
    [[0x59, 0x59, 0x23, 1, 0x28, 2, 0x25], [0, 0, 0, 2, 1, 3, 0x25]],
    [[0x59, 0x59, 0x23, 3, 0x31, 0x12, 0x99], [0, 0, 0, 4, 1, 0x81, 0]], // another century
    [[0x59, 0x59, 0x71, 3, 9, 9, 0x10], [0, 0, 0x52, 4, 0x10, 9, 0x10]], // from 11 PM to 12 AM
    [[0x59, 0x59, 0x51, 3, 9, 9, 0x10], [0, 0, 0x72, 3, 9, 9, 0x10]], // and from 11 AM to 12 PM
    [[0x58, 0x09, 0x19, 3, 9, 9, 0x10], [0x59, 0x09, 0x19, 3, 9, 9, 0x10]],
  ] as const) assert.deepEqual(got([[1e-3, set(...from)], [1.1, "write 0x68 0 read 0x68 7"]]).read, [...to]);
  // once a second: High half a second after its seconds were written, and Low as they go on
  const { r } = got([[1e-3, "write 0x68 0x0E 0"], [2e-3, set(0x10)]], 2.3), edges = r.drives.get("U1.INT/SQW")!.filter(([t]) => t > 0.1);
  assert.deepEqual(edges.map(([t, pulls]) => [Math.round(t * 100) / 100, pulls]), [[0.5, false], [1, true], [1.5, false], [2, true]]);
  // an alarm at so many seconds, until its flag is taken back
  const rings = got([[1e-3, set(0x57, 0, 0, 1, 1, 1, 0, 0x59, 0x80, 0x80, 0x80)], [2e-3, "write 0x68 0x0E 0x05 0x08"], [2.5, "write 0x68 0x0F 0x08"]], 2.8).r.drives.get("U1.INT/SQW")!.filter(([t]) => t > 0.1);
  assert.deepEqual(rings.map(([t, pulls]) => [Math.round(t * 100) / 100, pulls]), [[2, true], [2.5, false]]);
});

test("an MCP23008 is an MCP23017 with eight pins, and an MCP9808 tells how warm it is and pulls its ALERT", () => {
  assert.deepEqual(answers("MCP23008", "R3 A GND 1k\npin U1.GP3 A output\npin U1.GP5 VDD input", ["write 0x20 0 0xF7", "write 0x20 9 0x08", "write 0x20 9", "read 0x20 2"]), [0x28, 0x08]); // GPIO, and OLAT after it
  assert.deepEqual(answers("MCP23008", "pin U1.A1 VDD input\npin U1.GP0 X input\nR3 X N 10k", ["write 0x22 6 1", "write 0x22 9", "read 0x22 1"]), [1]); // a pull-up
  for (const [warm, want] of [["25.25C", [0xc1, 0x94]], ["-20C", [0x3e, 0xc0]], ["0C", [0xc0, 0]]] as const) assert.deepEqual(answers(`MCP9808 ${warm}`, "", ["write 0x18 5", "read 0x18 2"]).map((b, k) => (k ? b : b & 0x1f)), [want[0] & 0x1f, want[1]], warm);
  assert.deepEqual([answers("MCP9808 25C", "", ["write 0x18 6", "read 0x18 2"]), answers("MCP9808 25C", "", ["write 0x18 7", "read 0x18 2"]), answers("MCP9808 25C", "pin U1.A2 VDD input", ["write 0x1C 8", "read 0x1C 1"])], [[0, 0x54], [4, 0], [3]]);
  const ask = (warm: string, ...lines: string[]) => { const { read, r } = later(`MCP9808 ${warm}`, "R3 VDD Q 10k\npin U1.ALERT Q open-drain", [...["write 0x18 2 0x01 0xE0", "write 0x18 3 0x00 0xA0", "write 0x18 4 0x05 0x00", ...lines].map((l, k): [number, string] => [(k + 1) * 0.4e-3, l]), [4.4e-3, "write 0x18 5"], [4.6e-3, "read 0x18 1"]], 5e-3); return [read[0]! >> 5, valueAt(r, r.v.get("Q")!, 4.95e-3) < 0.5]; }; // 30 °C, 10 °C and 80 °C
  assert.deepEqual([ask("25C", "write 0x18 1 0 8"), ask("31C", "write 0x18 1 0 8"), ask("9C", "write 0x18 1 0 8"), ask("81C", "write 0x18 1 0 0x0C"), ask("31C", "write 0x18 1 0 0x0C"), ask("31C"), ask("25C", "write 0x18 1 0 0x0A")], [[0, false], [2, true], [1, true], [6, true], [2, false], [2, false], [0, true]]);
});

test("an HT16K33 lights a grid of LEDs over I2C, one digit after the other", () => {
  const lit = (lines: string[], time = 12e-3) => { const doc = parse(`power V5 5\nR1 V5 SDA 2.2k\nR2 V5 SCL 2.2k\n${[0, 8].flatMap((x) => [0, 1].map((d) => `LED${x}${d} R${x}X C${d}X 1.8V`)).join("\n")}\npart MCU 5V\npart U1 5V HT16K33\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\npin U1.VDD V5 power\npin U1.ROW0 R0X output\npin U1.ROW8 R8X output\npin U1.COM0 C0X output\npin U1.COM1 C1X output\n@drive\ntime ${time}\n${lines.map((l, k) => `MCU.SCL MCU.SDA i2c ${5 + 160 * k}u 400kHz write 0x70 ${l}`).join("\n")}`); assert.deepEqual(doc.diagnostics, []); return simulate(doc); };
  const at = (r: Run, t: number) => ["LED00", "LED80", "LED01", "LED81"].map((n) => Math.round(valueAt(r, r.i.get(n)!, t) * 1e3) || 0), turn = 1056e-6;
  // row 0 of digit 0 and row 8 of digit 1
  const r = lit(["0 1 0 0 1", "0x21", "0xE7", "0x81"]);
  assert.deepEqual([at(r, 9.2 * turn), at(r, 10.2 * turn), at(r, 9.6 * turn), at(r, 8.2 * turn), at(r, 0.3 * turn)], [[30, 0, 0, 0], [0, 0, 0, 30], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const all = lit(["0 1 0 0 1", "0x21", "0x81"]); assert.ok(at(all, 9.95 * turn)[0]! === 30 && !at(all, 9.99 * turn)[0]); // as bright as can be, at first
  assert.deepEqual(at(lit(["0 1 0 0 1", "0x81"]), 9.2 * turn), [0, 0, 0, 0]); // its clock does not run
  const blinks = lit(["0 1 0 0 1", "0x21", "0x83"], 0.6); assert.ok(at(blinks, (9 * 10 + 0.2) * turn)[0] === 30 && at(blinks, (9 * 30 + 0.2) * turn)[0] === 0 && at(blinks, (9 * 55 + 0.2) * turn)[0] === 30); // twice a second
});

test("a BME280 gives raw numbers that come to what is there, by the sums in its datasheet", () => {
  const s16 = (lo: number, hi: number) => ((lo | (hi << 8)) << 16) >> 16;
  const from = (register: string, n: number) => later("BME280", "", [[1e-4, `write 0x76 ${register} read 0x76 ${n}`]], 1e-3).read, low = from("0x88", 24), humid = from("0xA1", 1)[0]!, more = from("0xE1", 7);
  const [t1, t2, t3, p1, ...p] = Array.from({ length: 12 }, (_, k) => { const v = s16(low[2 * k]!, low[2 * k + 1]!); return k === 0 || k === 3 ? v & 0xffff : v; }) as [number, number, number, number, ...number[]];
  const [p2, p3, p4, p5, p6, p7, p8, p9] = p as [number, number, number, number, number, number, number, number], h2 = s16(more[0]!, more[1]!), h3 = more[2]!, h4 = (more[3]! << 4) | (more[4]! & 15), h5 = (more[5]! << 4) | (more[4]! >> 4), h6 = more[6]!;
  const comes = (b: number[]) => {
    const [press, warm] = [0, 3].map((k) => (b[k]! << 12) | (b[k + 1]! << 4) | (b[k + 2]! >> 4)) as [number, number], damp = (b[6]! << 8) | b[7]!;
    const v = warm / 131072 - t1 / 8192, fine = (warm / 16384 - t1 / 1024) * t2 + v * v * t3, x = fine / 2 - 64000, y = ((x * x * p6) / 32768 + x * p5 * 2) / 4 + p4 * 65536, z = (1 + ((p3 * x * x) / 524288 + p2 * x) / 524288 / 32768) * p1, q = ((1048576 - press - y / 4096) * 6250) / z;
    const u = fine - 76800, h = (damp - (h4 * 64 + (h5 / 16384) * u)) * (h2 / 65536) * (1 + (h6 / 67108864) * u * (1 + (h3 / 67108864) * u));
    return [fine / 5120, (q + ((p9 * q * q) / 2147483648 + (q * p8) / 32768 + p7) / 16) / 100, h * (1 - (humid * h) / 524288)] as const;
  };
  const got = (chip: string, how: string, at = 12e-3, to = "0x76", own = "") => later(chip, own, [[1e-3, `write ${to} 0xF2 0x01 0xF4 ${how}`], [at, `write ${to} 0xF7 read ${to} 8`]], at + 3e-3).read;
  for (const [text, warm, damp, press] of [["25C 50% 1013hPa", 25, 50, 1013], ["-20C 90% 700hPa", -20, 90, 700], ["60C 5% 1090hPa", 60, 5, 1090]] as const) { const [t, p, h] = comes(got(`BME280 ${text}`, "0x25")); assert.ok(Math.abs(t - warm) < 0.01 && Math.abs(p - press) < 0.1 && Math.abs(h - damp) < 0.05, `${t} ${p} ${h}`); }
  assert.deepEqual(got("BME280", "0x25", 6e-3), [0x80, 0, 0, 0x80, 0, 0, 0x80, 0]); // too early: what it begins with
  assert.deepEqual(got("BME280", "0x21").slice(0, 3), [0x80, 0, 0]); // not asked for the pressure
  assert.ok(Math.abs(comes(got("BME280 30C", "0x27", 12e-3, "0x77", "pin U1.SDO VDD input"))[0] - 30) < 0.01); // on and on
  const now = (lines: [number, string][], chip = "BME280") => later(chip, "", lines, 14e-3).read, ask = (register: string): string => `write 0x76 ${register} read 0x76 1`;
  assert.deepEqual([now([[1e-3, ask("0xD0")]]), now([[1e-3, ask("0xD0")]], "BMP280"), now([[1e-3, "write 0x76 0xF4 0x25"], [2e-3, ask("0xF3")]]), now([[1e-3, "write 0x76 0xF4 0x25"], [12e-3, ask("0xF3")]]), now([[1e-3, "write 0x76 0xF4 0x25"], [12e-3, ask("0xF4")]]), now([[1e-3, "write 0x76 0xF4 0x25"], [2e-3, "write 0x76 0xE0 0xB6"], [3e-3, ask("0xF4")]])], [[0x60], [0x58], [8], [0], [0x24], [0]]);
  assert.match(parse("part U1 BME280 200hPa").diagnostics[0]!.message, /200hPa is not what a BME280 can measure/);
});

test("a DS18B20 says that it is there, measures, and gives its nine bytes over one line", () => {
  const talk = (chip: string, lines: string[], time: string) => { const doc = parse(`power VDD 3.3\nR1 VDD DQ 4.7k\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.DQ DQ open-drain\npin U1.VDD VDD power\npin U1.DQ DQ open-drain\n@drive\ntime ${time}\n${lines.map((l) => `MCU.DQ 1wire ${l}`).join("\n")}`); assert.deepEqual(doc.diagnostics, []); const r = simulate(doc); return { r, bytes: bytesOf(doc, r).get("DQ")!.map((b) => parseInt(b.told[0]!)) }; };
  const crc = (all: number[]) => all.reduce((c, b) => { for (let j = 0; j < 8; j++) c = ((c ^ (b >> j)) & 1) ? (c >> 1) ^ 0x8c : c >> 1; return c; }, 0);
  const first = talk("DS18B20", ["20u 0xCC 0xBE read 9"], "9m"), v = (t: number) => valueAt(first.r, first.r.v.get("DQ")!, t);
  assert.deepEqual(first.bytes.slice(2, 4), [0x50, 0x05]); // 85 °C before it has measured
  assert.equal(crc(first.bytes.slice(2)), 0);
  assert.deepEqual([400e-6, 520e-6, 600e-6, 700e-6].map((t) => v(t) > 1.65), [false, true, false, true]);
  // the table in the datasheet
  for (const [warm, want] of [["125C", 0x07d0], ["25.0625C", 0x0191], ["-0.5C", 0xfff8], ["-55C", 0xfc90]] as const) assert.deepEqual(talk(`DS18B20 ${warm}`, ["20u 0xCC 0x44", "800m 0xCC 0xBE read 2"], "810m").bytes.slice(4), [want & 255, want >> 8], warm);
  assert.deepEqual(talk("DS18B20", ["20u 0xCC 0x44 read 1", "500m 0xCC 0xBE read 2"], "510m").bytes.slice(2), [0, 0xcc, 0xbe, 0x50, 0x05]); // not done
  assert.deepEqual(talk("DS18B20 25.0625C", ["20u 0xCC 0x4E 0x4B 0x46 0x1F", "5m 0xCC 0x44", "100m 0xCC 0xBE read 5"], "110m").bytes.slice(-5), [0x90, 0x01, 0x4b, 0x46, 0x1f]); // nine bits, and sooner
  const rom = talk("DS18B20", ["20u 0x33 read 8"], "8m").bytes.slice(1), own = rom.map(String).join(" ");
  assert.deepEqual([rom[0], crc(rom)], [0x28, 0]);
  assert.deepEqual([talk("DS18B20", [`20u 0x55 ${own} 0xBE read 1`], "9m").bytes.at(-1), talk("DS18B20", [`20u 0x55 ${own.replace("40 1", "40 2")} 0xBE read 1`], "9m").bytes.at(-1)], [0x50, 255]);
  for (const line of ["20u", "20u read 2", "20u 0xCC read", "20u 0xCC read 0"]) assert.match(parse(`part MCU 3.3V\npin MCU.DQ DQ open-drain\nR1 DQ GND 1k\n@drive\nMCU.DQ 1wire ${line}`).diagnostics.map((d) => d.message).join(), /a line like this is DQ 1wire/, line);
  assert.match(parse("part MCU 3.3V\npin MCU.DQ DQ open-drain\nR1 DQ GND 1k\n@drive\nMCU.DQ 1wire 0 0x100").diagnostics.map((d) => d.message).join(), /0x100 is no byte/);
});

/** An SPI part and what the MCU sends it, each time with CS Low: what comes back, as the clock goes up, and the run. */
const asked = (chip: string, own: string, lines: [at: string, bytes: string][], time: string, [ck, si, so]: string[] = ["SCK", "SI", "SO"]): { read: string[]; r: Run } => {
  const doc = parse(`power VDD 3.3\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.SCK CK output\npin MCU.MOSI DO output\npin MCU.CS CS output\npin MCU.MISO DI input\npin U1.${ck} CK input\npin U1.${si} DO input\npin U1.CS CS input\n${so ? `pin U1.${so} DI output\n` : ""}R9 VDD DI 10k\n${own}\n@drive\ntime ${time}\n${lines.map(([at, b]) => `MCU.SCK MCU.MOSI MCU.CS spi ${at} 1MHz ${b}`).join("\n")}`);
  assert.deepEqual(doc.diagnostics, [], chip);
  const r = simulate(doc), all = bytesOf(doc, r).get("DI") ?? [], counts = lines.map(([, b]) => b.split(" ").length);
  return { r, read: counts.map((n, k) => all.slice(counts.slice(0, k).reduce((a, b) => a + b, 0)).slice(0, n).map((b) => b.told[0]!.slice(2)).join(" ")) };
};

test("an MCP23S17 and an MCP23S08 do over SPI what theirs do over I2C", () => {
  const { read, r } = asked("MCP23S17", "pin U1.GPA0 QA output\nR1 QA GND 1k\npin U1.GPB1 VDD input", [["1u", "0x40 0x00 0xFE"], ["30u", "0x40 0x12 0x01"], ["60u", "0x41 0x13 0"], ["90u", "0x41 0x12 0 0"], ["130u", "0x42 0x12 0"], ["160u", "0x43 0x12 0"]], "190u");
  assert.deepEqual(read.slice(2), ["FF FF 02", "FF FF 01 02", "FF FF FF", "FF FF FF"]); // another address is none of its business
  assert.ok(valueAt(r, r.v.get("QA")!, 20e-6) < 0.1 && valueAt(r, r.v.get("QA")!, 150e-6) > 3);
  // once told to look at A0 to A2 it answers to those alone
  assert.deepEqual(asked("MCP23S08", "pin U1.A0 VDD input\npin U1.GP2 VDD input", [["1u", "0x40 0x05 0x08"], ["40u", "0x41 0x09 0"], ["80u", "0x43 0x09 0"]], "120u").read.slice(1), ["FF FF FF", "FF FF 04"]);
});

test("the pins of a TCA9534 and those like it go by its registers, and INT tells of a change", () => {
  assert.deepEqual(answers("TCA9534", "R3 A GND 1k\npin U1.P3 A output\npin U1.P5 VDD input", ["write 0x20 3 0xF7", "write 0x20 1 0x08", "write 0x20 0", "read 0x20 2"]), [0x28, 0x28]); // it does not go on to the next register
  assert.deepEqual(answers("PCA9554A", "pin U1.A2 VDD input\npin U1.P0 GND input", ["write 0x3C 2 0x03", "write 0x3C 0", "read 0x3C 1"]), [0xfd]); // pull-ups, and two that are turned over
  assert.deepEqual(answers("TCA9555", "pin U1.P00 GND input\npin U1.P17 GND input", ["write 0x20 0", "read 0x20 3"]), [0xfe, 0x7f, 0xfe]); // one and the other
  const doc = parse("power VDD 3.3\nR1 VDD SDA 2.2k\nR2 VDD SCL 2.2k\nR3 VDD INT 10k\nR4 VDD KEY 10k\nSW1 KEY GND\npart MCU 3.3V\npart U1 3.3V TCA9534\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\npin U1.INT INT open-drain\npin U1.P0 KEY input\n@drive\ntime 500u\nSW1 on 50u..100u 150u..500u\nMCU.SCL MCU.SDA i2c 200u 400kHz write 0x20 0 read 0x20 1");
  assert.deepEqual(doc.diagnostics, []);
  const r = simulate(doc), int = (t: number) => valueAt(r, r.v.get("INT")!, t) > 1.65;
  assert.deepEqual([20e-6, 70e-6, 120e-6, 180e-6, 400e-6].map(int), [true, false, true, false, true]); // as it was before, and once it was read
});

test("a PCF8575 is a PCF8574 with two bytes", () => {
  assert.deepEqual(answers("PCF8575", "R3 VDD A 1k\npin U1.P17 A output\npin U1.P00 GND input", ["write 0x20 0xFF 0x7F", "read 0x20 3"]), [0xfe, 0x7f, 0xfe]);
});

test("a W25Q16 is written only where that is allowed, and only from 1 to 0 until it is wiped", () => {
  const go = (lines: [string, string][], time: string, chip = "W25Q16JV", own = "") => asked(chip, own, lines, time, ["CLK", "DI", "DO"]).read;
  assert.deepEqual(go([["1u", "0x9F 0 0 0"], ["40u", "0x90 0 0 0 0 0"]], "95u"), ["FF EF 40 15", "FF FF FF FF EF 14"]);
  assert.equal(go([["1u", "0x9F 0 0 0"]], "40u", "W25Q128JVSIQ")[0], "FF EF 40 18");
  const read = go([["1u", "0x02 0 0 0x10 0x41"], ["50u", "0x03 0 0 0x10 0"], ["100u", "0x06"], ["112u", "0x05 0"], ["135u", "0x02 0 0 0x10 0xF0 0x42"], ["190u", "0x05 0"], ["210u", "0x03 0 0 0x10 0"], ["600u", "0x05 0"], ["620u", "0x03 0 0 0x0F 0 0 0"],
    ["690u", "0x06"], ["700u", "0x02 0 0 0x10 0x0F"], ["1.2m", "0x03 0 0 0x10 0"], ["1.25m", "0x06"], ["1.3m", "0x20 0 0 0"], ["40m", "0x05 0"], ["47m", "0x03 0 0 0x10 0 0"]], "47.1m");
  assert.equal(read[1], "FF FF FF FF FF"); // not allowed
  assert.equal(read[3], "FF 02");
  assert.equal(read[5], "FF 03"); assert.equal(read[6], "FF FF FF FF FF"); // busy
  assert.equal(read[7], "FF 00"); assert.equal(read[8], "FF FF FF FF FF F0 42");
  assert.equal(read[11], "FF FF FF FF 00"); // 0xF0 and 0x0F
  assert.equal(read[14], "FF 03"); assert.equal(read[15], "FF FF FF FF FF FF");
  assert.equal(go([["1u", "0x9F 0"]], "20u", "W25Q16", "pin U1.HOLD GND input")[0], "FF FF"); // it is told to wait
});

test("an MCP4131 moves its tap over SPI", () => {
  const go = (chip: string, own: string, lines: [string, string][], time: string, at: number[]) => { const { r } = asked(chip, own, lines, time, ["SCK", "SDI"]); return at.map((t) => valueAt(r, r.v.get("W")!, t * 1e-6)); };
  const near = (is: number[], want: number[]) => is.forEach((v, k) => assert.ok(Math.abs(v - want[k]!) < 0.002, `${is} ${want}`));
  const all = "pin U1.P0A VDD input\npin U1.P0W W output\npin U1.P0B GND input";
  near(go("MCP4131-103E/P", all, [["1u", "0x00 0x80"], ["30u", "0x04"], ["50u", "0x00 0x20"], ["80u", "0x08 0x08"], ["110u", "0x04"]], "130u", [0, 28, 45, 75, 105, 129]), [64, 128, 128, 32, 30, 31].map((n) => (3.3 * n) / 128)); // no further than its end
  near(go("MCP4151-503", all, [["1u", "0x01 0x00"], ["30u", "0x00 0x01"]], "60u", [0, 28, 59]), [1.65, 3.3, 3.3 / 256]);
  // two of its pins alone are a resistor of so much
  near(go("MCP4131-502", "pin U1.P0W W output\npin U1.P0B GND input\nR1 VDD W 5k", [["1u", "0x00 0x20"]], "40u", [39]), [(3.3 * 1325) / 6325]);
});

test("a MAX3232 turns over what goes through it, and sends with voltages over and under ground", () => {
  const doc = parse("part MCU 3.3V\npart U1 3.3V MAX3232\nport IN\npin MCU.TX TX output\npin U1.T1IN TX input\npin U1.T1OUT L output\npin U1.R1IN L input\npin U1.R1OUT RX output\n@drive\ntime 2m\nMCU.TX on 0..1m".replace("port IN\n", "")), r = simulate(doc), at = (n: string, t: number) => valueAt(r, r.v.get(n)!, t);
  assert.deepEqual(doc.diagnostics, []);
  assert.ok(Math.abs(at("L", 5e-4) + 5.44) < 0.01 && Math.abs(at("L", 1.5e-3) - 5.44) < 0.01);
  assert.ok(at("RX", 5e-4) > 3.2 && at("RX", 1.5e-3) < 0.1);
});

test("a DHT22 and a DHT11 answer once they were pulled Low for long enough", () => {
  const go = (chip: string, low: string) => { const doc = parse(`power VDD 3.3\nR1 VDD DQ 5.1k\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.DQ DQ open-drain\npin U1.DATA DQ open-drain\n@drive\nMCU.DQ dht 1m ${low}`); assert.deepEqual(doc.diagnostics, [], chip); return (bytesOf(doc, simulate(doc)).get("DQ") ?? []).map((b) => Number(b.told[0])); };
  assert.deepEqual(go("DHT22 35.1C 65.2%", "1.1m"), [0x02, 0x8c, 0x01, 0x5f, 0xee]); // as in its datasheet
  assert.deepEqual(go("AM2302 -10.1C 100%", "2m"), [0x03, 0xe8, 0x80, 0x65, 0xd0]);
  assert.deepEqual(go("DHT22", "0.9m"), []);
  assert.deepEqual(go("DHT11 24C 53%", "18m"), [0x35, 0, 0x18, 0, 0x4d]); // as in its own
  assert.deepEqual(go("DHT11", "10m"), []);
  assert.ok(parse("part MCU 3.3V\npin MCU.DQ DQ open-drain\nR1 DQ GND 1k\n@drive\nMCU.DQ dht 1m").diagnostics.some((d) => d.message.includes("a line like this is DATA dht START LOW")));
});

test("a TSOP38238 finds what a remote control sends, if that flashes at the right pace", () => {
  const go = (chip: string, line: string, ohms = "68") => { const doc = parse(`power VDD 3.3\nR1 VDD A ${ohms}\nLED1 A IR 1.35V\npart MCU 3.3V\npart U1 3.3V ${chip} LED1\npin MCU.IR IR open-drain\npin U1.OUT SIG output\nR2 SIG GND 1Meg\n@drive\n${line}`); assert.deepEqual(doc.diagnostics, [], chip); const r = simulate(doc); return { r, low: r.drives.get("U1.OUT")!.filter(([t]) => t > 0), read: (bytesOf(doc, r).get("SIG") ?? []).map((b) => Number(b.told[0])) }; };
  const nec = go("OSRB38C9AA", "MCU.IR nec 1m 0x12 0xA5");
  assert.deepEqual(nec.read, [0x12, 0xed, 0xa5, 0x5a]);
  // the LED, on a pin that pulls, is dark but for its flashes, each a third of the way to the next
  const lit = nec.r.i.get("LED1")!, T = 1 / 38e3;
  assert.deepEqual([0, 1e-3 + 0.2 * T, 1e-3 + 0.6 * T, 1e-3 + 40.2 * T, 1e-3 + 40.6 * T, 12e-3].map((t) => valueAt(nec.r, lit, t) > 0.01), [false, true, false, true, false, false]);
  assert.ok(Math.abs(valueAt(nec.r, nec.r.v.get("SIG")!, 0) - (3.3 * 1000) / 1030) < 0.001); // through a resistor inside
  const flashes = (every: string) => `time 3m\nMCU.IR on 1m..1.008m every ${every} times 30`;
  const { low } = go("TSOP38238", flashes("26.316u"));
  assert.deepEqual(low.map(([, high]) => high), [false, true]);
  assert.ok(Math.abs(low[0]![0] - 1.26316e-3) < 1e-6 && Math.abs(low[1]![0] - low[0]![0] - 30 * 26.316e-6) < 1e-6); // as long as they went on, and later
  assert.equal(go("TSOP38256", flashes("26.316u")).low.length, 0);
  assert.equal(go("TSOP38256", flashes("17.857u")).low.length, 2);
  assert.equal(go("TSOP38238", flashes("30u")).low.length, 0);
  assert.equal(go("TSOP38238", flashes("26.316u"), "10k").low.length, 0); // hardly any light
  assert.match(parse("part U1 3.3V TSOP38238\npin U1.OUT A output").diagnostics.map((d) => d.message).join(), /U1 needs the LED whose light it gets/);
});

/** The lines a display shows at some times. */
const shown = (text: string, ...times: number[]): (string[] | null)[] => { const doc = parse(text); assert.deepEqual(doc.diagnostics, []); const all = simulate(doc).screens.get("U1")!; return times.map((t) => all.findLast((c) => c[0] <= t)![1]?.map((l) => l.trimEnd()) ?? null); };

test("a display on I2C shows letters once its contrast and supply are set, and loses what comes too soon", () => {
  const go = (chip: string, lines: [string, string][], ...times: number[]) => shown(`power VDD 3.3\nR1 VDD SDA 4.7k\nR2 VDD SCL 4.7k\npart MCU 3.3V\npart U1 3.3V ${chip}\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\n@drive\n${lines.map(([t, l]) => `MCU.SCL MCU.SDA i2c ${t} write 0x3E ${l}`).join("\n")}\ntime 5m`, ...times);
  const ready: [string, string][] = [["10u 100kHz", "0x00 0x39 0x70 0x56 0x6C 0x38 0x0C 0x01"]];
  assert.deepEqual(go("AQM0802", [...ready, ["2m 100kHz", "0x40 0x41 0x42 0xB1"], ["2.5m 100kHz", "0x00 0xC1"], ["3m 100kHz", "0x40 0x7E"]], 1e-5, 2.48e-3, 4e-3), [null, ["AB\uff71", ""], ["AB\uff71", " →"]]);
  assert.deepEqual(go("AQM1602", [...ready, ["2m 100kHz", "0x80 0xC0 0x40 0x43 0x44"]], 4e-3), [["", "CD"]]); // one of each kind in a line, each with a byte before it
  assert.deepEqual(go("AQM0802", [["10u 100kHz", "0x00 0x38 0x0C 0x01"], ["2m 100kHz", "0x40 0x41"]], 4e-3), [null]); // no contrast
  assert.deepEqual(go("AQM0802", [...ready, ["1.2m 100kHz", "0x40 0x41"], ["3m 100kHz", "0x40 0x42"]], 4e-3), [["B", ""]]); // it was still clearing
  assert.deepEqual(go("AQM0802", [...ready, ["2m 400kHz", "0x40 0x41 0x42 0x43 0x44"]], 4e-3), [["AC", ""]]); // every other one comes too soon
});

test("a display of dots shows what is written into its memory once its supply and it are on", () => {
  const go = (lines: string[], end = "6m") => shown(`power VDD 3.3\nR1 VDD SDA 4.7k\nR2 VDD SCL 4.7k\npart MCU 3.3V\npart U1 3.3V SSD1306\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input\n@drive\n${lines.map((l, k) => `MCU.SCL MCU.SDA i2c ${k ? `${k * 1.5}m` : "10u"} 400kHz write 0x3C ${l}`).join("\n")}\ntime ${end}`, 5.9e-3)[0]!;
  /** Its lit dots, by column and row from the top left. */
  const dots = (l: string[]) => l.flatMap((line, page) => [...line].flatMap((c, x) => Array.from({ length: 8 }, (_, k) => [x, 8 * page + k, (c.charCodeAt(0) >> k) & 1])).filter((d) => d[2]).map((d) => `${d[0]},${d[1]}`)).sort();
  const on = "0x00 0x8D 0x14 0xA1 0xC8 0xAF";
  assert.equal(go(["0x00 0xA1 0xC8 0xAF", "0x40 0xFF"]), null, "without its supply");
  assert.deepEqual(dots(go([on, "0x40 0x05 0x80"])), ["0,0", "0,2", "1,7"], "the lowest bit is at the top");
  assert.deepEqual(dots(go(["0x00 0x8D 0x14 0xAF", "0x40 0x05 0x80"])), ["126,56", "127,61", "127,63"], "turned both ways");
  assert.deepEqual(dots(go([on, "0x00 0xB2 0x03 0x11", "0x40 0x01 0x01"])), ["19,16", "20,16"], "page by page");
  assert.deepEqual(dots(go([on, "0x00 0x20 0x00 0x21 10 11 0x22 1 2", "0x40 1 1 1 1 2"])), ["10,16", "10,9", "11,16", "11,8"], "along, then down, and back to the start");
  assert.deepEqual(dots(go([on, "0x00 0x20 0x01 0x21 10 11 0x22 1 2", "0x40 1 1 2"])), ["10,16", "10,8", "11,9"], "down, then along");
  assert.deepEqual(dots(go([on, "0x80 0xB1 0x40 0x01"])), ["0,8"], "one of each kind in a line");
  assert.deepEqual(dots(go([on, "0x00 0x48", "0x40 0x02"])), ["0,57"], "from another line on");
  assert.equal(dots(go([on, "0x00 0xA5"])).length, 8192); assert.equal(dots(go([on, "0x40 0x01", "0x00 0xA7"])).length, 8191);
  // the picture has them in one piece, and the box is as high as the display
  const doc = parse("power VDD 3.3\nR1 VDD SDA 4.7k\nR2 VDD SCL 4.7k\npart MCU 3.3V\npart U1 3.3V SSD1306\npin MCU.SDA SDA open-drain\npin MCU.SCL SCL open-drain\npin U1.SDA SDA open-drain\npin U1.SCL SCL input"), box = layout(doc, true).layout!.boxes.find((b) => b.part === "U1")!;
  assert.ok(box.screen!.y > box.top && box.screen!.y + 144 < box.bottom); assert.equal(dotsPath([String.fromCharCode(DOTS + 1, DOTS + 1, DOTS, DOTS + 2)], 0, 0), "M0 0h4v2h-4zM6 2h2v2h-2z");
});

test("over I2S each number comes a clock after its side was told, and a DAC makes a voltage around ground of it", () => {
  const text = "part MCU 3.3V\npart U1 3.3V PCM5102\npin MCU.BCK BCK output\npin MCU.LRCK LRCK output\npin MCU.DOUT DATA output\npin MCU.EN EN output\npin U1.BCK BCK input\npin U1.LRCK LRCK input\npin U1.DIN DATA input\npin U1.XSMT EN input\npin U1.OUTL L output\npin U1.OUTR R output\nR1 L GND 10k\nR2 R GND 10k\n@drive\ntime 150u\n", doc = parse(`${text}MCU.EN on 0..130u\nMCU.BCK MCU.LRCK MCU.DOUT i2s 5u 50kHz 16384 -16384 32767 -32768 -1 1`), r = simulate(doc);
  assert.deepEqual(doc.diagnostics, []);
  const ons = (pin: string) => doc.drives.find((d) => d.target === pin)!.on.map((a) => a.map((t) => Number((t * 1e6).toFixed(3))));
  assert.equal(ons("MCU.BCK").length, 97); assert.deepEqual(ons("MCU.LRCK").slice(0, 3), [[0, 5], [15, 25], [35, 45]]); assert.deepEqual(ons("MCU.DOUT")[0], [6.25, 6.875]);
  assert.deepEqual(bytesOf(doc, r).get("DATA")!.map((b) => b.told[0]), ["L 16384", "R −16384", "L 32767", "R −32768", "L −1", "R 1"]);
  const at = (net: string, t: number) => valueAt(r, r.v.get(net)!, t);
  for (const [t, l, rr] of [[20e-6, 0, 0], [30e-6, 1.485, -1.485], [50e-6, 2.97, -2.97], [100e-6, 0, 0], [140e-6, 0, 0]] as const) { assert.ok(Math.abs(at("L", t) - l) < 2e-3, `${t} ${at("L", t)}`); assert.ok(Math.abs(at("R", t) - rr) < 2e-3); }
  const wrong = (line: string) => parse(`${text}${line}`).diagnostics[0]!.message;
  assert.match(wrong("MCU.BCK MCU.LRCK MCU.DOUT i2s 5u 48kHz 1"), /BCK LRCK DIN i2s START/); assert.match(wrong("MCU.BCK MCU.LRCK MCU.DOUT i2s 5u 48kHz 1 40000"), /40000 is no number of 16 bits/);
});

test("over LIN a Low of anyone counts, and what is received goes by the voltage of the battery", () => {
  const go = (rest: string) => { const doc = parse(`power VBAT 12\npower V3 3.3\nR1 VBAT LIN 1k\nR2 V3 RX 4.7k\npart MCU 3.3V\npart U1 12V TLIN1029\npart U2 12V TLIN1029\npart SUB 3.3V\npin MCU.TX TX output\npin U1.TXD TX input\npin U1.RXD RX open-drain\npin U1.LIN LIN open-drain\npin U2.LIN LIN open-drain\npin U2.TXD TX2 input\npin SUB.TX TX2 output\n${rest}`); assert.deepEqual(doc.diagnostics, []); return simulate(doc); };
  const r = go("@drive\ntime 40u\nMCU.TX on 0..10u 20u..40u\nSUB.TX on 0..18u 30u..40u"), at = (net: string, us: number) => valueAt(r, r.v.get(net)!, us * 1e-6);
  assert.deepEqual([5, 15, 25, 35].map((t) => [at("LIN", t) > 11.9, at("RX", t) > 3.2]), [[true, true], [false, false], [false, false], [true, true]]);
  assert.equal(highOf(parse("power V3 3.3\npart U1 12V TLIN1029\npart SUB 3.3V\npin U1.RXD RX open-drain\npin SUB.RX RX input\nR1 V3 RX 1k"), "RX"), 3.3); // what reads it counts, not what pulls it
  assert.equal(highOf(parse("part MCU 3.3V\npart U1 12V TLIN1029\npin MCU.TX TX output\npin U1.TXD TX input"), "TX"), 3.3); // it goes by 0.8 V and 2 V, whatever its supply is
  // it changes at 40 % and 60 % of its supply
  const slow = go("C1 LIN GND 10n\n@drive\ntime 60u\nMCU.TX on 0..10u 20u..60u\nSUB.TX on 0..60u"), up = slow.t.findIndex((t, k) => t > 20e-6 && slow.v.get("RX")![k]! > 1.6);
  assert.ok(Math.abs(slow.v.get("LIN")![up]! - 7.2) < 0.1, String(slow.v.get("LIN")![up]));
});

test("a display with an HD44780 is told over four lines, or over eight", () => {
  const pins = ["RS", "E", "D4", "D5", "D6", "D7"], four = (line: string, ...times: number[]) => shown(`part MCU 5V\npart U1 5V SC1602\n${pins.map((n) => `pin MCU.${n} N${n} output\npin U1.${n.replace(/^D/, "DB")} N${n} input`).join("\n")}\n@drive\n${pins.map((n) => `MCU.${n}`).join(" ")} lcd ${line}\ntime 12m`, ...times);
  assert.deepEqual(four('100u init 0x28 0x0C 0x06 0x01 "Hello" 0xC2 "24 C"', 1e-3, 11e-3), [null, ["Hello", "  24 C"]]);
  assert.deepEqual(four('100u init 0x20 0x0C 0x01 "A" 0xC0 "B"', 11e-3), [["A", ""]]); // set for one line
  assert.deepEqual(four('100u init 0x28 0x0C 0x04 0x85 "abc"', 11e-3), [["   cba", ""]]); // to the left
  assert.deepEqual(four('100u init 0x28 0x0C "abc" 0x18', 11e-3), [["bc", ""]]); // all of it moved
  assert.deepEqual(four('100u init 0x28 0x0C "abc" 0x08', 11e-3), [null]);
  const eight = Array.from({ length: 8 }, (_, k) => k), strobes = [0x38, 0x0c, 0x141, 0x1ff], when = (k: number) => 100 * (k + 1);
  const lines = [...eight.map((j) => [`D${j}`, strobes.flatMap((b, k) => ((b >> j) & 1 ? [`${when(k) - 10}u..${when(k) + 10}u`] : []))] as const), ["RS", ["250u..500u"]] as const, ["E", strobes.map((_, k) => `${when(k)}u..${when(k) + 1}u`)] as const];
  assert.deepEqual(shown(`part MCU 5V\npart U1 5V HD44780\n${lines.map(([n]) => `pin MCU.${n} N${n} output\npin U1.${n.replace(/^D/, "DB")} N${n} input`).join("\n")}\n@drive\n${lines.filter(([, on]) => on.length).map(([n, on]) => `MCU.${n} on ${on.join(" ")}`).join("\n")}\ntime 1m`, 9e-4), [["A█", ""]]);
  const errors = (line: string) => parse(`part MCU 5V\n${pins.map((n) => `pin MCU.${n} N${n} output`).join("\n")}\n@drive\n${line}`).diagnostics.map((d) => d.message).join();
  assert.match(errors('MCU.RS MCU.E lcd 1m "A"'), /a line like this is RS E D4 D5 D6 D7 lcd START/);
  assert.match(errors(`${pins.map((n) => `MCU.${n}`).join(" ")} lcd 1m "é"`), /with letters from A to z/);
});

test("an ADXL345 tells how far it leans, once it was told to measure and had the time for it", () => {
  const go = (words: string, lines: [number, string][]) => later(`ADXL345 ${words}`, "", lines, 20e-3).read, axes = "write 0x53 0x32 read 0x53 6", start: [number, string] = [1e-5, "write 0x53 0x2D 0x08"];
  assert.deepEqual(go("30deg", [start, [12e-3, axes]]), [128, 0, 0, 0, 222, 0]);
  assert.deepEqual(go("30°", [start, [10e-3, axes]]), [0, 0, 0, 0, 0, 0]); // the first is there after 11.1 ms, at 100 Hz
  assert.deepEqual(go("30deg", [[12e-3, axes]]), [0, 0, 0, 0, 0, 0]); // still asleep
  assert.deepEqual(go("-90deg", [[1e-5, "write 0x53 0x2C 0x0D 0x08"], [3e-3, axes]]), [0, 0xff, 0, 0, 0, 0]);
  const as = (how: string) => go("90deg", [[1e-5, `write 0x53 0x31 ${how}`], [1e-3, "write 0x53 0x2D 0x08"], [14e-3, axes]]).slice(0, 2);
  assert.deepEqual([as("0x03"), as("0x0B"), as("0x04")], [[32, 0], [0, 1], [0, 0x40]]); // 16 g in 10 bits; in as many as there are; to the left
  const flag = "write 0x53 0x30 read 0x53 1";
  const all: [number, string][] = [start, [5e-3, flag], [12e-3, flag], [13e-3, axes], [14e-3, flag]];
  assert.deepEqual([2, 3, 5].map((n) => go("0deg", all.slice(0, n))), [[2], [0x82], [2]]); // whether there is one that was not read
  assert.deepEqual(go("0deg", [[1e-5, "write 0x53 0 read 0x53 1"]]), [0xe5]);
  // an MPU6050 has to be woken first; the higher half of a number comes first
  const six = (words: string, lines: [number, string][]) => later(`MPU6050 ${words}`, "", lines, 12e-3).read, xyz = "write 0x68 0x3B read 0x68 6", wake: [number, string] = [1e-5, "write 0x68 0x6B 0"];
  assert.deepEqual([six("30deg", [wake, [8e-3, xyz]]), six("30deg", [wake, [3e-3, xyz]]), six("30deg", [[8e-3, xyz]])], [[0x20, 0, 0, 0, 0x37, 0x6d], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]]);
  assert.deepEqual(six("-90deg", [[1e-5, "write 0x68 0x1C 0x18"], [2e-4, "write 0x68 0x6B 0"], [8e-3, xyz]]), [0xf8, 0, 0, 0, 0, 0]); // 16 g
  assert.deepEqual([six("0deg", [[1e-5, "write 0x68 0x75 read 0x68 1"]]), six("0deg", [[1e-5, "write 0x68 0x6B read 0x68 1"]])], [[0x68], [0x40]]);
  assert.match(parse("part U1 3.3V ADXL345 200deg").diagnostics[0]!.message, /200deg is not what a ADXL345 can measure/);
});
