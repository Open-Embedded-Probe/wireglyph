// What is inside the ICs that are drawn as a part with its pins: what they remember, what their outputs are, and what they measure.
/** Null: the output has let go. */
export type Level = boolean | null;
/** Outputs that go to the supply of the motor or to ground through so many ohms, each with a diode to either: `drop` volts at `amps`. */
export type Bridge = { from: string; ohms: number; drop: number; amps: number };
/** Outputs that pull to ground, each by a pair of transistors: `left` volts at 100 mA before the resistance; with a diode to `from`, where that is wired; what its inputs take goes through a resistor to a junction. */
export type Sink = { from: string; ohms: number; left: number; drop: number; amps: number; breaks: number; input: { ohms: number; volts: number } };
export const isSink = (p: Bridge | Sink): p is Sink => "input" in p;
export type Logic = {
  inputs: string[]; outputs: string[];
  /** The inputs that one of its outputs goes by, where that is not all of them. */
  by?: (output: string) => string[];
  /** What an input that is left out counts as; those not here are needed. */
  idle: Record<string, boolean>;
  /** Under what voltage an input is Low and from what on it is High, where that does not go by the supply of the part. */
  levels?: [number, number];
  /** What its outputs are, where they are made for more than another IC. */
  power?: Bridge | Sink;
  /** How many bits it remembers. */
  bits: number;
  /** What it remembers next. `at`: the level of an input, `rose`: it has just gone up. */
  next?: (held: boolean[], at: (pin: string) => boolean, rose: (pin: string) => boolean) => boolean[];
  /** The k-th of its outputs; of one that only pulls, whether it does. */
  out: (held: boolean[], at: (pin: string) => boolean, k: number) => Level;
};
const letters = (n: number, before = ""): string[] => Array.from({ length: n }, (_, k) => before + String.fromCharCode(65 + k)), numbers = (n: number, before: string): string[] => Array.from({ length: n }, (_, k) => before + k);
/** One half of a bridge by its two inputs: both High is a brake, both Low lets go. */
const half = (one: boolean, two: boolean, second: number): Level => (one && two ? false : one || two ? one === !second : null);
const LOGIC: Record<string, Logic> = {
  // eight bits in, one after the other, and out all at once: the first half of the bits is what is shifted, the other what is shown
  595: {
    inputs: ["SER", "SRCLK", "RCLK", "OE", "SRCLR"], outputs: [...letters(8, "Q"), "QH'"], idle: { OE: false, SRCLR: true }, bits: 16,
    next: (held, at, rose) => { const was = held.slice(0, 8); return [...(!at("SRCLR") ? was.map(() => false) : rose("SRCLK") ? [at("SER"), ...was.slice(0, 7)] : was), ...(rose("RCLK") ? was : held.slice(8))]; },
    out: (held, at, k) => (k === 8 ? held[7]! : at("OE") ? null : held[8 + k]!),
  },
  // eight in at once, and out one after the other
  165: {
    inputs: ["SH/LD", "CLK", "INH", "SER", ...letters(8)], outputs: ["QH", "QH'"], idle: { INH: false, SER: false, ...Object.fromEntries(letters(8).map((n) => [n, false])) }, bits: 8,
    next: (held, at, rose) => (!at("SH/LD") ? letters(8).map(at) : rose("CLK") && !at("INH") ? [at("SER"), ...held.slice(0, 7)] : held),
    out: (held, _, k) => held[7]! !== (k === 1),
  },
  // one of eight, which is Low
  138: {
    inputs: ["A", "B", "C", "G1", "G2A", "G2B"], outputs: numbers(8, "Y"), idle: { G1: true, G2A: false, G2B: false }, bits: 0,
    out: (_, at, k) => !(at("G1") && !at("G2A") && !at("G2B") && k === Number(at("A")) + 2 * Number(at("B")) + 4 * Number(at("C"))),
  },
  // one of ten after the other, which is High
  4017: {
    inputs: ["CLK", "INH", "CLR"], outputs: [...numbers(10, "Q"), "CO"], idle: { INH: false, CLR: false }, bits: 10,
    next: (held, at, rose) => { const now = held.includes(true) ? held.indexOf(true) : 0, to = at("CLR") ? 0 : rose("CLK") && !at("INH") ? (now + 1) % 10 : now; return held.map((_, k) => k === to); },
    out: (held, _, k) => (k < 10 ? held[k]! : held.slice(0, 5).includes(true)),
  },
  // two bridges for motors: while PWM is Low both outputs are, which brakes
  TB6612: {
    inputs: ["AIN1", "AIN2", "PWMA", "BIN1", "BIN2", "PWMB", "STBY"], outputs: ["AO1", "AO2", "BO1", "BO2"], by: (o) => [`${o[0]}IN1`, `${o[0]}IN2`, `PWM${o[0]}`, "STBY"], idle: {}, bits: 0,
    power: { from: "VM", ohms: 0.25, drop: 1, amps: 1 },
    out: (_, at, k) => { const x = k < 2 ? "A" : "B", one = at(`${x}IN1`), two = at(`${x}IN2`); return !at("STBY") ? null : one !== two && !at(`PWM${x}`) ? false : half(one, two, k % 2); },
  },
  // the same by two inputs each; with MODE High one of them says which way and the other whether at all
  DRV8835: {
    inputs: ["AIN1", "AIN2", "BIN1", "BIN2", "MODE"], outputs: ["AOUT1", "AOUT2", "BOUT1", "BOUT2"], by: (o) => [`${o[0]}IN1`, `${o[0]}IN2`, "MODE"], idle: { MODE: false }, bits: 0,
    power: { from: "VM", ohms: 0.1525, drop: 1, amps: 1 },
    out: (_, at, k) => { const x = k < 2 ? "A" : "B", one = at(`${x}IN1`), two = at(`${x}IN2`); return at("MODE") ? two && one === !!(k % 2) : half(one, two, k % 2); },
  },
  // one bridge
  TB67H450: {
    inputs: ["IN1", "IN2"], outputs: ["OUT1", "OUT2"], idle: {}, levels: [0.8, 2], bits: 0,
    power: { from: "VM", ohms: 0.3, drop: 1, amps: 1 },
    out: (_, at, k) => half(at("IN1"), at("IN2"), k),
  },
  // seven that pull to ground
  ULN2003: {
    inputs: numbers(8, "").slice(1).map((n) => `${n}B`), outputs: numbers(8, "").slice(1).map((n) => `${n}C`), by: (o) => [`${o[0]}B`], idle: {}, levels: [1.5, 2.4], bits: 0,
    power: { from: "COM", ohms: 0.95, left: 0.805, drop: 1.7, amps: 0.35, breaks: 60, input: { ohms: 2700, volts: 1.4 } },
    out: (_, at, k) => at(`${k + 1}B`),
  },
};
/** What a part that measures a current shows of what is at its pins: the voltage between two of them, and that of the second over ground, each in steps and up to so much. */
export type Meter = { plus: string; minus: string; shunt: { step: number; most: number }; bus: { step: number; most: number }; pins: Record<string, "open-drain" | "input"> };
const METERS: Record<string, Meter> = { INA219: { plus: "VIN+", minus: "VIN-", shunt: { step: 1e-5, most: 0.32 }, bus: { step: 4e-3, most: 26 }, pins: { SDA: "open-drain", SCL: "input", A0: "input", A1: "input" } } };
/** Those there are, by the names they are sold under. */
export const TYPES = [...Object.keys(LOGIC), ...Object.keys(METERS)].map((n) => (n === "4017" ? "CD4017" : /^\d/.test(n) ? `74HC${n}` : n));
/** A name without the letters for what it is made in, or for its case: those make no difference here. */
const plain = (name: string): string => /^(?:74[A-Z]*|CD)(\d+)$/.exec(name)?.[1] ?? /^(?:ULN|TB|DRV|INA)\d+(?:H\d+)?/.exec(name)?.[0] ?? "";
const find = <T>(all: Record<string, T>, name: string | undefined): T | undefined => { const n = plain(name ?? ""); return Object.hasOwn(all, n) ? all[n] : undefined; };
/** What is inside a part of this name, such as 74HC595. */
export const logicOf = (name: string | undefined): Logic | undefined => find(LOGIC, name);
export const meterOf = (name: string | undefined): Meter | undefined => find(METERS, name);
