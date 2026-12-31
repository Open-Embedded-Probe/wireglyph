import type { Block } from "./blocks.ts";
import { THEMES, type Theme } from "./theme.ts";
import { busOf, readSend, wiresOf, type Send, type Wire } from "./bus.ts";
import { askedFor, isEither, isSink, logicOf, meterOf, namedVolts, switcherOf, timerOf, TYPES } from "./logic.ts";
import { DIGITAL, LIT, LUX, parseValue, UNIT, showValue, IDEALS, REGULATORS, regulatorOf, SENSORS, ampOf, unitOfPart } from "./value.ts";
import { settle, type Learn, type Raw } from "./learn.ts";
import { langOf, LANGS, placesIn, WORDS, type Key, type Lang, type Words as Fixed } from "./words.ts";

/** LOAD: something that takes a current, whatever is in it. OP, GATE, REG, PC and SSR are chips: OP an op-amp, a comparator or an amplifier of so many times, GATE a logic gate, REG a regulator, PC an optocoupler, SSR one whose light turns on a triac or two MOSFETs. V a source of voltage and I one of current, NTC a thermistor, LDR a resistor that goes by the light on it, F a fuse, J a JFET. T, a transformer, is drawn as a chip too. FF a D flip-flop and TMR a 555 timer are chips as well. FB a ferrite bead, PT a phototransistor and PD a photodiode, whose current goes by the light on them. TH a thyristor or a triac, REF what holds the voltage of its middle end by the current it takes, such as a TL431: both are drawn as transistors are. */
export type Kind = "R" | "C" | "L" | "D" | "LED" | "SW" | "Q" | "M" | "LOAD" | "VR" | "OP" | "GATE" | "REG" | "PC" | "V" | "I" | "NTC" | "LDR" | "F" | "J" | "T" | "MOT" | "X" | "TH" | "REF" | "PT" | "PD" | "FF" | "TMR" | "FB" | "TS" | "ID" | "CMC" | "PV" | "E" | "G" | "H" | "CF" | "TL" | "PTC" | "SSR";
/** What a chip is beside its nets. Those are, of an op-amp or a comparator: output, + input, - input; of a gate: output, inputs; of a regulator: output, input, ground; of an optocoupler: anode, cathode, collector, emitter; of a flip-flop: output, data, clock, and the output the other way up; of a timer: output, trigger, threshold, and what discharges; of a transformer: the ends of one coil, then those of the other, the first of each going the same way.
 *  `form`: what its name begins with, such as NAND. `high`, `low`: what its output goes between, its supply where that is null. `top`: the most its output comes to, where that is less. `drop`: by how much the input of a regulator has to be over its output. `coil`: the inductance of the first coil of a transformer. */
export type Chip = { form: string; high: number | null; low: number; top: number | null; drop: number; openDrain: boolean; schmitt: boolean; coil?: number; /** Of an op-amp: how fast its output can change at the most, in volts a second. */ slew?: number; /** The most its output gives or takes, in amperes. */ short?: number; /** Of a triac turned on by light: at most at what voltage across it that does so. */ near?: number; /** Of an amplifier: which IC it is, and up to what frequency it follows. */ name?: string; band?: number; /** Of one for a speaker. */ loud?: { short: number; ohms: number; least: number; most: number } };
/** A lamp with a filament, which has a low resistance until it glows. */
export const isFilament = (e: Pick<Element, "form" | "start">): boolean => e.form === "lamp" && !!e.start;
/** `power`: where a part gets its supply or its ground. */
/** An `analog` pin reads a voltage as a number. */
export type PinKind = "open-drain" | "output" | "input" | "analog" | "power";
/** A transistor has three nets: collector, base, emitter; a MOSFET (M) drain, gate, source. `p`: a PNP or a P-channel one.
 *  `ohms`: the resistance of a coil's wire, or of a MOSFET that is on. `amps`: the current an LED's voltage is given at. `volts`: the voltage a load takes its current at. A diode with a `value` is a Zener diode: the voltage it lets a current through backwards at.
 *  A potentiometer (VR) has its two ends with its wiper between them; `value` is how far that is turned to the first of them, in percent, and `ohms` what there is from end to end.
 *  A changeover switch is one with the `form` "spdt" and neither: its moving contact lies at the first end, and at the second while it is on.
 *  `max`: what it can stand. */
/** The most a part can stand, as its datasheet has it: the current through it, the voltage across it, the heat in it. */
export type Limits = { A?: number; V?: number; W?: number };
/** The same for a pin, whose current may have two limits: out of it while High, and into it while Low. */
export type PinLimits = Limits & { high?: number; low?: number };
/** A part with pins: its supply, and the most that each of its pins can stand. */
export type Part = { volts: number | null; max: PinLimits; /** The IC it is, such as 74HC595, where what is inside is known: its outputs go by its inputs. */ type?: string; /** Of one that measures that: how damp it is, in %. */ damp?: number; /** The LED whose light it gets. */ sees?: string; /** Whether that is how far away something is, in cm. */ far?: true; /** Or how far it leans, in degrees. */ tilt?: true; /** The pressure of the air there, in hPa. */ press?: number; /** Of one that measures that: how warm it is, or with `lit` how much light there is, in lx. */ warm?: number; lit?: true; line: number };
/** What a source gives as time goes on: a sine wave `top` over and under its `middle`, or one of another shape. `duty`: for what share of the time a square one is at its top. */
export type Wave = { middle: number; top: number; hz: number; shape?: "square" | "triangle"; duty?: number; /** How far a sine wave is ahead, in degrees; late, where that is negative. */ ahead?: number };
/** `form`: a kind of its kind, which looks different or behaves so: a Schottky diode, a capacitor with a + end, a battery. `turn`: "Hz" where a slider changes how often a wave goes round, not how high, "%" where it changes the `duty` of a square one, "s" where it changes when a pin goes on. `by`: the coil that moves this contact and from what current on, or the net that does, as in an analog switch, and from what voltage on. `start`: about how long a motor takes to come up to speed. `beta`: how steeply a thermistor goes with the temperature, in K. */
export type Element = { ref: string; kind: Kind; nets: [string, string, ...string[]]; value: number | null; ohms: number | null; amps: number | null; volts: number | null; max: Limits; assumed: boolean; p: boolean; form?: "schottky" | "polar" | "battery" | "spdt" | "relay" | "lamp" | "buzzer" | "speaker" | "scr" | "triac" | "tvs" | "vdr" | "diac" | "igbt"; /** How a potentiometer shares its resistance out as it turns, where that is written: evenly (B), or slowly from the end named last (A) or first (C). */ taper?: "A" | "B" | "C"; start?: number; /** Of a source that goes by another voltage or current: the two nets that is between, and the resistor it goes through where it is a current. */ from?: { nets: [string, string]; ref?: string }; by?: { of: string; at: number; unit: "A" | "V" }; wave?: Wave; /** Of a transistor with resistors inside: its name, the one before its base, and the one from there to its emitter. */ inner?: { name: string; ohms: [number, number] }; turn?: "Hz" | "%" | "s" | "°C" | "lx" | "cm" | "°"; beta?: number; chip?: Chip; /** Set by the layout alone. */ block?: Block; note: string; line: number };
/** One whose channel carries a current either way, so that it may lie between two lines. */
export const isChannel = (e: Element): boolean => e.kind === "J" || (e.kind === "M" && e.form !== "igbt");
export const isTransistor = (e: Element): boolean => e.kind === "Q" || e.kind === "M" || e.kind === "J" || e.kind === "TH" || (e.kind === "REF" && e.nets.length > 2);
/** A source that goes by a voltage or a current elsewhere: one of voltage (E, H) or of current (G, CF). */
export const isSteered = (e: Element): boolean => e.from !== undefined;
/** What is drawn at the foot of the circuit: ground, or a supply under it. */
export const isLow = (doc: Doc, net: string): boolean => net === GND || (doc.power.get(net) ?? 0) < 0;
/** It is drawn as a box with a word in it. */
export const isBox = (e: Element): boolean => e.kind === "LOAD" && !e.form;
/** A crystal is on it: that swings all by itself, which is not worked out, so nothing is said of its voltage. */
export const isSwung = (doc: Doc, net: string): boolean => doc.elements.some((e) => e.kind === "X" && e.nets.includes(net));
/** The two nets its current goes between: of a transistor, not the base or gate; of a potentiometer, not the wiper. */
export const endsOf = (e: Element): [string, string] => [e.nets[0], e.nets[2] ?? e.nets[1]];
/** `volts`: the High of an output; for one that reads, the supply its levels go by. */
export type Pin = { part: string; name: string; net: string; kind: PinKind; ohms: number | null; volts: number | null; /** Of an analog pin: how long its number is. */ bits?: number; /** An open drain that is a transistor with a base. */ npn?: true; /** Of one that is told how much to let through: it shows that. */ sets?: true; /** The end of a switch inside. */ gated?: true; /** Of one that is joined to another inside for good. */ /** Which end of a resistor with a tap it is, or that tap. */ tap?: "a" | "w" | "b"; through?: true; /** Of one that measures: the steps it does so in, the most it can, and the net it is measured from where that is not ground. */ reads?: { step: number; most: number; from?: string }; note: string; line: number };
export type Hint = { target: string; label: boolean; side?: "left" | "right"; shift?: [number, number]; line: number };
/** When something is on: a switch closed, an open drain pulling, an output or a port High. */
export type Drive = { target: string; on: [number, number][]; bounce: boolean; line: number; /** Where it is one time over and over: how often. */ every?: { period: number; times: number } };
export type Measure = { what: "rise" | "low" | "high" | "swing" | "falls" | "settle" | "current"; of: string; from?: string; /** The time it is looked at in. */ within?: { from: number; to: number }; limit?: { kind: "max" | "min" | "is"; value: number }; caption: string; line: number };
export type Show = { /** `late`: it changes when a pin goes on, and not for how long. */ sliders: { refs: string[]; from: number; to: number; late?: true; line: number }[]; toggles: { ref: string; line: number }[]; waves: { name: string; /** Those with the same number share a frame. */ together?: number; line: number }[]; zooms: { name: string; /** What there is to see in it. */ says?: string; from: number; to: number; line: number }[]; measures: Measure[]; notes: string[]; /** How a small wave of each frequency gets from a source to some nets. */ response: { of: string; nets: string[]; from: number; to: number; line: number } | null; /** One voltage or current over another, for a part of the time. */ xy: { x: string; y: string; from: number; to: number; line: number } | null; /** The time a page opens at and a still picture shows, and the zoom. */ at: { t: number; name?: string; zoom?: number; line: number } | null };
export type Diagnostic = { line: number; severity: "error" | "warning"; message: string };
export type Doc = {
  title: string;
  power: Map<string, number>;
  elements: Element[];
  pins: Pin[];
  parts: Map<string, Part>;
  /** Each with the line it is on. */
  ports: Map<string, number>;
  /** What stands together for one thing, such as the diode and the capacitance of a part that guards a line. */
  frames: { name: string; refs: string[]; line: number }[];
  hints: Hint[];
  drives: Drive[];
  /** When an output lets go of its line, as one that is not selected does: `on` then. */
  frees: Drive[];
  /** Bytes that go over some wires; `drives` has when each of those is on, too. */
  sends: Send[];
  time: number | null;
  show: Show;
  /** What helps to understand it. */
  learn: Learn;
  style: { symbols?: "ansi" | "iec"; lang?: Lang; theme?: Theme };
  /** The language the author's words are in here, and all that they are written in, the first being that of the text itself. */
  lang: Lang;
  langs: Lang[];
  /** Fixed words, such as those over a wave, that this text says in its own way. */
  words: Partial<Fixed>;
  /** The lines those are on. */
  wordLines: Map<string, number>;
  diagnostics: Diagnostic[];
};

export const GND = "GND";
const PREFIX = { SSR: "SSR", LOAD: "LOAD", LAMP: "LOAD", BZ: "LOAD", MOT: "MOT", SCR: "TH", TRIAC: "TH", REF: "REF", SPK: "R", X: "X", LED: "LED", SW: "SW", SPDT: "VR", VR: "VR", R: "R", C: "C", L: "L", D: "D", Q: "Q", M: "M", IGBT: "M", OP: "OP", CMP: "OP", AMP: "OP", NOT: "GATE", BUF: "GATE", AND: "GATE", OR: "GATE", NAND: "GATE", NOR: "GATE", XOR: "GATE", XNOR: "GATE", REG: "REG", PV: "PV", TS: "TS", ID: "ID", PC: "PC", DFF: "FF", TMR: "TMR", V: "V", BAT: "V", I: "I", NTC: "NTC", LDR: "LDR", PT: "PT", PD: "PD", TVS: "D", DIAC: "D", VDR: "D", FB: "FB", F: "F", J: "J", T: "T", CMC: "CMC", E: "E", G: "G", H: "H", TL: "TL", PTC: "PTC" } as const satisfies Record<string, Kind>;
const LOOKS = { LAMP: "lamp", BZ: "buzzer", SPK: "speaker", SCR: "scr", TRIAC: "triac", TVS: "tvs", DIAC: "diac", VDR: "vdr", IGBT: "igbt" } as const;
const PINS: PinKind[] = ["open-drain", "output", "input", "analog", "power"];
/** What an IGBT has across it before it carries anything, in V. */
export const IGBT_KNEE = 0.8;
/** How long a motor takes to come up to speed where it does not say. */
const RUN_UP = 50e-3;
/** The bits of an analog pin that does not say. */
const BITS = 12;
/** How steeply a thermistor goes with the temperature where it does not say. */
const BETA = 3950;
const STYLE = { symbols: ["iec", "ansi"], lang: LANGS, theme: THEMES } as const;
const NAME = /^[\p{L}_][\p{L}\p{N}_+-]*$/u;

type Token = { text: string; quoted: boolean };
function tokens(line: string): Token[] | null {
  const out: Token[] = [];
  const re = /\s*(?:#.*$|"([^"]*)"|([^\s"#][^\s"]*))/y;
  while (line.slice(re.lastIndex).trim()) {
    const m = re.exec(line);
    if (!m) return null;
    if (m[1] !== undefined) out.push({ text: m[1], quoted: true });
    else if (m[2] !== undefined) out.push({ text: m[2], quoted: false });
    else break; // a comment
  }
  return out;
}

/** Values such as 30mA, each with its unit, which is what tells them apart; null where there is none or one is not understood. */
function limits(texts: string[], units: string): Limits | null {
  const out: Limits = {};
  for (const t of texts) {
    const unit = t.at(-1) as keyof Limits, v = units.includes(unit) ? parseValue(t, unit) : null;
    if (!v || out[unit] !== undefined) return null;
    out[unit] = v;
  }
  return texts.length ? out : null;
}
/** The same for pins: High and Low before a current make it that of one direction. */
function pinLimits(texts: string[]): PinLimits | null {
  const rest = [...texts], out: PinLimits = {};
  for (const [word, key] of [["High", "high"], ["Low", "low"]] as const) {
    const k = rest.indexOf(word);
    if (k < 0) continue;
    const v = /A$/.test(rest[k + 1] ?? "") ? parseValue(rest[k + 1]!, "A") : null;
    if (!v) return null;
    out[key] = v;
    rest.splice(k, 2);
  }
  const both = rest.length ? limits(rest, "VA") : out.high || out.low ? {} : null;
  return both && !(both.A && (out.high || out.low)) ? { ...both, ...out } : null;
}
/** Nothing in it ever changes, and no time is given in which it might by itself. */
export const isSteady = (doc: Doc): boolean => !doc.elements.some((e) => e.wave) && !doc.drives.length && !doc.frees.length && doc.time === null;
/** How long what moves goes on: of a wave alone, four times round. */
export const endOf = (doc: Doc): number => doc.time ?? Math.max(...doc.elements.map((e) => (e.wave ? 4 / e.wave.hz : 0)), 1.25 * Math.max(0, ...[...doc.drives, ...doc.frees].flatMap((d) => d.on.map((r) => r[1]))));
/** The author's words in another language, by what they are for. Zooms, notes and captions go in their order. */
type Words = { line: number; fixed: Partial<Fixed>; at: Map<string, number>; title?: string; names: Map<string, { text: string; line: number }>; zoom: string[]; /** What there is to see in each zoom. */ seen: (string | undefined)[]; note: string[]; measure: string[]; frame: string[]; step: string[]; calc: string[]; need: [string, string][]; why: [string, string][]; care: [string, string][]; more: [string, string][] };
/** Reads the text, with the author's words in the language asked for where they are written in it. A line that cannot be read is told in `diagnostics`; the others still count. */
export function parse(source: string, lang?: Lang): Doc {
  const doc: Doc = { title: "", power: new Map(), elements: [], pins: [], parts: new Map(), ports: new Map(), frames: [], hints: [], drives: [], frees: [], sends: [], time: null, show: { sliders: [], toggles: [], waves: [], zooms: [], measures: [], notes: [], response: null, xy: null, at: null }, learn: { needs: [], asides: [], steps: [], calcs: [] }, style: {}, lang: "en", langs: [], words: {}, wordLines: new Map(), diagnostics: [] };
  const names = new Map<string, number>();
  let section = "", words: Words | null = null;
  const texts = new Map<Lang, Words>(), learnt: Raw[] = [];

  source.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((raw, k) => {
    const line = k + 1;
    const say = (severity: Diagnostic["severity"], message: string) => { doc.diagnostics.push({ line, severity, message }); };
    const error = (message: string) => say("error", message);
    const all = tokens(raw);
    if (!all) return error("a quote is not closed");
    if (!all.length) return;
    const notes = all.filter((t) => t.quoted).map((t) => t.text);
    const w = all.filter((t) => !t.quoted).map((t) => t.text);
    const head = w[0] ?? "";

    if (head.startsWith("@")) {
      section = head.slice(1);
      words = null;
      if (section === "text") {
        const to = langOf(w[1] ?? "");
        if (!to) return say("warning", `@text is followed by a language, one of ${LANGS.join(", ")}: passed over`);
        words = texts.get(to) ?? { line, fixed: {}, at: new Map(), names: new Map(), zoom: [], seen: [], note: [], measure: [], frame: [], step: [], calc: [], need: [], why: [], care: [], more: [] };
        texts.set(to, words);
      } else if (!["layout", "style", "drive", "show", "learn"].includes(section)) say("warning", `unknown section @${section}: passed over`);
      return;
    }
    // what is wrong with the look never stops the circuit from being drawn: warnings only
    if (section === "layout") {
      const m = /^([^.]+)(\.label)?$/.exec(head);
      const shift = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(w[2] ?? "");
      if (m && w.length === 2 && (w[1] === "left" || w[1] === "right") && !m[2]) doc.hints.push({ target: m[1]!, label: false, side: w[1], line });
      else if (m && w.length === 3 && w[1] === "shift" && shift) doc.hints.push({ target: m[1]!, label: !!m[2], shift: [Number(shift[1]), Number(shift[2])], line });
      else say("warning", "a layout line is NAME left|right or NAME[.label] shift X,Y: passed over");
      return;
    }
    if (section === "style") {
      const allowed = STYLE[head as keyof typeof STYLE] as readonly string[] | undefined;
      if (!allowed) say("warning", `unknown style ${head}: passed over`);
      else if (head === "lang" && langOf(w[1] ?? "")) doc.style.lang = langOf(w[1]!)!;
      else if (!allowed.includes(w[1] ?? "")) say("warning", `${head} is one of ${allowed.join(", ")}: passed over`);
      else (doc.style as Record<string, string>)[head] = w[1]!;
      return;
    }
    if (section === "text") {
      if (!words) return;
      if (head === "word") {
        const key = w[1] as Key, was = LANGS.map((k) => WORDS[k]![key])[0], now = notes[0];
        if (was === undefined || now === undefined || w.length !== 2) return say("warning", was === undefined && w[1] ? `there is no fixed word ${w[1]}: passed over` : 'a word line is word KEY "TEXT", with a KEY of lang/en.json: passed over');
        if (placesIn(now) !== placesIn(was)) return say("warning", `${key} has to hold ${placesIn(was).split(",").filter(Boolean).map((k) => `{${k}}`).join(" and ") || "no {0}"}, as in lang/en.json: passed over`);
        words.fixed[key] = now; words.at.set(key, line);
      } else if (head === "title") words.title = notes[0] ?? w.slice(1).join(" ");
      else if ((head === "zoom" || head === "note" || head === "measure" || head === "frame" || head === "step" || head === "calc") && w.length === 1 && notes.length === 1) words[head].push(notes[0]!);
      else if (head === "zoom" && w.length === 1 && notes.length === 2) { words.zoom.push(notes[0]!); words.seen[words.zoom.length - 1] = notes[1]; }
      else if ((head === "need" || head === "why" || head === "care" || head === "more") && w.length === 1 && notes.length === 2) words[head].push([notes[0]!, notes[1]!]);
      else if (head && w.length === 1 && notes.length === 1) words.names.set(head, { text: notes[0]!, line });
      else say("warning", 'a line here is title TEXT, NAME "TEXT", PART.PIN "TEXT", zoom "NAME" ["WHAT THERE IS TO SEE"], note "TEXT", measure "TEXT", frame "TEXT", step "TEXT", calc "TEXT", need, why, care or more "NAME" "TEXT", or word KEY "TEXT": passed over');
      return;
    }
    if (section === "drive") {
      const bus = busOf(w);
      if (!bus) return readDrive(doc, line, w, say);
      const send = readSend(bus, all, line, parseValue);
      if (typeof send === "string") say("warning", `${send}: passed over`); else doc.sends.push(send);
      return;
    }
    if (section === "show") return readShow(doc, line, w, notes, say);
    if (section === "learn") {
      if (head === "need" && w.length > 1 && !notes.length) doc.learn.needs.push(...w.slice(1).map((key) => ({ key, line })));
      else if (head === "need" && w.length === 1 && notes.length === 2) doc.learn.needs.push({ title: notes[0]!, text: notes[1]!, line });
      else if ((head === "why" || head === "care" || head === "more") && w.length === 1 && notes.length === 2) doc.learn.asides.push({ kind: head, title: notes[0]!, text: notes[1]!, line });
      else if (head === "step" && notes.length === 1) learnt.push({ step: { words: w.slice(1), text: notes[0]! }, line });
      else if (head === "calc" && notes.length === 1 && w.length > 1) learnt.push({ calc: w[2] === "=" ? { name: w[1]!, of: w.slice(3).join(" "), text: notes[0]! } : { name: "", of: w.slice(1).join(" "), text: notes[0]! }, line });
      else say("warning", 'a line here is need KEY ..., need "NAME" "TEXT", why "NAME" "TEXT", care "NAME" "TEXT", more "NAME" "TEXT", step [TIME] [NAME=VALUE ...] "TEXT" or calc [NAME =] SUM [UNIT] "TEXT": passed over');
      return;
    }
    if (section) return;

    const net = (name: string | undefined): string | null => {
      if (name === "0") return GND;
      if (name && NAME.test(name)) return name;
      error(name ? `${name} is not a name for a net` : "a net is missing");
      return null;
    };
    if (head === "title") {
      doc.title = notes[0] ?? w.slice(1).join(" ");
    } else if (head === "power") {
      const name = net(w[1]);
      const under = w[2]?.startsWith("-"), much = parseValue((w[2] ?? "").replace(/^-/, ""), "V"), volts = under && much ? -much : much;
      if (!name) return;
      if (name === GND) return error("GND is the 0 V everything is measured from, not a supply");
      if (volts === null) return error(`power ${name} needs a voltage, such as 3.3 or -5`);
      if (doc.power.has(name)) return error(`${name} is already a supply`);
      doc.power.set(name, volts);
    } else if (head === "port") {
      const name = net(w[1]);
      if (name && !doc.ports.has(name)) doc.ports.set(name, line);
    } else if (head === "frame") {
      if (notes.length !== 1 || !notes[0] || w.length < 2) return error('a frame is frame "NAME" and what it is round, such as frame "TVS diode" D1 C1');
      doc.frames.push({ name: notes[0], refs: w.slice(1), line });
    } else if (head === "part") {
      const cut = w.indexOf("max"), words = w.slice(2, cut < 0 ? undefined : cut), type = words.find((t) => /^(?:(?:74[A-Z]*|[A-Z]{2,})\d+|24[A-Z]+\d+|W25Q\d+|HC-SR04|A\d{4}|L\d{3})/.test(t)), far = !!logicOf(type)?.far, tilt = !!logicOf(type)?.tilt, sensed = unitOfPart({ ...(logicOf(type)?.lit && { lit: true }), ...(far && { far: true }), ...(tilt && { tilt: true }) }), degrees = logicOf(type)?.warm || logicOf(type)?.lit || far || tilt ? words.find((t) => parseValue(t, sensed) !== null && !/V$/.test(t)) : undefined, share = logicOf(type)?.damp ? words.find((t) => parseValue(t, "%") !== null && t.endsWith("%")) : undefined, air = logicOf(type)?.press ? words.find((t) => /^\d+(?:\.\d+)?hPa$/.test(t)) : undefined, sees = logicOf(type)?.eye ? words.find((t) => t !== type && NAME.test(t) && parseValue(t, "V") === null) : undefined, own = words.filter((t) => t !== type && t !== sees && t !== degrees && t !== share && t !== air), max = cut < 0 ? {} : pinLimits(w.slice(cut + 1)), volts = own[0] === undefined ? null : parseValue(own[0], "V");
      if (!w[1] || w[1].includes(".") || own.length > 1 || (own.length && !volts) || !max || w.length < 3) return error("a part is PART VOLTS max VALUES, such as part MCU 3.3V max 3.6V 30mA, or max High 10mA Low 20mA");
      if (doc.parts.has(w[1])) return error(`${w[1]} is already on line ${doc.parts.get(w[1])!.line}`);
      if (type && !logicOf(type) && !meterOf(type)) return error(`what is inside a ${type} is not known here: there are ${TYPES.join(", ")}`);
      const damp = logicOf(type)?.damp && (share === undefined ? 50 : parseValue(share, "%")!);
      if (typeof damp === "number" && (damp < 0 || damp > 100)) return error(`${share} is not how damp it can be: from 0% to 100%`);
      const press = logicOf(type)?.press && (air === undefined ? 1013 : parseFloat(air));
      if (typeof press === "number" && (press < 300 || press > 1100)) return error(`${air} is not what a ${type} can measure: that goes from 300hPa to 1100hPa`);
      const lit = logicOf(type)?.lit, warm = (logicOf(type)?.warm || lit || far || tilt) && (degrees === undefined ? (lit ? 300 : far ? 20 : tilt ? 0 : 25) : parseValue(degrees, sensed)!);
      if (typeof warm === "number" && (lit ? warm < 0 : far ? warm < logicOf(type)!.far!.least || warm > logicOf(type)!.far!.most : tilt ? Math.abs(warm) > 180 : warm < -273 || warm > 255)) return error(`${degrees} is not what a ${type} can measure`);
      doc.parts.set(w[1], { volts, max, ...(type && { type }), ...(typeof warm === "number" && { warm, ...(lit && { lit }), ...(far && { far: true }), ...(tilt && { tilt: true }) }), ...(sees && { sees }), ...(typeof damp === "number" && { damp }), ...(typeof press === "number" && { press }), line });
    } else if (head === "pin") {
      const m = /^([^.]+)\.([^.]+)$/.exec(w[1] ?? "");
      if (!m) return error("a pin is PART.PIN NET KIND, such as pin MCU.SDA SDA open-drain");
      const on = net(w[2]);
      if (!on) return;
      if (!PINS.includes(w[3] as PinKind)) return error(`a pin's kind is one of ${PINS.join(", ")}`);
      if (doc.pins.some((p) => p.part === m[1] && p.name === m[2])) return error(`${w[1]} is already there`);
      let ohms: number | null = null, volts: number | null = null, bits = w[3] === "analog" ? BITS : 0;
      for (const text of w.slice(4)) {
        const long = /^(\d+)bit$/.exec(text);
        if (long && bits && Number(long[1]) >= 1 && Number(long[1]) <= 24) { bits = Number(long[1]); continue; }
        if (w[3] === "power") return error(`${text} is not understood here: a power pin takes no value`);
        const v = /V$/.test(text) ? parseValue(text, "V") : null, o = v === null ? parseValue(text, "Ω") : null;
        if (v === null && (w[3] === "input" || w[3] === "analog" || !o)) return error(`${text} is not understood here: a pin takes its voltage, such as 3.3V, one that drives its resistance, such as 50, and an analog one its bits, such as 12bit`);
        if (v !== null) volts = v; else ohms = o;
      }
      doc.pins.push({ part: m[1]!, name: m[2]!, net: on, kind: w[3] as PinKind, ohms, volts, ...(bits && { bits }), note: notes[0] ?? "", line });
    } else {
      const form = /^([A-Z]+)\d/.exec(head)?.[1] ?? "", named: Kind | undefined = Object.hasOwn(PREFIX, form) ? PREFIX[form as keyof typeof PREFIX] : undefined;
      const kind = named === "F" && /^[A-Z]+\d/.test(w[3] ?? "") ? "CF" : named; // with the name of a resistor it is a source, as in SPICE, and no fuse
      if (!kind) return error(`${head || "this"} is no part: names begin with ${Object.keys(PREFIX).join(", ")} and a number, or the line with title, power, part, pin or port`);
      if (names.has(head)) return error(`${head} is already on line ${names.get(head)}`);
      if (kind === "OP" || kind === "GATE" || kind === "REG" || kind === "PC" || kind === "SSR" || kind === "T" || kind === "CMC" || kind === "FF" || kind === "TMR" || kind === "TS" || kind === "ID") {
        const chip = readChip(head, kind, form, w.slice(1), net, notes[0] ?? "", line, error);
        if (chip) { names.set(head, line); doc.elements.push(chip); }
        return;
      }
      const known = (n: string | undefined) => n !== undefined && !/^[\d.]+m?V?$|^(max|assumed|".*)$/.test(n); // a shunt reference with its middle end left out has that at its first
      const count = ["Q", "M", "J", "VR", "TH"].includes(kind) || (kind === "REF" && (known(w[3]) || w[3] === "0")) ? 3 : 2, a = net(w[1]), b = net(w[2]), more = count === 3 ? [net(w[3])] : [];
      if (!a || !b || more.includes(null)) return;
      const nets = [a, b, ...(more as string[])] as Element["nets"], twice = nets.find((x, i) => nets.indexOf(x) !== i && !(count === 3 && a !== nets[2])); // a base, a gate or a wiper may be joined to another end
      if (twice) return error(`${count === 2 ? "both" : "two"} ends of ${head} are on ${twice}`);
      let by: Element["by"], taper: Element["taper"];
      const own = w.slice(count + 1), at = own.indexOf("by");
      if (at >= 0 && (kind === "SW" || form === "SPDT")) { // the contact of a relay
        const [, of, much] = own.splice(at, 3), unit = /[AV]$/.exec(much ?? "")?.[0] as "A" | "V" | undefined, most = unit ? parseValue(much!, unit) : null;
        if (!of || !unit || !most) return error(`by is followed by what moves ${head} and from what on: a coil and its current, such as by L1 50mA, or a net and its voltage, such as by SEL 1.5V`);
        by = { of: of === "0" ? GND : of, at: most, unit };
      }
      let from: Element["from"];
      if (kind === "E" || kind === "G") {
        const [c, d] = own.splice(0, 2).map(net);
        if (!c || !d || c === d || own.length !== 1) return error(`${head} needs the two nets it goes by, and how many times their voltage it gives, such as ${head} ${a} ${b} IN GND ${kind === "E" ? "10" : "40mS"}`);
        from = { nets: [c, d] };
      } else if (kind === "H" || kind === "CF") {
        const ref = own.shift();
        if (!ref || own.length !== 1) return error(`${head} needs the resistor whose current it goes by, and how many times that it gives, such as ${head} ${a} ${b} R1 ${kind === "H" ? "1k" : "100"}`);
        from = { nets: [a, b], ref };
      }
      const rest = own, assumed = rest.includes("assumed"), type = { Q: "pnp", M: "pmos", J: "pjf", D: "schottky", C: "polar" }[kind as string], is = rest.includes(type ?? " "), digital = kind === "Q" ? rest.findIndex((t) => /^DT[AC]\d/.test(t)) : -1, typed = digital < 0 ? undefined : Object.keys(DIGITAL).find((n) => rest[digital]!.startsWith(n)), inner = typed ? { name: typed, ohms: DIGITAL[typed]!.ohms } : undefined, p = (is && count === 3) || !!(typed && DIGITAL[typed]!.p);
      if (digital >= 0 && !typed) return error(`${rest[digital]} is not known: the transistors with resistors inside are ${Object.keys(DIGITAL).join(", ")}`);
      if (inner) { rest.splice(digital, 1); if (is && !DIGITAL[inner.name]!.p) return error(`a ${inner.name} is an NPN, not a pnp`); }
      const cut = rest.indexOf("max"), said = (t: string) => ("AVW".includes(t.at(-1)!) && /^[\d.]/.test(t)), top = cut < 0 ? 0 : rest.slice(cut + 1).findIndex((t) => !said(t)), end = cut < 0 ? 0 : top < 0 ? rest.length : cut + 1 + top;
      const max = cut < 0 ? {} : limits(rest.slice(cut + 1, end), "AVW");
      if (!max) return error(`max is followed by what ${head} can stand, with units, such as max 30mA`);
      const values = rest.filter((_, k) => cut < 0 || k < cut || k >= end).filter((t) => t !== "assumed" && t !== type && t !== { Q: "npn", M: "nmos", J: "njf" }[kind as string]);
      const unit = UNIT[kind];
      let wave: Wave | undefined, beta: number | undefined;
      let value: number | null = null, ohms: number | null = null, amps: number | null = null, volts: number | null = null;
      let start: number | undefined;
      if (kind === "MOT") {
        // the voltage it is made for, what it takes while it turns, what it would take held still, and how long it takes to come up to speed
        const take = (is: RegExp, unit: string) => { const at = values.findIndex((t) => is.test(t)); return at < 0 ? undefined : parseValue(values.splice(at, 1)[0]!, unit); };
        const long = take(/s$/, "s"), at = take(/V$/, "V"), runs = take(/A$/, "A"), held = take(/A$/, "A");
        if (!at || !runs || !held || held <= runs || long === null || long === 0 || values.length) return error(`${head} needs its voltage, the current it takes while it turns and the larger one held still, and may say how long it takes to come up to speed, such as 6V 100mA 1A 50ms`);
        volts = at; value = runs; amps = held; start = long ?? RUN_UP;
      }
      if (kind === "LOAD") {
        const long = form === "LAMP" ? values.findIndex((t) => /s$/.test(t)) : -1;
        if (long >= 0) { // a lamp with a filament: how long it takes to glow
          start = parseValue(values.splice(long, 1)[0]!, "s") ?? 0;
          if (!start) return error(`${head} may say how long its filament takes to glow, such as 100mA 5V 50ms`);
        }
        const at = values.findIndex((t) => /V$/.test(t));
        if (at >= 0) volts = parseValue(values.splice(at, 1)[0]!, "V");
        if (!values.length || !volts) return error(`${head} needs the current it takes and at what voltage, such as 10mA 3.3V`);
      }
      if (by?.unit === "V" && values.length) { // what such a switch has while it is closed
        ohms = parseValue(values.pop()!, "Ω");
        if (!ohms || values.length) return error(`${head} may say what it has while it is closed, such as by SEL 1.5V 70`);
      }
      if (form === "SPDT" && values.length) return error(`${values[0]} is not understood here: ${head} takes no value`);
      if (kind === "VR" && form !== "SPDT") {
        const at = values.findIndex((t) => t.endsWith("%")), curve = values.findIndex((t, k) => k > 0 && /^[ABC]$/.test(t));
        if (curve > 0) taper = values.splice(curve, 1)[0] as "A" | "B" | "C";
        value = at < 0 ? 50 : parseValue(values.splice(at, 1)[0]!, "%");
        ohms = values.length === 1 ? parseValue(values.pop()!, "Ω") : null;
        if (value === null || value > 100 || !ohms || values.length) return error(`${head} needs what it has from end to end, and may say how far it is turned and its taper, such as 10k 50% or 10k 50% A`);
      }
      if (kind === "V" || kind === "I") {
        // what a sine wave goes up and down by, and how often, after what it does so around; and the resistance inside a battery
        let under = false;
        const unit = UNIT[kind]!, take = (is: RegExp, unit: string) => { const at = values.findIndex((t) => is.test(t)); return at < 0 ? undefined : parseValue(values.splice(at, 1)[0]!.replace(/^(±|\+-)/, ""), unit); };
        const shape = (["square", "triangle"] as const).find((s) => values.includes(s)), duty = shape === "square" ? take(/%$/, "%") : undefined, ends = values.find((t) => t.includes(".."));
        if (shape) values.splice(values.indexOf(shape), 1);
        if (ends) { // from here to there is so much around its middle
          const [low, high, more] = values.splice(values.indexOf(ends), 1)[0]!.split("..").map((t) => { const v = parseValue(t.replace(/^-/, ""), unit); return v !== null && t.startsWith("-") ? -v : v; });
          if (low == null || high == null || more !== undefined || low >= high) return error(`${ends} is not from one ${kind === "V" ? "voltage" : "current"} up to another, such as ${kind === "V" ? "0V..5V" : "0A..1mA"}`);
          values.push(`±${(high - low) / 2}${unit}`, `${Math.abs(high + low) / 2}${unit}`);
          if (high + low < 0) under = true;
        }
        const deg = values.findIndex((t) => /^-?\d+(\.\d+)?deg$/.test(t)), ahead = deg < 0 ? 0 : Number(values.splice(deg, 1)[0]!.slice(0, -3));
        if (deg >= 0 && (shape || !values.some((t) => /Hz$/.test(t)) || Math.abs(ahead) > 360)) return error(`${head} may say only of a sine wave how far it is ahead, from -360deg to 360deg, such as ±141V 50Hz -120deg`);
        const hz = take(/Hz$/, "Hz"), top = take(/^(±|\+-)/, unit), middle = take(new RegExp(`${unit}$`), unit);
        const inside = kind === "V" && values.length ? take(/^/, "Ω") : undefined;
        ohms = inside ?? null;
        if ([hz, top, middle, inside].includes(null) || hz === 0 || top === 0 || (hz === undefined) !== (top === undefined) || (middle ?? top) === undefined || (shape && !hz) || duty === null || (duty !== undefined && (duty <= 0 || duty >= 100)) || values.length) return error(`${head} needs the ${kind === "V" ? "voltage" : "current"} it gives, such as ${kind === "V" ? "3V, and may have a resistance, such as 3V 10" : "1mA"}, or a wave, such as ${kind === "V" ? "±1V 1kHz, 1.65V ±1V 1kHz or 0V..5V 1kHz square 30%" : "±1mA 1kHz or 0A..2mA 1kHz square"}`);
        if (hz && top) { wave = { middle: (under ? -1 : 1) * (middle ?? 0), top, hz, ...(shape && { shape }), ...(shape === "square" && { duty: (duty ?? 50) / 100 }), ...(ahead && { ahead }) }; value = top; } else value = middle!;
      }
      if (kind === "NTC" || kind === "LDR") {
        const at = values.findIndex((t) => /C$|lx$/.test(t)), b = values.findIndex((t) => /^B\d+$/.test(t));
        value = at < 0 ? (kind === "NTC" ? 25 : LUX) : parseValue(values[at]!, UNIT[kind]!);
        if (kind === "NTC") beta = b < 0 ? BETA : Number(values[b]!.slice(1));
        const left = values.filter((_, k) => k !== at && (k !== b || kind === "LDR"));
        ohms = left.length === 1 ? parseValue(left[0]!, "Ω") : null;
        if (value === null || !ohms || beta === 0 || (kind === "LDR" ? value <= 0 : value <= -273)) return error(`${head} needs its resistance ${kind === "NTC" ? "at 25 °C, and may say how warm it is and how steeply it goes with that, such as 10k 40C B3950" : `at ${LUX} lx, and may say how much light there is, such as 10k 100lx`}`);
        values.length = 0;
      }
      if (kind === "PT" || kind === "PD") {
        const at = values.findIndex((t) => t.endsWith("lx"));
        value = at < 0 ? LIT : parseValue(values.splice(at, 1)[0]!, "lx");
        amps = values.length === 1 ? parseValue(values.pop()!, "A") : null;
        if (!value || !amps || values.length) return error(`${head} needs the current it gives at ${LIT} lx, and may say how much light there is, such as 30uA 500lx`);
      }
      if (kind === "PV") {
        // what it has with nothing connected, what it gives into a short, and how much of the full sun there is
        const take = (is: RegExp, unit: string) => { const at = values.findIndex((t) => is.test(t)); return at < 0 ? null : parseValue(values.splice(at, 1)[0]!, unit); };
        value = values.some((t) => t.endsWith("%")) ? take(/%$/, "%") : 100; volts = take(/V$/, "V"); amps = take(/A$/, "A");
        if (value === null || value > 100 || !volts || !amps || values.length) return error(`${head} needs its voltage with nothing connected and its current into a short, and may say how much light there is, such as 6V 100mA 50%`);
      }
      if (kind === "TL") {
        // what it is like to a wave, and how long one takes to its other end
        const at = values.findIndex((t) => /s$/.test(t));
        value = at < 0 ? null : parseValue(values.splice(at, 1)[0]!, "s"); ohms = values.length === 1 ? parseValue(values.pop()!, "Ω") : null;
        if (!value || !ohms || values.length) return error(`${head} needs its impedance and how long a wave takes through it, such as 50 5ns`);
      }
      if (kind === "PTC") {
        value = values.length === 1 ? parseValue(values.pop()!, "A") : null;
        if (!value) return error(`${head} needs the current it lets through for ever, such as 500mA`);
      }
      if (kind === "F") {
        const amps = values.length === 1 ? parseValue(values.pop()!, "A") : null;
        if (!amps) return error(`${head} needs the current it is made for, such as 500mA`);
        value = amps; max.A ??= amps;
      }
      if (kind === "J") {
        // the voltage of its gate at which it stops, with its sign or without, and its current with none
        const at = values.findIndex((t) => /A$/.test(t));
        if (at >= 0) { amps = parseValue(values.splice(at, 1)[0]!, "A"); if (!amps) return error(`${head} may say what it carries with its gate at its source, such as 5mA`); }
        if (values[0]) { value = parseValue(values.shift()!.replace(/^-/, ""), "V"); if (!value) return error(`${head} may say at what voltage of its gate it stops, such as -2V`); }
      }
      if (form === "IGBT") {
        // the voltage of its gate at which it begins, and what is left across it at a current
        const at = values.findIndex((t) => /A$/.test(t)), many = at < 0 ? undefined : parseValue(values.splice(at, 1)[0]!, "A"), left = many === undefined ? undefined : parseValue(values.splice(1, 1)[0] ?? "", "V");
        if (p || many === null || many === 0 || left === null || (left !== undefined && left <= IGBT_KNEE)) return error(`${head} may say at what voltage of its gate it begins, and what is left across it at what current, more than ${IGBT_KNEE} V, such as 5V 1.7V 20A`);
        if (many && left) { amps = many; volts = left; }
      }
      if (kind === "REF" && nets[1] === nets[0]) nets.splice(1, 1);
      if (kind === "TH" && values.length === 2) { // and the current it takes to stay on
        amps = /A$/.test(values[1]!) ? parseValue(values.pop()!, "A") : null;
        if (!amps) return error(`${head} may say what its gate takes to turn it on and what it needs to stay on, such as 5mA 10mA`);
      }
      if (kind === "LED" && values.length === 2) {
        amps = parseValue(values[1]!, "A");
        if (!amps) return error(`${values[1]} is not a current in A, at which ${head} has its voltage`);
        values.pop();
      }
      if ((kind === "L" || (kind === "M" && form !== "IGBT")) && values.length === 2) {
        ohms = parseValue(values[1]!, "Ω");
        if (ohms === null) return error(`${values[1]} is not a value in Ω`);
        values.pop();
      }
      if (values.length > (unit !== undefined ? 1 : 0)) return error(`${values.at(-1)} is not understood here`);
      if (unit !== undefined && values[0] !== undefined) {
        value = parseValue(values[0], unit);
        if (value === null) return error(`${values[0]} is not a value${unit && ` in ${unit}`}`);
        if (kind === "D" && is && form === "D") return error(`${head} is a Schottky diode or a Zener diode, not both`);
        if (kind === "D" && form !== "VDR" && (value < 1 || value > 60)) return error(`${head} is a Zener diode by its ${values[0]}: from 1 V to 60 V`);
      }
      if (form === "TVS" && (value === null || is)) return error(`${head} needs the voltage it holds back, either way, such as 6V`);
      if (form === "VDR" && (value === null || is || value < 10 || value > 2000)) return error(`${head} needs the voltage at which it carries 1 mA, either way, from 10 V to 2 kV, such as 270V`);
      if (form === "DIAC" && (value === null || is || value < 10)) return error(`${head} needs the voltage at which it turns on, either way, from 10 V to 60 V, such as 32V`);
      names.set(head, line);
      doc.elements.push({ ref: head, kind, nets, value, ohms, amps, volts, max, assumed, p, ...(is && !p && !isGated(kind) && { form: type as "schottky" }), ...(form === "BAT" && { form: "battery" as const }), ...(form === "SPDT" && { form: "spdt" as const }), ...(by && { by }), ...(from && { from }), ...(taper && { taper }), ...(start && { start }), ...(inner && { inner }), ...(Object.hasOwn(LOOKS, form) && { form: LOOKS[form as keyof typeof LOOKS] }), ...(wave && { wave }), ...(beta && { beta }), note: notes[0] ?? "", line });
    }
  });

  for (const [name, part] of doc.parts) {
    const own = doc.pins.filter((p) => p.part === name);
    if (!own.length) doc.diagnostics.push({ line: part.line, severity: "warning", message: `${name} has no pins: passed over` });
    for (const p of own) if (p.kind !== "power") p.volts ??= part.volts;
    const logic = logicOf(part.type), meter = meterOf(part.type), wrong = (line: number, message: string) => { doc.diagnostics.push({ line, severity: "error", message }); };
    if (meter && own.length) {
      const { plus, minus, pins } = meter, [one, two] = [plus, minus].map((n) => own.find((p) => p.name === n)), kinds: Record<string, PinKind> = { [plus]: "analog", [minus]: "analog", ...pins };
      for (const p of own) if (p.kind !== "power") { const kind = kinds[p.name]; if (!kind) wrong(p.line, `an ${part.type} has no ${p.name}: it has ${Object.keys(kinds).join(", ")}`); else if (p.kind !== kind) wrong(p.line, `${p.name} of an ${part.type} is ${kind}`); }
      if (!one || !two) { wrong(part.line, `${name} needs both ${plus} and ${minus}: it measures the voltage between them`); continue; }
      delete one.bits; delete two.bits;
      one.reads = { ...meter.shunt, from: two.net }; two.reads = meter.bus.at ? { step: 1e-3, most: meter.bus.most } : { step: meter.bus.step, most: meter.bus.most };
      for (const p of own) if (p.name === meter.bus.at) { delete p.bits; p.reads = { step: meter.bus.step, most: meter.bus.most }; }
    }
    if (!logic || !own.length) continue;
    if (logic.reads) { // a converter: its numbers go up to the voltage it is told
      const { pins, bits, against, own: ref } = logic.reads, top = own.find((p) => p.name === against)?.net;
      if (ref && pins.length > 2) {
        const used = own.filter((p) => pins.includes(p.name));
        if (!used.length) { wrong(part.line, `${name} needs one of its ${pins.join(", ")}: that is what it measures`); continue; }
        for (const p of used) { delete p.bits; p.reads = { step: 1e-3, most: 100 }; }
      } else if (ref) { // against a reference of its own: the voltage between its two pins
        const [plus, minus] = pins.map((n) => own.find((p) => p.name === n));
        if (!plus) { wrong(part.line, `${name} needs its ${pins[0]}: that is what it measures`); continue; }
        for (const p of [plus, minus]) if (p) { delete p.bits; p.reads = { step: 1e-3, most: p === plus ? ref : 100, ...(p === plus && minus && { from: minus.net }) }; }
      } else if (logic.reads.pairs) {
        const used = own.filter((p) => pins.includes(p.name));
        if (!used.length) { wrong(part.line, `${name} needs its ${pins.slice(0, 2).join(" and ")}: that is what it measures`); continue; }
        for (const p of used) { const k = pins.indexOf(p.name), minus = k % 2 ? undefined : own.find((q) => q.name === pins[k + 1]); delete p.bits; p.reads = { step: minus ? 1e-6 : 1e-3, most: 100, ...(minus && { from: minus.net }) }; }
      } else for (const p of own) if (pins.includes(p.name)) { p.bits = bits; if (top !== undefined && doc.power.has(top)) p.volts = doc.power.get(top)!; }
    }
    if (logic.feed) { // its input is a supply or a net that holds one; a regulator is told by its name or its voltage what it gives
      const { from, to, drop } = logic.feed, [supply, end] = [from, to].map((n) => own.find((p) => p.name === n));
      if (supply?.kind !== "power" || !end) { wrong((supply ?? part).line, `${name} needs its ${from}, as a power pin, and its ${to}`); continue; }
      end.gated = true;
      end.volts = drop === undefined ? doc.power.get(supply.net) ?? null : namedVolts(part.type!) ?? part.volts;
      if (drop !== undefined && !end.volts) { wrong(part.line, `${name} needs the voltage it gives, as in ${part.type}-3.3 or part ${name} 3.3V ${part.type}`); continue; }
    }
    if (logic.guard) {
      const { from, to, set, flag } = logic.guard, [supply, end, iset] = [from, to, set].map((n) => own.find((p) => p.name === n));
      if (!supply || !end || !iset) { wrong(part.line, `${name} needs its ${from}, ${to} and ${set}, the first of them as a power pin`); continue; }
      delete iset.bits; iset.sets = true; end.gated = true; end.volts = doc.power.get(supply.net) ?? null;
      for (const p of own) if (p.name === flag) p.ohms ??= 100;
      if (!doc.elements.some((e) => e.kind === "R" && e.nets.includes(iset.net) && e.nets.includes(GND))) { wrong(iset.line, `${name} needs a resistor from ${iset.net} to GND: that says how much it lets through`); continue; }
    }
    if (logic.charge) {
      const { from, to, set, volts } = logic.charge, [supply, end, prog] = [from, to, set].map((n) => own.find((p) => p.name === n));
      if (supply?.kind !== "power" || !end || !prog) { wrong(part.line, `${name} needs its ${from}, ${to} and ${set}, the first of them as a power pin`); continue; }
      delete prog.bits; prog.sets = true; end.gated = true; end.volts = volts;
      for (const p of own) if (p.name === "STAT" || logic.drains?.includes(p.name)) p.ohms ??= 100; else if (logic.pulls && logic.both?.includes(p.name)) p.ohms ??= logic.pulls;
      if (!doc.elements.some((e) => e.kind === "R" && e.nets.includes(prog.net) && e.nets.includes(GND))) { wrong(prog.line, `${name} needs a resistor from ${prog.net} to GND: that says with how much it charges`); continue; }
    }
    if (logic.grid && !logic.grid.set) { if (own.find((p) => p.name === logic.follows)?.kind !== "power") { wrong(part.line, `${name} needs its ${logic.follows}, as a power pin: that is where its LEDs get their current from`); continue; } }
    else if (logic.grid) {
      const set = own.find((p) => p.name === logic.grid!.set), supply = own.find((p) => p.name === logic.follows);
      if (!set || !supply || !doc.elements.some((e) => e.kind === "R" && e.nets.includes(set.net) && e.nets.includes(supply.net))) { wrong((set ?? part).line, `${name} needs a resistor from its ${logic.grid.set} to its ${logic.follows}: that says with how much it lights`); continue; }
      delete set.bits; set.sets = true;
    }
    if (logic.watch) { const cs = own.find((p) => p.name === logic.watch!.at); if (cs) { delete cs.bits; cs.reads = { step: 1e-3, most: 100 }; } }
    if (logic.watch && !own.some((p) => p.name === "CS")) { wrong(part.line, `${name} needs its CS too: that is where it sees how much flows`); continue; }
    if (logic.pair) {
      const { plus, minus, drives } = logic.pair, [one, two] = [plus, minus].map((n) => own.find((p) => p.name === n));
      if (!one || !two || one.kind !== two.kind) { wrong((one ?? two ?? part).line, `${name} needs both ${plus} and ${minus}, two inputs or two outputs: it goes by the voltage between them`); continue; }
      for (const p of [one, two]) if (p.kind === "output") p.ohms ??= drives;
    }
    if (logic.passes) for (const p of own) if (logic.passes.from[p.name]) p.gated = true;
    if (logic.mux) for (const { common, ways } of logic.mux.groups) { // from one of some to another, or the other way
      const one = own.find((p) => p.name === common), all = own.filter((p) => ways.includes(p.name));
      if (!one && !all.length) continue;
      if (!one || !all.length || all.some((p) => p.kind === one.kind)) { wrong((one ?? all[0]!).line, `${name} needs its ${common} and some of ${ways[0]} to ${ways.at(-1)}, that one an output and those inputs, or the other way round`); continue; }
      for (const p of ways.length > 1 ? all : [one, ...all]) { p.gated = true; if (logic.amp) p.through = true; }
    }
    if (logic.eye) { const { sees } = part; if (!sees || doc.elements.find((e) => e.ref === sees)?.kind !== "LED") { wrong(part.line, `${name} needs the LED whose light it gets, such as part ${name} 3.3V ${part.type} LED1`); continue; } }
    if (logic.tap) for (const p of own) { const { tap } = logic, k = (["a", "w", "b"] as const).find((k) => tap[k] === p.name); if (k) { p.gated = true; p.through = true; p.tap = k; } }
    if (logic.sides) {
      const lone = [...new Set(own.flatMap((p) => logic.sides![p.name] ?? []))].find((n) => { const one = own.find((p) => p.name === n); return one?.kind !== "power" || !doc.power.has(one.net); });
      if (lone) { wrong(part.line, `${name} needs its ${lone}, as a power pin on a supply: that is what one side of it goes by`); continue; }
      for (const p of own) if (logic.sides[p.name]) p.volts = doc.power.get(own.find((o) => o.name === logic.sides![p.name])!.net)!;
    }
    if (logic.gives) {
      const { pins, against, ohms } = logic.gives, top = (name: string | undefined) => own.find((p) => p.name === name);
      for (const p of own) if (pins.includes(p.name)) p.ohms ??= ohms;
      const lone = against?.find((n, k) => top(pins[k]) && (top(n)?.kind !== "power" || !doc.power.has(top(n)!.net)));
      if (lone) { wrong((top(lone) ?? part).line, `${name} needs its ${lone}, as a power pin on a supply: its voltage goes up to that`); continue; }
    }
    if (logic.follows && own.find((p) => p.name === logic.follows)?.kind !== "power") { wrong(part.line, `${name} needs its ${logic.follows}, as a power pin: that is what it looks at`); continue; }
    if (logic.asks) {
      const { to, set, ohms } = logic.asks, end = own.find((p) => p.name === to), told = own.find((p) => p.name === set);
      if (!end) { wrong(part.line, `${name} needs its ${to}, as an output: that is what the charger gives`); continue; }
      end.ohms ??= ohms;
      if (told) { delete told.bits; told.sets = true; }
      end.volts = askedFor(logic.asks, resistorOf(doc, name)?.value ?? null);
    }
    if (logic.pump) {
      const { from, ohms } = logic.pump, supply = own.find((p) => p.name === from), left = logic.outputs.filter((n) => !own.some((p) => p.name === n));
      if (supply?.kind !== "power" || !doc.power.has(supply.net) || left.length) { wrong((supply ?? part).line, `${name} needs its ${from}, as a power pin on a supply, and its ${logic.outputs.join(", ")}`); continue; }
      for (const p of own) if (p.kind !== "power") { p.ohms ??= ohms; if (p.name === "CAP+") p.volts = doc.power.get(supply.net)!; if (p.name === "VOUT") p.gated = true; }
    }
    if (logic.timer) for (const p of own) {
      if (p.name === "DISCH") { p.ohms ??= logic.timer.empties; if (logic.timer.high.volts) p.npn = true; }
      if (p.name === "CONT") { delete p.bits; p.reads = { step: 1e-3, most: 100 }; }
    }
    if (logic.switcher) {
      const [vcc, c, e] = ["VCC", "SWC", "SWE"].map((n) => own.find((p) => p.name === n)), above = e?.kind === "output";
      if (vcc?.kind !== "power") { wrong(part.line, `${name} needs its VCC, as a power pin`); continue; }
      if (!own.some((p) => p.name === "CT")) { wrong(part.line, `${name} needs its CT, an analog pin with the capacitor that times it`); continue; }
      if (!c || (c.kind === "power") !== above || (e && !above && (e.kind !== "power" || e.net !== GND))) { wrong((c ?? e ?? part).line, `the switch of ${name} is either between a line and GND, with SWC an open-drain and no SWE, or between a supply and a line, with SWC a power pin and SWE an output`); continue; }
      if (above) { e.gated = true; e.volts = doc.power.get(c.net) ?? doc.power.get(vcc.net) ?? null; } else c.npn = true;
      for (const p of own) if (p.name === "CT") { delete p.bits; p.reads = { step: 1e-3, most: 100 }; }
    }
    const { power } = logic, from = power && own.find((p) => p.name === power.from);
    if (power && !from && !isSink(power)) wrong(part.line, `${name} needs its ${power.from} too, such as pin ${name}.${power.from} VCC power: that is where its outputs get their High from`);
    if (logic.chops) {
      const { refs, senses } = logic.chops, below = power && !isSink(power) ? power.below : undefined, need = [...new Set(senses.flatMap((n, k) => (own.some((p) => below?.[p.name] === n) ? [...(refs[k] ? [refs[k]] : []), n] : [])))].filter((n) => !own.some((p) => p.name === n));
      if (need.length) wrong(part.line, `${name} needs its ${need.join(", ")} too, as analog pins: the current of its windings goes by them`);
      for (const p of own) if (refs.includes(p.name) || senses.includes(p.name)) { delete p.bits; p.reads = { step: 1e-3, most: 100 }; }
    }
    if (power && !isSink(power) && power.bare) for (const p of own) if (Object.values(power.below ?? {}).includes(p.name)) { delete p.bits; p.reads = { step: 1e-3, most: 100 }; }
    if (power && isSink(power) && !power.mos) for (const p of own) if (p.kind === "open-drain") p.npn = true;
    if (from && doc.power.has(from.net)) for (const p of own) if (p.kind === "output") p.volts = doc.power.get(from.net)!;
    for (const p of own) if (p.kind !== "power") {
      const kind = isEither(logic, p.name) && p.kind === "input" ? "input" : logic.both?.includes(p.name) ? "open-drain" : logic.inputs.includes(p.name) ? "input" : logic.reads?.pins.includes(p.name) || p.name === logic.guard?.set || p.name === logic.asks?.set || p.name === logic.charge?.set || p.name === logic.grid?.set || logic.chops?.refs.includes(p.name) || logic.chops?.senses.includes(p.name) || (logic.timer && p.name === "CONT") || (logic.switcher && p.name === "CT") || (logic.watch && p.name === "CS") || (power && !isSink(power) && power.bare && Object.values(power.below ?? {}).includes(p.name)) ? "analog" : logic.outputs.includes(p.name) ? ((power && isSink(power) && !logic.plain?.includes(p.name)) || p.name === logic.guard?.flag || (logic.asks && p.name === "PG") || logic.drains?.includes(p.name) || (logic.timer && p.name === "DISCH") || (logic.switcher && p.name === "SWC") || (logic.pump && p.name === "CAP-") ? "open-drain" : "output") : null;
      if (!kind) wrong(p.line, `a ${part.type} has no ${p.name}: it has ${[...logic.inputs, ...logic.outputs, ...(logic.reads?.pins ?? []), ...(logic.chops ? [...logic.chops.senses, ...new Set(logic.chops.refs)] : []), ...(logic.timer ? ["CONT"] : []), ...(logic.watch ? ["CS"] : [])].join(", ")}`); else if (p.kind !== kind) wrong(p.line, `${p.name} of a ${part.type} is an ${isEither(logic, p.name) ? "input or an output" : kind}`);
    }
    const { by } = logic, left = logic.inputs.filter((n) => (!by || own.some((p) => logic.outputs.includes(p.name) && by(p.name).includes(n))) && !Object.hasOwn(logic.idle, n) && !own.some((p) => p.name === n));
    if (left.length) wrong(part.line, `${name} needs its ${left.join(", ")} too: a ${part.type} goes by ${left.length > 1 ? "those" : "that"}`);
  }
  // with a supply under ground there, an op-amp goes from that to the one over it
  const under = [...doc.power.values()].find((v) => v < 0), over = [...doc.power.values()].find((v) => v > 0);
  if (under && over) for (const { kind, chip } of doc.elements) if (kind === "OP" && chip!.high === null) { chip!.high = over; chip!.low = under; }
  for (const { ref, line, chip } of doc.elements) if (chip?.loud) {
    const volts = chip.high ?? over ?? doc.pins.find((p) => p.volts !== null)?.volts ?? 3.3, { least, most } = chip.loud;
    if (volts < least || volts > most || chip.low) doc.diagnostics.push({ line, severity: "error", message: `${ref} needs a supply from ${least} V to ${most} V over ground, as an ${chip.name} does: not ${showValue(volts, "V")}` });
  }
  for (const e of doc.elements) if (e.by) {
    const { of, unit } = e.by;
    if (unit === "V") {
      if (![...doc.elements.flatMap((c) => c.nets), ...doc.pins.map((p) => p.net), ...doc.power.keys(), ...doc.ports.keys()].includes(of)) doc.diagnostics.push({ line: e.line, severity: "error", message: `there is no net ${of}: ${e.ref} is moved by the voltage of one` });
      continue;
    }
    const coil = doc.elements.find((c) => c.ref === of);
    if (coil?.kind === "L") coil.form = "relay"; else doc.diagnostics.push({ line: e.line, severity: "error", message: `${of} is no coil: ${e.ref} is moved by one, such as L1` });
  }
  const there = new Set([GND, ...doc.elements.flatMap((c) => c.nets), ...doc.pins.map((p) => p.net), ...doc.power.keys(), ...doc.ports.keys()]);
  for (const e of doc.elements) if (e.from) {
    const { ref } = e.from, wrong = (message: string) => { doc.diagnostics.push({ line: e.line, severity: "error", message }); };
    if (ref) {
      const r = doc.elements.find((c) => c.ref === ref);
      if (r?.kind === "R") e.from.nets = [r.nets[0], r.nets[1]]; else wrong(`${ref} is no resistor: ${e.ref} goes by the current through one, such as R1`);
    } else for (const n of e.from.nets) if (!there.has(n)) wrong(`there is no net ${n}: ${e.ref} goes by its voltage`);
  }
  doc.frames.forEach((f, k) => {
    const no = f.refs.find((r) => !doc.elements.some((e) => e.ref === r)), twice = f.refs.find((r, i) => f.refs.indexOf(r) < i || doc.frames.slice(0, k).some((g) => g.refs.includes(r)));
    if (no !== undefined || twice !== undefined) doc.diagnostics.push({ line: f.line, severity: "error", message: no !== undefined ? `there is no ${no} for a frame to be round` : `${twice} is in a frame already` });
  });
  checkMoving(doc);
  if (learnt.length && !doc.diagnostics.some((d) => d.severity === "error")) settle(doc, learnt, isSteady(doc), endOf(doc));
  doc.lang = doc.style.lang ?? "en";
  const fixed = texts.get(lang ?? doc.lang);
  if (fixed) { doc.words = fixed.fixed; doc.wordLines = fixed.at; }
  const same = texts.get(doc.lang);
  if (same) {
    if (same.title !== undefined || same.names.size + same.zoom.length + same.note.length + same.measure.length + same.frame.length + same.step.length + same.calc.length + same.need.length + same.why.length + same.care.length + same.more.length) doc.diagnostics.push({ line: same.line, severity: "warning", message: `the text itself is in ${doc.lang}, by its @style: of @text ${doc.lang} only the word lines count` });
    texts.delete(doc.lang);
  }
  const own = doc.lang, inEnglish = texts.has("en") ? "en" : own; // what stands in for words that are missing
  const said = !!doc.title || doc.frames.length > 0 || [...doc.elements, ...doc.pins].some((e) => e.note) || doc.show.zooms.length + doc.show.notes.length + doc.learn.asides.length + doc.learn.steps.length + doc.learn.calcs.length > 0 || doc.learn.needs.some((n) => "title" in n) || doc.show.measures.some((m) => m.caption);
  doc.langs = said ? [own, ...texts.keys()] : [own, ...LANGS.filter((k) => k !== own)]; // with no words of the author's there is nothing to translate
  // English first, the language asked for over it
  const order = [...texts].sort(([a], [b]) => Number(a === lang) - Number(b === lang) || Number(b === "en") - Number(a === "en"));
  for (const [to, words] of order) translate(doc, to, words, !!lang && lang !== own && (to === lang || to === "en"), to === "en" ? own : inEnglish);
  if (lang && !doc.langs.includes(lang)) doc.diagnostics.push({ line: 0, severity: "warning", message: `there is no @text ${lang}: the author's words stay in ${inEnglish}` });
  if (lang) doc.lang = lang;
  const seen = new Map<string, string>();
  for (const { net, line } of [...doc.elements.flatMap((e) => e.nets.map((net) => ({ net, line: e.line }))), ...doc.pins]) {
    const was = seen.get(net.toLowerCase());
    if (was !== undefined && was !== net) doc.diagnostics.push({ line, severity: "warning", message: `${was} and ${net} are two nets: they differ in case` });
    else seen.set(net.toLowerCase(), net);
  }
  return doc;
}

/** Tells what a language lacks and, where it is the one asked for, puts its words in place. What is not translated stays as it is. */
function translate(doc: Doc, to: Lang, words: Words, use: boolean, instead: Lang): void {
  const missing: string[] = [], warn = (line: number, message: string) => { doc.diagnostics.push({ line, severity: "warning", message }); };
  const put = (what: string, was: string, now: string | undefined, set: (s: string) => void) => { if (!was) return; if (now === undefined) missing.push(what); else if (use) set(now); };
  put("title", doc.title, words.title, (s) => { doc.title = s; });
  const named = [...doc.elements.map((e) => [e.ref, e] as const), ...doc.pins.map((p) => [`${p.part}.${p.name}`, p] as const)];
  for (const [name, it] of named) put(name, it.note, words.names.get(name)?.text, (s) => { it.note = s; });
  for (const [name, { line }] of words.names) if (!named.some(([n, it]) => n === name && it.note)) warn(line, `${name} has no words of its own to translate: passed over`);
  const { show } = doc, captioned = show.measures.filter((m) => m.caption);
  const inOrder = (what: "zoom" | "note" | "measure" | "frame" | "step" | "calc", was: string[], set: (k: number, s: string) => void) => {
    was.forEach((s, k) => put(`${what} ${k + 1}`, s, words[what][k], (now) => set(k, now)));
    if (words[what].length > was.length) warn(words.line, `@text ${to} has more ${what} lines than there are to translate`);
  };
  inOrder("frame", doc.frames.map((f) => f.name), (k, s) => { doc.frames[k]!.name = s; });
  inOrder("zoom", show.zooms.map((z) => z.name), (k, s) => { show.zooms[k]!.name = s; });
  show.zooms.forEach((z, k) => put(`what is seen in zoom ${k + 1}`, z.says ?? "", words.seen[k], (s) => { z.says = s; }));
  inOrder("note", [...show.notes], (k, s) => { show.notes[k] = s; });
  inOrder("measure", captioned.map((m) => m.caption), (k, s) => { captioned[k]!.caption = s; });
  inOrder("step", doc.learn.steps.map((s) => s.text), (k, s) => { doc.learn.steps[k]!.text = s; });
  inOrder("calc", doc.learn.calcs.map((c) => c.text), (k, s) => { doc.learn.calcs[k]!.text = s; });
  doc.learn.needs.filter((n) => "title" in n).forEach((n, k) => put(`need ${k + 1}`, n.title, words.need[k]?.[0], (s) => { n.title = s; n.text = words.need[k]![1]; }));
  for (const kind of ["why", "care", "more"] as const) {
    const own = doc.learn.asides.filter((a) => a.kind === kind);
    own.forEach((a, k) => put(`${kind} ${k + 1}`, a.title, words[kind][k]?.[0], (s) => { a.title = s; a.text = words[kind][k]![1]; }));
    if (words[kind].length > own.length) warn(words.line, `@text ${to} has more ${kind} lines than there are to translate`);
  }
  if (missing.length) warn(words.line, `@text ${to} has nothing for ${missing.join(", ")}: shown in ${instead}`);
}

type Say = (severity: Diagnostic["severity"], message: string) => void;
function range(text: string, unit: string): [number, number] | null {
  const [a, b, more] = text.split("..").map((t) => { const under = unit === "V" && t.startsWith("-"), v = parseValue(under ? t.slice(1) : t, unit); return under && v !== null ? -v : v; });
  return a != null && b != null && more === undefined && a < b ? [a, b] : null;
}
// What moves and what is shown never stop the circuit from being drawn: warnings only.
function readDrive(doc: Doc, line: number, w: string[], say: Say): void {
  if (w[0] === "time") {
    const t = parseValue(w[1] ?? "", "s");
    if (!t) return say("warning", "time needs how long, such as 15u: passed over");
    doc.time = t;
    return;
  }
  const bounce = w.at(-1) === "bounce", words = bounce ? w.slice(0, -1) : w, again = words.at(-4) === "every" && words.at(-2) === "times";
  const period = again ? parseValue(words.at(-3)!, "s") : 0, times = again ? Number(words.at(-1)) : 1;
  let on = words.slice(2, again ? -4 : undefined).map((t) => range(t, "s"));
  if (!Number.isInteger(times) || times < 1 || times > 1000 || period === null) on = [];
  else on = Array.from({ length: times }, (_, k) => on.map((r): [number, number] | null => r && [r[0] + k * period, r[1] + k * period])).flat();
  if ((w[1] !== "on" && (w[1] !== "free" || bounce)) || !on.length || on.includes(null)) return say("warning", 'a line here is NAME on FROM..TO ... [every PERIOD times N] [bounce], such as SW1 on 5m..25m, NAME free FROM..TO ... for an output that lets go, or time LENGTH; bytes go as in MCU.TX uart 20u 115200 "A", MCU.SCL MCU.SDA i2c 5u 100kHz write 0x20 0x12, MCU.SCK MCU.MOSI spi 2u 1MHz 0x06, or MCU.D6 ws2812 5u 0xFF0000: passed over');
  const all = w[1] === "free" ? doc.frees : doc.drives;
  const sorted = (on as [number, number][]).sort((a, b) => a[0] - b[0]);
  // more lines for the same one add up
  const was = all.find((d) => d.target === w[0]), both = [...(was?.on ?? []), ...sorted].sort((a, b) => a[0] - b[0]);
  if (both.some((r, i) => i && r[0] < both[i - 1]![1])) return say("warning", was && !sorted.some((r, i) => i && r[0] < sorted[i - 1]![1]) ? `these times overlap those of ${w[0]} on line ${was.line}: passed over` : "these times overlap: passed over");
  if (was && was.bounce !== bounce) return say("warning", `${w[0]} bounces in all of its lines or in none: passed over`);
  if (was) { was.on = both; delete was.every; } else all.push({ target: w[0]!, on: both, bounce, line, ...(again && on.length === times && { every: { period: period!, times } }) });
}
function readShow(doc: Doc, line: number, w: string[], notes: string[], say: Say): void {
  const { show } = doc, unitOf = (ref: string) => { if (doc.parts.get(ref)?.warm !== undefined) return unitOfPart(doc.parts.get(ref)); const e = doc.elements.find((e) => e.ref === ref); return !e || e.form === "spdt" || ((e.kind === "D" || e.kind === "OP") && e.value === null) ? undefined : UNIT[e.kind]; };
  if (w[0] === "note" && notes.length) { show.notes.push(...notes); return; }
  // a net, a part, a pin for what it reads, or an output for its current
  if (w[0] === "wave" && w.length > 1) {
    const both = w.length > 2 && w.at(-1) === "together", names = w.slice(1, both ? -1 : undefined);
    if (both && (names.length < 2 || names.length > 4)) return say("warning", "two to four waves go together: passed over");
    show.waves.push(...names.map((name) => ({ name, line, ...(both && { together: line }) }))); return;
  }
  if (w[0] === "at" && w.length === 2) {
    const t = parseValue(w[1]!, "s");
    if (t !== null) { show.at = { t, ...(notes[0] && { name: notes[0] }), line }; return; }
  }
  if (w[0] === "zoom" && notes[0]) {
    const r = range(w[1] ?? "", "s");
    if (r) { show.zooms.push({ name: notes[0], ...(notes[1] && { says: notes[1] }), from: r[0], to: r[1], line }); return; }
  }
  if (w[0] === "slider" && w.length >= 3) {
    // for what share of its time a pin that goes on and off over and over is on
    const share = /%$/.test(w.at(-1)!) && range(w.at(-1)!, "%"), pulsed = w.slice(1, -1);
    if (share && share[1] <= 100 && pulsed.some((n) => n.includes("."))) { show.sliders.push({ refs: pulsed, from: share[0], to: share[1], line }); return; }
    const when = pulsed.some((n) => n.includes(".")) && range(w.at(-1)!, "s");
    if (when) { show.sliders.push({ refs: pulsed, from: when[0], to: when[1], late: true, line }); return; }
    const refs = w.slice(1, -1), of = refs.map((n) => doc.elements.find((e) => e.ref === n)), kind = of[0]?.kind, waves = of.every((e) => e?.wave) && /Hz$/.test(w.at(-1)!) && range(w.at(-1)!, "Hz");
    if (waves && waves[0] > 0 && of.every((e) => !show.sliders.some((s) => s.refs.includes(e!.ref)))) {
      for (const e of of) { e!.turn = "Hz"; e!.value = e!.wave!.hz; }
      show.sliders.push({ refs, from: waves[0], to: waves[1], line });
      return;
    }
    if (share && share[1] <= 100 && of.every((e) => e?.wave?.shape === "square") && of.every((e) => !show.sliders.some((s) => s.refs.includes(e!.ref)))) {
      for (const e of of) { e!.turn = "%"; e!.value = e!.wave!.duty! * 100; }
      show.sliders.push({ refs, from: share[0], to: share[1], line });
      return;
    }
    const unit = of.some((e) => e?.turn) ? undefined : unitOf(refs[0]!), r = unit !== undefined && refs.every((n) => unitOf(n) === unit) && range(w.at(-1)!, unit);
    if (r && (kind === "VR" || kind === "PV" ? r[1] <= 100 : unit === "°" ? r[0] >= -180 && r[1] <= 180 : unit === "°C" || kind === "TS" ? r[0] > -273 : kind === "V" || kind === "I" || r[0] > 0)) { show.sliders.push({ refs, from: r[0], to: r[1], line }); return; }
  }
  if (w[0] === "response" && w.length > 3) {
    const r = range(w.at(-1)!, "Hz");
    if (r && r[0] > 0) { show.response = { of: w[1]!, nets: w.slice(2, -1), from: r[0], to: r[1], line }; return; }
  }
  if (w[0] === "xy" && (w.length === 3 || w.length === 4)) {
    const r = w[3] === undefined ? [0, Infinity] as const : range(w[3], "s");
    if (r) { show.xy = { x: w[1]!, y: w[2]!, from: r[0], to: r[1], line }; return; }
  }
  if (w[0] === "toggle" && w.length === 2) { show.toggles.push({ ref: w[1]!, line }); return; }
  if (w[0] === "measure") {
    const what = w[1] as Measure["what"], unit = { rise: "s", settle: "s", low: "V", high: "V", swing: "V", current: "A", falls: "" }[what];
    const within = what === "swing" ? range(w[3] ?? "", "s") : null, rest = w.slice(what === "settle" || within ? 4 : 3), of = what === "settle" ? w[3] : w[2];
    const value = rest.length === 2 && unit !== undefined ? parseValue(rest[1]!, unit) : null;
    if (unit !== undefined && of && (!rest.length || (["max", "min", "is"].includes(rest[0]!) && value !== null))) {
      show.measures.push({ what, of, ...(what === "settle" && { from: w[2]! }), ...(within && { within: { from: within[0], to: within[1] } }), ...(value !== null && { limit: { kind: rest[0] as "max", value } }), caption: notes[0] ?? "", line });
      return;
    }
  }
  say("warning", 'a line here is slider NAME ... FROM..TO, toggle NAME, wave NAME ... [together], response SOURCE NET ... FROM..TO, xy X Y [FROM..TO], zoom FROM..TO "NAME" ["WHAT THERE IS TO SEE"], at TIME ["ZOOM"], note "TEXT", or measure rise|low|high|falls|current NAME, swing NET [FROM..TO], settle NAME PART.PIN, with max, min or is VALUE: passed over');
}
/** What a slider changes: an element, or for what share of the time a pin is on, or when it goes on. */
/** The resistor to ground that a part goes by for what it asks a charger for. */
export const resistorOf = (doc: Doc, part: string): Element | undefined => { const set = logicOf(doc.parts.get(part)?.type)?.asks?.set, net = doc.pins.find((p) => p.part === part && p.name === set)?.net; return doc.elements.find((e) => e.kind === "R" && net !== undefined && e.nets.includes(net) && e.nets.includes(GND)); };
/** A part that measures how warm it is, for its slider. */
const warmOf = (doc: Doc, ref: string): Element | undefined => { const warm = doc.parts.get(ref)?.warm; return warm === undefined ? undefined : { ref, kind: "SW", nets: ["", ""], value: warm, ohms: null, amps: null, volts: null, max: {}, assumed: false, p: false, turn: unitOfPart(doc.parts.get(ref)), note: "", line: 0 }; };
export const slidOf = (doc: Doc, ref: string): Element => doc.elements.find((e) => e.ref === ref) ?? warmOf(doc, ref) ?? { ref, kind: "SW", nets: ["", ""], value: (isLate(doc, ref) ? (d: Drive) => d.on[0]![0] : dutyOf)(doc.drives.find((d) => d.target === ref)!), ohms: null, amps: null, volts: null, max: {}, assumed: false, p: false, turn: isLate(doc, ref) ? "s" : "%", note: doc.pins.find((p) => `${p.part}.${p.name}` === ref)?.note ?? "", line: 0 };
const isLate = (doc: Doc, ref: string): boolean => doc.show.sliders.some((s) => s.late && s.refs.includes(ref));
const dutyOf = ({ on, every }: Drive): number => Number((((on[0]![1] - on[0]![0]) / every!.period) * 100).toPrecision(6));
/** What is driven, with those that a slider changes as it has them. */
export const drivesAt = (doc: Doc, values: ReadonlyMap<string, number>): Drive[] => doc.drives.map((d) => {
  const share = d.every && values.get(d.target);
  if (share !== undefined && isLate(doc, d.target)) return { ...d, on: d.on.map(([a, b]) => [a - d.on[0]![0] + share, b - d.on[0]![0] + share]) };
  return share === undefined || share === dutyOf(d) ? d : { ...d, on: d.on.map(([from]) => [from, from + (d.every!.period * share) / 100]) };
});
/** One whose kind word says which way its current goes. */
const isGated = (kind: Kind): boolean => kind === "Q" || kind === "M" || kind === "J";
/** At most at what voltage across it an SSR that waits for 0 V turns on: 20 V is what the datasheet of a MOC3041 has. */
const NEAR_ZERO = 20;
/** An op-amp, a gate, a regulator, an optocoupler, a transformer or a choke of two lines: its nets, then its values and words. */
function readChip(ref: string, kind: Kind, form: string, w: string[], net: (name: string | undefined) => string | null, note: string, line: number, error: (message: string) => void): Element | null {
  const no = (message: string) => { error(message); return null; };
  const adj = kind === "REG" ? w.find((t) => regulatorOf(t)?.adj) : undefined, count = kind === "OP" || adj ? 3 : kind === "PC" || kind === "SSR" || kind === "T" || kind === "CMC" ? 4 : kind === "REG" || kind === "TS" || kind === "ID" || form === "NOT" || form === "BUF" ? 2 : 3, nets: string[] = [];
  if (adj && w.indexOf(adj) !== 3) return no(`${ref} needs its output, its input and its ADJ before ${adj}`);
  for (const name of Array.from({ length: count }, (_, k) => w[k])) { const n = net(name); if (!n) return null; nets.push(n); }
  if ((kind === "REG" && !adj) || kind === "TS" || kind === "ID") nets.push(GND);
  const wide = kind === "FF" || kind === "TMR", last = wide && w[3] !== undefined && NAME.test(w[3]) && w[3] !== "assumed" && w[3] !== "max" && !(kind === "TMR" && timerOf(w[3])); // that one may be left out
  if (last) nets.push(w[3]!);
  const [a, b, c, d] = nets as [string, string, string, string];
  // an output on its own - input makes a follower, and one line to both inputs of a gate is common
  const twice = kind === "OP" ? (a === b || b === c ? b : null) : kind === "CMC" ? (nets.find((n, k) => nets.indexOf(n) !== k) ?? null) : kind === "PC" || kind === "SSR" || kind === "T" ? (a === b ? a : c === d ? c : null) : (wide ? nets.slice(1, 3) : nets.slice(1)).includes(a) ? a : b === c ? (kind === "REG" || kind === "TS" || kind === "ID" ? b : null) : null;
  if (twice) return no(`two ends of ${ref} are on ${twice}`);
  let rest = w.slice(count + Number(last)), value: number | null = null, max: Limits | null = {};
  const has = (word: string) => { const k = rest.indexOf(word); if (k >= 0) rest.splice(k, 1); return k >= 0; };
  const after = (word: string): number | null | undefined => { const k = rest.indexOf(word); return k < 0 ? undefined : parseValue(rest.splice(k, 2)[1] ?? "", "V"); };
  const cut = rest.indexOf("max");
  if (cut >= 0) { max = limits(rest.slice(cut + 1), "AVW"); rest = rest.slice(0, cut); }
  if (!max) return no(`max is followed by what ${ref} can stand, with units, such as max 30mA`);
  const assumed = has("assumed"), chip: Chip = { form, high: null, low: 0, top: null, drop: 0.3, openDrain: (kind === "GATE" || form === "CMP") && has("open-drain"), schmitt: kind === "GATE" && has("schmitt") };
  const top = kind === "OP" ? after("out") : undefined, drop = kind === "REG" ? after("drop") : undefined;
  if (top === null || drop === null) return no(`${top === null ? "out" : "drop"} is followed by a voltage, such as ${top === null ? "out 3.5V" : "drop 0.3V"}`);
  if (top !== undefined) chip.top = top;
  const pace = form === "OP" && has("slew") ? /^([\d.]+)V\/([mu\u00b5\u03bc]?)s$/.exec(rest.splice(rest.findIndex((t) => /V\/.?s$/.test(t)), 1)[0] ?? "") : undefined;
  if (pace === null || (pace && !(Number(pace[1]) > 0))) return no("slew is followed by how fast the output can change, such as slew 0.5V/us");
  if (pace) chip.slew = Number(pace[1]) / (pace[2] === "" ? 1 : pace[2] === "m" ? 1e-3 : 1e-6);
  const most = form === "OP" ? rest.indexOf("short") : -1, amount = most < 0 ? undefined : parseValue(rest.splice(most, 2)[1] ?? "", "A");
  if (amount === null || (amount !== undefined && !(amount > 0))) return no("short is followed by the most current the output can give, such as short 20mA");
  if (amount) chip.short = amount;
  if (drop !== undefined) chip.drop = drop;
  let ohms: number | null = null, amps: number | null = null;
  if (kind === "SSR") {
    const zero = has("zero"), as = (unit: string) => { const at = rest.findIndex((t) => parseValue(t, unit) !== null && (unit === "Ω" || /A$/.test(t))); return at < 0 ? null : parseValue(rest.splice(at, 1)[0]!, unit); };
    value = as("A") ?? 5e-3; amps = as("A"); ohms = as("Ω");
    if (!value || amps === 0 || ohms === 0 || rest.length || (ohms && (amps || zero))) return no(`${ref} may say at what current its LED turns it on, and then either what it needs to stay on and zero, for one that turns on near 0 V only, such as 5mA 1mA zero, or its resistance, for one with MOSFETs, such as 5mA 50m`);
    if (zero) chip.near = NEAR_ZERO;
  } else if (kind === "T") {
    const turns = rest.findIndex((t) => /^[\d.]+:[\d.]+$/.test(t)), [one, two] = turns < 0 ? [] : rest.splice(turns, 1)[0]!.split(":").map(Number), coil = rest.length ? parseValue(rest.pop()!, "H") : undefined;
    if (!one || !two || coil === null || coil === 0 || rest.length) return no(`${ref} needs how many turns one coil has for those of the other, and may have the inductance of the first, such as 10:1 1m`);
    value = one / two;
    if (coil) chip.coil = coil;
  } else if (kind === "CMC") {
    value = rest.length === 1 ? parseValue(rest[0]!, "H") : null;
    if (!value) return no(`${ref} needs the inductance of each of its two coils, such as 2uH`);
  } else if (kind === "ID") {
    const name = Object.keys(IDEALS).find((n) => rest[0]?.startsWith(n));
    if (!name || rest.length !== 1) return no(`${ref} needs which IC it is, one of ${Object.keys(IDEALS).join(", ")}`);
    chip.form = name;
  } else if (kind === "TS") {
    // the letters for its case, or for how exact it is, make no difference
    const at = rest.findIndex((t) => parseValue(t, "°C") !== null), warm = at < 0 ? 25 : parseValue(rest.splice(at, 1)[0]!, "°C")!, name = Object.keys(SENSORS).find((n) => rest[0]?.startsWith(n));
    if (!name || rest.length !== 1 || warm <= -273) return no(`${ref} needs which sensor it is, one of ${Object.keys(SENSORS).join(", ")}, and may say how warm it is, such as MCP9700 25C`);
    chip.form = name; chip.drop = 0.1; value = warm;
  } else if (kind === "REG" || kind === "PC") {
    const at = kind === "REG" ? rest.findIndex((t) => regulatorOf(t)) : -1;
    if (at >= 0) {
      if (drop !== undefined) return no(`how much higher the input of a ${rest[at]} has to be is known: leave out drop`);
      chip.form = rest.splice(at, 1)[0]!;
      if (adj && rest.length) return no(`the resistors at the ADJ of ${ref} say what it gives: leave out ${rest.join(" ")}`);
      if (adj) rest.push(`${regulatorOf(adj)!.adj!.volts}V`);
      const own = /^[A-Z]*78(\d\d)/.exec(chip.form)?.[1]; // its voltage is in its name
      if (own && !rest.length) rest.push(`${Number(own)}V`);
    }
    value = rest.length === 1 ? parseValue(rest.pop()!, kind === "REG" ? "V" : "%") : kind === "PC" && !rest.length ? 100 : null;
    if (!value || rest.length) return no(kind === "REG" ? `${ref} needs the voltage it gives, such as 3.3V, and may say by how much its input has to be over that, such as drop 0.3V, or which one it is, such as ${Object.keys(REGULATORS).join(", ").replace("LM7800", "LM7805")}` : `${ref} may say how much of the current through its LED its transistor carries, such as 100%`);
  } else {
    if (kind === "TMR") { const at = rest.findIndex((t) => timerOf(t)); if (at >= 0) chip.form = rest.splice(at, 1)[0]!; }
    const own = form === "AMP" ? rest.findIndex((t) => ampOf(t)) : -1;
    if (own >= 0) {
      chip.name = rest.splice(own, 1)[0]!;
      const { gain, band, loud } = ampOf(chip.name)!, at = rest.findIndex((t) => /^[\d.]+$/.test(t)), more = at < 0 ? gain : Number(rest.splice(at, 1)[0]!);
      if (more !== gain && !(loud && more > gain && more <= 10 * gain)) return no(`${chip.name} amplifies ${gain} times${loud ? `, or up to ${10 * gain} with what is between its pins 1 and 8` : ""}: not ${more}`);
      value = more; chip.band = band; if (loud) chip.loud = loud;
    }
    else if (form === "AMP") {
      const at = rest.findIndex((t) => /^[\d.]+$/.test(t));
      value = at < 0 ? null : parseValue(rest.splice(at, 1)[0]!, "");
      if (!value) return no(`${ref} needs by how many times it amplifies, before its supply, such as 50 5V, or which one it is, such as INA180A2`);
    }
    // one voltage is what it is supplied with from 0 V up; two are what it is between
    const both = rest.length === 1 && /^(±|\+-)/.test(rest[0]!), of = (t: string) => { const v = parseValue(t.replace(/^(±|\+-|-)/, ""), "V"); return v !== null && t.startsWith("-") ? -v : v; }, volts = rest.map(of);
    if (volts.length > 2 || volts.includes(null) || (volts.length === 2 && !(volts[0]! <= 0)) || volts.at(-1)! <= 0) return no(`${rest.find((t) => of(t) === null) ?? rest.join(" ")} is not understood here: ${ref} takes its supply, such as 5V, ±12V or -5V 5V${kind === "OP" ? ", the most its output comes to, such as out 3.5V" : kind === "TMR" ? ", and which one it is, NE555 or LMC555" : ""}${kind === "GATE" ? ", open-drain and schmitt" : form === "CMP" ? ", and open-drain" : ""}`);
    if (volts.length) { chip.high = volts.at(-1)!; chip.low = both ? -volts[0]! : volts.length === 2 ? volts[0]! : 0; }
  }
  return { ref, kind, nets: nets as Element["nets"], value, ohms, amps, volts: null, max, assumed, p: false, chip, note, line };
}
/** Puts what goes over a bus to the times at which its wires are on. */
function driveSends(doc: Doc): void {
  const wires = new Map<string, { wire: Wire; line: number }[]>(), warn = (line: number, message: string) => { doc.diagnostics.push({ line, severity: "warning", message: `${message}: passed over` }); };
  doc.sends = doc.sends.filter((s) => {
    const own = wiresOf(s);
    for (const w of own) {
      const hand = doc.drives.find((d) => d.target === w.name), other = wires.get(w.name)?.find((o) => o.wire.rests !== w.rests || (o.wire.from < w.to && w.from < o.wire.to));
      if (hand || other) { warn(s.line, hand ? `${w.name} is on at the times of line ${hand.line} already` : other!.wire.rests === w.rests ? `line ${other!.line} still goes on over ${w.name} then` : `${w.name} rests at another level on line ${other!.line}`); return false; }
    }
    for (const w of own) wires.set(w.name, [...(wires.get(w.name) ?? []), { wire: w, line: s.line }]);
    return true;
  });
  if (!wires.size) return;
  const end = doc.time ??= Number((1.25 * Math.max(...[...wires.values()].flat().map((o) => o.wire.to), ...[...doc.drives, ...doc.frees].flatMap((d) => d.on.map((r) => r[1])))).toPrecision(3));
  for (const [target, all] of wires) {
    const away = all.flatMap((o) => o.wire.away).sort((a, b) => a[0] - b[0]), open = !all[0]!.wire.inside && doc.pins.some((p) => `${p.part}.${p.name}` === target && p.kind === "open-drain");
    // an open drain is on while its line is Low, all else while it is High
    const on = all[0]!.wire.rests === open ? away : [0, ...away.flat(), Math.max(end, away.at(-1)?.[1] ?? 0)].reduce<[number, number][]>((out, t, k) => { if (k % 2) { if (t > out.at(-1)![0]) out.at(-1)![1] = t; else out.pop(); } else out.push([t, t]); return out; }, []);
    if (on.length) doc.drives.push({ target, on, bounce: false, line: all[0]!.line });
  }
  doc.drives.sort((a, b) => a.line - b.line);
}
/** Drops, told, what names a thing that is not there. */
function checkMoving(doc: Doc): void {
  driveSends(doc);
  const slid = new Set<string>();
  for (const { refs, line } of doc.show.sliders) for (const ref of refs) if (slid.has(ref)) doc.diagnostics.push({ line, severity: "warning", message: `${ref} has a slider already: only the last one moves it` }); else slid.add(ref);
  const nets = new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net), ...doc.ports.keys()]), isRef = (n: string) => doc.elements.some((e) => e.ref === n);
  const pin = (n: string) => doc.pins.find((p) => `${p.part}.${p.name}` === n);
  const keep = <T extends { line: number }>(all: T[], wrong: (t: T) => string | null) => all.filter((t) => {
    const why = wrong(t);
    if (why) doc.diagnostics.push({ line: t.line, severity: "warning", message: `${why}: passed over` });
    return !why;
  });
  doc.drives = keep(doc.drives, (d) => {
    const sw = doc.elements.some((e) => e.ref === d.target && (e.kind === "SW" || e.form === "spdt")), p = pin(d.target);
    if (d.bounce && !sw) return "only a switch bounces";
    const by = doc.elements.find((e) => e.ref === d.target)?.by;
    if (by) return `${d.target} is moved by ${by.of}`;
    if ((p?.kind === "output" || p?.kind === "open-drain") && logicOf(doc.parts.get(p.part)?.type)) return `${d.target} goes by the inputs of ${p.part}`;
    return sw || (p && (p.kind === "output" || p.kind === "open-drain")) || (doc.ports.has(d.target) && d.target !== GND && !doc.power.has(d.target)) ? null : `${d.target} is no switch, output pin or port`;
  });
  doc.frees = keep(doc.frees, (d) => (pin(d.target)?.kind === "output" ? null : `${d.target} is no output pin: only those are let go by free`));
  const { at } = doc.show, which = doc.show.zooms.findIndex((z) => z.name === at?.name), zoomed = at?.name ? doc.show.zooms[which] : undefined;
  if (at) doc.show.at = keep([at], () => (at.name && !zoomed ? `there is no zoom "${at.name}"` : zoomed && (at.t < zoomed.from || at.t > zoomed.to) ? "this time is not in that zoom" : !isSteady(doc) && at.t > endOf(doc) ? "this time is after the end" : null))[0] ?? null;
  if (doc.show.at && zoomed) doc.show.at.zoom = which;
  doc.show.sliders = keep(doc.show.sliders, (s) => { const no = s.refs.find((n) => n.includes(".") ? !doc.drives.some((d) => d.target === n && d.every) : !isRef(n) && doc.parts.get(n)?.warm === undefined); return no === undefined ? null : `${no} does not go on once every so often, as in ${no} on 0..3u every 10u times 100`; });
  doc.show.toggles = keep(doc.show.toggles, (v) => (isRef(v.ref) ? null : `there is no ${v.ref}`));
  const compared = (n: string) => { const p = pin(n); const type = p && doc.parts.get(p.part)?.type; return p?.kind === "input" && !!(timerOf(type) || switcherOf(type)); }; // it goes by more than High and Low
  doc.show.waves = keep(doc.show.waves, (v) => (isSwung(doc, pin(v.name)?.net ?? v.name) || doc.elements.some((e) => e.ref === v.name && e.kind === "X") ? `how a crystal swings is not worked out: there is no wave for ${v.name}` : nets.has(v.name) || isRef(v.name) || (pin(v.name) && !["power", "analog"].includes(pin(v.name)!.kind) && !compared(v.name)) ? null : pin(v.name) ? (pin(v.name)!.kind !== "power" ? `${v.name} reads the voltage of ${pin(v.name)!.net}: that is the wave to ask for` : `${v.name} is a power pin: it reads nothing`) : `there is no ${v.name}`));
  // only what is measured in the same goes in one frame
  const inVolts = (name: string) => nets.has(name) || (!!pin(name) && pin(name)!.kind !== "output");
  doc.show.waves = keep(doc.show.waves, (v) => (v.together === undefined || (!(pin(v.name) && pin(v.name)!.kind !== "output") && inVolts(v.name) === inVolts(doc.show.waves.find((w) => w.together === v.together)!.name)) ? null : `${v.name} cannot be drawn together with ${doc.show.waves.find((w) => w.together === v.together)!.name}: voltages go with voltages, currents with currents`));
  const { response, xy } = doc.show;
  if (xy) doc.show.xy = keep([xy], (r) => {
    if (isSteady(doc)) return "nothing moves here, so there is nothing to draw over another";
    const no = [r.x, r.y].find((n) => (!nets.has(n) && !isRef(n)) || isSwung(doc, n) || doc.elements.some((e) => e.ref === n && e.kind === "X"));
    return no !== undefined ? `${no} is no net and no element whose voltage or current is worked out` : r.from >= endOf(doc) ? "this time is after the end" : null;
  })[0] ?? null;
  if (response) doc.show.response = keep([response], (r) => {
    const wave = doc.elements.find((e) => e.ref === r.of && e.kind === "V")?.wave;
    if (!wave || wave.shape) return `${r.of} is no sine wave, as in V1 IN GND ±1V 1kHz: there is nothing whose frequency could change`;
    const no = r.nets.find((n) => !nets.has(n) || n === GND || doc.power.has(n) || (doc.ports.has(n) && doc.drives.some((d) => d.target === n)));
    return no === undefined ? null : nets.has(no) ? `the voltage of ${no} is fixed` : `there is no net ${no}`;
  })[0] ?? null;
  doc.show.measures = keep(doc.show.measures, (m) => {
    if (isSwung(doc, pin(m.of)?.net ?? m.of) || doc.elements.some((e) => e.ref === m.of && e.kind === "X")) return `how a crystal swings is not worked out: there is nothing to measure at ${m.of}`;
    if (m.within && !isSteady(doc) && m.within.from >= endOf(doc)) return "this time is after the end";
    if (m.what === "rise" || m.what === "low" || m.what === "high" || m.what === "swing") return nets.has(m.of) ? null : `there is no net ${m.of}`;
    if (m.what === "current") return isRef(m.of) || ["output", "open-drain"].includes(pin(m.of)?.kind ?? "") ? null : pin(m.of) ? `the current of ${m.of}, ${pin(m.of)!.kind === "power" ? "a power pin" : "one that only reads"}, is not worked out` : `there is no ${m.of}`;
    if (!["input", "open-drain"].includes(pin(m.of)?.kind ?? "")) return `${m.of} is no pin that reads High and Low: an input or an open drain`;
    return m.from && !doc.drives.some((d) => d.target === m.from) ? `${m.from} is not driven` : null;
  });
}
