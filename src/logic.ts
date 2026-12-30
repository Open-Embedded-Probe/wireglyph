// What is inside the logic ICs that are drawn as a part with its pins: what they remember, and what their outputs are.
/** Null: the output has let go. */
export type Level = boolean | null;
export type Logic = {
  inputs: string[]; outputs: string[];
  /** What an input that is left out counts as; those not here are needed. */
  idle: Record<string, boolean>;
  /** How many bits it remembers. */
  bits: number;
  /** What it remembers next. `at`: the level of an input, `rose`: it has just gone up. */
  next?: (held: boolean[], at: (pin: string) => boolean, rose: (pin: string) => boolean) => boolean[];
  /** The k-th of its outputs. */
  out: (held: boolean[], at: (pin: string) => boolean, k: number) => Level;
};
const letters = (n: number, before = ""): string[] => Array.from({ length: n }, (_, k) => before + String.fromCharCode(65 + k)), numbers = (n: number, before: string): string[] => Array.from({ length: n }, (_, k) => before + k);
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
};
/** Those there are, by their numbers. */
export const NUMBERS = Object.keys(LOGIC);
/** What is inside a part of this name, such as 74HC595: the letters are for what it is made in, which makes no difference here. */
export const logicOf = (name: string | undefined): Logic | undefined => { const m = /^(?:74[A-Z]*|CD)(\d+)$/.exec(name ?? ""); return m && Object.hasOwn(LOGIC, m[1]!) ? LOGIC[m[1]!] : undefined; };
