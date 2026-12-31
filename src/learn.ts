// What helps a reader to understand a circuit: what to know first, why it is made this way and what to take care of, what happens one thing after another, and what can be
// worked out by hand. The sums are kept as expressions, so that they go with the sliders.
import { GND, slidOf, type Doc, type Element } from "./parse.ts";
import { litAmps, ohmsAt, parseValue, power, showValue, UNIT, unitOfPart, warmVolts, wiperAt } from "./value.ts";

/** Something to know: by its key among those that many circuits share, or in the author's own words. */
export type Need = { key: string; line: number } | { title: string; text: string; line: number };
/** What happens, at a time and with some sliders set or parts left out where that is told. */
export type Step = { text: string; t: number | null; sets: Map<string, number>; out: string[]; line: number };
export type Calc = { name: string; text: string; of: Expr; unit: string; line: number };
/** What stands in a box of its own: why the circuit is made this way, what to take care of when building it, or something else that is good to know. */
export type Aside = { kind: "why" | "care" | "more"; title: string; text: string; line: number };
export type Learn = { needs: Need[]; asides: Aside[]; steps: Step[]; calcs: Calc[] };
/** A step and a sum as they stand in the text: what they name may come further down. */
export type Raw = { step?: { words: string[]; text: string }; calc?: { name: string; of: string; text: string }; line: number };

type Op = "+" | "-" | "*" | "/" | "^";
export type Expr =
  | { is: "number"; value: number; unit: string; /** As the author has it. */ say: string }
  | { is: "name"; name: string; of: string; what: string }
  | { is: "neg"; a: Expr }
  | { is: "two"; op: Op; a: Expr; b: Expr }
  | { is: "call"; name: string; args: Expr[] }
  /** The voltage of a net, or between two; the current through something, which has no sign; the heat in it. */
  | { is: "seen"; what: "V" | "I" | "P"; of: string[]; t: number | null };

const CALLS: Record<string, [number, (...x: number[]) => number]> = {
  sqrt: [1, Math.sqrt], ln: [1, Math.log], log10: [1, Math.log10], exp: [1, Math.exp], abs: [1, Math.abs], atan: [1, (x) => (Math.atan(x) * 180) / Math.PI], floor: [1, (x) => Math.floor(x + 1e-9)], round: [1, Math.round],
  min: [2, Math.min], max: [2, Math.max], par: [2, (a, b) => (a! * b!) / (a! + b!)],
};
/** What a value can be in. Those that stand with no k or m before them are the plain ones. */
export const UNITS = ["V", "A", "Ω", "F", "H", "s", "Hz", "W", "J", "C", "S", "%", "dB", "°C", "°", "lx", "bit", "V/s", "K", "rpm", "cm"];
const PLAIN = new Set(["", "%", "dB", "°C", "°", "lx", "bit", "K", "rpm", "cm"]);
/** A value to three digits, or to as many as asked for. */
export function showIn(value: number, unit: string, digits = 3): string {
  if (!Number.isFinite(value)) return "∞";
  if (!unit && Math.abs(value) >= 1000 && Math.abs(value) < 1e9 && Math.abs(value - Math.round(value)) < 1e-6) return `${value < 0 ? "−" : ""}${Math.abs(Math.round(value))}`; // a count, such as what a converter reads
  const v = Number((unit === "%" ? value * 100 : value).toPrecision(digits));
  if (PLAIN.has(unit)) return `${v < 0 ? "−" : ""}${Math.abs(v)}${unit === "°" ? "" : unit && " "}${unit}`;
  return showValue(v, unit).replace("-", "−");
}
const literal = (text: string): { value: number; unit: string } | null => {
  for (const unit of UNITS) if (text.endsWith(unit) && text.length > unit.length) {
    const v = PLAIN.has(unit) ? (/^\d+(\.\d+)?$/.test(text.slice(0, -unit.length)) ? parseFloat(text) : null) : parseValue(text, unit);
    if (v !== null) return { value: unit === "%" ? v / 100 : v, unit };
  }
  const v = parseValue(text, "");
  return v === null ? null : { value: v, unit: "" };
};

/** What an element, a supply, a part or a pin that goes on and off gives to a sum: what it is told as, its value and its unit. */
type Given = { say: string; value: number; unit: string };
function givenOf(doc: Doc, ref: string, what: string, values: ReadonlyMap<string, number>): Given | null {
  const volts = doc.power.get(ref);
  if (volts !== undefined && !what) return { say: ref, value: volts, unit: "V" };
  const e = doc.elements.find((x) => x.ref === ref);
  if (e) return ofElement(e, what, values.get(ref) ?? e.value);
  const part = doc.parts.get(ref);
  if (part && !what) { const v = part.volts ?? doc.pins.find((p) => p.part === ref && p.volts !== null)?.volts; return v == null ? null : { say: `V(${ref})`, value: v, unit: "V" }; }
  if (part && what === "sees") { const v = values.get(ref) ?? part.warm; return v === undefined ? null : { say: ref, value: v, unit: unitOfPart(part) }; }
  const drive = doc.drives.find((d) => d.target === ref);
  if (drive?.every) {
    const share = (values.has(ref) && !doc.show.sliders.some((s) => s.late && s.refs.includes(ref)) ? values.get(ref)! : ((drive.on[0]![1] - drive.on[0]![0]) / drive.every.period) * 100) / 100;
    if (!what || what === "duty") return { say: `D(${ref})`, value: share, unit: "%" };
    if (what === "period") return { say: `T(${ref})`, value: drive.every.period, unit: "s" };
    if (what === "hz") return { say: `f(${ref})`, value: 1 / drive.every.period, unit: "Hz" };
    if (what === "on") return { say: `Ton(${ref})`, value: share * drive.every.period, unit: "s" };
  }
  return null;
}
function ofElement(e: Element, what: string, value: number | null): Given | null {
  const { ref, kind, wave } = e, has = (say: string, v: number | null | undefined, unit: string): Given | null => (v === null || v === undefined ? null : { say, value: v, unit });
  if (wave) {
    if (what === "hz") return has(`f(${ref})`, e.turn === "Hz" ? value : wave.hz, "Hz");
    if (what === "duty") return has(`D(${ref})`, e.turn === "%" ? value! / 100 : wave.duty, "%");
    if (what === "middle") return has(`${ref}₀`, wave.middle, UNIT[kind]!);
    return what ? null : has(ref, e.turn ? wave.top : value, UNIT[kind]!);
  }
  if (what === "ohms") return has(`R(${ref})`, kind === "NTC" || kind === "LDR" ? ohmsAt(e, value!) : e.ohms, "Ω");
  if (what === "share") return has(`k(${ref})`, kind === "VR" && value !== null ? wiperAt(e.taper, value / 100) : null, "%");
  if (what === "amps") return has(`I(${ref})`, kind === "PT" || kind === "PD" ? litAmps(e, value!) : e.amps, "A");
  if (what === "volts") return has(`V(${ref})`, kind === "TS" ? warmVolts(e, value!) : e.volts, "V");
  if (what) return null;
  if (kind === "NTC" || kind === "LDR") return has(ref, ohmsAt(e, value!), "Ω");
  if (kind === "VR" || kind === "PV" || kind === "PC") return has(ref, value === null ? null : value / 100, "%");
  if (kind === "TS" || kind === "PT" || kind === "PD") return has(ref, value, UNIT[kind]!);
  const mark = e.form === "tvs" ? "Vbr" : e.form === "diac" ? "Vbo" : e.form === "vdr" ? "V1mA" : ({ LED: "Vf", D: "Vz", M: "Vth", Q: "hFE", J: "Vp", REF: "Vref" } as Record<string, string>)[kind];
  return has(mark ? `${mark}(${ref})` : ref, value, UNIT[kind] ?? "");
}

/** Reads a sum. A text says what is wrong with it. `calcs`: the ones before, which it can name. */
export function readSum(doc: Doc, text: string, calcs: Calc[]): { of: Expr; unit: string } | string {
  const known = (word: string): Expr | null => {
    if (calcs.some((c) => c.name === word)) return { is: "name", name: word, of: "", what: "" };
    for (let at = word.length; at > 0; at = word.lastIndexOf(".", at - 1)) {
      const of = word.slice(0, at), what = word.slice(at + 1);
      if (givenOf(doc, of, what, new Map())) return { is: "name", name: word, of, what };
    }
    return null;
  };
  // the unit is the last word, where it is no part of the sum
  const words = text.trim().split(/\s+/), last = words.at(-1)!, tail = words.length > 1 && UNITS.includes(last) && !/[-+*/^(,]$/.test(words.at(-2)!) ? last : null;
  const s = (tail ? words.slice(0, -1) : words).join(" ");
  let at = 0;
  const wrong = (why: string): never => { throw new Error(why); };
  const skip = () => { while (s[at] === " ") at++; };
  const eat = (c: string): boolean => { skip(); if (!s.startsWith(c, at)) return false; at += c.length; return true; };
  const atom = (): Expr => {
    skip();
    if (eat("(")) { const a = sum(); if (!eat(")")) wrong("a bracket is not closed"); return a; }
    if (eat("-")) return { is: "neg", a: raised() };
    const seen = /^([VIP])\(([^)]+)\)(?:@([\d.]+[a-zµ]*))?/.exec(s.slice(at));
    if (seen) {
      at += seen[0].length;
      const of = seen[2]!.split(",").map((n) => n.trim()), t = seen[3] === undefined ? null : parseValue(seen[3], "s"), nets = new Set([GND, ...doc.power.keys(), ...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)]);
      if (seen[1] === "V" ? of.length > 2 || of.some((n) => !nets.has(n)) : of.length > 1 || !(doc.elements.some((e) => e.ref === of[0]) || doc.pins.some((p) => `${p.part}.${p.name}` === of[0]))) wrong(`${seen[0]}: there is no such ${seen[1] === "V" ? "net" : "part"}`);
      if (seen[3] !== undefined && t === null) wrong(`${seen[0]}: that is no time`);
      return { is: "seen", what: seen[1] as "V", of, t };
    }
    const word = /^[\p{L}\p{N}_.°%]+/u.exec(s.slice(at))?.[0] ?? wrong(at < s.length ? `${s.slice(at)} is not understood` : "something is missing at its end");
    at += word.length;
    if (word === "pi") return { is: "name", name: "pi", of: "", what: "" };
    const call = CALLS[word];
    if (call && eat("(")) {
      const args = [sum()];
      while (eat(",")) args.push(sum());
      if (!eat(")") || args.length !== call[0]) wrong(`${word} has ${call[0]} value${call[0] > 1 ? "s" : ""} in brackets`);
      return { is: "call", name: word, args };
    }
    const own = known(word);
    if (own) return own;
    const number = literal(word);
    return number ? { is: "number", ...number, say: word.replace(/^([\d.]+)([^\d.°].*|°C)$/, (_, n: string, u: string) => `${n} ${u.replace(/^u/, "µ")}`) } : wrong(`there is no value ${word}`);
  };
  const raised = (): Expr => { const a = atom(); return eat("^") ? { is: "two", op: "^", a, b: raised() } : a; };
  const times = (): Expr => { let a = raised(); for (;;) { const op = eat("*") ? "*" : eat("/") ? "/" : null; if (!op) return a; a = { is: "two", op, a, b: raised() }; } };
  const sum = (): Expr => { let a = times(); for (;;) { const op = eat("+") ? "+" : eat("-") ? "-" : null; if (!op) return a; a = { is: "two", op, a, b: times() }; } };
  try {
    const of = sum();
    skip();
    if (at < s.length) wrong(`${s.slice(at)} is not understood`);
    return { of, unit: tail ?? unitOf(doc, of, calcs) };
  } catch (e) { return (e as Error).message; }
}
/** The unit of what stands alone; nothing for what is worked out, which has to be told. */
const unitOf = (doc: Doc, x: Expr, calcs: Calc[]): string => (x.is === "number" ? x.unit : x.is === "seen" ? { V: "V", I: "A", P: "W" }[x.what] : x.is === "name" && x.name !== "pi" ? calcs.find((c) => c.name === x.name)?.unit ?? givenOf(doc, x.of, x.what, new Map())!.unit : "");

/** What a sum is worked out with: the values of the sliders, and what the circuit does. */
export type Known = { doc: Doc; values: ReadonlyMap<string, number>; seen: (what: "V" | "I" | "P", of: string[], t: number | null) => number };
export function work(x: Expr, k: Known): number {
  switch (x.is) {
    case "number": return x.value;
    case "name": { if (x.name === "pi") return Math.PI; const c = x.of ? null : k.doc.learn.calcs.find((c) => c.name === x.name); return c ? work(c.of, k) : givenOf(k.doc, x.of, x.what, k.values)!.value; }
    case "neg": return -work(x.a, k);
    case "two": { const a = work(x.a, k), b = work(x.b, k); return x.op === "+" ? a + b : x.op === "-" ? a - b : x.op === "*" ? a * b : x.op === "/" ? a / b : power(a, b); }
    case "call": return CALLS[x.name]![1](...x.args.map((a) => work(a, k)));
    case "seen": return k.seen(x.what, x.of, x.t);
  }
}
/** How a sum is written: with the names of what is in it or, given what is known, with their values. */
function written(x: Expr, doc: Doc, k: Known | null): string {
  const sign: Record<Op, string> = { "+": "+", "-": "−", "*": "×", "/": "÷", "^": "^" }, rank = (e: Expr): number => (e.is === "neg" ? 1 : e.is !== "two" ? 9 : e.op === "+" || e.op === "-" ? 1 : e.op === "^" ? 3 : 2);
  const put = (e: Expr, over: boolean) => { const s = written(e, doc, k); return over || (k && s.startsWith("−")) ? `(${s})` : s; };
  switch (x.is) {
    case "number": return x.say;
    case "name": {
      if (x.name === "pi") return "π";
      const c = x.of ? null : doc.learn.calcs.find((c) => c.name === x.name);
      if (c) return k ? showIn(work(c.of, k), c.unit, 4) : c.name;
      const g = givenOf(doc, x.of, x.what, k?.values ?? new Map())!;
      return k ? showIn(g.value, g.unit, 4) : g.say;
    }
    case "neg": return `−${put(x.a, rank(x.a) < 2)}`;
    case "two": {
      if (x.op === "^") { const up = x.b.is === "number" ? ({ 2: "²", 3: "³" } as Record<number, string>)[x.b.value] : undefined, a = put(x.a, rank(x.a) < 9 || (!!k && x.a.is === "name") || x.a.is === "seen" || (x.a.is === "number" && x.a.unit !== "")); return up ? a + up : `${a}^${put(x.b, rank(x.b) < 9)}`; }
      const own = rank(x);
      return `${put(x.a, rank(x.a) < own)} ${sign[x.op]} ${put(x.b, rank(x.b) < own || ((x.op === "-" || x.op === "/") && rank(x.b) === own))}`;
    }
    case "call": { const args = x.args.map((a) => written(a, doc, k)); return x.name === "sqrt" ? `√(${args[0]})` : x.name === "par" ? `(${args.join(" ∥ ")})` : x.name === "abs" ? `|${args[0]}|` : `${x.name}(${args.join(", ")})`; }
    case "seen": return k ? showIn(work(x, k), { V: "V", I: "A", P: "W" }[x.what]) : `${x.what}(${x.of.join(", ")})${x.t === null ? "" : `@${showIn(x.t, "s", 6)}`}`;
  }
}
/** A sum in full, in the parts that an equals sign stands between: what it is of, with the values put in, and what comes out. */
export function sumParts({ name, of, unit }: Calc, k: Known): string[] {
  const says = written(of, k.doc, null), puts = written(of, k.doc, k), gives = showIn(work(of, k), unit);
  return [name, says, ...(puts !== says && puts !== gives ? [puts] : []), gives].filter((s, i, all) => s && s !== all[i - 1]).map((s, i) => (i ? `= ${s}` : s));
}

/** What stands in braces in the text of a step, to be put in by what the circuit does then. */
export const askedIn = (text: string): string[] => [...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]!);
export const putIn = (text: string, facts: Record<string, string>): string => text.replace(/\{([^{}]+)\}/g, (all, s: string) => facts[s] ?? all);
/** Whether something is looked up in the circuit at no time of its own. */
export const isTimeless = (x: Expr): boolean => (x.is === "seen" ? x.t === null : x.is === "neg" ? isTimeless(x.a) : x.is === "two" ? isTimeless(x.a) || isTimeless(x.b) : x.is === "call" ? x.args.some(isTimeless) : false);

/** Once all of the text is read: what the steps and sums name is looked up, and what cannot be is told and left out. */
export function settle(doc: Doc, raw: Raw[], steady: boolean, end: number): void {
  const { learn, show } = doc;
  for (const { step, calc, line } of raw) {
    const warn = (message: string) => { doc.diagnostics.push({ line, severity: "warning", message: `${message}: passed over` }); };
    if (calc) {
      const read = readSum(doc, calc.of, learn.calcs);
      if (typeof read === "string") warn(read);
      else if (calc.name && (learn.calcs.some((c) => c.name === calc.name) || givenOf(doc, calc.name, "", new Map()) || CALLS[calc.name] || UNITS.includes(calc.name))) warn(`${calc.name} is the name of something else`);
      else if (!steady && isTimeless(read.of)) warn("a voltage or current in a sum needs its time, as in V(OUT)@5m");
      else { learn.calcs.push({ name: calc.name, text: calc.text, line, ...read }); continue; }
      learn.calcs.push({ name: "", text: calc.text, line, of: { is: "number", value: NaN, unit: "", say: "" }, unit: "" }); // the ones after it keep their translations
    } else if (step) {
      const it: Step = { text: step.text, t: null, sets: new Map(), out: [], line };
      for (const word of step.words) {
        const [ref, to] = word.split("=") as [string, string | undefined], slider = show.sliders.find((s) => s.refs.includes(ref));
        if (to === undefined) { const t = parseValue(word, "s"); if (t === null || steady || t > end) warn(`${word} is no time in this circuit`); else it.t = t; }
        else if (to === "off" && show.toggles.some((t) => t.ref === ref)) it.out.push(ref);
        else if (!slider) warn(`there is no slider for ${ref}`);
        else {
          const e = slidOf(doc, ref), unit = e.turn ?? (e.kind === "VR" || e.kind === "PV" ? "%" : UNIT[e.kind] ?? ""), under = to.startsWith("-"), v = parseValue(under && unit !== "°C" && unit !== "°" ? to.slice(1) : to, unit), own = v !== null && under && v > 0 ? -v : v;
          if (own === null || own < slider.from - 1e-9 * Math.abs(slider.from) || own > slider.to + 1e-9 * Math.abs(slider.to)) warn(`${word} is not on its slider`);
          else if (it.sets.has(ref) && it.sets.get(ref) !== own) warn(`${slider.refs.join(" and ")} share one slider: they cannot differ`);
          else for (const r of slider.refs) it.sets.set(r, own);
        }
      }
      learn.steps.push(it);
    }
  }
}
