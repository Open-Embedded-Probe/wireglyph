// What is inside the ICs that are drawn as a part with its pins: what they remember, what their outputs are, and what they measure.
import { power } from "./value.ts";
/** Null: the output has let go. */
export type Level = boolean | null;
/** Outputs that go to the supply of the motor or to ground through so many ohms, each with a diode to either: `drop` volts at `amps`. */
export type Bridge = { from: string; ohms: number; drop: number; amps: number; /** Where an output goes instead of to ground, as to a resistor that its current is measured by. */ below?: Record<string, string>; /** It is made of bipolar transistors: what is left over the one to the supply and the one to ground, as with a switching regulator. There are no diodes, and over this voltage something flows all the same. */ bare?: { above: Switcher["below"]; below: Switcher["below"]; breaks: number } };
/** Outputs that pull to ground, each by a pair of transistors: `left` volts at 100 mA before the resistance; with a diode to `from`, where that is wired; what its inputs take goes through a resistor to a junction. */
export type Charge = { from: string; to: string; set: string; volts: number; per: number; least: number; ohms: number; slow: [share: number, under: number, back: number]; full: number; again: number; starts: [number, number]; /** How far its supply has to be over the battery for it to begin, and to go on. */ lead: [number, number] };
/** What watches one cell: from which voltage of it on it may not be charged any more, under which it may again, and after how long; the same the other way for what is taken out; and at which voltages at its sense pin too much flows, each with how long that may be. */
export type Watch = { over: [from: number, back: number, after: number]; under: [from: number, back: number, after: number]; much: [volts: number, after: number]; short: [volts: number, after: number]; /** The pin for that, and what holds it to ground while the MOSFET is off for too much: with a load still there that does not get it down. */ at: string; holds: number };
export type Sink = { from: string; ohms: number; left: number; drop: number; amps: number; breaks: number; input: { ohms: number; volts: number }; /** It is made of MOSFETs: a resistance alone, and nothing goes in at its inputs. */ mos?: boolean };
/** A switch from a supply to a line that carries no more than so much: `volts` over the resistance at `set`, of at least `least`; `short` of that with the line at 0 V and all of it at 5 V. It is off under the first of two voltages of its supply, and on again from the second. `flag` goes Low when it has held the current back for as long as `after`. */
export type Guard = { from: string; to: string; set: string; flag: string; ohms: number; volts: number; least: number; short: number; opens: [number, number]; after: number };
/** What passes a supply on while it is told to: a switch, or, with `drop`, a regulator, whose input has to be so much over its output. `most`: what it lets through at the most; `own`: what it takes for itself, on and off; `empties`: the resistance to ground that it puts to its output while it is off; `wait` and `rise`: how long after it is told to its output begins to go up, and how long that takes; `back`: whether there is a diode from its output to its input. */
export type Feed = { from: string; to: string; ohms: number; drop?: number; most: number; own: [number, number]; empties?: number; wait: number; rise: number; back: boolean };
/** A 555: the resistance of each of the three that share out its supply, what is under its supply at its output (`volts` at 1 mA over a junction, and a resistance), and the resistances of its output to ground and of what empties a capacitor. */
export type Timer = { share: number; high: { ohms: number; volts?: number }; low: number; empties: number };
/** A switching regulator: what charges and empties the capacitor that times it, between which voltages; the voltage it holds its FB at; how far IPK may be under VCC; and what is left over its transistors (`volts` at 1 mA over junctions, and a resistance) between a line and ground, or between its supply and a line. */
export type Switcher = { charge: number; empty: number; from: number; to: number; ref: number; sense: number; below: { volts: number; ohms: number }; above: { volts: number; ohms: number } };
export const isSink = (p: Bridge | Sink): p is Sink => "input" in p;
export type Logic = {
  inputs: string[]; outputs: string[];
  /** Pins that pull to ground and are looked at as well, as SDA. They are among its outputs. */
  both?: string[];
  /** Pins that are an input or an output, as is written, by what it remembers. Those written as inputs never drive. `ups`: whether there is a resistor of so many ohms to the supply at the k-th. */
  ports?: { pins: string[]; ohms?: number; ups: (held: boolean[], k: number) => boolean };
  /** Two pins for a line that goes by the voltage between them, each an input or an output, as is written. `at("BUS")` is High from the second of `levels` on, and Low again under the first; `drives` is the resistance of what drives them, and `loads` that from each to `rest` of the supply. */
  pair?: { plus: string; minus: string; levels: [number, number]; drives: number; loads: number; rest: number };
  /** Switches that join one of some pins to another: `chosen` says which of the k-th. A current goes either way, so each pin is an input or an output, as is written. */
  mux?: { ohms: number; groups: { common: string; ways: string[] }[]; /** They let a voltage through only up to that at this pin. */ most?: string; chosen: (at: (pin: string) => boolean, k: number) => number | null };
  /** Switches from one of its lines to others, each of which is an output here: on, one lets a current go either way, up to the voltage that `most` gives for its supply. `clamp`: a diode from ground to each of the others. */
  passes?: { ohms: number; from: Record<string, string>; most?: (supply: number) => number; clamp?: { volts: number; amps: number } };
  /** What asks a charger for a voltage, by the resistor from `set` to ground: the one of `volts` whose ohms are closest, or `open` without one. The charger gives `first`, after `wait` goes up to what was asked for, so many volts a second, and has so many ohms. `at("OSC")` is High once it is there. */
  asks?: { to: string; set: string; volts: [ohms: number, volts: number][]; open: number; first: number; wait: number; rate: number; ohms: number };
  /** What makes a voltage under ground with two capacitors: so many times a second it puts one of them to its supply, `from`, and then to its output, through so many ohms each. `at("OSC")` is High in the first half. */
  pump?: { from: string; ohms: number; hz: number; own: number };
  /** The inputs that one of its outputs goes by, where that is not all of them. */
  by?: (output: string) => string[];
  /** What an input that is left out counts as; those not here are needed. */
  idle: Record<string, boolean>;
  /** Under what voltage an input is Low and from what on it is High, where that does not go by the supply of the part. */
  levels?: [number, number];
  /** The same as shares of its supply. */
  reach?: [number, number];
  /** An LED that is told its colour over one line. `share("since")` is for how long that has not changed; the colour of the bits it has counts once nothing has come for `wait`. */
  lamp?: { wait: number; colour: (held: boolean[]) => number | null };
  /** An output with a voltage of its own: a share of its supply, or, off, only a resistance to ground. */
  gives?: { pins: string[]; ohms: number; /** How long a real one takes to get there. */ settles: number; /** Of its supply, of the voltage at one of `against` for each, or of one of its `own`; never over its supply. */ code: (held: boolean[], k: number) => { share: number; code: number; off?: number }; against?: string[]; own?: number };
  /** Outputs that only pull to ground. */
  drains?: string[];
  /** The supply that its High goes with. */
  follows?: string;
  /** What holds a reset: under which voltage, and how long after it is over that again. */
  resets?: { volts: number; after: number; high: boolean };
  /** What holds the current of windings by turning them on and off: `at` of the k-th of `senses` is High where `over` says it is looked at, from so much of the voltage at the k-th of `refs` on, or, for "back", while a current still comes back through its resistor; for "wait" it stays as it was. */
  chops?: { senses: string[]; refs: string[]; over: (held: boolean[], k: number) => number | "back" | "wait" | null; /** What the datasheet gives: the share of `refs` at its most, how long it is off, how long it looks away after it is on, and how much of being off is against the current; and whether it goes on again at a beat instead, which `off` is then the time of. */ share: number; off: number; blank: number; fast: number; beats?: boolean };
  /** What charges a battery from a supply: with `per` ÷ the resistor at `set` amperes, up to its voltage; with a share of that while the battery is under a share of the voltage; not any more once what it takes is under a share, until its voltage has gone back to one. `at` has UP, SLOW and FULL of it. */
  charge?: Charge;
  /** Outputs that are like those of other ICs, though the rest are made for more. */
  plain?: string[];
  /** What it sees of the voltage at one of its pins: `at` of that name is High once it is over `more`, until it is under `less`. */
  sees?: Record<string, [pin: string, less: number, more: number]>;
  /** Pins that belong to a supply of their own: a High is that of it, and an input goes by it. */
  sides?: Record<string, string>;
  /** What is pulled up inside to the supply of its side while its switch is on: by so much while it is High, and while it is Low. */
  lifts?: { pins: string[]; ohms: { high: number; low: number } };
  /** Those voltages are shares of its supply. */
  shares?: true;
  /** The resistance of those that only pull to ground, where that is less than of most. */
  pulls?: number;
  /** What watches a cell. The third of what it remembers is that too much has flowed. */
  watch?: Watch;
  /** Of an output that goes with a supply: the pin that its Low is the voltage of, where that is not ground. */
  sinks?: Record<string, string>;
  /** What lights LEDs that stand in a grid, one of `sinks` after the other for so long each: `sources` give a current that goes by the resistor from `set` to the supply, less than `least` of which makes no difference, and that much less once there is less than `ohms` leave over them. Both have a resistance while they are off, too. */
  grid?: { sources: string[]; sinks: string[]; set: string; amps: (ohms: number) => number; least: number; ohms: number; off: number; low: number; high: number; each: number };
  /** A memory: how many of its bytes are there, and how long it takes to keep what it was told. */
  keeps?: { bytes: number; busy: number };
  /** Its outputs go by a clock of its own. */
  clocked?: boolean;
  /** When it is to be looked at again, though nothing at its inputs changes: `turned` is when that last did. `share("now")` is the time. */
  wakes?: (held: boolean[], at: (pin: string) => boolean, now: number, turned: number) => number | null;
  /** A switch between two of its pins, where it is made for that. */
  guard?: Guard;
  /** What passes a supply on, where that is what it is made for. */
  feed?: Feed;
  timer?: Timer;
  switcher?: Switcher;
  /** What its outputs are, where they are made for more than another IC. */
  power?: Bridge | Sink;
  /** How many bits it remembers. */
  bits: number;
  /** What it remembers next. `at`: the level of an input, `rose` and `fell`: it has just gone up or down, `share`: how much of its reference an analog input has. */
  next?: (held: boolean[], at: (pin: string) => boolean, rose: (pin: string) => boolean, fell: (pin: string) => boolean, share: (pin: string) => number) => boolean[];
  /** What it reads as numbers of so many bits, against the voltage of `against`, or that of its supply where that is left out. */
  reads?: { pins: string[]; bits: number; against: string; /** Its own reference, where it has one: it measures the voltage between its two pins up to this either way, or where it has more of them those of each over ground. */ own?: number };
  /** It measures how warm it is, which `share("°C")` gives. */
  warm?: true;
  /** It measures how much light there is, which `share("lx")` gives. */
  lit?: true;
  /** It measures how damp it is too, which `share("%RH")` gives. */
  damp?: true;
  /** How long it measures before it can be asked, finely, less so, and roughly. */
  measures?: [number, number, number];
  /** How long it measures, at the least and at the most; it can be asked meanwhile, and says that it is not done. */
  takes?: [number, number];
  /** It counts the seconds. */
  dated?: true;
  /** The k-th of its outputs; of one that only pulls, whether it does. */
  out: (held: boolean[], at: (pin: string) => boolean, k: number) => Level;
};
const letters = (n: number, before = ""): string[] => Array.from({ length: n }, (_, k) => before + String.fromCharCode(65 + k)), numbers = (n: number, before: string): string[] => Array.from({ length: n }, (_, k) => before + k);
/** One half of a bridge by its two inputs: both High is a brake, both Low lets go. */
const half = (one: boolean, two: boolean, second: number): Level => (one && two ? false : one || two ? one === !second : null);
const bitsOf = (v: number, n: number): boolean[] => Array.from({ length: n }, (_, k) => !!((v >> k) & 1)), numberOf = (b: boolean[]): number => b.reduce((s, x, k) => s + (x ? 2 ** k : 0), 0);
/** A converter that is asked and answers one bit at a time. It remembers how many clocks there were since the start bit, with that; the four bits after it; and the number, which it gives after a Low, the highest bit first, and then once more from the lowest on. */
const converter = (channels: number, bits: number): Logic => ({
  inputs: ["CLK", "DIN", "CS"], outputs: ["DOUT"], idle: {}, bits: 9 + bits, reads: { pins: numbers(channels, "CH"), bits, against: "VREF" },
  next: (held, at, rose, fell, share) => {
    if (at("CS")) return held.map(() => false);
    const n = numberOf(held.slice(0, 5)), asked = held.slice(5, 9), now = rose("CLK") ? (n ? Math.min(31, n + 1) : Number(at("DIN"))) : n;
    if (rose("CLK") && now > 1 && now < 6) asked[now - 2] = at("DIN");
    if (!fell("CLK") || n !== 6) return [...bitsOf(now, 5), ...asked, ...held.slice(9)];
    // the first of them: alone, or against the one beside it
    const [alone, high, middle, low] = asked as [boolean, boolean, boolean, boolean], one = (4 * Number(high) + 2 * Number(middle) + Number(low)) % channels, v = share(`CH${one}`) - (alone ? 0 : share(`CH${one ^ 1}`));
    return [...bitsOf(now, 5), ...asked, ...bitsOf(Math.max(0, Math.min(2 ** bits - 1, Math.floor(v * 2 ** bits + 1e-3))), bits)];
  },
  out: (held, at) => { const n = numberOf(held.slice(0, 5)) - Number(at("CLK")), number = held.slice(9); return at("CS") || n < 6 ? null : n > 6 && (number[Math.abs(bits + 6 - n)] ?? false); },
});
/** A part that is asked and told over I2C. `silent`: whether it does not answer where it is asked for something. `address` is its own; `size` is of how many bits its memory is, which begins as `fresh`. What it is told goes to `write` byte by byte, the 0th first after its address; what it is asked for comes from `read`, by which byte that is since it was asked. */
type Device = { address: (at: (pin: string) => boolean) => number; silent?: (memory: boolean[]) => boolean; fresh: boolean[]; write: (memory: boolean[], byte: number, k: number) => boolean[]; read: (memory: boolean[], at: (pin: string) => boolean, share: (pin: string) => number, k: number) => [byte: number, memory: boolean[]] };
/** It remembers whether it is not `new` any more, since otherwise its memory is to be set up; whether it pulls SDA; what goes on (0: nothing that is for it, 1: an address, 2: it is told, 3: it is asked); how many clocks of a byte there were; the byte; whether that was not the first; and its memory. */
const HEAD = 1 + 1 + 2 + 4 + 8 + 2;
const onBus = ({ address, silent, fresh, write, read }: Device): Required<Pick<Logic, "bits" | "next">> & { memory: (held: boolean[]) => boolean[]; pulls: (held: boolean[]) => boolean } => ({
  bits: HEAD + fresh.length,
  memory: (held) => (held[0] ? held.slice(HEAD) : fresh), pulls: (held) => held[1]!,
  next: (held, at, rose, fell, share) => {
    let pull = held[1]!, now = numberOf(held.slice(2, 4)), n = numberOf(held.slice(4, 8)), byte = numberOf(held.slice(8, 16)), k = numberOf(held.slice(16, 18)), memory = held[0] ? held.slice(HEAD) : fresh;
    const give = () => { [byte, memory] = read(memory, at, share, k); k = Math.min(3, k + 1); pull = byte < 128; };
    if (fell("SDA") && at("SCL") && !rose("SCL")) { now = 1; n = 0; pull = false; } // SDA goes down while SCL is High: it starts
    else if (rose("SDA") && at("SCL") && !rose("SCL")) { now = 0; pull = false; } // and up: it stops
    else if (now && rose("SCL")) {
      if (n < 8 && now < 3) byte = ((byte << 1) & 255) | Number(at("SDA"));
      if (n === 8 && now === 3 && at("SDA")) now = 0; // no answer: that was the last it was asked for
      n++;
    } else if (now && fell("SCL")) {
      if (n === 8) {
        if (now === 1 && (byte >> 1 !== address(at) || (byte & 1 && silent?.(memory)))) now = 0;
        if (now === 2) { memory = write(memory, byte, k); k = Math.min(3, k + 1); }
        pull = now === 1 || now === 2;
      } else if (n === 9) {
        n = 0; pull = false;
        if (now === 1) { now = byte & 1 ? 3 : 2; k = 0; }
        if (now === 3) give();
      } else if (now === 3 && n) pull = !((byte >> (7 - n)) & 1);
    }
    return [true, pull, ...bitsOf(now, 2), ...bitsOf(n, 4), ...bitsOf(byte, 8), ...bitsOf(k, 2), ...memory];
  },
});
/** Sixteen pins that are set and read over I2C. Its memory: which register comes next, and the registers from IODIRA to OLATB. Those for interrupts are kept but do nothing. */
const expander = (): Logic => {
  const REGISTERS = 0x16, pins = ["A", "B"].flatMap((x) => numbers(8, `GP${x}`)), of = (memory: boolean[], register: number) => memory.slice(8 + 8 * register, 16 + 8 * register), next = (memory: boolean[], to: number) => [...bitsOf(to % REGISTERS, 8), ...memory.slice(8)];
  const bus = onBus({
    address: (at) => 0x20 + Number(at("A0")) + 2 * Number(at("A1")) + 4 * Number(at("A2")),
    fresh: [...bitsOf(0, 8), ...bitsOf(0xffff, 16), ...bitsOf(0, 8 * (REGISTERS - 2))],
    write: (memory, byte, k) => {
      if (!k) return next(memory, byte);
      const to = numberOf(memory.slice(0, 8)), own = to === 0x12 || to === 0x13 ? to + 2 : to, all = next(memory, to + 1); // what is written to GPIO goes to OLAT
      return [...all.slice(0, 8 + 8 * own), ...bitsOf(byte, 8), ...all.slice(16 + 8 * own)];
    },
    read: (memory, at) => {
      const from = numberOf(memory.slice(0, 8)), side = from & 1, out = of(memory, side), turned = of(memory, 2 + side), kept = of(memory, 0x14 + side);
      return [from >> 1 === 9 ? numberOf(out.map((input, k) => (input ? at(pins[8 * side + k]!) !== turned[k] : kept[k]!))) : numberOf(of(memory, from)), next(memory, from + 1)];
    },
  });
  return {
    inputs: ["SCL", "A0", "A1", "A2", "RESET"], outputs: ["SDA", ...pins], both: ["SDA"], idle: { A0: false, A1: false, A2: false, RESET: true, ...Object.fromEntries(pins.map((n) => [n, false])) }, bits: bus.bits,
    ports: { pins, ohms: 100e3, ups: (held, k) => bus.memory(held)[8 + 8 * 0x0c + k]! },
    next: (held, at, rose, fell, share) => (at("RESET") ? bus.next(held, at, rose, fell, share) : held.map(() => false)),
    out: (held, _, k) => (k === 0 ? bus.pulls(held) : bus.memory(held)[8 + k - 1] ? null : bus.memory(held)[8 + 8 * 0x14 + k - 1]!),
  };
};
/** A number of so many bits, with one below zero as the complement of two. */
const within = (v: number, bits: number): number => { const most = 2 ** (bits - 1); return Math.max(-most, Math.min(most - 1, v)) & (2 ** bits - 1); };
/** What tells how warm it is over I2C. Its memory: which register comes next, and the registers from 0x00 to 0x0B. The first two are worked out as they are read, and so is that of its limits. */
const thermometer = (): Logic => {
  const FRESH = [0, 0, 0, 0, 0x20, 0, 0x05, 0, 0x49, 0x80, 0x05, 0xcb], fresh = [0, ...FRESH].flatMap((v) => bitsOf(v, 8));
  const bus = onBus({
    address: (at) => 0x48 + Number(at("A0")) + 2 * Number(at("A1")),
    fresh,
    write: (memory, byte, k) => {
      const to = numberOf(memory.slice(0, 8));
      if (!k) return byte === 0x2f ? fresh : [...bitsOf(byte, 8), ...memory.slice(8)];
      return [...bitsOf((to + 1) & 255, 8), ...memory.slice(8).map((b, j) => (to > 2 && to < 0x0b && j >> 3 === to ? !!((byte >> (j & 7)) & 1) : b))];
    },
    read: (memory, _, share) => {
      const from = numberOf(memory.slice(0, 8)), of = (k: number) => (k < FRESH.length ? numberOf(memory.slice(8 + 8 * k, 16 + 8 * k)) : 0), limit = (k: number) => (((of(k) << 8) | of(k + 1)) << 16 >> 16) / 128;
      const warm = share("°C"), over = [warm < limit(6), warm > limit(4), warm > limit(8)], all = of(3) & 0x80 ? within(Math.round(warm * 128), 16) : (within(Math.round(warm * 16), 13) << 3) | numberOf(over);
      return [from === 0 ? all >> 8 : from === 1 ? all & 255 : from === 2 ? numberOf(over) << 4 : of(from), [...bitsOf((from + 1) & 255, 8), ...memory.slice(8)]];
    },
  });
  return { inputs: ["SCL", "A0", "A1"], outputs: ["SDA"], both: ["SDA"], idle: { A0: false, A1: false }, bits: bus.bits, warm: true, next: bus.next, out: bus.pulls };
};
/** A converter over I2C. Its memory: how it is set, and the number, which it takes as it is asked. */
const slowConverter = (): Logic => {
  const bus = onBus({
    address: () => 0x68,
    fresh: [...bitsOf(0x10, 8), ...bitsOf(0, 16)],
    write: (memory, byte) => [...bitsOf(byte & 0x7f, 8), ...memory.slice(8)],
    read: (memory, _, share, k) => {
      const set = numberOf(memory.slice(0, 8)), bits = Math.min(16, 12 + 2 * ((set >> 2) & 3));
      if (!k) memory = [...memory.slice(0, 8), ...bitsOf(within(Math.floor((share("VIN+") - share("VIN-")) * 2 ** (set & 3) * 2 ** (bits - 1) + 1e-3), bits) << (32 - bits) >> (32 - bits), 16)];
      const all = numberOf(memory.slice(8));
      return [k === 0 ? all >> 8 : k === 1 ? all & 255 : set, memory];
    },
  });
  return { inputs: ["SCL"], outputs: ["SDA"], both: ["SDA"], idle: {}, bits: bus.bits, reads: { pins: ["VIN+", "VIN-"], bits: 16, against: "", own: 2.048 }, next: bus.next, out: bus.pulls };
};
/** What gives a voltage by a number that it is told over I2C. Its memory: two bits for how it is off, the number, and what has come of the next one. */
const giver = (): Logic => {
  const bus = onBus({
    address: (at) => 0x60 + Number(at("A0")),
    fresh: [...bitsOf(0, 2), ...bitsOf(0x800, 12), ...bitsOf(0, 10)],
    // a first byte that begins with 00 has the upper bits in it, and one with the others follows; after 010 or 011 all of them come in two more
    write: (memory, byte, k) => {
      const now = memory.slice(0, 14), first = numberOf(memory.slice(16, 24)), way = k ? numberOf(memory.slice(14, 16)) : 0, after = (off: boolean[], code: number, way = 0, first = 0) => [...off, ...bitsOf(code, 12), ...bitsOf(way, 2), ...bitsOf(first, 8)], [off, code] = [now.slice(0, 2), numberOf(now.slice(2))];
      if (way === 1) return after(bitsOf(first >> 4, 2), ((first & 15) << 8) | byte);
      if (way === 2) return after(off, code, 3, byte);
      if (way === 3) return after(off, (first << 4) | (byte >> 4));
      return byte >> 6 === 0 ? after(off, code, 1, byte) : byte >> 5 === 2 || byte >> 5 === 3 ? after(bitsOf(byte >> 1, 2), code, 2) : after(off, code);
    },
    read: (memory, _, __, k) => { const code = numberOf(memory.slice(2, 14)); return [k === 0 ? 0xc0 | (numberOf(memory.slice(0, 2)) << 1) : k === 1 ? code >> 4 : (code & 15) << 4, memory]; },
  });
  return { inputs: ["SCL", "A0"], outputs: ["SDA", "VOUT"], both: ["SDA"], idle: { A0: false }, bits: bus.bits, next: bus.next, out: (held, _, k) => k === 1 || bus.pulls(held),
    gives: { pins: ["VOUT"], ohms: 1, settles: 6e-6, code: (held) => { const m = bus.memory(held), off = [undefined, 1e3, 1e5, 5e5][numberOf(m.slice(0, 2))], code = numberOf(m.slice(2, 14)); return { share: off ? 0 : code / 4096, code, ...(off && { off }) }; } } };
};
/** What gives one voltage or two by 16 bits over SPI: which of the two, one that is left out, a factor of two while that is Low, on, and the number. They are taken over as CS goes up, and shown while LDAC is Low. It remembers how many clocks there were, those bits, what it took over, what it shows, and whether it is let work. */
const writer = (outs: string[], bits: number, against: string[] | number, shut = false): Logic => {
  const m = outs.length, all = (held: boolean[]) => [0, 1].map((x) => held.slice(21 + 14 * m * x, 21 + 14 * m * (x + 1)));
  return {
    inputs: ["SCK", "SDI", "CS", "LDAC", ...(shut ? ["SHDN"] : [])], outputs: outs, idle: { LDAC: false, ...(shut && { SHDN: true }) }, bits: 22 + 28 * m,
    next: (held, at, rose, fell) => {
      let n = fell("CS") ? 0 : numberOf(held.slice(0, 5)), told = held.slice(5, 21), [taken, shown] = all(held) as [boolean[], boolean[]];
      if (!at("CS") && rose("SCK") && n < 16) { n++; told = [at("SDI"), ...told.slice(0, 15)]; }
      const which = Number(told[15]);
      if (rose("CS") && n === 16 && which < m) taken = [...taken.slice(0, 14 * which), ...told.slice(0, 14), ...taken.slice(14 * (which + 1))];
      if (!at("LDAC")) shown = taken;
      return [...bitsOf(n, 5), ...told, ...taken, ...shown, !shut || at("SHDN")];
    },
    out: () => true,
    gives: { pins: outs, ohms: 1, settles: 4.5e-6, ...(typeof against === "number" ? { own: against } : { against }), code: (held, k) => { const w = all(held)[1]!.slice(14 * k, 14 * (k + 1)), code = numberOf(w.slice(12 - bits, 12)), on = w[12]! && held.at(-1)!; return { share: on ? (code / 2 ** bits) * (w[13] ? 1 : 2) : 0, code, ...(!on && { off: 5e5 }) }; } },
  };
};
/** Eight pins, each pulled to ground by a bit, or let go of with a weak pull-up inside: then it can be read. Its memory: what it was told, what was there when it was last asked, and whether it was just told. */
const quasi = (first: number): Logic => {
  const pins = numbers(8, "P"), bus = onBus({
    address: (at) => first + Number(at("A0")) + 2 * Number(at("A1")) + 4 * Number(at("A2")),
    fresh: [...bitsOf(0xffff, 16), false],
    write: (memory, byte) => [...bitsOf(byte, 8), ...memory.slice(8, 16), true],
    read: (_, at) => { const now = pins.map(at); return [numberOf(now), [..._.slice(0, 8), ...now, false]]; },
  });
  return {
    inputs: ["SCL", "A0", "A1", "A2"], outputs: ["SDA", "INT", ...pins], both: ["SDA"], drains: ["INT"], idle: { A0: false, A1: false, A2: false, ...Object.fromEntries(pins.map((n) => [n, true])) }, bits: bus.bits,
    ports: { pins, ohms: 33e3, ups: (held, k) => bus.memory(held)[k]! },
    next: (held, at, rose, fell, share) => {
      const all = bus.next(held, at, rose, fell, share), before = bus.memory(held), m = bus.memory(all);
      return m[16] ? [...all.slice(0, HEAD), ...m.slice(0, 8), ...pins.map((p, k) => !before[k] || at(p)), false] : all;
    },
    out: (held, at, k) => { const m = bus.memory(held); return k === 0 ? bus.pulls(held) : k === 1 ? pins.some((p, j) => m[j]! && at(p) !== m[8 + j]) : m[k - 2] ? null : false; },
  };
};
/** Sixteen outputs that go High and Low on their own, by two numbers for each up to 4095. Its memory: which register comes next, those from MODE1 to LED15_OFF_H, how the clock is divided; the registers of the outputs as they were at the last stop, since when they count; and what they make of its pins now. */
const dimmer = (): Logic => {
  const pins = numbers(16, "LED"), FRESH = [0x11, 0x04, 0xe2, 0xe4, 0xe8, 0xe0, ...pins.flatMap(() => [0, 0, 0, 0x10]), 30], N = FRESH.length, HZ = 25e6;
  const slot = (register: number): number[] => (register === 0xfe ? [N - 1] : register >= 0xfa && register < 0xfe ? pins.map((_, k) => 6 + 4 * k + register - 0xfa) : register < N - 1 ? [register] : []);
  const bus = onBus({
    address: (at) => 0x40 + numberOf(numbers(6, "A").map(at)),
    fresh: [0, ...FRESH].flatMap((v) => bitsOf(v, 8)),
    write: (memory, byte, k) => {
      if (!k) return [...bitsOf(byte, 8), ...memory.slice(8)];
      const all = [...memory], to = numberOf(memory.slice(0, 8)), asleep = memory[8 + 4]!, on = memory[8 + 5]!;
      if (to !== 0xfe || asleep) for (const s of slot(to)) all.splice(8 + 8 * s, 8, ...bitsOf(to === 0xfe ? Math.max(3, byte) : to ? byte : byte & 0x7f, 8));
      return on ? [...bitsOf((to + 1) & 255, 8), ...all.slice(8)] : all;
    },
    read: (memory) => { const from = numberOf(memory.slice(0, 8)), s = slot(from)[0]; return [s === undefined ? 0 : numberOf(memory.slice(8 + 8 * s, 16 + 8 * s)), memory[8 + 5] ? [...bitsOf((from + 1) & 255, 8), ...memory.slice(8)] : memory]; },
  });
  const LEDS = bus.bits, NOW = LEDS + 16 * 32, of = (held: boolean[], register: number) => numberOf(bus.memory(held).slice(8 + 8 * register, 16 + 8 * register));
  /** One step of its counter; and from when to when a pin is High, or whether it always is. */
  const step = (held: boolean[]) => (of(held, N - 1) + 1) / HZ, turns = (held: boolean[], k: number): boolean | [number, number] => { const own = held.slice(LEDS + 32 * k, LEDS + 32 * (k + 1)), [on, off] = [numberOf(own.slice(0, 12)), numberOf(own.slice(16, 28))]; return !own[28] && (own[12] || (on === off ? false : [on, off])); };
  const asleep = (held: boolean[]) => bus.memory(held)[8 + 4]!;
  return {
    inputs: ["SCL", "OE", ...numbers(6, "A")], outputs: ["SDA", ...pins], both: ["SDA"], idle: { OE: false, ...Object.fromEntries(numbers(6, "A").map((n) => [n, false])) }, bits: NOW + 16, clocked: true,
    next: (held, at, rose, fell, share) => {
      const all = bus.next(held.slice(0, LEDS), at, rose, fell, share), m = bus.memory(all), stopped = !held[0] || (rose("SDA") && at("SCL") && !rose("SCL"));
      const own = [...all, ...(stopped ? m.slice(8 + 48, 8 + 48 + 512) : held.slice(LEDS, NOW))], count = Math.floor(share("now") / step(own) + 1e-3) % 4096;
      return [...own, ...pins.map((_, k) => { const t = turns(own, k); return !asleep(own) && (typeof t === "boolean" ? t : t[0] < t[1] ? count >= t[0] && count < t[1] : count >= t[0] || count < t[1]); })];
    },
    out: (held, at, k) => { if (k === 0) return bus.pulls(held); const m = bus.memory(held), high = !at("OE") && held[NOW + k - 1]! !== m[16 + 4]!; return !high ? false : m[16 + 2] ? true : null; },
    wakes: (held, _, now) => {
      if (!held[0] || asleep(held)) return null;
      const one = step(held), all = pins.flatMap((_, k) => { const t = turns(held, k); return typeof t === "boolean" ? [] : t; }), round = 4096 * one;
      return all.length ? Math.min(...all.map((c) => { const t = Math.floor(now / round) * round + c * one; return t > now + one / 100 ? t : t + round; })) : null;
    },
  };
};
/** What holds a reset until its supply has been over a voltage for a while. It remembers whether it has let go. */
const holds = (volts: number, high: boolean): Logic => ({
  inputs: ["VDD"], outputs: ["RESET"], idle: {}, levels: [volts, volts + 0.05], bits: 1, follows: "VDD", resets: { volts, after: RESET, high },
  next: (held, at, _, __, share) => [at("VDD") && (held[0]! || share("since") >= RESET * (1 - 1e-9))],
  out: (held) => held[0] !== high,
  wakes: (held, at, _, turned) => (at("VDD") && !held[0] ? turned + RESET : null),
});
/** A memory that is written and read over I2C: its first bytes. Its memory there: which one comes next, whether some were written since it was asked, and what is in them; behind that, until when it is busy, in microseconds. `wide`: where to write takes two bytes, not one. */
const store = (page: number, wide = true): Logic => {
  const SIZE = 128, BUSY = 5e-3, MARK = 16;
  const bus = onBus({
    address: (at) => (at("BUSY") ? -1 : 0x50 + Number(at("A0")) + 2 * Number(at("A1")) + 4 * Number(at("A2"))),
    fresh: Array<boolean>(MARK + 1 + 8 * SIZE).fill(true),
    write: (memory, byte, k) => {
      const to = numberOf(memory.slice(0, MARK)), all = [...memory];
      if (k < (wide ? 2 : 1)) { all.splice(0, MARK, ...bitsOf(!wide ? byte : k ? (to & 0xff00) | byte : (to & 255) | (byte << 8), MARK)); return [...all.slice(0, MARK), false, ...all.slice(MARK + 1)]; }
      if (to < SIZE) all.splice(MARK + 1 + 8 * to, 8, ...bitsOf(byte, 8));
      return [...bitsOf(to - (to % page) + ((to + 1) % page), MARK), true, ...all.slice(MARK + 1)];
    },
    read: (memory) => { const from = numberOf(memory.slice(0, MARK)); return [from < SIZE ? numberOf(memory.slice(MARK + 1 + 8 * from, MARK + 9 + 8 * from)) : 255, [...bitsOf((from + 1) & (wide ? 0xffff : 255), MARK), ...memory.slice(MARK)]]; },
  });
  return {
    inputs: ["SCL", "A0", "A1", "A2", "WP"], outputs: ["SDA"], both: ["SDA"], idle: { A0: false, A1: false, A2: false, WP: false }, bits: bus.bits + 32, keeps: { bytes: SIZE, busy: BUSY },
    next: (held, at, rose, fell, share) => {
      const now = share("now") * 1e6, until = numberOf(held.slice(bus.bits)), own = held.slice(0, bus.bits), all = bus.next(own, (pin) => (pin === "BUSY" ? now < until : at(pin)), rose, fell, share), m = bus.memory(all);
      // with WP High it answers as ever, but keeps what it has
      const kept = at("WP") ? [...m.slice(0, MARK), false, ...bus.memory(own).slice(MARK + 1)] : m, done = rose("SDA") && at("SCL") && !rose("SCL") && kept[MARK]! && !!own[0];
      return [...all.slice(0, HEAD), ...kept.slice(0, MARK), kept[MARK]! && !done, ...kept.slice(MARK + 1), ...(done ? bitsOf(Math.round(now + BUSY * 1e6), 32) : held.slice(bus.bits))];
    },
    out: (held) => bus.pulls(held.slice(0, bus.bits)),
  };
};
const RESET = 0.35, TRIPS: Record<string, number> = { 270: 2.625, 300: 2.925, 315: 3.075, 450: 4.375, 460: 4.475, 475: 4.625, 485: 4.725 };
/** What tells how warm and how damp it is. It is told to measure, and does not answer until it has; and once it has been asked for what it found, that is gone. Its memory: the first byte of what it is told, whether that was a command to measure and how finely, whether there is something to ask for, which byte of that comes next, and the two numbers. */
const hygrometer = (): Logic => {
  const TIMES: [number, number, number] = [15e-3, 6e-3, 4e-3], HOW = [0x00, 0x0b, 0x16], MARK = 8, THERE = 11, NTH = 12, FOUND = 15;
  const bus = onBus({
    address: (at) => (at("BUSY") ? -1 : 0x44 + Number(at("ADDR"))), silent: (memory) => !memory[THERE],
    fresh: Array<boolean>(FOUND + 32).fill(false),
    write: (memory, byte, k) => { const how = k === 1 && numberOf(memory.slice(0, 8)) === 0x24 ? HOW.indexOf(byte) + 1 : 0; return [...(k ? memory.slice(0, 8) : bitsOf(byte, 8)), ...bitsOf(how, 2), false, !how && memory[THERE]!, ...memory.slice(NTH)]; },
    read: (memory, _, __, k) => {
      const nth = k ? numberOf(memory.slice(NTH, FOUND)) : 0, two = (j: number) => { const v = numberOf(memory.slice(FOUND + 16 * j, FOUND + 16 * (j + 1))); return [v >> 8, v & 255]; }, all = [0, 1].flatMap((j) => [...two(j), checkOf(two(j))]);
      return [all[nth] ?? 255, [...memory.slice(0, THERE), false, ...bitsOf(Math.min(6, nth + 1), 3), ...memory.slice(FOUND)]];
    },
  });
  return {
    inputs: ["SCL", "ADDR"], outputs: ["SDA"], both: ["SDA"], idle: { ADDR: false }, bits: bus.bits + 32, warm: true, damp: true, measures: TIMES,
    next: (held, at, rose, fell, share) => {
      const now = share("now") * 1e6, until = numberOf(held.slice(bus.bits)), all = bus.next(held.slice(0, bus.bits), (pin) => (pin === "BUSY" ? now < until : at(pin)), rose, fell, share), m = bus.memory(all), how = numberOf(m.slice(MARK, MARK + 2)), raw = (v: number) => bitsOf(Math.max(0, Math.min(65535, Math.round(v * 65535))), 16);
      if (!how) return [...all, ...held.slice(bus.bits)];
      return [...all.slice(0, HEAD), ...m.slice(0, MARK), false, false, false, true, ...m.slice(NTH, FOUND), ...raw((share("°C") + 45) / 175), ...raw(share("%RH") / 100), ...bitsOf(Math.round(now + TIMES[how - 1]! * 1e6), 32)];
    },
    out: (held) => bus.pulls(held.slice(0, bus.bits)),
  };
};
/** The sum that some sensors send after what they say. */
const checkOf = (bytes: number[]): number => bytes.reduce((c, b) => { c ^= b; for (let j = 0; j < 8; j++) c = c & 0x80 ? ((c << 1) ^ 0x31) & 255 : (c << 1) & 255; return c; }, 0xff);
/** A thermometer that turns something on or off by itself. Its memory: which register comes next, how it is set, and between which temperatures its output changes. After that: whether it is too warm. */
const watchdog = (fine = false): Logic => {
  // a TMP102 has a second byte that says how it works, kept after the rest, and one more bit of everything
  const HOW = 8, LOW = 16, HIGH = 32, MORE = 48, MASK = fine ? 0xfff0 : 0xff80, FRESH = [...bitsOf(0, 8), ...bitsOf(fine ? 0x60 : 0, 8), ...bitsOf(0x4b00, 16), ...bitsOf(0x5000, 16), ...(fine ? bitsOf(0x80, 8) : [])], signed = (memory: boolean[], from: number) => ((numberOf(memory.slice(from, from + 16)) & MASK) << 16 >> 16) / 256;
  const bus = onBus({
    address: (at) => (fine ? 0x48 + Number(at("ADD0")) : 0x48 + Number(at("A0")) + 2 * Number(at("A1")) + 4 * Number(at("A2"))), fresh: FRESH,
    write: (memory, byte, k) => {
      if (!k) return [...bitsOf(byte & 3, 8), ...memory.slice(8)];
      const to = numberOf(memory.slice(0, 8)), m = [...memory], put = (from: number) => { for (let j = 0; j < 8; j++) m[from + j] = !!((byte >> j) & 1); };
      if (to === 1 && k === 1) put(HOW); else if (to === 1 && k === 2 && fine) put(MORE); else if (to > 1 && k < 3) put((to === 2 ? LOW : HIGH) + (k === 1 ? 8 : 0));
      return m;
    },
    read: (memory, at, share, k) => {
      const from = numberOf(memory.slice(0, 8)), all = from === 0 ? (fine ? within(Math.floor(share("°C") * 16 + 1e-6), 12) << 4 : within(Math.floor(share("°C") * 8 + 1e-6), 11) << 5) : numberOf(memory.slice(from === 2 ? LOW : HIGH, (from === 2 ? LOW : HIGH) + 16)) & MASK;
      return [from === 1 ? (fine && k % 2 ? (numberOf(memory.slice(MORE)) & 0xd0) | (at("AL") !== memory[HOW + 2]! ? 0 : 0x20) : numberOf(memory.slice(HOW, LOW))) : k % 2 ? all & 255 : all >> 8, memory];
    },
  });
  return {
    inputs: ["SCL", ...(fine ? ["ADD0"] : numbers(3, "A"))], outputs: ["SDA", fine ? "ALERT" : "OS"], both: ["SDA"], drains: [fine ? "ALERT" : "OS"], idle: { A0: false, A1: false, A2: false, ADD0: false }, bits: bus.bits + 1, warm: true,
    next: (held, at, rose, fell, share) => { const all = bus.next(held.slice(0, bus.bits), (n) => (n === "AL" ? held[bus.bits]! : at(n)), rose, fell, share), m = bus.memory(all), warm = share("°C"); return [...all, warm > signed(m, HIGH) || (fine && warm === signed(m, HIGH)) || (held[bus.bits]! && warm >= signed(m, LOW))]; },
    out: (held, _, k) => (k ? held[bus.bits]! !== bus.memory(held.slice(0, bus.bits))[HOW + 2] : bus.pulls(held.slice(0, bus.bits))),
  };
};
/** What tells how damp and how warm it is, once it has been told to measure. Its memory: the first byte of what it is told, whether it is to begin, which byte comes next, and the two numbers. After that: until when it measures, in µs. */
const damper = (): Logic => {
  const TAKES = 80e-3, GO = 8, NTH = 9, FOUND = 12;
  const bus = onBus({
    address: () => 0x38, fresh: Array<boolean>(FOUND + 40).fill(false),
    write: (memory, byte, k) => [...(k ? memory.slice(0, 8) : bitsOf(byte, 8)), k === 2 && numberOf(memory.slice(0, 8)) === 0xac, ...memory.slice(NTH)],
    read: (memory, at, __, k) => {
      const nth = k ? numberOf(memory.slice(NTH, FOUND)) : 0, damp = numberOf(memory.slice(FOUND, FOUND + 20)), warm = numberOf(memory.slice(FOUND + 20)), all = [at("BUSY") ? 0x88 : 0x08, damp >> 12, (damp >> 4) & 255, ((damp & 15) << 4) | (warm >> 16), (warm >> 8) & 255, warm & 255];
      return [nth === 6 ? checkOf(all) : all[nth] ?? 255, [...memory.slice(0, NTH), ...bitsOf(Math.min(7, nth + 1), 3), ...memory.slice(FOUND)]];
    },
  });
  return {
    inputs: ["SCL"], outputs: ["SDA"], both: ["SDA"], idle: {}, bits: bus.bits + 32, warm: true, damp: true, takes: [TAKES, TAKES],
    next: (held, at, rose, fell, share) => {
      const now = Math.round(share("now") * 1e6), until = numberOf(held.slice(bus.bits)), all = bus.next(held.slice(0, bus.bits), (pin) => (pin === "BUSY" ? now < until : at(pin)), rose, fell, share), m = bus.memory(all), raw = (v: number) => bitsOf(Math.max(0, Math.min(2 ** 20 - 1, Math.round(v * 2 ** 20))), 20);
      return m[GO] ? [...all.slice(0, HEAD), ...m.slice(0, GO), false, ...m.slice(NTH, FOUND), ...raw(share("%RH") / 100), ...raw((share("°C") + 50) / 200), ...bitsOf(now + TAKES * 1e6, 32)] : [...all, ...held.slice(bus.bits)];
    },
    out: (held) => bus.pulls(held.slice(0, bus.bits)),
  };
};
/** A converter of four voltages over I2C. Its memory: which register comes next, how it is set, whether it is to begin, the last number and the one before. After that: until when it measures, in µs. */
const quadConverter = (fine = true): Logic => {
  const HOW = 2, GO = 18, NEW = 19, OLD = 35, RATES = fine ? [8, 16, 32, 64, 128, 250, 475, 860] : [128, 250, 490, 920, 1600, 2400, 3300, 3300], STEP = fine ? 1 : 16, SPANS = [6.144, 4.096, 2.048, 1.024, 0.512, 0.256, 0.256, 0.256], PAIRS = [[0, 1], [0, 3], [1, 3], [2, 3]] as const;
  const found = (m: boolean[], share: (name: string) => number) => { const how = numberOf(m.slice(HOW, GO)), way = (how >> 12) & 7, [a, b] = way > 3 ? [way - 4, null] : PAIRS[way]!; return bitsOf(within(Math.round(((share(`AIN${a}`) - (b === null ? 0 : share(`AIN${b}`))) / SPANS[(how >> 9) & 7]!) * (32768 / STEP)), fine ? 16 : 12) * STEP, 16); };
  const bus = onBus({
    address: (at) => 0x48 + Number(at("ADDR")), fresh: [...bitsOf(0, 2), ...bitsOf(0x8583, 16), ...bitsOf(0, 33)],
    write: (memory, byte, k) => (!k ? [...bitsOf(byte & 3, 2), ...memory.slice(2)] : numberOf(memory.slice(0, 2)) !== 1 || k > 2 ? memory : k === 1 ? [...memory.slice(0, HOW + 8), ...bitsOf(byte, 8), ...memory.slice(GO)] : [...memory.slice(0, HOW), ...bitsOf(byte, 8), ...memory.slice(HOW + 8, GO), memory[HOW + 15]!, ...memory.slice(NEW)]),
    read: (memory, at, share, k) => {
      const from = numberOf(memory.slice(0, 2)), on = !memory[HOW + 8]; // it goes on by itself: then it is asked for what there is now
      if (on && !from && !k) memory = [...memory.slice(0, NEW), ...found(memory, share), ...memory.slice(OLD)];
      const all = from === 1 ? (numberOf(memory.slice(HOW, GO)) & 0x7fff) | (at("BUSY") || on ? 0 : 0x8000) : from ? (from === 2 ? 0x8000 : 0x7fff) : numberOf(at("BUSY") && !on ? memory.slice(OLD, OLD + 16) : memory.slice(NEW, OLD));
      return [k % 2 ? all & 255 : all >> 8, memory];
    },
  });
  return {
    inputs: ["SCL", "ADDR"], outputs: ["SDA"], both: ["SDA"], idle: { ADDR: false }, bits: bus.bits + 32, reads: { pins: numbers(4, "AIN"), bits: 16, against: "", own: 1 }, takes: fine ? [1 / 860, 1 / 8] : [1 / 3300, 1 / 128],
    next: (held, at, rose, fell, share) => {
      const now = Math.round(share("now") * 1e6), until = numberOf(held.slice(bus.bits)), busy = now < until, all = bus.next(held.slice(0, bus.bits), (pin) => (pin === "BUSY" ? busy : at(pin)), rose, fell, share), m = bus.memory(all);
      if (!m[GO]) return [...all, ...held.slice(bus.bits)];
      const on = [...all.slice(0, HEAD), ...m.slice(0, GO), false];
      return busy ? [...on, ...m.slice(NEW), ...held.slice(bus.bits)] : [...on, ...found(m, share), ...m.slice(NEW, OLD), ...bitsOf(now + Math.round(1e6 / RATES[(numberOf(m.slice(HOW, GO)) >> 5) & 7]!) + 25, 32)];
    },
    out: (held) => bus.pulls(held.slice(0, bus.bits)),
  };
};
/** What counts the seconds, and tells and is told the time over I2C. Its memory: which register comes next, the registers from 0x00 to 0x12, the time as it was when it was asked for, and whether its seconds were just written. After that: since when it counts, in µs; how many seconds it has counted since; and whether its square wave is High. */
const calendar = (): Logic => {
  const FRESH = [0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0x1c, 0x88, 0, 0, 0], N = FRESH.length, KEPT = 8 + 8 * N, MARK = KEPT + 56, HZ = [1, 1024, 4096, 8192];
  const bcd = (v: number) => (Math.floor(v / 10) << 4) | v % 10, of = (b: number) => (b >> 4) * 10 + (b & 15), register = (memory: boolean[], k: number) => numberOf(memory.slice(8 + 8 * k, 16 + 8 * k));
  const second = (r: number[]): void => { // the registers one second later
    const up = (k: number, to: number, from = 0) => { const v = of(r[k]!) + 1; r[k] = bcd(v >= to ? from : v); return v >= to; };
    if (up(0, 60) && up(1, 60)) {
      const h = r[2]!, twelve = !!(h & 0x40), hour = twelve ? (of(h & 0x1f) % 12) + (h & 0x20 ? 12 : 0) : of(h), next = (hour + 1) % 24;
      r[2] = twelve ? 0x40 | (next >= 12 ? 0x20 : 0) | bcd(next % 12 || 12) : bcd(next);
      if (!next) {
        r[3] = (r[3]! % 7) + 1;
        const month = of(r[5]! & 0x1f), days = [31, of(r[6]!) % 4 ? 28 : 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 31;
        if (up(4, days + 1, 1)) { r[5] = (r[5]! & 0x80) | bcd((month % 12) + 1); if (month === 12 && up(6, 100)) r[5]! ^= 0x80; }
      }
    }
    // an alarm goes by those of its registers whose highest bit is Low; the second has none for the seconds
    const day = (v: number) => (v & 0x40 ? r[3] === (v & 15) : r[4] === (v & 0x3f)), meets = (first: number, k: number) => [...[0, 1, 2].slice(k).map((j) => !!(r[first + j - k]! & 0x80) || r[first + j - k] === r[j]), !!(r[first + 3 - k]! & 0x80) || day(r[first + 3 - k]!)].every(Boolean);
    if (meets(7, 0)) r[15]! |= 1;
    if (r[0] === 0 && meets(11, 1)) r[15]! |= 2;
  };
  const bus = onBus({
    address: () => 0x68,
    fresh: [...[0, ...FRESH].flatMap((v) => bitsOf(v, 8)), ...Array<boolean>(57).fill(false)],
    write: (memory, byte, k) => {
      if (!k) return [...bitsOf(byte % N, 8), ...memory.slice(8)];
      const to = numberOf(memory.slice(0, 8)), all = [...memory], was = register(memory, to);
      if (to < 0x11) all.splice(8 + 8 * to, 8, ...bitsOf(to === 0x0f ? (byte & was & 0x83) | (byte & 8) : to === 0x0e ? byte & 0xdf : byte, 8)); // its flags can only be taken back
      return [...bitsOf((to + 1) % N, 8), ...all.slice(8, MARK), to === 0 || memory[MARK]!];
    },
    read: (memory, _, share, k) => {
      const from = numberOf(memory.slice(0, 8)), m = !k || !from ? [...memory.slice(0, KEPT), ...memory.slice(8, 64), memory[MARK]!] : memory, warm = Math.max(-512, Math.min(511, Math.round(share("°C") * 4))) & 1023;
      return [from < 7 ? numberOf(m.slice(KEPT + 8 * from, KEPT + 8 + 8 * from)) : from === 0x11 ? warm >> 2 : from === 0x12 ? (warm & 3) << 6 : register(m, from), [...bitsOf((from + 1) % N, 8), ...m.slice(8)]];
    },
  });
  const TIME = bus.bits, hz = (control: number) => (control & 4 ? 0 : HZ[(control >> 3) & 3]!);
  return {
    inputs: ["SCL"], outputs: ["SDA", "INT/SQW"], both: ["SDA"], drains: ["INT/SQW"], idle: {}, bits: TIME + 65, warm: true, dated: true,
    next: (held, at, rose, fell, share) => {
      const all = bus.next(held.slice(0, TIME), at, rose, fell, share), m = [...bus.memory(all)], now = Math.round(share("now") * 1e6), anew = m[MARK]!, from = anew ? now : numberOf(held.slice(TIME, TIME + 32)), counted = Math.floor((now - from) / 1e6 + 1e-6);
      m[MARK] = false;
      let done = anew ? 0 : numberOf(held.slice(TIME + 32, TIME + 64));
      if (done < counted) { const r = FRESH.map((_, k) => register(m, k)); for (; done < counted; done++) second(r); m.splice(8, 8 * N, ...r.flatMap((v) => bitsOf(v, 8))); }
      return [...all.slice(0, HEAD), ...m, ...bitsOf(from, 32), ...bitsOf(done, 32), Math.floor(((now - from) / 1e6) * 2 * hz(register(m, 0x0e)) + 0.02) % 2 === 1];
    },
    wakes: (held, _, now) => { const m = bus.memory(held.slice(0, TIME)), from = numberOf(held.slice(TIME, TIME + 32)) / 1e6, twice = 2 * (hz(register(m, 0x0e)) || 0.5); return from + (Math.floor((now - from) * twice + 0.02) + 1) / twice; },
    out: (held, _, k) => { if (!k) return bus.pulls(held.slice(0, TIME)); const m = bus.memory(held.slice(0, TIME)), control = register(m, 0x0e); return control & 4 ? !!(control & register(m, 0x0f) & 3) : !held[TIME + 64]; },
  };
};
/** An LED with three colours that takes the first 24 bits that come to it, and hands on the others. A High that is longer than 0.6 µs is a 1. It remembers how many it has had, and them. */
const lamp = (): Logic => ({
  inputs: ["DIN"], outputs: ["DOUT"], idle: {}, reach: [0.3, 0.7], bits: 5 + 24,
  lamp: { wait: 50e-6, colour: (held) => { if (numberOf(held.slice(0, 5)) < 24) return null; const v = numberOf(held.slice(5)); return ((v >> 8) & 255) << 16 | (v >> 16) << 8 | (v & 255); } }, // green comes first
  next: (held, _, rose, fell, share) => {
    const n = numberOf(held.slice(0, 5));
    if (rose("DIN") && share("since") >= 50e-6) return held.map(() => false);
    return fell("DIN") && n < 24 ? [...bitsOf(n + 1, 5), share("since") > 0.6e-6, ...held.slice(5, 28)] : held;
  },
  out: (held, at) => numberOf(held.slice(0, 5)) === 24 && at("DIN"),
});
/** Several of the same in one part, their pins with a number before them; `also` are for all of them. */
const several = (n: number, ins: string[], outs: string[], idle: Record<string, boolean>, of: (at: (pin: string) => boolean, k: number) => Level, also: string[] = []): Logic => ({
  inputs: [...also, ...Array.from({ length: n }, (_, j) => ins.map((x) => `${j + 1}${x}`)).flat()], outputs: Array.from({ length: n }, (_, j) => outs.map((x) => `${j + 1}${x}`)).flat(), by: (o) => [...also, ...ins.map((x) => `${o[0]}${x}`)],
  idle: { ...Object.fromEntries(Array.from({ length: n }, (_, j) => Object.entries(idle).filter(([x]) => !also.includes(x)).map(([x, v]) => [`${j + 1}${x}`, v] as const)).flat()), ...Object.fromEntries(also.flatMap((x) => (x in idle ? [[x, idle[x]!]] : []))) }, bits: 0,
  out: (_, at, k) => { const j = Math.floor(k / outs.length); return of((x) => at(also.includes(x) ? x : `${j + 1}${x}`), k % outs.length); },
});
const gates = (of: (a: boolean, b: boolean) => boolean): Logic => several(4, ["A", "B"], ["Y"], {}, (at) => of(at("A"), at("B")));
/** Eight lines that go on together while nothing has them let go. */
const eight = (turn: boolean): Logic => ({ inputs: ["OE1", "OE2", ...numbers(9, "A").slice(1)], outputs: numbers(9, "Y").slice(1), by: (o) => ["OE1", "OE2", `A${o[1]}`], idle: { OE1: false, OE2: false }, bits: 0, out: (_, at, k) => (at("OE1") || at("OE2") ? null : at(`A${k + 1}`) !== turn) });
/** Eight bits that are held: while a pin is Low, or from when it goes up. */
const holder = (pin: string, edge: boolean): Logic => ({ inputs: ["OE", pin, ...numbers(9, "D").slice(1)], outputs: numbers(9, "Q").slice(1), idle: { OE: false, ...Object.fromEntries(numbers(9, "D").slice(1).map((n) => [n, false])) }, bits: 8, next: (held, at, rose) => ((edge ? rose(pin) : at(pin)) ? held.map((_, k) => at(`D${k + 1}`)) : held), out: (held, at, k) => (at("OE") ? null : held[k]!) });
/** Counts to 15, or to 9, as its clock goes up, or takes over what is at A to D; it is set to 0 at once, or with the clock. */
const counter = (atOnce: boolean, most = 15): Logic => ({
  inputs: ["CLK", "CLR", "LOAD", "ENP", "ENT", ...letters(4)], outputs: [...letters(4, "Q"), "RCO"], idle: { CLR: true, LOAD: true, ENP: true, ENT: true, ...Object.fromEntries(letters(4).map((n) => [n, false])) }, bits: 4,
  next: (held, at, rose) => (!at("CLR") && (atOnce || rose("CLK")) ? held.map(() => false) : !rose("CLK") ? held : !at("LOAD") ? letters(4).map(at) : at("ENP") && at("ENT") ? bitsOf(numberOf(held) === most ? 0 : (numberOf(held) + 1) & 15, 4) : held),
  out: (held, at, k) => (k < 4 ? held[k]! : at("ENT") && numberOf(held) === most),
});
const lows = (pins: string[]): Record<string, boolean> => Object.fromEntries(pins.map((n) => [n, false]));
/** Two times four lines that go on together while nothing has them let go. */
const fours = (turn: boolean): Logic => ({ ...several(2, ["OE", ...numbers(5, "A").slice(1)], numbers(5, "Y").slice(1), { OE: false }, (at, k) => (at("OE") ? null : at(`A${k + 1}`) !== turn)), by: (o) => [`${o[0]}OE`, `${o[0]}A${o[2]}`] });
/** Flip-flops that take over what is at their inputs as one clock goes up, and are all set to 0 at once. `both`: with the other way round of each too. */
const flips = (ins: string[], outs: string[], both = false): Logic => ({ inputs: ["CLK", "CLR", ...ins], outputs: both ? outs.flatMap((n) => [n, `${n}'`]) : outs, idle: { CLR: true, ...lows(ins) }, bits: ins.length, next: (held, at, rose) => (!at("CLR") ? held.map(() => false) : rose("CLK") ? ins.map(at) : held), out: (held, _, k) => (both ? held[k >> 1]! !== !!(k & 1) : held[k]!) });
/** So many gates that ask the same of all their inputs. */
const wider = (n: number, ins: number, of: (all: boolean[]) => boolean): Logic => several(n, letters(ins), ["Y"], {}, (at) => of(letters(ins).map(at)));
/** Those of `several` or the like, such that they only pull to ground: with a true. */
const pulling = (logic: Logic): Logic => ({ ...logic, drains: logic.outputs });
/** One gate alone, its pins without a number. */
const alone = (ins: string[], of: (at: (pin: string) => boolean) => Level, idle: Record<string, boolean> = {}): Logic => ({ inputs: ins, outputs: ["Y"], idle, bits: 0, out: (_, at) => of(at) });
/** Flip-flops that a clock sets, takes back or turns over, by J and K, as it goes down. */
const turners = (pre: boolean): Logic => ({
  inputs: ["1", "2"].flatMap((x) => ["J", "K", "CLK", ...(pre ? ["PRE"] : []), "CLR"].map((n) => x + n)), outputs: ["1Q", "1Q'", "2Q", "2Q'"], by: (o) => ["J", "K", "CLK"].map((n) => o[0]! + n), idle: { "1CLR": true, "2CLR": true, ...(pre && { "1PRE": true, "2PRE": true }) }, bits: 2,
  next: (held, at, _, fell) => ["1", "2"].map((x, j) => (!at(`${x}CLR`) ? false : pre && !at(`${x}PRE`) ? true : fell(`${x}CLK`) ? (held[j]! ? !at(`${x}K`) : at(`${x}J`)) : held[j]!)), out: (held, _, k) => held[k >> 1]! !== !!(k & 1),
});
/** Two that give one pulse each time they are asked: its capacitor is emptied down to the first share of the supply, and the pulse goes on until a resistor has filled it up to the second. Asked again in between, it begins anew. */
const pulses = (low: number, high: number, asked: (at: (pin: string) => boolean, rose: (pin: string) => boolean, fell: (pin: string) => boolean) => boolean): Logic => ({
  inputs: ["1", "2"].flatMap((x) => ["A", "B", "CLR"].map((n) => x + n)), outputs: ["1", "2"].flatMap((x) => ["Q", "Q'", "RCEXT"].map((n) => x + n)), both: ["1RCEXT", "2RCEXT"], by: (o) => [`${o[0]}RCEXT`], pulls: 30, shares: true,
  idle: { "1A": false, "2A": false, "1B": true, "2B": true, "1CLR": true, "2CLR": true }, bits: 4,
  sees: Object.fromEntries(["1", "2"].flatMap((x) => [[`${x}LEFT`, [`${x}RCEXT`, low, low + 0.01]], [`${x}FULL`, [`${x}RCEXT`, high - 0.01, high]]])),
  next: (held, at, rose, fell) => ["1", "2"].flatMap((x, j) => { // whether it is on, and whether its capacitor is being emptied
    const of = (f: (pin: string) => boolean) => (n: string) => f(x + n), [on, empties] = [held[2 * j]!, held[2 * j + 1]!];
    return !at(`${x}CLR`) ? [false, false] : asked(of(at), of(rose), of(fell)) ? [true, true] : !on ? [false, false] : empties ? [true, at(`${x}LEFT`)] : [!at(`${x}FULL`), false];
  }),
  out: (held, _, k) => { const j = k < 3 ? 0 : 2, of = k % 3; return of === 2 ? held[j]! && held[j + 1]! : held[j]! !== (of === 1); },
});
/** Counts up to 9 or to 15 and down again, by one clock and a pin that says which way. */
const elevator = (many: 10 | 16): Logic => ({
  inputs: ["CLK", "D/U", "CTEN", "LOAD", ...letters(4)], outputs: [...letters(4, "Q"), "MAX/MIN", "RCO"], idle: { "D/U": false, CTEN: false, LOAD: true, ...Object.fromEntries(letters(4).map((n) => [n, false])) }, bits: 4,
  next: (held, at, rose) => (!at("LOAD") ? letters(4).map(at) : rose("CLK") && !at("CTEN") ? bitsOf((numberOf(held) + (at("D/U") ? many - 1 : 1)) % many, 4) : held),
  out: (held, at, k) => { const last = numberOf(held) === (at("D/U") ? 0 : many - 1); return k < 4 ? held[k]! : k === 4 ? last : !(last && !at("CTEN") && !at("CLK")); },
});
const SEGMENTS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7c, 0x07, 0x7f, 0x67]; // as the 4511 has them, with no bar at the top of the 6 nor at the foot of the 9
/** On from when its trigger is under half of what is at CONT until its threshold is over that; RESET comes before both. */
const timer = (t: Timer): Logic => ({
  inputs: ["TRIG", "THRES", "RESET"], outputs: ["OUT", "DISCH"], idle: { RESET: true }, bits: 1, timer: t,
  next: (held, at) => (!at("RESET") ? [false] : !at("TRIG") ? [true] : at("THRES") ? [false] : held),
  out: (held, _, k) => held[0]! === (k === 0),
});
const feed = (input: string, output: string, low: boolean, levels: [number, number], values: Omit<Feed, "from" | "to">, supply = "VIN"): Logic => ({ inputs: [input], outputs: [output], idle: {}, levels, bits: 0, feed: { from: supply, to: output, ...values }, out: (_, at) => (at(input) !== low ? true : null) });
/** What sends and receives over a pair of lines: RS-485. */
const rs485: Logic = {
  inputs: ["RE#", "DE", "DI"], outputs: ["RO", "A", "B"], idle: {}, levels: [0.8, 2], bits: 0, pair: { plus: "A", minus: "B", levels: [-0.01, 0.01], drives: 30, loads: 15e3, rest: 0 },
  out: (_, at, k) => (k === 0 ? (at("RE#") ? null : at("BUS")) : at("DE") ? at("DI") === (k === 1) : null),
};
/** The same for CAN: it drives its lines apart for a Low, and lets go of them for a High. */
const can: Logic = {
  inputs: ["TXD", "STBY"], outputs: ["RXD", "CANH", "CANL"], idle: { TXD: true, STBY: false }, levels: [0.8, 2], bits: 0, pair: { plus: "CANH", minus: "CANL", levels: [0.65, 0.75], drives: 45, loads: 30e3, rest: 0.5 },
  out: (_, at, k) => (k === 0 ? at("STBY") || !at("BUS") : at("TXD") || at("STBY") ? null : k === 1),
};
/** One of so many, by the bits at its inputs, or each by a bit of its own. */
/** A sensor of light: a byte tells it how to measure, and what it found is there when that is done. */
const lightMeter = (): Logic => {
  // what is asked for: on, on and on, finely, roughly; how long it looks; what it found, and what it is to have found
  const HOW = 0, LONG = 8, OLD = 16, NEW = 32, FRESH = [...bitsOf(0, 8), ...bitsOf(69, 8), ...bitsOf(0, 32)];
  const lasts = (m: boolean[]) => ((numberOf(m.slice(HOW, HOW + 2)) === 3 ? 16e-3 : 120e-3) * numberOf(m.slice(LONG, OLD))) / 69;
  const found = (m: boolean[], share: (name: string) => number) => bitsOf(Math.min(65535, Math.round((share("lx") * 1.2 * numberOf(m.slice(LONG, OLD)) * (numberOf(m.slice(HOW, HOW + 2)) === 1 ? 2 : 1)) / 69)), 16);
  const bus = onBus({
    address: (at) => (at("ADDR") ? 0x5c : 0x23), fresh: FRESH,
    write: (memory, byte, k) => {
      if (k) return memory;
      const long = numberOf(memory.slice(LONG, OLD));
      if (byte >> 3 === 8) return [...memory.slice(0, LONG), ...bitsOf(((byte & 7) << 5) | (long & 31), 8), ...memory.slice(OLD)];
      if (byte >> 5 === 3) return [...memory.slice(0, LONG), ...bitsOf((long & 0xe0) | (byte & 31), 8), ...memory.slice(OLD)];
      if (byte === 7) return [...memory.slice(0, OLD), ...bitsOf(0, 32)];
      return [0x10, 0x11, 0x13, 0x20, 0x21, 0x23, 0, 1].includes(byte) ? [...bitsOf(byte, 8), ...memory.slice(8)] : memory;
    },
    read: (memory, _, __, k) => { const all = numberOf(memory.slice(OLD, NEW)); return [k % 2 ? all & 255 : all >> 8, memory]; },
  });
  const isOn = (m: boolean[]) => m[4]! || m[5]!;
  return {
    inputs: ["SCL", "ADDR", "DVI"], outputs: ["SDA"], both: ["SDA"], idle: { ADDR: false, DVI: true }, bits: bus.bits + 32, lit: true, takes: [16e-3, 120e-3],
    next: (held, at, rose, fell, share) => {
      if (!at("DVI")) return held.map(() => false);
      const now = Math.round(share("now") * 1e6), own = held.slice(0, bus.bits), was = bus.memory(own), all = bus.next(own, at, rose, fell, share), m = bus.memory(all), until = numberOf(held.slice(bus.bits)), told = isOn(m) && numberOf(own.slice(2, 4)) === 2 && numberOf(own.slice(4, 8)) === 8 && fell("SCL") && numberOf(own.slice(8, 16)) >> 4 < 3;
      if (told) return [...all.slice(0, HEAD), ...m.slice(0, NEW), ...found(m, share), ...bitsOf(now + Math.round(lasts(m) * 1e6), 32)];
      if (!isOn(m) || !until || now < until) return [...all, ...(isOn(m) ? held.slice(bus.bits) : bitsOf(0, 32))];
      const again = m[4]!; // or only this once
      return [...all.slice(0, HEAD), ...(again ? m.slice(0, 8) : bitsOf(0, 8)), ...m.slice(LONG, OLD), ...was.slice(NEW, NEW + 16), ...found(m, share), ...bitsOf(again ? now + Math.round(lasts(m) * 1e6) : 0, 32)];
    },
    wakes: (held, _, now) => { const until = numberOf(held.slice(bus.bits)) / 1e6; return until ? Math.max(now, until) : null; },
    out: (held) => bus.pulls(held.slice(0, bus.bits)),
  };
};
/** I2C lines that go on to one of several others, or to more of them at once, by what is written to its only register. That counts once the writing has stopped. */
const branching = (many: number): Logic => {
  const bus = onBus({ address: (at) => 0x70 + Number(at("A0")) + 2 * Number(at("A1")) + 4 * Number(at("A2")), fresh: bitsOf(0, 16), write: (memory, byte) => [...bitsOf(byte & ((1 << many) - 1), 8), ...memory.slice(8)], read: (memory) => [numberOf(memory.slice(0, 8)), memory] });
  const data = numbers(many, "SD"), clocks = numbers(many, "SC"), GATE = [[1.8, 1.1], [2.5, 1.5], [3.3, 1.9], [5, 3.6]] as const;
  return {
    inputs: ["SCL", "A0", "A1", "A2", "RESET"], outputs: ["SDA", ...data, ...clocks], both: ["SDA"], idle: { A0: false, A1: false, A2: false, RESET: true }, bits: bus.bits,
    passes: { ohms: 12, from: Object.fromEntries([...data.map((n) => [n, "SDA"]), ...clocks.map((n) => [n, "SCL"])]), most: (supply) => { const k = Math.max(1, GATE.findIndex(([v]) => v >= supply)), [a, b] = [GATE[k - 1]!, GATE[k]!]; return Math.max(0, a[1] + ((supply - a[0]) * (b[1] - a[1])) / (b[0] - a[0])); } },
    next: (held, at, rose, fell, share) => {
      if (!at("RESET")) return held.map(() => false);
      const all = bus.next(held, at, rose, fell, share), stops = held[0] && rose("SDA") && at("SCL") && !rose("SCL"), m = bus.memory(all);
      return stops ? [...all.slice(0, HEAD), ...m.slice(0, 8), ...m.slice(0, 8)] : all;
    },
    out: (held, _, k) => (k ? bus.memory(held)[8 + ((k - 1) % many)]! : bus.pulls(held)),
  };
};
const muxer = (groups: string[], many: number, each = false): Logic => {
  const inputs = letters(each ? groups.length : Math.log2(many)), all = groups.map((x) => ({ common: x, ways: numbers(many, x) }));
  const chosen = (at: (pin: string) => boolean, k: number): number | null => (at("INH") ? null : each ? Number(at(inputs[k]!)) : numberOf(inputs.map(at)));
  return { inputs: [...inputs, "INH"], outputs: all.flatMap((g) => [g.common, ...g.ways]), idle: { INH: false }, bits: 0, mux: { ohms: 80, groups: all, chosen }, ...(each && { by: (o: string) => [inputs[groups.indexOf(o[0]!)]!] }),
    out: (_, at, k) => { const way = (k % (many + 1)) - 1, is = chosen(at, Math.floor(k / (many + 1))); return is === null || (way >= 0 && way !== is) ? null : true; } };
};
/** Switches with two ends, each on while its own C is High. */
const switches = (names: string[], ohms: number): Logic => ({ inputs: names.map((n) => `${n}C`), outputs: names.flatMap((n) => [`${n}A`, `${n}B`]), by: (o) => [`${o.slice(0, -1)}C`], idle: {}, bits: 0, mux: { ohms, groups: names.map((n) => ({ common: `${n}A`, ways: [`${n}B`] })), chosen: (at, k) => (at(`${names[k]}C`) ? 0 : null) }, out: (_, at, k) => at(`${names[k >> 1]}C`) || null });
/** Analog switches for signals such as those of USB: each common pin goes on to one of several, all by the same pins. */
const router = (groups: [string, string[]][], inputs: string[], off: string | null): Logic => {
  const all = groups.map(([common, ways]) => ({ common, ways })), size = all[0]!.ways.length + 1, chosen = (at: (pin: string) => boolean): number | null => (off && at(off) ? null : numberOf(inputs.map(at)));
  return { inputs: [...inputs, ...(off ? [off] : [])], outputs: all.flatMap((g) => [g.common, ...g.ways]), idle: off ? { [off]: false } : {}, levels: [1, 2], bits: 0, mux: { ohms: 5, groups: all, chosen }, out: (_, at, k) => { const way = (k % size) - 1, is = chosen(at); return is === null || (way >= 0 && way !== is) ? null : true; } };
};
/** So much under the lower supply such a switch is off: else what drives a High there would hold down the other side too. */
export const SHY = 0.25;
/** Two or more lines, each joined to one of another supply by a switch that lets through no more than the lower of the two. `lifts`: with pull-ups inside on both sides. */
const shifter = (pairs: [string, string][], [low, high, on]: [string, string, string], ohms: number, lifts?: { high: number; low: number }): Logic => {
  const pins = pairs.flat(), sides = Object.fromEntries([...pairs.flatMap(([a, b]) => [[a, low], [b, high]]), [on, low]]);
  return { inputs: [on], outputs: pins, idle: { [on]: true }, bits: 0, sides, mux: { ohms, most: low, groups: pairs.map(([a, b]) => ({ common: a, ways: [b] })), chosen: (at) => (at(on) ? 0 : null) }, ...(lifts && { lifts: { pins, ohms: lifts } }), out: (_, at) => at(on) || null };
};
/** So many lines that go on from one side to the other, which has a supply of its own, as DIR says. */
const crossing = (as: string[], bs: string[], more: string[]): Logic => {
  const n = as.length, pins = [...as, ...bs];
  return { inputs: ["DIR", ...more], outputs: pins, idle: Object.fromEntries(more.map((x) => [x, false])), bits: 0, ports: { pins, ups: () => false }, sides: Object.fromEntries([...as, "DIR", ...more].map((x) => [x, "VCCA"]).concat(bs.map((x) => [x, "VCCB"]))), out: (_, at, k) => (more.some(at) || at("DIR") !== k >= n ? null : at(pins[(k + n) % (2 * n)]!)) };
};
const pump = (values: Required<Logic>["pump"]): Logic => ({ inputs: [], outputs: ["CAP+", "CAP-", "VOUT"], idle: {}, bits: 0, pump: values, out: (_, at, k) => (k < 2 ? at("OSC") : at("OSC") ? null : true) });
// a switch that turns on slowly: these are its times at 3.3 V, and its resistance at 5 V
const slowly = { ohms: 0.063, most: Infinity, own: [110e-9, 65e-9] as [number, number], wait: 85e-6, rise: 160e-6, back: true };
const charges = (tristate: boolean): Logic => ({
  inputs: [], outputs: ["VBAT", "STAT"], idle: {}, bits: 0, follows: "VDD", ...(!tristate && { drains: ["STAT"] }),
  charge: { from: "VDD", to: "VBAT", set: "PROG", volts: 4.2, per: 1000, least: 2000, ohms: 0.35, slow: [0.1, 0.665, 0.11], full: 0.075, again: 0.965, starts: [3.38, 3.45], lead: [0.05, 0.02] },
  out: (_, at, k) => (!at("UP") ? null : k === 0 ? (at("FULL") ? null : true) : at("FULL") === tristate), // an open-drain one pulls while this is so
});
/** A charger with a pin that turns it on, and two outputs: one pulls while it charges, the other once it is done. */
const TP4056: Logic = {
  inputs: ["CE"], outputs: ["BAT", "CHRG", "STDBY"], idle: {}, levels: [0.8, 0.9], bits: 0, follows: "VCC", drains: ["CHRG", "STDBY"],
  charge: { from: "VCC", to: "BAT", set: "PROG", volts: 4.2, per: 1200, least: 1200, ohms: 0.5, slow: [0.1, 2.9 / 4.2, 0.08], full: 0.1, again: 4.1 / 4.2, starts: [3.6, 3.8], lead: [0.1, 0.03] },
  out: (_, at, k) => (!at("UP") || !at("CE") ? null : k === 0 ? (at("FULL") ? null : true) : at("FULL") === (k === 2)),
};
/** What watches a lithium-ion cell and turns off a MOSFET for what flows out of it (OD) or into it (OC). It remembers which of the three it holds back for, and since when each of the four has been too much, in 0.1 µs. */
const watches = (watch: Watch): Logic => {
  const { over, under, much, short } = watch, TICK = 1e-7, EACH = 31, NEAR = 5e-3, waits = [over[2], under[2], much[1], short[1]];
  const since = (held: boolean[], k: number) => numberOf(held.slice(3 + EACH * k, 3 + EACH * (k + 1)));
  return {
    inputs: [], outputs: ["OD", "OC"], idle: {}, bits: 3 + 4 * EACH, follows: "VCC", watch, sinks: { OC: "CS" },
    sees: { HIGH: ["VCC", over[0] - NEAR, over[0]], STILL: ["VCC", over[1], over[1] + NEAR], ENOUGH: ["VCC", under[0], under[0] + NEAR], GOOD: ["VCC", under[1] - NEAR, under[1]], MUCH: ["CS", much[0] * 0.9, much[0]], SHORT: ["CS", short[0] * 0.95, short[0]] },
    next: (held, at, _, __, share) => {
      const now = share("now"), was = held as [boolean, boolean, boolean], from: number[] = [];
      // whether something has gone on for as long as it may
      const long = (on: boolean): boolean => { const k = from.length, t = on ? since(held, k) || Math.max(1, Math.round(now / TICK)) : 0, due = t > 0 && now >= (t * TICK + waits[k]!) * (1 - 1e-9); from.push(due ? 0 : t); return due; };
      // what was too full may be charged again once something is taken out of it, which shows at CS
      const full = long(!was[0] && at("HIGH")) || (was[0] && at("STILL") && (at("HIGH") || !at("MUCH"))), empty = long(!was[1] && !at("ENOUGH")) || (was[1] && !at("GOOD")), flows = !empty && !was[2];
      const [one, two] = [long(flows && !full && at("MUCH")), long(flows && at("SHORT"))];
      return [full, empty, one || two || (was[2] && at("MUCH")), ...from.flatMap((t) => bitsOf(t, EACH))];
    },
    out: (held, _, k) => (k === 0 ? !held[1] && !held[2] : !held[0]),
    wakes: (held) => { const all = waits.flatMap((wait, k) => { const t = since(held, k); return t ? [t * TICK + wait] : []; }); return all.length ? Math.min(...all) : null; },
  };
};
/** Eight digits of seven segments and a dot, or eight by eight LEDs, told by 16 bits over SPI. It remembers the last 16 bits, what it gives on from them, what each digit has, how that is read, how bright, how many digits there are, and whether it is on or tests all; and which digit it is at, and whether that and its segments are lit. */
const MAX7219 = ((): Logic => {
  const sources = [...letters(7), "DP"].map((x) => `SEG${x}`), sinks = numbers(8, "DIG"), OUT = 16, DIGITS = 17, HOW = DIGITS + 64, BRIGHT = HOW + 8, LAST = BRIGHT + 4, ON = LAST + 3, AT = ON + 2, EACH = 1 / 6400;
  // for A to G from the upper bit on: 0 to 9, a dash, E, H, L, P and nothing
  const FONT = [0x7e, 0x30, 0x6d, 0x79, 0x33, 0x5b, 0x5f, 0x70, 0x7f, 0x7b, 0x01, 0x4f, 0x37, 0x0e, 0x67, 0];
  // of the time for a digit, 1/32 is dark; then its segments are lit for 1/32 to 31/32
  const lit = (m: boolean[]) => (m[ON + 1] ? 32 : 2 * numberOf(m.slice(BRIGHT, LAST)) + 2) / 32, goes = (m: boolean[]) => !!(m[ON] || m[ON + 1]);
  return {
    inputs: ["DIN", "CLK", "LOAD"], outputs: ["DOUT", ...sinks, ...sources], plain: ["DOUT"], idle: {}, levels: [0.8, 3.5], bits: AT + 5, follows: "V+",
    grid: { sources, sinks, set: "ISET", amps: (ohms) => 0.04 * power(11.8e3 / ohms, 0.822), least: 9.53e3, ohms: 25, off: 60, low: 2, high: 150, each: EACH },
    next: (held, at, rose, fell, share) => {
      const m = [...held], put = (from: number, bits: boolean[]) => { m.splice(from, bits.length, ...bits); };
      if (rose("CLK")) put(0, [at("DIN"), ...m.slice(0, 15)]);
      if (fell("CLK")) m[OUT] = m[15]!;
      if (rose("LOAD")) {
        const which = numberOf(m.slice(8, 12)), what = m.slice(0, 8);
        if (which >= 1 && which <= 8) put(DIGITS + 8 * (which - 1), what);
        else if (which === 9) put(HOW, what); else if (which === 10) put(BRIGHT, what.slice(0, 4)); else if (which === 11) put(LAST, what.slice(0, 3)); else if (which === 12) m[ON] = what[0]!; else if (which === 15) m[ON + 1] = what[0]!;
      }
      const now = share("now") / EACH, turn = Math.floor(now + 1e-6), part = now - turn + 1e-6;
      put(AT, [...bitsOf(turn % (m[ON + 1] ? 8 : numberOf(m.slice(LAST, ON)) + 1), 3), part >= 1 / 32, part >= 1 / 32 && part < lit(m)]);
      return m;
    },
    out: (held, _, k) => {
      if (k === 0) return held[OUT]!;
      const digit = numberOf(held.slice(AT, AT + 3));
      if (k <= 8) return !(goes(held) && held[AT + 3] && digit === k - 1);
      if (!goes(held) || !held[AT + 4]) return false;
      const own = held.slice(DIGITS + 8 * digit, DIGITS + 8 * digit + 8);
      return held[ON + 1]! || (k === 16 ? own[7]! : held[HOW + digit] ? !!((FONT[numberOf(own.slice(0, 4))]! >> (15 - k)) & 1) : own[15 - k]!);
    },
    wakes: (held, _, now) => { if (!goes(held)) return null; const turn = Math.floor(now / EACH + 1e-6), part = now / EACH - turn + 1e-6; return (turn + [1 / 32, lit(held), 1].find((x) => x > part + 1e-5)!) * EACH; },
  };
})();
/** What is different between the ICs for stepper motors. `round`: into how many parts a round of its currents is divided; `size`: how many of those a step is; `cycle`: at a time when a current is cut, until when it is driven back, and until when it is off. The pins are those for the first winding and then for the second. */
type Stepper = { round: number; steps: Record<string, boolean>; size: (at: (pin: string) => boolean) => number; lets: string; sleep: string; reset: string; outputs: [string, string, string, string]; senses: [string, string]; refs: [string, string]; levels?: [number, number]; bridge: Omit<Bridge, "below">; share: number; blank: number; off: number; fast: number; beats?: boolean };
/** What turns a stepper motor a step on at each clock, and holds the current of its two windings. It remembers how far it is from where it begins; and for each winding what goes on (0: it is driven, 1: against its current, 2: around through ground, 3: let go, 4: just turned against its current), whether it only goes around while it is off, and until when, in 10 ns. */
const stepper = ({ round, steps, size, lets, sleep, reset, outputs, senses, refs, levels, bridge, share: most, blank, off, fast, beats }: Stepper): Logic => {
  const PLACE = Math.log2(round), PHASE = 3, EACH = PHASE + 1 + 31, TICK = 1e-8;
  const wanted = (at: number, k: number): number => { const v = Math.cos((2 * Math.PI * (at + round / 8 - (k * round) / 4)) / round); return Math.abs(v) < 1e-9 ? 0 : v; }, placed = (held: boolean[]) => numberOf(held.slice(0, PLACE));
  const of = (held: boolean[], k: number) => { const own = held.slice(PLACE + EACH * k, PLACE + EACH * (k + 1)); return { phase: numberOf(own.slice(0, PHASE)), slow: own[PHASE]!, until: numberOf(own.slice(PHASE + 1)) }; };
  // with a beat, all goes by the one it is in
  const begun = (now: number) => Math.floor(now / off + 1e-6) * off;
  return {
    inputs: ["STEP", "DIR", ...Object.keys(steps), lets, sleep, reset], outputs, idle: { ...steps, [lets]: false }, bits: PLACE + 2 * EACH, ...(levels && { levels }),
    power: { ...bridge, below: Object.fromEntries(outputs.map((n, k) => [n, senses[k >> 1]!])) },
    chops: { senses, refs, share: most, off, blank, fast, ...(beats && { beats }), over: (held, k) => { const { phase, until } = of(held, k), much = Math.abs(wanted(placed(held), k)); return phase === 4 ? "wait" : phase === 1 ? "back" : phase === 0 && !until && much ? most * much : null; } },
    next: (held, at, rose, _, share) => {
      if (!at(reset) || !at(sleep)) return held.map(() => false);
      const now = share("now"), was = placed(held), by = size(at), is = rose("STEP") ? (was + (at("DIR") ? by : round - by)) % round : was, tick = (t: number) => Math.ceil(t / TICK - 1e-6);
      return [...bitsOf(is, PLACE), ...senses.flatMap((sense, k) => {
        let { phase, slow, until } = of(held, k);
        const go = (to: number, t: number) => { phase = to; until = tick(t); }, [before, next] = [wanted(was, k), wanted(is, k)];
        if (now <= 0) go(2, blank); // at first there is no current, and then it begins
        else {
          if (is !== was) { slow = Math.abs(next) >= Math.abs(before) - 1e-9; if (Math.sign(before) !== Math.sign(next)) go(0, now + blank); }
          const due = !!until && now >= until * TICK * (1 - 1e-9);
          if (due && phase === 0) until = 0;
          else if (due && phase === 2) go(0, now + blank);
          else if (due && phase === 4 && (!beats || begun(now) + fast * off > now + TICK)) go(1, beats ? begun(now) + fast * off : now + fast * off - blank);
          else if (due) go(2, beats ? begun(now) + off : now + (1 - fast) * off);
          else if (phase === 0 && !until && at(sense)) { const back = beats ? begun(now) + fast * off - now : fast * off; if (slow || back < TICK) go(2, beats ? begun(now) + off : now + off); else go(4, now + Math.min(blank, back)); }
          else if (phase === 1 && !at(sense)) phase = 3;
        }
        return [...bitsOf(phase, PHASE), slow, ...bitsOf(until, 31)];
      })];
    },
    wakes: (held) => { const all = senses.flatMap((_, k) => of(held, k).until || []); return all.length ? Math.min(...all) * TICK : null; },
    out: (held, at, k) => {
      const one = k >> 1, { phase } = of(held, one), way = wanted(placed(held), one);
      return at(lets) || !at(reset) || !at(sleep) || phase === 3 || !way ? null : phase === 2 ? false : (way > 0) === (k % 2 === 0) === (phase === 0);
    },
  };
};
const LOGIC: Record<string, Logic> = {
  WS2812: lamp(), MCP4725: giver(), PCF8574: quasi(0x20), PCF8574A: quasi(0x38), PCA9685: dimmer(),
  "24LC02": store(8, false), "24LC16": store(16, false), "24LC64": store(32), "24LC256": store(64), "24LC512": store(128),
  ...Object.fromEntries([["01", 8], ["11", 10], ["21", 12]].flatMap(([n, bits]) => [[`MCP49${n}`, writer(["VOUT"], bits as number, ["VREF"])], [`MCP49${Number(n) + 1}`.replace(/49(\d)$/, "490$1"), writer(["VOUTA", "VOUTB"], bits as number, ["VREFA", "VREFB"], true)], [`MCP48${n}`, writer(["VOUT"], bits as number, 2.048, true)], [`MCP48${Number(n) + 1}`.replace(/48(\d)$/, "480$1"), writer(["VOUTA", "VOUTB"], bits as number, 2.048)]])),
  ...Object.fromEntries(Object.entries(TRIPS).flatMap(([n, v]) => [[`MCP100-${n}`, holds(v, false)], [`MCP101-${n}`, holds(v, true)]])),
  "00": gates((a, b) => !(a && b)), "02": gates((a, b) => !(a || b)), "08": gates((a, b) => a && b), 32: gates((a, b) => a || b), 86: gates((a, b) => a !== b),
  "04": several(6, ["A"], ["Y"], {}, (at) => !at("A")), 14: { ...several(6, ["A"], ["Y"], {}, (at) => !at("A")), reach: [0.35, 0.6] },
  125: several(4, ["OE", "A"], ["Y"], { OE: false }, (at) => (at("OE") ? null : at("A"))), 126: several(4, ["OE", "A"], ["Y"], { OE: true }, (at) => (at("OE") ? at("A") : null)),
  132: { ...gates((a, b) => !(a && b)), reach: [0.35, 0.6] },
  10: wider(3, 3, (x) => !x.every(Boolean)), 11: wider(3, 3, (x) => x.every(Boolean)), 27: wider(3, 3, (x) => !x.some(Boolean)), 20: wider(2, 4, (x) => !x.every(Boolean)), 21: wider(2, 4, (x) => x.every(Boolean)),
  30: { inputs: letters(8), outputs: ["Y"], idle: {}, bits: 0, out: (_, at) => !letters(8).every(at) },
  240: fours(true), 244: fours(false), 273: flips(numbers(9, "D").slice(1), numbers(9, "Q").slice(1)), 174: flips(numbers(7, "D").slice(1), numbers(7, "Q").slice(1)), 175: flips(["1D", "2D", "3D", "4D"], ["1Q", "2Q", "3Q", "4Q"], true),
  153: several(2, ["G", ...numbers(4, "C")], ["Y"], { G: false, ...lows(numbers(4, "C")) }, (at) => !at("G") && at(`C${Number(at("A")) + 2 * Number(at("B"))}`), ["A", "B"]),
  // counts either way, by the clock that goes up while the other is High
  193: {
    inputs: ["UP", "DOWN", "CLR", "LOAD", ...letters(4)], outputs: [...letters(4, "Q"), "CO", "BO"], idle: { UP: true, DOWN: true, CLR: false, LOAD: true, ...lows(letters(4)) }, bits: 4,
    next: (held, at, rose) => (at("CLR") ? held.map(() => false) : !at("LOAD") ? letters(4).map(at) : rose("UP") && at("DOWN") ? bitsOf((numberOf(held) + 1) & 15, 4) : rose("DOWN") && at("UP") ? bitsOf((numberOf(held) + 15) & 15, 4) : held),
    out: (held, at, k) => (k < 4 ? held[k]! : k === 4 ? !(held.every(Boolean) && !at("UP")) : held.some(Boolean) || at("DOWN")),
  },
  194: {
    inputs: ["CLK", "CLR", "S0", "S1", "SR", "SL", ...letters(4)], outputs: letters(4, "Q"), idle: { CLR: true, ...lows(["SR", "SL", ...letters(4)]) }, bits: 4,
    next: (held, at, rose) => (!at("CLR") ? held.map(() => false) : !rose("CLK") ? held : at("S0") ? (at("S1") ? letters(4).map(at) : [at("SR"), ...held.slice(0, 3)]) : at("S1") ? [...held.slice(1), at("SL")] : held),
    out: (held, _, k) => held[k]!,
  },
  283: {
    inputs: ["C0", ...numbers(5, "A").slice(1), ...numbers(5, "B").slice(1)], outputs: [...numbers(5, "S").slice(1), "C4"], idle: { C0: false }, bits: 0,
    out: (_, at, k) => { const of = (x: string) => numberOf(numbers(5, x).slice(1).map(at)); return !!(((of("A") + of("B") + Number(at("C0"))) >> k) & 1); },
  },
  // eight bits on their way, the eight that are shown, and the last one as it is handed on when the clock goes down
  4094: {
    inputs: ["DATA", "CP", "STROBE", "OE"], outputs: [...numbers(8, "Q"), "QS1", "QS2"], idle: { STROBE: true, OE: true }, bits: 17,
    next: (held, at, rose, fell) => { const on = rose("CP") ? [at("DATA"), ...held.slice(0, 7)] : held.slice(0, 8); return [...on, ...(at("STROBE") ? on : held.slice(8, 16)), fell("CP") ? held[7]! : held[16]!]; },
    out: (held, at, k) => (k === 8 ? held[7]! : k === 9 ? held[16]! : at("OE") ? held[8 + k]! : null),
  },
  540: eight(true), 541: eight(false), 373: holder("LE", false), 374: holder("CLK", true), 573: holder("LE", false), 574: holder("CLK", true), 161: counter(true), 163: counter(false), 160: counter(true, 9), 162: counter(false, 9), 190: elevator(10), 191: elevator(16),
  // gates that only pull to ground
  "03": pulling(gates((a, b) => a && b)), "05": pulling(several(6, ["A"], ["Y"], {}, (at) => at("A"))), "07": pulling(several(6, ["A"], ["Y"], {}, (at) => !at("A"))),
  4050: several(6, ["A"], ["Y"], {}, (at) => at("A")), 4075: wider(3, 3, (x) => x.some(Boolean)), 4072: wider(2, 4, (x) => x.some(Boolean)), 4002: wider(2, 4, (x) => !x.some(Boolean)), 7266: gates((a, b) => a === b),
  // one gate alone, or a flip-flop
  "1G00": alone(["A", "B"], (at) => !(at("A") && at("B"))), "1G02": alone(["A", "B"], (at) => !(at("A") || at("B"))), "1G08": alone(["A", "B"], (at) => at("A") && at("B")), "1G32": alone(["A", "B"], (at) => at("A") || at("B")), "1G86": alone(["A", "B"], (at) => at("A") !== at("B")),
  "1G04": alone(["A"], (at) => !at("A")), "1G14": { ...alone(["A"], (at) => !at("A")), reach: [0.35, 0.6] }, "1G17": { ...alone(["A"], (at) => at("A")), reach: [0.35, 0.6] }, "1G34": alone(["A"], (at) => at("A")), "1G06": pulling(alone(["A"], (at) => at("A"))), "1G07": pulling(alone(["A"], (at) => !at("A"))),
  "1G125": alone(["OE", "A"], (at) => (at("OE") ? null : at("A")), { OE: false }), "1G126": alone(["OE", "A"], (at) => (at("OE") ? at("A") : null), { OE: true }),
  "1G79": { inputs: ["D", "CLK"], outputs: ["Q"], idle: {}, bits: 1, next: (held, at, rose) => (rose("CLK") ? [at("D")] : held), out: (held) => held[0]! },
  CH440: router(["A", "B", "C", "D"].map((x) => [`D${x}`, [`S1${x}`, `S2${x}`]]), ["IN"], "EN#"), CH442: router(["B", "C"].map((x) => [`D${x}`, [`S1${x}`, `S2${x}`]]), ["IN"], "EN#"), CH443: router([["COM", ["CH0", "CH1"]]], ["SEL"], null), CH444: router(["A", "B"].map((x) => [`Y${x}`, [1, 2, 3, 4].map((n) => `S${n}${x}`)]), ["IN0", "IN1"], "EN#"),
  // lines from one supply to another
  "1T45": crossing(["A"], ["B"], []), "2T45": crossing(["A1", "A2"], ["B1", "B2"], []), "8T245": crossing(numbers(9, "A").slice(1), numbers(9, "B").slice(1), ["OE"]),
  PCA9306: shifter([["SCL1", "SCL2"], ["SDA1", "SDA2"]], ["VREF1", "VREF2", "EN"], 5), TXS0102: shifter([["A1", "B1"], ["A2", "B2"]], ["VCCA", "VCCB", "OE"], 100, { high: 1e4, low: 1e4 }), TXS0104: shifter([1, 2, 3, 4].map((n) => [`A${n}`, `B${n}`]), ["VCCA", "VCCB", "OE"], 100, { high: 1e4, low: 1e4 }), TXS0108: shifter([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`A${n}`, `B${n}`]), ["VCCA", "VCCB", "OE"], 400, { high: 4e3, low: 4e4 }),
  // switches that let a signal through either way
  4066: switches(["1", "2", "3", "4"], 50), "1G66": switches([""], 6),
  112: turners(true), 73: turners(false),
  // 0.7 RC as it is a third and two thirds; 0.45 RC, for which its datasheet does not say between what
  4538: pulses(1 / 3, 2 / 3, (at, rose, fell) => (rose("A") && at("B")) || (fell("B") && !at("A"))), 123: pulses(0.216, 0.5, (at, rose, fell) => (fell("A") && at("B")) || (rose("B") && !at("A")) || (rose("CLR") && !at("A") && at("B"))),
  4013: { inputs: ["1", "2"].flatMap((x) => ["D", "CLOCK", "SET", "RESET"].map((n) => n + x)), outputs: ["Q1", "Q1'", "Q2", "Q2'"], by: (o) => [`D${o[1]}`, `CLOCK${o[1]}`], idle: lows(["SET1", "RESET1", "SET2", "RESET2"]), bits: 2, next: (held, at, rose) => ["1", "2"].map((x, j) => (at(`RESET${x}`) ? at(`SET${x}`) : at(`SET${x}`) ? true : rose(`CLOCK${x}`) ? at(`D${x}`) : held[j]!)), out: (held, at, k) => { const x = k < 2 ? 1 : 2; return at(`SET${x}`) && at(`RESET${x}`) ? true : held[k >> 1]! !== !!(k & 1); } },
  // which of two numbers is the larger
  85: {
    inputs: [...numbers(4, "A"), ...numbers(4, "B"), "IA<B", "IA=B", "IA>B"], outputs: ["QA<B", "QA=B", "QA>B"], idle: { "IA<B": false, "IA=B": true, "IA>B": false }, bits: 0,
    out: (_, at, k) => { const [a, b] = ["A", "B"].map((x) => numberOf(numbers(4, x).map(at))) as [number, number], less = at("IA<B"), same = at("IA=B"), more = at("IA>B"); return a !== b ? k === (a < b ? 0 : 2) : k === 1 ? same : same ? false : k === 0 ? !more : !less; },
  },
  688: { inputs: [...numbers(8, "P"), ...numbers(8, "Q"), "OE"], outputs: ["P=Q"], idle: { OE: false }, bits: 0, out: (_, at) => at("OE") || numbers(8, "").some((n) => at(`P${n}`) !== at(`Q${n}`)) },
  // the number of the highest input that is Low
  148: {
    inputs: [...numbers(8, "I"), "EI"], outputs: ["A0", "A1", "A2", "GS", "EO"], idle: { EI: false }, bits: 0,
    out: (_, at, k) => { const n = at("EI") ? -1 : numbers(8, "I").findLastIndex((x) => !at(x)); return k < 3 ? n < 0 || !((n >> k) & 1) : k === 3 ? n < 0 : at("EI") || n >= 0; },
  },
  147: { inputs: numbers(10, "A").slice(1), outputs: numbers(4, "Y"), idle: {}, bits: 0, out: (_, at, k) => !(((numbers(10, "A").slice(1).findLastIndex((x) => !at(x)) + 1) >> k) & 1) },
  // one of ten, by a number to 9
  42: { inputs: numbers(4, "A"), outputs: numbers(10, "Y"), idle: {}, bits: 0, out: (_, at, k) => numberOf(numbers(4, "A").map(at)) !== k },
  // eight bits, each on its own by its number
  259: {
    inputs: ["S0", "S1", "S2", "D", "G", "CLR"], outputs: numbers(8, "Q"), idle: { G: false, CLR: true }, bits: 8,
    next: (held, at) => { const n = numberOf([at("S0"), at("S1"), at("S2")]); return held.map((was, k) => (k === n && !at("G") ? at("D") : at("CLR") && was)); },
    out: (held, _, k) => held[k]!,
  },
  158: several(4, ["A", "B"], ["Y"], { G: false }, (at) => at("G") || !at(at("A/B") ? "B" : "A"), ["A/B", "G"]), 257: several(4, ["A", "B"], ["Y"], { G: false }, (at) => (at("G") ? null : at(at("A/B") ? "B" : "A")), ["A/B", "G"]),
  // eight in at once while PL is High, and out one after the other
  4021: {
    inputs: ["PL", "CP", "DS", ...numbers(8, "D")], outputs: ["Q5", "Q6", "Q7"], idle: { DS: false, ...lows(numbers(8, "D")) }, bits: 8,
    next: (held, at, rose) => (at("PL") ? numbers(8, "D").map(at) : rose("CP") ? [at("DS"), ...held.slice(0, 7)] : held), out: (held, _, k) => held[5 + k]!,
  },
  // a digit for seven segments that light with a Low
  47: { ...pulling({ inputs: [...letters(4), "LT", "BI", "RBI"], outputs: letters(7).map((x) => x.toLowerCase()), idle: { LT: true, BI: true, RBI: true }, bits: 0, out: (_, at, k) => { const n = numberOf(letters(4).map(at)); return at("BI") && (!at("LT") || ((at("RBI") || n > 0) && !!((([...SEGMENTS, 0x58, 0x4c, 0x62, 0x69, 0x78][n] ?? 0) >> k) & 1))); } }) },
  // a counter with the parts of an oscillator
  4060: {
    inputs: ["CLKI", "CLR"], outputs: ["CLKO", "CLKO'", ...["D", "E", "F", "G", "H", "I", "J", "L", "M", "N"].map((x) => `Q${x}`)], idle: { CLR: false }, reach: [0.499, 0.501], bits: 14, // right in the middle, by which its datasheet has 2.2 RC
    next: (held, at, _, fell) => (at("CLR") ? held.map(() => false) : fell("CLKI") ? bitsOf((numberOf(held) + 1) & 16383, 14) : held),
    out: (held, at, k) => (k === 0 ? at("CLKI") && !at("CLR") : k === 1 ? !at("CLKI") || at("CLR") : held[k < 9 ? k + 1 : k + 2]!),
  },
  // eight lines that go on either way, as DIR says
  245: { inputs: ["DIR", "OE"], outputs: [...numbers(9, "A").slice(1), ...numbers(9, "B").slice(1)], idle: { OE: false }, bits: 0, ports: { pins: [...numbers(9, "A").slice(1), ...numbers(9, "B").slice(1)], ups: () => false }, out: (_, at, k) => (at("OE") || at("DIR") !== k >= 8 ? null : at(`${k < 8 ? "B" : "A"}${(k % 8) + 1}`)) },
  // eight bits in, one after the other, each shown as it comes
  164: { inputs: ["A", "B", "CLK", "CLR"], outputs: letters(8, "Q"), idle: { B: true, CLR: true }, bits: 8, next: (held, at, rose) => (!at("CLR") ? held.map(() => false) : rose("CLK") ? [at("A") && at("B"), ...held.slice(0, 7)] : held), out: (held, _, k) => held[k]! },
  139: several(2, ["G", "A", "B"], numbers(4, "Y"), { G: false }, (at, k) => at("G") || k !== Number(at("A")) + 2 * Number(at("B"))),
  151: { inputs: ["A", "B", "C", "G", ...numbers(8, "D")], outputs: ["Y", "W"], idle: { G: false, ...Object.fromEntries(numbers(8, "D").map((n) => [n, false])) }, bits: 0, out: (_, at, k) => (!at("G") && at(`D${Number(at("A")) + 2 * Number(at("B")) + 4 * Number(at("C"))}`)) === (k === 0) },
  157: several(4, ["A", "B"], ["Y"], { G: false }, (at) => !at("G") && at(at("A/B") ? "B" : "A"), ["A/B", "G"]),
  // counters that go on as their clock goes down
  393: { inputs: ["1CLK", "1CLR", "2CLK", "2CLR"], outputs: ["1", "2"].flatMap((x) => letters(4, `${x}Q`)), by: (o) => [`${o[0]}CLK`], idle: { "1CLR": false, "2CLR": false }, bits: 8, next: (held, at, _, fell) => ["1", "2"].flatMap((x, j) => { const own = held.slice(4 * j, 4 * j + 4); return at(`${x}CLR`) ? own.map(() => false) : fell(`${x}CLK`) ? bitsOf((numberOf(own) + 1) & 15, 4) : own; }), out: (held, _, k) => held[k]! },
  4040: { inputs: ["CLK", "CLR"], outputs: letters(12, "Q"), idle: { CLR: false }, bits: 12, next: (held, at, _, fell) => (at("CLR") ? held.map(() => false) : fell("CLK") ? bitsOf((numberOf(held) + 1) & 4095, 12) : held), out: (held, _, k) => held[k]! },
  // two flip-flops
  74: { inputs: ["1", "2"].flatMap((x) => ["D", "CLK", "PRE", "CLR"].map((n) => x + n)), outputs: ["1Q", "1Q'", "2Q", "2Q'"], by: (o) => [`${o[0]}D`, `${o[0]}CLK`], idle: { "1PRE": true, "1CLR": true, "2PRE": true, "2CLR": true }, bits: 2, next: (held, at, rose) => ["1", "2"].map((x, j) => (!at(`${x}CLR`) ? false : !at(`${x}PRE`) ? true : rose(`${x}CLK`) ? at(`${x}D`) : held[j]!)), out: (held, _, k) => held[k >> 1]! !== !!(k & 1) },
  // a digit for seven segments, which light with a High
  4511: { inputs: [...letters(4), "LT", "BI", "LE"], outputs: [...letters(7).map((x) => x.toLowerCase())], idle: { LT: true, BI: true, LE: false }, bits: 4, next: (held, at) => (at("LE") ? held : letters(4).map(at)), out: (held, at, k) => !at("LT") || (at("BI") && !!(((SEGMENTS[numberOf(held)] ?? 0) >> k) & 1)) },
  4051: muxer(["X"], 8), 4052: muxer(["X", "Y"], 4), 4053: muxer(["X", "Y", "Z"], 2, true),
  // such that its output has 60 Ω with 10 µF and 20 mA
  TJ7660: pump({ from: "V+", ohms: 7, hz: 5e3, own: 100e-6 }),
  CH224: { inputs: [], outputs: ["VBUS", "PG"], idle: {}, bits: 0, asks: { to: "VBUS", set: "CFG1", volts: [[6.8e3, 9], [24e3, 12], [56e3, 15]], open: 20, first: 5, wait: 0.1, rate: 3e4, ohms: 0.1 }, out: (_, at, k) => k === 0 || at("OSC") },
  MCP73831: charges(true), MCP73832: charges(false), TP4056, MAX7219,
  DW01A: watches({ over: [4.3, 4.1, 0.08], under: [2.4, 3, 0.04], much: [0.15, 0.01], short: [1.35, 5e-6], at: "CS", holds: 20e3 }),
  MAX485: rs485, MCP2561: can,
  TCK106: feed("CONTROL", "VOUT", false, [0.4, 0.9], slowly), TCK107: feed("CONTROL", "VOUT", false, [0.4, 0.9], { ...slowly, empties: 100 }), TCK108: feed("CONTROL", "VOUT", true, [0.4, 0.9], { ...slowly, empties: 100 }),
  // regulators that can be turned off
  MIC5219: feed("EN", "OUT", false, [0.4, 2], { ohms: 0.5, drop: 0.1, most: 0.7, own: [80e-6, 50e-9], wait: 0, rise: 0, back: false }, "IN"),
  RT9080: feed("EN", "VOUT", false, [0.4, 0.9], { ohms: 0.52, drop: 0, most: 1.1, own: [2e-6, 100e-9], empties: 80, wait: 0, rise: 0, back: false }),
  MCP3208: converter(8, 12), MCP3204: converter(4, 12), MCP3008: converter(8, 10), MCP3004: converter(4, 10),
  // eight bits in, one after the other, and out all at once: the first half of the bits is what is shifted, the other what is shown
  595: {
    inputs: ["SER", "SRCLK", "RCLK", "OE", "SRCLR"], outputs: [...letters(8, "Q"), "QH'"], idle: { OE: false, SRCLR: true }, bits: 16,
    next: (held, at, rose) => { const was = held.slice(0, 8); return [...(!at("SRCLR") ? was.map(() => false) : rose("SRCLK") ? [at("SER"), ...was.slice(0, 7)] : was), ...(rose("RCLK") ? was : held.slice(8))]; },
    out: (held, at, k) => (k === 8 ? held[7]! : at("OE") ? null : held[8 + k]!),
  },
  // the same with eight that only pull to ground, for more current and voltage
  TPIC6B595: {
    inputs: ["SER", "SRCK", "RCK", "G", "SRCLR"], outputs: [...numbers(8, "DRAIN"), "SEROUT"], plain: ["SEROUT"], idle: { G: false, SRCLR: true }, reach: [0.15, 0.85], bits: 16,
    next: (held, at, rose) => { if (!at("SRCLR")) return held.map(() => false); const was = held.slice(0, 8); return [...(rose("SRCK") ? [at("SER"), ...was.slice(0, 7)] : was), ...(rose("RCK") ? was : held.slice(8))]; },
    out: (held, at, k) => (k === 8 ? held[7]! : !at("G") && held[8 + k]!),
    power: { from: "", ohms: 4.2, left: 0, drop: 2, amps: 0.35, breaks: 50, input: { ohms: 0, volts: 0 }, mos: true },
  },
  // eight in at once, and out one after the other
  165: {
    inputs: ["SH/LD", "CLK", "INH", "SER", ...letters(8)], outputs: ["QH", "QH'"], idle: { INH: false, SER: false, ...Object.fromEntries(letters(8).map((n) => [n, false])) }, bits: 8,
    next: (held, at, rose) => (!at("SH/LD") ? letters(8).map(at) : rose("CLK") && !at("INH") ? [at("SER"), ...held.slice(0, 7)] : held),
    out: (held, _, k) => held[7]! !== (k === 1),
  },
  // one of eight, which is Low
  238: {
    inputs: ["A", "B", "C", "G1", "G2A", "G2B"], outputs: numbers(8, "Y"), idle: { G1: true, G2A: false, G2B: false }, bits: 0,
    out: (_, at, k) => at("G1") && !at("G2A") && !at("G2B") && k === Number(at("A")) + 2 * Number(at("B")) + 4 * Number(at("C")),
  },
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
  // two bridges of bipolar transistors, with nothing beside them
  L298: {
    inputs: ["IN1", "IN2", "IN3", "IN4", "ENA", "ENB"], outputs: numbers(5, "OUT").slice(1), by: (o) => [`IN${o[3]}`, Number(o[3]) < 3 ? "ENA" : "ENB"], idle: {}, levels: [1.5, 2.3], bits: 0,
    power: { from: "VS", ohms: 0, drop: 0, amps: 2, below: { OUT1: "SENSEA", OUT2: "SENSEA", OUT3: "SENSEB", OUT4: "SENSEB" }, bare: { above: { volts: 0.379, ohms: 0.614 }, below: { volts: 0.379, ohms: 0.464 }, breaks: 50 } },
    out: (_, at, k) => (at(k < 2 ? "ENA" : "ENB") ? at(`IN${k + 1}`) : null),
  },
  // for the windings of a stepper motor: the one is off for so long at a time, the other goes on again at each beat
  A4988: stepper({
    round: 64, steps: { MS1: false, MS2: false, MS3: false }, size: (at) => (at("MS3") ? 1 : [16, 8, 4, 2][Number(at("MS1")) + 2 * Number(at("MS2"))]!), lets: "ENABLE", sleep: "SLEEP", reset: "RESET",
    outputs: ["OUT1A", "OUT1B", "OUT2A", "OUT2B"], senses: ["SENSE1", "SENSE2"], refs: ["REF", "REF"], bridge: { from: "VBB", ohms: 0.32, drop: 1.2, amps: 1.5 }, share: 1 / 8, off: 30e-6, blank: 1e-6, fast: 0.3125,
  }),
  DRV8825: stepper({
    round: 128, steps: { MODE0: false, MODE1: false, MODE2: false }, size: (at) => (at("MODE2") ? (at("MODE0") || at("MODE1") ? 1 : 2) : [32, 16, 8, 4][Number(at("MODE0")) + 2 * Number(at("MODE1"))]!), lets: "nENBL", sleep: "nSLEEP", reset: "nRESET", levels: [0.7, 2.2],
    outputs: ["AOUT1", "AOUT2", "BOUT1", "BOUT2"], senses: ["ISENA", "ISENB"], refs: ["AVREF", "BVREF"], bridge: { from: "VMA", ohms: 0.2, drop: 1, amps: 1 }, share: 1 / 5, off: 1 / 30e3, blank: 3.75e-6, fast: 0.75, beats: true,
  }),
  // one bridge
  TB67H450: {
    inputs: ["IN1", "IN2"], outputs: ["OUT1", "OUT2"], idle: {}, levels: [0.8, 2], bits: 0,
    power: { from: "VM", ohms: 0.3, drop: 1, amps: 1 },
    out: (_, at, k) => half(at("IN1"), at("IN2"), k),
  },
  // the switch for the supply of a USB port
  CH217: {
    inputs: ["EN#"], outputs: ["VOUT", "FLAG#"], idle: {}, levels: [0.7, 1.8], bits: 0,
    guard: { from: "VIN", to: "VOUT", set: "ISET", flag: "FLAG#", ohms: 0.07, volts: 60e3, least: 22e3, short: 0.6, opens: [2, 2.2], after: 8e-3 },
    out: (_, at, k) => (k === 0 ? (at("EN#") ? null : true) : false),
  },
  MCP23017: expander(), ADT7410: thermometer(), MCP3425: slowConverter(), SHT31: hygrometer(), LM75: watchdog(), TMP102: watchdog(true), BH1750: lightMeter(), AHT20: damper(), ADS1115: quadConverter(), ADS1015: quadConverter(false), DS3231: calendar(), TCA9548: branching(8), TCA9546: branching(4),
  // the 555, with transistors or with MOSFETs; its values are those at 5 V
  NE555: timer({ share: 5e3, high: { ohms: 1, volts: 1.3 }, low: 20, empties: 19 }),
  LMC555: timer({ share: 100e3, high: { ohms: 150 }, low: 38, empties: 15 }),
  // turns on while its capacitor charges, if its output is too low then; and off as that is emptied. The capacitor goes by the formula in the datasheet, 40 µF for each second it is on
  MC34063: {
    inputs: ["FB", "IPK"], outputs: ["SWC", "SWE", "CT"], idle: { IPK: true }, bits: 2,
    switcher: { charge: 20e-6, empty: 120e-6, from: 0.75, to: 1.25, ref: 1.25, sense: 0.3, below: { volts: 0.459, ohms: 0.234 }, above: { volts: 1.105, ohms: 0.068 } },
    next: (held, at) => { const empties = at("CT"); return [!empties && (!at("FB") || held[0]!), empties]; },
    out: (held, _, k) => held[k === 2 ? 1 : 0]!,
  },
  // eight that pull to ground, as MOSFETs do
  TBD62083: {
    inputs: numbers(9, "I").slice(1), outputs: numbers(9, "O").slice(1), by: (o) => [`I${o[1]}`], idle: {}, levels: [0.6, 2.5], bits: 0,
    power: { from: "COMMON", ohms: 2, left: 0, drop: 2, amps: 0.35, breaks: 60, input: { ohms: 0, volts: 0 }, mos: true },
    out: (_, at, k) => at(`I${k + 1}`),
  },
  // eight that let the supply through, each with a diode for what is left of the current of a coil
  TBD62783: {
    inputs: numbers(9, "I").slice(1), outputs: numbers(9, "O").slice(1), by: (o) => [`I${o[1]}`], idle: {}, levels: [0.6, 2], bits: 0,
    passes: { ohms: 1.6, from: Object.fromEntries(numbers(9, "O").slice(1).map((n) => [n, "VCC"])), clamp: { volts: 2, amps: 0.35 } },
    out: (_, at, k) => at(`I${k + 1}`),
  },
  // seven that pull to ground
  ULN2003: {
    inputs: numbers(8, "").slice(1).map((n) => `${n}B`), outputs: numbers(8, "").slice(1).map((n) => `${n}C`), by: (o) => [`${o[0]}B`], idle: {}, levels: [1.5, 2.4], bits: 0,
    power: { from: "COM", ohms: 0.95, left: 0.805, drop: 1.7, amps: 0.35, breaks: 60, input: { ohms: 2700, volts: 1.4 } },
    out: (_, at, k) => at(`${k + 1}B`),
  },
};
/** What a part that measures a current shows of what is at its pins: the voltage between two of them, and that of the second over ground, each in steps and up to so much. */
export type Meter = { plus: string; minus: string; shunt: { step: number; most: number }; bus: { step: number; most: number; /** Where it has a pin of its own for that. */ at?: string }; pins: Record<string, "open-drain" | "input" | "analog"> };
const METERS: Record<string, Meter> = { INA219: { plus: "VIN+", minus: "VIN-", shunt: { step: 1e-5, most: 0.32 }, bus: { step: 4e-3, most: 26 }, pins: { SDA: "open-drain", SCL: "input", A0: "input", A1: "input" } }, INA226: { plus: "IN+", minus: "IN-", shunt: { step: 2.5e-6, most: 0.0819175 }, bus: { step: 1.25e-3, most: 36, at: "VBUS" }, pins: { VBUS: "analog", SDA: "open-drain", SCL: "input", A0: "input", A1: "input", ALERT: "open-drain" } } };
/** Those there are, by the names they are sold under. */
export const TYPES = [...Object.keys(LOGIC), ...Object.keys(METERS)].map((n) => (["4013", "4017", "4021", "4072", "4511"].includes(n) ? `CD${n}` : n === "47" ? "74LS47" : /^(?:1G|\dT)/.test(n) ? `74LVC${n}` : /^\d+$/.test(n) ? `74HC${n}` : n));
/** A name without the letters for what it is made in, or for its case: those make no difference here. */
const plain = (name: string): string => /^MCP10[01]-\d{3}/.exec(name)?.[0] ?? (/^PCF8574A?/.exec(name)?.[0] ?? (/^24(?:AA|LC|FC|C)(?:01|02|04|08|16|32|64|128|256|512)(?!\d)/.test(name) ? (/^24[A-Z]+0[12]/.test(name) ? "24LC02" : /^24[A-Z]+(?:0[48]|16)/.test(name) ? "24LC16" : /32|64/.test(name) ? "24LC64" : /512/.test(name) ? "24LC512" : "24LC256") : null) ?? older(name));
/** Gates of the 4000 series and others that do what one with another number does, their pins named as on that one. */
const SAME: Record<string, string> = { "4001": "02", "4011": "00", "4012": "20", "4023": "10", "4025": "27", "4030": "86", "4049": "04", "4069": "04", "4070": "86", "4071": "32", "4073": "11", "4077": "7266", "4081": "08", "4082": "21", "4093": "132", "40106": "14", "06": "05" };
const numbered = (name: string): string | undefined => {
  const one = /^(?:74[A-Z]+1G|TC7S[A-Z]*)(\d+)[A-Z]*$/.exec(name)?.[1], few = /^(?:74[A-Z]+[23]G|TC7W[A-Z]*)(00|02|04|06|07|08|14|32|34|86|125|126)[A-Z]*$/.exec(name)?.[1], n = few === "34" ? "4050" : few ?? /^(?:74[A-Z]*|CD|HEF|HCF|MC1|TC)(\d+)[A-Z]*$/.exec(name)?.[1];
  return one ? `1G${one}` : n && (SAME[n] ?? n);
};
const older = (name: string): string => /^74[A-Z]+(?:[12]T45|8T245)(?!\d)/.test(name) ? /(?:[12]T45|8T245)/.exec(name)![0] : /^PCA9306/.test(name) ? "PCA9306" : /^TXS010[248]/.test(name) ? name.slice(0, 7) : /^TMP102/.test(name) ? "TMP102" : /^BH1750/.test(name) ? "BH1750" : /^(?:TCA|PCA)954[68]/.test(name) ? `TCA${name.slice(3, 7)}` : /^SHT3[015]/.test(name) ? "SHT31" : /^(?:AHT2[015]|DHT20)/.test(name) ? "AHT20" : /^LM75/.test(name) ? "LM75" : /^ADS1[01]15/.test(name) ? name.slice(0, 7) : /^TP4056/.test(name) ? "TP4056" : /^MAX7219/.test(name) ? "MAX7219" : /^L298/.test(name) ? "L298" : /^TPIC6B595/.test(name) ? "TPIC6B595" : /^DW01A/.test(name) ? "DW01A" : /^(?:TJ|ICL|NJU|MAX|TC|LMC)7660/.test(name) ? "TJ7660" : /^(?:LTC|MAX|ADM|SN75LBC|SN75HVD|UTRS)3?485/.test(name) ? "MAX485" : /^MCP25(?:51|6[12])/.test(name) ? "MCP2561" : /^(?:WS281[1-3]|SK6812)/.test(name) ? "WS2812" : /^(?:NE|NA|SA|SE|LM|NJM)555/.test(name) ? "NE555" : /^LMC555/.test(name) ? "LMC555" : /^(?:MC3[34]063|NJM2360)/.test(name) ? "MC34063" : numbered(name) ?? /^(?:ULN|TBD?|DRV|A|INA|MCP|PCA|CH|TCK|MIC|RT|ADT|DS)\d+(?:H\d+)?/.exec(name)?.[0] ?? "";
/** Without the letters of who makes it: SN74HC00 is a 74HC00, and AT24C02 a 24C02. */
const bare = (name: string): string => name.replace(/^(?:SN|TC|MC|CD|HD|MM|M)(?=74)|^AT(?=24C)/, "");
const find = <T>(all: Record<string, T>, name: string | undefined): T | undefined => { const n = plain(bare(name ?? "")); return Object.hasOwn(all, n) ? all[n] : undefined; };
/** Whether a pin is an input or an output as is written. */
export const isEither = (logic: Logic | undefined, pin: string): boolean => !!logic && (!!logic.ports?.pins.includes(pin) || logic.pair?.plus === pin || logic.pair?.minus === pin || !!logic.mux?.groups.some((g) => g.common === pin || g.ways.includes(pin)));
/** Those with a T in the middle, as 74HCT125, and those of the LS series go by the levels of TTL. */
const TTL = new Map<Logic, Logic>();
/** What is inside a part of this name, such as 74HC595. */
export const logicOf = (name: string | undefined): Logic | undefined => { const logic = find(LOGIC, name); if (!logic || logic.levels || !/^74(?:[A-Z]*T|LS)(?:1G)?\d/.test(bare(name!))) return logic; if (!TTL.has(logic)) TTL.set(logic, { ...logic, levels: [0.8, 2] }); return TTL.get(logic); };
export const meterOf = (name: string | undefined): Meter | undefined => find(METERS, name);
export const feedOf = (name: string | undefined): Feed | undefined => logicOf(name)?.feed;
/** The voltage in the name of a regulator: 3.3 V of MIC5219-3.3YM5 or RT9080-33GJ5. */
export const namedVolts = (name: string): number | null => { const m = /-(\d)\.?(\d)/.exec(name); return m ? Number(`${m[1]}.${m[2]}`) : null; };
export const timerOf = (name: string | undefined): Timer | undefined => logicOf(name)?.timer;
/** What a comparator in a 555 says of its pin, under where it changes and over that; null for other pins. */
export const saidOf = (type: string | undefined, pin: string, cont: boolean): [string, string] | null => { if (logicOf(type)?.lamp && pin === "DIN") return ["#FFFFFF", "#CCCCCC"]; const pair = logicOf(type)?.pair; if (pair && (pin === pair.plus || pin === pair.minus)) return pin === pair.plus ? [`${pair.plus} − ${pair.minus} −0.00 V`, `${pair.plus} − ${pair.minus} −0.00 V`] : ["", ""]; const how = switcherOf(type); if (how) return pin === "FB" ? [`< ${how.ref} V`, `> ${how.ref} V`] : pin === "IPK" ? [`> ${how.sense * 1e3} mV`, `< ${how.sense * 1e3} mV`] : null; const at = !timerOf(type) ? "" : pin === "TRIG" ? (cont ? "CONT/2" : "1/3") : pin === "THRES" ? (cont ? "CONT" : "2/3") : ""; return at ? [`< ${at}`, `> ${at}`] : null; };
/** What a charger is asked for with so many ohms, or with none. */
export const askedFor = ({ volts, open }: NonNullable<Logic["asks"]>, ohms: number | null): number => (ohms === null || ohms > 1e6 ? open : volts.reduce((a, b) => (Math.abs(Math.log(b[0] / ohms)) < Math.abs(Math.log(a[0] / ohms)) ? b : a))[1]);
/** The voltages between which RESET of a 555 changes. */
export const RESETS = 0.7;
/** What goes through some junctions, `volts` over them at 1 mA, and a resistance, with `x` volts over it all, and how that goes with them. */
function through(x: number, volts: number, ohms: number): [number, number] {
  const by = 0.0517, is = 1e-3 / Math.exp(volts / by); // of two junctions
  if (x <= 0) return [is * (Math.exp(x / by) - 1), (is / by) * Math.exp(x / by)];
  let u = Math.min(x, by * Math.log1p(x / ohms / is)); // no more than this, and from above it comes down evenly
  for (let k = 0; k < 60; k++) { const i = is * (Math.exp(u / by) - 1), off = u + i * ohms - x, step = off / (1 + ((is * ohms) / by) * Math.exp(u / by)); u -= step; if (Math.abs(step) < 1e-13) break; }
  const g = (is / by) * Math.exp(u / by);
  return [is * (Math.exp(u / by) - 1), g / (1 + g * ohms)];
}
/** What comes out of a 555 with its output at `v`, on a supply of `volts`, and how that goes with `v`. */
export function timerGives({ high, low }: Timer, on: boolean, volts: number, v: number): [number, number] {
  if (!on) return [-v / low, -1 / low];
  if (high.volts === undefined) return [(volts - v) / high.ohms, -1 / high.ohms];
  const [i, g] = through(volts - v, high.volts, high.ohms);
  return [i, -g];
}
/** What the transistors of a switching regulator let through with `x` volts over them. */
export const switched = ({ volts, ohms }: Switcher["below"], x: number): [number, number] => through(x, volts, ohms);
export const switcherOf = (name: string | undefined): Switcher | undefined => logicOf(name)?.switcher;
/** How much goes from `vi` to `vo` through what holds a current back, and how that goes with each: as through `ohms` up to near `limit`, and no more than that. `one`: only that way. */
export function heldBack(vi: number, vo: number, ohms: number, limit: number, more: number, one: boolean): [i: number, byIn: number, byOut: number] {
  const soft = 2e-3, x = (vi - vo) / soft, across = !one || x > 40 ? vi - vo : soft * Math.log1p(Math.exp(x)), slope = one ? 1 / (1 + Math.exp(-x)) : 1;
  const free = across / ohms, much = 1 + Math.min(1e30, power(Math.abs(free / limit), 8)), i = free * power(much, -0.125), by = power(much, -1.125);
  return [i, (by * slope) / ohms, (-by * slope) / ohms + ((i - free * by) / limit) * more];
}
