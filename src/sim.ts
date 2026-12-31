import { drivesAt, endOf, endsOf, GND, IGBT_KNEE, isFilament, isSteady, isTransistor, isSwung, resistorOf, type Diagnostic, type Doc, type Element, type Pin } from "./parse.ts";
import { isChip, isPaired, isThrough } from "./blocks.ts";
import { SHY, askedFor, heldBack, isEither, isSink, logicOf, RESETS, switched, switcherOf, timerGives, timerOf, type Charge, type Guard, type Level, type Logic, type Timer } from "./logic.ts";
import { cornersOf, idealMost, IDEALS, regulated, regulatorOf, litAmps, ohmsAt, power, scaleOf, showValue, softOf, warmVolts, waveAt, waveOf, wiperAt } from "./value.ts";
import { valueAt } from "./measure.ts";
import { respond, type Response, type Swinging } from "./response.ts";
export { endOf, isSteady };

/** What the parts are taken to be. The page says these to the reader. */
export const MODEL = { pinOhms: 50, switchOhms: 1, /** How long the current in the winding of a motor takes to come up. */ motorLag: 2e-4, /** A fuse that comes back, for each ampere it lets through for ever: its resistance while it is cold, the heat it gives away for each kelvin, and that which warms it by one; by how much warmer it goes over, and how steeply. */ ptc: { ohms: 0.3, gives: 8.8e-3, holds: 0.12, over: 95, soft: 5 }, /** The temperature of a filament that is not lit, as a share of what it has while it glows: some 300 K of 2800 K; and to what power of it its resistance goes. */ filament: { cold: 0.107, climbs: 1.2 }, /** What there is of a crystal that is only drawn. */ crystalFarads: 5e-12, /** At what share of the current that moves it a relay lets go, and of the voltage an analog switch does. */ release: 0.3, lets: 0.9, /** How soon a phototransistor carries all it can as the voltage across it goes up, and what leaks in a photodiode. */ litVolts: 0.05, /** Of what discharges in a timer. */ emptyOhms: 10, /** At what share of its supply the clock of a flip-flop is High, and Low again. */ clock: [0.4, 0.5], litLeak: 1e-11, /** Of a thyristor or a triac: the current of its gate that turns it on, the one it needs to stay on, the voltage left across it, its resistance, and what it can stand. */ fires: 5e-3, stays: 10e-3, /** The same of one that light turns on. */ litStays: 1e-3, /** A diac: how much less is left across it once it is on, its resistance then, and the current it needs to stay so. */ diac: { back: 5, ohms: 5, stays: 1e-4 }, leftVolts: 0.9, leftOhms: 0.05, most: 600, /** Of a shunt reference: its voltage, the least that is left across it, and how many amperes it takes for each volt over. */ refVolts: 2.5, refLeast: 1.9, refGain: 2, volts: 3.3, ledVolts: 2, ledAmps: 0.02, gain: 100, breaks: 40, /** Of an IGBT: the voltage of its gate at which it begins, what is left across it and at what current with that of its gate, and what it can stand. */ igbt: { opens: 5, left: 1.7, amps: 20, gate: 15, breaks: 600 }, threshold: 1.5, channelOhms: 0.1, overdrive: 2, low: 0.3, high: 0.7, zenerAmps: 5e-3,
  /** Of an op-amp: how many times it amplifies, up to what frequency it does so once, and the resistance of its output. */
  gainOp: 1e5, bandOp: 1e6, outOhms: 10, /** Of the output of a comparator that only pulls down. */ pullOhms: 50, /** Between what shares of its supply the input of a gate with hysteresis changes. */ schmitt: [0.35, 0.6], /** Of the LED in an optocoupler. */ couplerVolts: 1.2, regulatorOhms: 0.05,
  /** How many times what it takes for a solar cell to carry e times as much goes into its voltage. */ sunShare: 20, /** What sets off an oscillator that is in balance. */ noiseVolts: 1e-3, /** The same for a coil, as a share of the current there is. */ noiseAmps: 1e-3, /** Of a source of voltage that does not say. */ sourceOhms: 0.01, /** The most a source of current gives. */ sourceVolts: 200, /** What a fuse takes at the current it is made for. */ fuseVolts: 0.1, /** A fuse melts once it is as hot as `melts` times its current would make it for ever, and how fast it gets there: 2.75 times takes 0.25 s, ten times 16 ms, as those of 5 x 20 mm that are quick. */ fuse: { melts: 1.6, warms: 0.6 }, /** Of a Schottky diode. */ /** Of a JFET that does not say: the voltage of its gate at which it stops, and what it carries with none. */ pinch: 2, pinchAmps: 5e-3, /** Of the first coil of a transformer that does not say, and what is lost in the second. */ coil: 10, coilOhms: 0.01, schottkyAmps: 2e-7, schottkyN: 1.04 };
const GMIN = 1e-12; // siemens from every net to ground, so that a net left alone still has an answer
const VT = 0.02585;

/** What goes from the supply to a battery that is charged, and how that goes with their voltages. */
export const chargeOf = (c: Charge & { most: number }, slow: boolean, vi: number, vo: number): [number, number, number] => regulated(c.volts, { drop: 0, ohms: c.ohms, most: c.most * (slow ? c.slow[0] : 1), own: 0 }, MODEL.regulatorOhms, vi, vo);
export type Run = {
  /** Times; between two of them everything is taken as a straight line. A time stands twice where something switches. */
  t: number[];
  v: Map<string, number[]>;
  /** What becomes of a small wave of each frequency, where that is asked for. */
  response?: Response;
  /** Through an element from the net named first to the second; out of a pin into its net. Of a transistor Q1, into
   *  the collector (the drain), and as Q1/B into the base. */
  i: Map<string, number[]>;
  end: number; vdd: number;
  /** The voltage a net's High and Low go by. */
  highs: Map<string, number>;
  /** When each driven thing changes, [s, on]. */
  drives: Map<string, [number, boolean][]>;
  /** When each output that can let go does so. */
  frees: Map<string, [number, boolean][]>;
  /** The colours that a part with an LED is told, and when it shows them. */
  colours: Map<string, [number, number][]>;
  /** What stands on a display, line by line, and nothing while it is off. */
  screens: Map<string, [number, string[] | null][]>;
  /** The numbers that a part makes a voltage of, and since when; -1 while it is off. */
  codes: Map<string, [number, number][]>;
};

/** How far the gate of a MOSFET or a JFET has to be over its source for it to begin to conduct. */
export const opensAt = (e: Element, value: number | null): number => (e.kind === "J" ? -(value ?? MODEL.pinch) : e.form === "igbt" ? value ?? MODEL.igbt.opens : value ?? MODEL.threshold);
/** What a transistor can stand from end to end. */
export const breaksAt = (e: Element): number => (e.form === "igbt" ? MODEL.igbt.breaks : MODEL.breaks);
export const vddOf = (doc: Doc): number => [...doc.power.values()].find((v) => v > 0) ?? doc.pins.find((p) => p.volts !== null)?.volts ?? (Math.max(0, ...doc.elements.map((e) => (e.kind !== "V" ? 0 : e.wave ? Math.abs(e.wave.middle) + e.wave.top : e.value!))) || MODEL.volts);
/** What a net is High at: the supply of a pin that reads it, that at the other end of its pull-up, or the High of its output; else the first supply. */
export function highOf(doc: Doc, net: string): number {
  if (doc.power.has(net)) return doc.power.get(net)!;
  const pins = doc.pins.filter((p) => p.net === net && p.volts !== null), ups = new Set(doc.elements.flatMap((e) => ((e.kind === "R" || e.kind === "LOAD") && e.nets.includes(net) ? e.nets.flatMap((n) => Math.max(0, doc.power.get(n) ?? 0) || []) : [])));
  // an input that goes by volts of its own, whatever its supply, does not tell how high its line goes
  const own = (p: Pin) => { const logic = logicOf(doc.parts.get(p.part)?.type); return !!logic?.levels && logic.inputs.includes(p.name) && !logic.portions?.[p.name]; }, drives = pins.some((p) => p.kind === "output");
  return (pins.find((p) => p.kind === "input" && !(drives && own(p))) ?? pins.find((p) => p.kind !== "output" && !(drives && own(p))))?.volts ?? (ups.size === 1 ? [...ups][0] : pins[0]?.volts) ?? vddOf(doc);
}
export const pinId = (p: Pin): string => `${p.part}.${p.name}`;

// one example of how a contact bounces, in ms after it is pressed and after it is let go
const PRESS = [0, 0.2, 0.45, 0.7, 1.1, 1.4, 1.55, 2, 2.3], RELEASE = [0, 0.4, 0.5, 0.9, 1, 1.6, 1.7], TRAVEL = 1e-3;
export function changes(d: Doc["drives"][number]): [number, boolean][] {
  const out: [number, boolean][] = [];
  for (const [a, b] of d.on) {
    if (d.bounce && b - a > 2.3e-3) PRESS.forEach((ms, k) => out.push([a + ms / 1e3, k % 2 === 0])); else out.push([a, true]);
    if (d.bounce) RELEASE.forEach((ms, k) => out.push([b + ms / 1e3, k % 2 === 1])); else out.push([b, false]);
  }
  return out.sort((p, q) => p[0] - q[0]);
}
/** When a changeover switch touches its second end, `far`, and when its first, `near`. One that bounces is on its way for a while, touches neither then, and bounces where it arrives. */
export function contacts(d: Doc["drives"][number]): { far: [number, boolean][]; near: [number, boolean][] } {
  const far: [number, boolean][] = [], near: [number, boolean][] = [[0, true]], arrive = (at: [number, boolean][], t: number, until: number) => { if (d.bounce && until - t > 2.3e-3) PRESS.forEach((ms, k) => at.push([t + ms / 1e3, k % 2 === 0])); else if (until > t) at.push([t, true]); };
  d.on.forEach(([a, b], k) => { const way = d.bounce ? TRAVEL : 0; near.push([a, false]); arrive(far, a + way, b); far.push([b, false]); arrive(near, b + way, d.on[k + 1]?.[0] ?? Infinity); });
  return { far, near };
}
export const isOn = (c: [number, boolean][] | undefined, t: number): boolean => c?.findLast((e) => e[0] <= t)?.[1] ?? false;

type Branch = { id: string; a: number; b: number; el?: Element; g?: (t: number) => number; /** What a source gives at a time: volts behind its `g`, or amperes. */ volts?: (now: number, mid: number) => number; amps?: (now: number, mid: number) => number; c?: number; l?: number; is?: number; nvt?: number; /** A motor: in a row a coil `l`, the resistance of its wire, and what stands for its turning, which charges as a capacitor does with a resistance beside it. In one branch, as between two nets of its own so large a capacitor would drown what leaks where the motor is let go of. */ motor?: { wire: number; c: number; load: number } };
type State = { x: Float64Array; vc: Float64Array; il: Float64Array };

/** There is something to try in it, or to look at closer than in its drawing alone. */
export const isLively = (doc: Doc): boolean => !isSteady(doc) || [doc.show.sliders, doc.show.toggles, doc.show.waves, doc.show.measures].some((s) => s.length);

/** With each transistor that has resistors inside as one without, and those beside it. What goes into its base is what goes into the first of them. */
function opened(doc: Doc, values: ReadonlyMap<string, number>, out: ReadonlySet<string>): Run {
  const all = doc.elements.filter((e) => e.inner), gone = new Set(out), base = (e: Element) => `${e.ref}/base`;
  const elements = doc.elements.flatMap((e): Element[] => {
    if (!e.inner) return [e];
    const [c, b, emitter] = e.nets as [string, string, string], { inner, ...plain } = e;
    if (out.has(e.ref)) for (const k of [1, 2]) gone.add(`${e.ref}/R${k}`);
    return [{ ...plain, nets: [c, base(e), emitter] }, ...([[b, base(e)], [base(e), emitter]] as [string, string][]).map((nets, k): Element => ({ ref: `${e.ref}/R${k + 1}`, kind: "R", nets, value: inner.ohms[k]!, ohms: null, amps: null, volts: null, max: {}, assumed: false, p: false, note: "", line: e.line }))];
  });
  const run = simulate({ ...doc, elements }, values, gone);
  for (const e of all) { run.i.set(`${e.ref}/B`, run.i.get(`${e.ref}/R1`)!); run.v.delete(base(e)); for (const k of [1, 2]) run.i.delete(`${e.ref}/R${k}`); }
  return run;
}

/** How long a filament takes to come up to a share of its temperature, at its voltage, for each of what it takes to warm it over the power it has while it glows. */
export const warmsIn = (share: number): number => {
  const { cold, climbs } = MODEL.filament, many = 200, one = (share - cold) / many;
  return Array.from({ length: many }, (_, k) => { const u = cold + (k + 0.5) * one; return one / (power(u, -climbs) - power(u, 4) + power(cold, 4)); }).reduce((a, b) => a + b);
};
/** The voltages and currents over time, from a steady start. Backward Euler, each step against two half steps and
 *  extrapolated from the two; a step is as long as the difference of the two allows. */
export function simulate(doc: Doc, values: ReadonlyMap<string, number> = new Map(), out: ReadonlySet<string> = new Set()): Run {
  if (doc.elements.some((e) => e.inner)) return opened(doc, values, out);
  const vdd = vddOf(doc), end = isSteady(doc) ? 1 : endOf(doc);
  if (values.size) doc = { ...doc, drives: drivesAt(doc, values) };
  const [drives, frees] = [doc.drives, doc.frees].map((all) => new Map(all.map((d) => [d.target, changes(d)]))) as [Run["drives"], Run["drives"]];
  for (const d of doc.drives) if (doc.elements.some((e) => e.ref === d.target && e.form === "spdt")) { const { far, near } = contacts(d); drives.set(d.target, far).set(`${d.target}/near`, near); }
  const nets = [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)])].filter((n) => n !== GND);
  const known = (net: string, t: number): number | null => net === GND ? 0 : doc.power.get(net) ?? (doc.ports.has(net) && drives.has(net) ? (isOn(drives.get(net), t) ? vdd : 0) : null);
  const free = nets.filter((n) => known(n, 0) === null), fixed = [GND, ...nets.filter((n) => known(n, 0) !== null)];
  let n = free.length;
  const all = [...free, ...fixed], node = (net: string) => all.indexOf(net);

  // the output of an op-amp, a comparator or a gate before the resistance it has: it goes up or down by what is between the inputs, as fast as that is much
  const inParts = [...doc.parts].flatMap(([name, { type, volts }]): Element[] => { // and those inside of parts
    const { amp } = logicOf(type) ?? {}, own = [amp?.out, amp?.plus, amp?.minus].map((n) => doc.pins.find((p) => p.part === name && p.name === n));
    return amp && own.every((p) => p) ? [{ ref: pinId(own[0]!), kind: "OP", nets: own.map((p) => p!.net) as Element["nets"], value: amp.gain, ohms: null, amps: null, volts: null, max: {}, assumed: false, p: false, chip: { form: "AMP", high: volts ?? vdd, low: 0, top: null, drop: 0, openDrain: false, schmitt: false, band: amp.band }, note: "", line: 0 }] : [];
  }), middles = new Map(inParts.map((e) => { const { middle, gain } = logicOf(doc.parts.get(e.ref.split(".")[0]!)!.type)!.amp!; return [e.ref, (middle * e.chip!.high!) / gain]; }));
  const amps = [...doc.elements.filter((e) => (e.kind === "OP" || e.kind === "GATE") && !out.has(e.ref)), ...inParts].map((e, k) => {
    const c = e.chip!, high = c.high ?? vdd, gain = values.get(e.ref) ?? e.value ?? MODEL.gainOp, fast = c.form === "OP" ? 2 * Math.PI * MODEL.bandOp : c.form === "AMP" ? 2 * Math.PI * (c.band ?? MODEL.bandOp) * gain : e.kind === "OP" ? 5e7 : 2e8;
    all.splice(n, 0, `${e.ref}/out`); n++;
    if (c.loud) middles.set(e.ref, (c.low + high) / 2 / gain);
    return { e, u: free.length + k, lo: c.low + (c.loud?.short ?? 0), hi: Math.min(high, c.top ?? high) - (c.loud?.short ?? 0), high, fast, ohms: c.loud ? c.loud.ohms : e.kind === "OP" && !c.openDrain ? MODEL.outOhms : MODEL.pullOhms, gain };
  });
  const isGone = (e: Element) => out.has(e.ref);
  // the current in the second coil of a transformer, or of a choke of two lines, which has as many turns on both
  const windings = doc.elements.filter((e) => (e.kind === "T" || e.kind === "CMC") && !isGone(e)).map((e) => { all.splice(n, 0, `${e.ref}/turns`); const [a, b, c, d] = e.nets as string[] as [string, string, string, string], own = values.get(e.ref) ?? e.value!; return e.kind === "T" ? { e, u: n++, turns: own, l: e.chip!.coil ?? MODEL.coil, ends: [a, b, c, d] as const } : { e, u: n++, turns: 1, l: own, ends: [a, c, b, d] as const }; });
  const wound = doc.elements.filter((e) => e.kind === "L" && e.ohms && !isGone(e));
  for (const e of wound) all.splice(n + wound.indexOf(e), 0, `${e.ref}/wire`); // between a coil and the resistance of its wire
  n += wound.length;
  // how much warmer than what is round it such a fuse is, in hundreds of kelvin
  const warmers = doc.elements.filter((e) => (e.kind === "PTC" || isFilament(e)) && !isGone(e));
  for (const e of warmers) all.splice(n++, 0, `${e.ref}/heat`);
  // the outputs of drivers that pull through a junction, and their inputs, have a net of their own before it
  const sinks = doc.pins.flatMap((p) => { const power = logicOf(doc.parts.get(p.part)?.type)?.power; return power && isSink(power) && !power.mos && p.kind !== "power" ? [{ p, power }] : []; });
  for (const { p } of sinks) all.splice(n++, 0, `${pinId(p)}/in`);
  // the contacts that a coil or a voltage moves
  const relays = new Map(doc.elements.flatMap((e) => (e.by && !isGone(e) ? [[e.ref, { ...e.by, on: false }] as [string, NonNullable<Element["by"]> & { on: boolean }]] : [])));
  for (const e of doc.elements) if (relays.has(e.ref)) { drives.set(e.ref, []); if (e.form === "spdt") drives.set(`${e.ref}/near`, [[0, true]]); }
  // a thyristor is on from when its gate is given enough until its own current is as good as gone; a triac either way
  type Latch = { /** Which way it carries a current: 0 while it is off. */ way: number; both: boolean; fires: number; stays: number; first: number; /** Turned on by the light of its LED: its resistance then, where it is no triac, and at most at what voltage it does so. */ lit?: { ohms?: number | null; near?: number }; /** Turned on by the voltage across it alone, either way: from how much on. */ over?: number };
  const latches = new Map(doc.elements.flatMap((e): [string, Latch][] => (e.kind === "TH" && !isGone(e) ? [[e.ref, { way: 0, both: e.form === "triac", fires: values.get(e.ref) ?? e.value ?? MODEL.fires, stays: e.amps ?? MODEL.stays, first: 0 }]] : e.kind === "SSR" && !isGone(e) ? [[e.ref, { way: 0, both: true, fires: values.get(e.ref) ?? e.value!, stays: e.amps ?? MODEL.litStays, first: 0, lit: { ohms: e.ohms, near: e.chip!.near } }]] : e.form === "diac" && !isGone(e) ? [[e.ref, { way: 0, both: true, fires: 0, stays: MODEL.diac.stays, first: 0, over: values.get(e.ref) ?? e.value! }]] : [])));
  // the wire in a fuse: how hot it is, in terms of the square of its current over the one it is made for, and since when; it melts only where time goes on
  type Link = { a: string; b: string; hot: number; since: number; blown: boolean };
  const links = new Map(isSteady(doc) ? [] : doc.elements.flatMap((e): [string, Link][] => (e.kind === "F" && !isGone(e) ? [[e.ref, { a: e.nets[0], b: e.nets[1], hot: 0, since: 0, blown: false }]] : [])));
  // a long line: to each of its ends it is a resistor, and behind that what set out from its other end a while ago; while nothing moves, a wire
  const cables = doc.elements.filter((e) => e.kind === "TL" && !isGone(e)), lateOf = (e: Element) => values.get(e.ref) ?? e.value!;
  let running = false;
  const arrives = (e: Element, from: 0 | 1, now: number): number => {
    if (!running) return 0;
    const at = now - lateOf(e), { t } = run, u = run.v.get(e.nets[from]!), i = run.i.get(from ? `${e.ref}/C` : e.ref)!, sent = (k: number) => (u?.[k] ?? 0) + e.ohms! * i[k]!;
    let lo = 0, hi = i.length - 1;
    if (at <= 0) return sent(0);
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (t[m]! <= at) lo = m; else hi = m - 1; }
    const next = i[lo + 1] === undefined ? 0 : (at - t[lo]!) / (t[lo + 1]! - t[lo]!);
    return sent(lo) + (next && next * (sent(lo + 1) - sent(lo)));
  };
  const branches: Branch[] = doc.elements.filter((e) => !isTransistor(e) && !isChip(e) && e.kind !== "VR" && e.kind !== "REF" && !isGone(e)).map((e) => {
    const b: Branch = { id: e.ref, a: node(e.nets[0]), b: node(e.nets[1]), el: e }, value = values.get(e.ref) ?? e.value;
    const relay = relays.get(e.ref);
    if (e.kind === "SW") return { ...b, g: (t) => ((relay ? relay.on : isOn(drives.get(e.ref), t)) ? 1 / (e.ohms ?? MODEL.switchOhms) : 0) };
    if (e.kind === "V" || e.kind === "I") {
      const w = e.wave && waveAt(e, value!), at = w ? (now: number, mid: number) => waveOf(w, now, mid) : () => value!;
      return e.kind === "V" ? { ...b, g: () => 1 / (e.ohms || MODEL.sourceOhms), volts: at } : { ...b, amps: at };
    }
    if (e.kind === "PTC" || isFilament(e)) return { ...b, amps: () => 0 };
    if (e.kind === "TL") return { ...b, b: node(GND), g: () => (running ? 1 / e.ohms! : 0), volts: (now) => arrives(e, 1, now) };
    if (e.from) return e.kind === "E" || e.kind === "H" ? { ...b, g: () => 1 / MODEL.sourceOhms } : { ...b, amps: () => 0 };
    if (e.kind === "NTC" || e.kind === "LDR") { const g = 1 / ohmsAt(e, value!); return { ...b, g: () => g }; }
    if (e.kind === "F") return { ...b, g: () => (links.get(e.ref)?.blown ? 0 : e.value! / MODEL.fuseVolts) };
    if (e.kind === "PT") return { ...b, a: b.b, b: b.a, is: litAmps(e, value!), nvt: MODEL.litVolts }; // as much as the light has it carry, once there is a little across it
    if (e.kind === "PV") return { ...b, is: e.amps! / (Math.exp(MODEL.sunShare) - 1), nvt: e.volts! / MODEL.sunShare };
    if (e.kind === "PD") return { ...b, is: MODEL.litLeak, nvt: VT };
    if (e.form === "diac") { const q = latches.get(e.ref)!; return { ...b, g: () => (q.way ? 1 / MODEL.diac.ohms : 0), volts: () => q.way * (q.over! - MODEL.diac.back) }; }
    if (e.form === "tvs" || e.form === "vdr") { const { amps, volts } = softOf(e, value!); return { ...b, is: amps / Math.exp(value! / volts), nvt: volts }; }
    if (e.form === "schottky") return { ...b, is: MODEL.schottkyAmps, nvt: MODEL.schottkyN * VT };
    if (e.kind === "D") return { ...b, is: 2.52e-9, nvt: 1.752 * VT };
    if (e.kind === "LED") return { ...b, is: (e.amps ?? MODEL.ledAmps) / Math.exp((value ?? MODEL.ledVolts) / (2 * VT)), nvt: 2 * VT };
    if (e.kind === "MOT") { const wire = e.volts! / e.amps!; return { ...b, l: MODEL.motorLag * wire, motor: { wire, c: e.start! / wire, load: Math.max(1e-6, e.volts! / value! - wire) } }; }
    if (e.kind === "X") return { ...b, c: MODEL.crystalFarads };
    if (!value) throw new Error(`${e.ref} has no value`);
    if (e.kind === "FB") return { ...b, l: (Math.SQRT2 * value) / (2 * Math.PI * 100e6) }; // with as much of a resistor beside it: together that comes to its value at 100 MHz
    if (e.kind === "LOAD") return { ...b, g: () => value / e.volts! };
    if (e.ohms) return { ...b, b: node(`${e.ref}/wire`), l: value };
    return e.kind === "R" ? { ...b, g: () => 1 / value } : e.kind === "C" ? { ...b, c: value } : { ...b, l: value };
  });
  for (const [ref, q] of latches) if (q.over) q.first = branches.findIndex((b) => b.id === ref);
  for (const e of wound) branches.push({ id: `${e.ref}/wire`, a: node(`${e.ref}/wire`), b: node(e.nets[1]), g: () => 1 / e.ohms! });
  for (const { e, l, ends } of windings) branches.push({ id: `${e.ref}/m`, a: node(ends[0]), b: node(ends[1]), l });
  for (const e of cables) branches.push({ id: `${e.ref}/C`, a: node(e.nets[1]), b: node(GND), g: () => (running ? 1 / e.ohms! : 0), volts: (now) => arrives(e, 0, now) }, { id: `${e.ref}/wire`, a: node(e.nets[0]), b: node(e.nets[1]), g: () => (running ? 0 : 1e4) });
  /** What it lets through for each volt, that warm, and how that changes with it. */
  // how much of a current what warms up lets through for each volt, and what heat it gives away, by how warm it is; both with how that goes with it
  type Warm = { ref: string; a: number; b: number; heat: number; lets: (warm: number) => [number, number]; gives: (warm: number) => [number, number]; /** How much warmer it may be taken to be at a time. */ most: number };
  const fuses = warmers.map((e): Warm => {
    const much = values.get(e.ref) ?? e.value!, heat = node(`${e.ref}/heat`), ends = { ref: e.ref, a: node(e.nets[0]), b: node(e.nets[1]), heat };
    if (e.kind === "PTC") {
      const { ohms, over, soft, gives, holds } = MODEL.ptc;
      branches.push({ id: `${e.ref}/holds`, a: heat, b: node(GND), c: 100 * holds * much });
      return { ...ends, most: 0.03, gives: (w) => [100 * gives * much * w, 100 * gives * much], lets: (w) => { const x = Math.exp(Math.min(60, (100 * w - over) / soft)), y = much / ohms / (1 + x); return [y, (-y * x * 100) / soft / (1 + x)]; } };
    }
    // a filament, by its temperature as a share of what it has while it glows: its resistance goes with that to the power of 1.2, and what it sends out with the 4th
    const { cold, climbs } = MODEL.filament, watts = e.volts! * much, share = (w: number) => Math.max(cold / 2, cold + w);
    branches.push({ id: `${e.ref}/holds`, a: heat, b: node(GND), c: (watts * e.start!) / warmsIn(0.95) });
    return { ...ends, most: 0.1, gives: (w) => { const u = share(w); return [watts * (power(u, 4) - power(cold, 4)), 4 * watts * power(u, 3)]; }, lets: (w) => { const u = share(w), y = much / e.volts! / power(u, climbs); return [y, u > cold / 2 ? (-climbs * y) / u : 0]; } };
  });
  // what sources that go by another voltage add to their own current, for each volt there
  const steered = doc.elements.filter((e) => e.from && !isGone(e)).map((e) => {
    const { nets, ref } = e.from!, r = ref && doc.elements.find((c) => c.ref === ref)!, times = (values.get(e.ref) ?? e.value!) / (r ? values.get(r.ref) ?? r.value! : 1), volts = e.kind === "E" || e.kind === "H";
    const [c, d] = nets.map(node) as [number, number];
    return { ref: e.ref, a: node(e.nets[0]), b: node(e.nets[1]), c, d, g: r && isGone(r) ? 0 : volts ? -times / MODEL.sourceOhms : times };
  });
  // a source of current gives it up to some voltage, either way
  const limited = doc.elements.filter((e) => e.kind === "I" && !isGone(e));
  for (const e of limited) {
    const [a, b] = e.nets.map(node) as [number, number], most = Math.max(1e-9, Math.abs(e.wave?.middle ?? 0) + (e.wave?.top ?? 0), e.wave ? 0 : values.get(e.ref) ?? e.value!), soft = MODEL.sourceVolts / 600, is = most / Math.exp(MODEL.sourceVolts / soft);
    branches.push({ id: `${e.ref}/a`, a, b, is, nvt: soft }, { id: `${e.ref}/b`, a: b, b: a, is, nvt: soft });
  }
  const beads = doc.elements.filter((e) => e.kind === "FB" && !isGone(e));
  for (const e of beads) { const g = 1 / (Math.SQRT2 * (values.get(e.ref) ?? e.value!)); branches.push({ id: `${e.ref}/r`, a: node(e.nets[0]), b: node(e.nets[1]), g: () => g }); }
  // what the light on a photodiode sends through it, against the way its arrow points
  const lit_ = doc.elements.filter((e) => (e.kind === "PD" || e.kind === "PV") && !isGone(e));
  for (const e of lit_) { const now = values.get(e.ref) ?? e.value!, much = -(e.kind === "PV" ? (e.amps! * now) / 100 : litAmps(e, now)); branches.push({ id: `${e.ref}/lit`, a: node(e.nets[0]), b: node(e.nets[1]), amps: () => much }); }
  for (const e of doc.elements) if (e.kind === "TH" && !isGone(e)) {
    const [a, g, k] = e.nets.map(node) as [number, number, number], q = latches.get(e.ref)!, over = { is: 0.01 / Math.exp(MODEL.most / 2), nvt: 2 }, gate = { is: 1e-14, nvt: VT };
    q.first = branches.length;
    branches.push({ id: e.ref, a, b: k, g: () => (q.way ? 1 / MODEL.leftOhms : 0), volts: () => q.way * MODEL.leftVolts }, { id: `${e.ref}/g`, a: g, b: k, ...gate }, ...(q.both ? [{ id: `${e.ref}/h`, a: k, b: g, ...gate }] : []), { id: `${e.ref}/o`, a, b: k, ...over }, { id: `${e.ref}/u`, a: k, b: a, ...over });
  }
  // an SSR: the diode of its LED, and what that turns on
  for (const e of doc.elements) if (e.kind === "SSR" && !isGone(e)) {
    const [a, k, c, d] = e.nets.map(node) as [number, number, number, number], q = latches.get(e.ref)!, over = { is: 0.01 / Math.exp(MODEL.most / 2), nvt: 2 };
    q.first = branches.length;
    branches.push({ id: `${e.ref}/C`, a: c, b: d, g: () => (q.way ? 1 / (e.ohms ?? MODEL.leftOhms) : 0), volts: () => (e.ohms ? 0 : q.way * MODEL.leftVolts) }, { id: e.ref, a, b: k, is: 0.01 / Math.exp(MODEL.couplerVolts / (2 * VT)), nvt: 2 * VT }, { id: `${e.ref}/o`, a: c, b: d, ...over }, { id: `${e.ref}/u`, a: d, b: c, ...over });
  }
  // a flip-flop takes over what is at its input as its clock goes up; a timer is on from when its trigger is under a third of its supply until its threshold is over two thirds
  type Machine = { e: Element; on: boolean; /** The level of a clock, as it was last. */ high: boolean; lo: number; span: number };
  const machines: Machine[] = doc.elements.filter((e) => (e.kind === "FF" || e.kind === "TMR") && !isGone(e)).map((e) => ({ e, on: false, high: false, lo: e.chip!.low, span: (e.chip!.high ?? vdd) - e.chip!.low }));
  for (const q of machines) {
    const [out, , , last] = q.e.nets.map(node) as [number, number, number, number | undefined], ground = node(GND), gives = (way: boolean) => ({ g: () => 1 / MODEL.pullOhms, volts: () => q.lo + (q.on === way ? q.span : 0) });
    if (!timerOf(q.e.chip!.form)) branches.push({ id: `${q.e.ref}/q`, a: out, b: ground, ...gives(true) });
    if (last !== undefined) branches.push(q.e.kind === "FF" ? { id: `${q.e.ref}/n`, a: last, b: ground, ...gives(false) } : { id: `${q.e.ref}/n`, a: last, b: ground, g: () => (q.on ? 0 : 1 / (timerOf(q.e.chip!.form)?.empties ?? MODEL.emptyOhms)), volts: () => q.lo });
  }
  // a logic IC: the levels of its inputs as they were last, what it remembers, and what its outputs are
  type Inside = { /** The current it lights LEDs with. */ lights?: number; /** With how much it charges. */ charge?: Charge & { most: number }; /** How warm it is, how damp, and the pressure of the air. */ warm?: number; damp?: number; press?: number; /** Of a switch for a supply: the most it lets through, whether its supply is enough, since when it holds the current back, and whether it tells so. */ guard?: Guard & { most: number; up: boolean; since: number | null; told: boolean }; /** Since when what passes a supply on does. */ since?: number; /** When one of its inputs last changed. */ turned: number; /** When it goes on by itself. */ wake?: number; logic: Logic; pins: Map<string, Pin>; volts: number; at: Map<string, boolean>; held: boolean[]; outs?: Level[] };
  const mostOf = (part: string, { set, volts, least }: Pick<Guard, "set" | "volts" | "least">): number => { const net = doc.pins.find((p) => p.part === part && p.name === set)!.net, r = doc.elements.find((e) => e.kind === "R" && e.nets.includes(net) && e.nets.includes(GND))!; return isGone(r) ? volts / 1e9 : volts / Math.max(least, values.get(r.ref) ?? r.value!); };
  const lightsOf = (part: string, { grid, follows }: Logic): number => { if (!grid!.set) return grid!.amps(0); const [set, supply] = [grid!.set, follows].map((name) => doc.pins.find((p) => p.part === part && p.name === name)!.net) as [string, string], r = doc.elements.find((e) => e.kind === "R" && e.nets.includes(set) && e.nets.includes(supply))!; return isGone(r) ? 1e-9 : grid!.amps(Math.max(grid!.least, values.get(r.ref) ?? r.value!)); };
  const insides = [...doc.parts].flatMap(([name, part]): Inside[] => { const logic = logicOf(part.type); return logic ? [{ logic, ...(part.warm !== undefined && { warm: values.get(name) ?? part.warm }), ...(part.damp !== undefined && { damp: part.damp }), ...(part.press !== undefined && { press: part.press }), ...(logic.grid && { lights: lightsOf(name, logic) }), pins: new Map(doc.pins.filter((p) => p.part === name).map((p) => [p.name, p])), volts: part.volts ?? vdd, ...(logic.charge && { charge: { ...logic.charge, most: mostOf(name, { ...logic.charge, volts: logic.charge.per }) } }), at: new Map(), turned: -Infinity, held: Array<boolean>(logic.bits).fill(false), ...(logic.guard && { guard: { ...logic.guard, most: mostOf(name, logic.guard), up: false, since: null, told: false } }) }] : []; });
  const codes = new Map(insides.flatMap((q): [string, [number, number][]][] => (q.logic.gives?.pins ?? []).flatMap((n, k): [string, [number, number][]][] => { const p = q.pins.get(n), c = q.logic.gives!.code(q.held, k); return p ? [[pinId(p), [[0, c.off ? -Infinity : c.code]]]] : []; }).concat(q.logic.servo && q.pins.has(q.logic.servo.pin) ? [[pinId(q.pins.get(q.logic.servo.pin)!), [[0, 0]]]] : []).concat(q.logic.tap && q.pins.has(q.logic.tap.w) ? [[pinId(q.pins.get(q.logic.tap.w)!), [[0, q.logic.tap.at(q.held)]]]] : [])));
  const screens: Run["screens"] = new Map(insides.flatMap((q) => (q.logic.screen && q.pins.size ? [[[...q.pins.values()][0]!.part, [[0, null]]] as [string, [number, string[] | null][]]] : [])));
  const colours = new Map(insides.flatMap((q): [string, [number, number][]][] => (q.logic.lamp && q.pins.size ? [[[...q.pins.values()][0]!.part, []]] : [])));
  const levels = new Map(insides.flatMap((q) => q.logic.outputs.flatMap((name, k) => { const p = q.pins.get(name); return p && (p.kind !== "input" || p.gated) ? [[pinId(p), (): Level => q.outs?.[k] ?? null] as const] : []; })));
  for (const id of levels.keys()) { drives.set(id, []); frees.set(id, []); }
  // one that goes to and fro by itself: it begins with its second half, with nothing in its capacitors
  for (const { logic: { pump }, pins } of insides) if (pump) drives.set(`${pins.get("VOUT")!.part}.OSC`, Array.from({ length: Math.floor(2 * pump.hz * end) }, (_, k): [number, boolean] => [(k + 1) / (2 * pump.hz), !(k % 2)]));
  const wants = new Map(insides.flatMap(({ logic: { asks }, pins }) => {
    const one = asks && pins.get(asks.to);
    if (!one) return [];
    const r = resistorOf(doc, one.part), volts = askedFor(asks, !r || isGone(r) ? null : values.get(r.ref) ?? r.value!), from = isSteady(doc) ? 0 : asks.wait, there = from && from + (volts - asks.first) / asks.rate;
    drives.set(`${one.part}.OSC`, [...(from ? [[from, false] as [number, boolean]] : []), [there, true]]);
    return [[pinId(one), (t: number) => (t >= there ? volts : asks.first + Math.max(0, t - from) * asks.rate)] as const];
  }));
  const joined = (id: string, from: number, to: number, ohms: number, on: () => boolean): Pass => ({ id, from, to, way: (vi, vo) => (on() ? [(vi - vo) / ohms, 1 / ohms, -1 / ohms] : [0, 0, 0]) });
  // a potentiometer: two resistors, neither ever quite nothing
  const turned = doc.elements.filter((e) => e.kind === "VR" && !isGone(e));
  for (const e of turned) {
    if (e.form === "spdt") {
      const [a, w, b] = e.nets.map(node) as [number, number, number], near = drives.get(`${e.ref}/near`), far = drives.get(e.ref), relay = relays.get(e.ref), closed = 1 / (e.ohms ?? MODEL.switchOhms);
      branches.push({ id: `${e.ref}/a`, a, b: w, g: (t) => ((relay ? !relay.on : !near || isOn(near, t)) ? closed : 0) }, { id: `${e.ref}/b`, a: w, b, g: (t) => ((relay ? relay.on : isOn(far, t)) ? closed : 0) });
      continue;
    }
    const share = wiperAt(e.taper, (values.get(e.ref) ?? e.value!) / 100), [a, w, b] = e.nets.map(node) as [number, number, number], g = (part: number) => { const s = 1 / (e.ohms! * Math.max(part, 1e-4)); return () => s; };
    branches.push({ id: `${e.ref}/a`, a, b: w, g: g(1 - share) }, { id: `${e.ref}/b`, a: w, b, g: g(share) });
  }
  // a Zener diode backwards: its voltage is that at a few milliamperes
  const zeners = doc.elements.filter((e) => e.kind === "D" && e.value !== null && e.form !== "diac" && !isGone(e));
  for (const e of zeners) { const at = values.get(e.ref) ?? e.value!, { amps, volts } = softOf(e, at); branches.push({ id: `${e.ref}/z`, a: node(e.nets[1]), b: node(e.nets[0]), is: amps / Math.exp(at / volts), nvt: volts }); }
  // a transistor: its two junctions, the current from collector to emitter they set, and the voltage it cannot stand
  const IS = 1e-14, transistors = doc.elements.filter((e) => e.kind === "Q" && !isGone(e)).map((e) => {
    const [c, b, emitter] = [node(e.nets[0]), node(e.nets[1]), node(e.nets[2]!)], first = branches.length;
    // in a PNP every current goes the other way
    const way = (a: number, b: number) => (e.p ? { a: b, b: a } : { a, b });
    branches.push({ id: `${e.ref}/be`, ...way(b, emitter), is: IS / (values.get(e.ref) ?? e.value ?? MODEL.gain), nvt: VT }, { id: `${e.ref}/bc`, ...way(b, c), is: IS / 5, nvt: VT }, { id: `${e.ref}/ce`, ...way(c, emitter), is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
    return { ref: e.ref, c, b, e: emitter, first, s: e.p ? -1 : 1 };
  });
  // a MOSFET: its channel, the diode every one has from source to drain, and the voltage it cannot stand
  const mosfets = doc.elements.filter((e) => (e.kind === "M" || e.kind === "J" || e.kind === "REF") && !isGone(e)).map((e) => {
    const [d, g, s] = [node(e.nets[0]), node(e.nets[2] ? e.nets[1] : e.nets[0]), node(endsOf(e)[1])], first = branches.length;
    const way = (a: number, b: number) => (e.p ? { a: b, b: a } : { a, b });
    if (e.kind === "J") { // what its gate has to its channel is a diode
      const vp = values.get(e.ref) ?? e.value ?? MODEL.pinch;
      branches.push({ id: `${e.ref}/gs`, ...way(g, s), is: 1e-14, nvt: VT }, { id: `${e.ref}/gd`, ...way(g, d), is: 1e-14, nvt: VT }, { id: `${e.ref}/ds`, ...way(d, s), is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
      return { ref: e.ref, d, g, s, first, sign: e.p ? -1 : 1, shunt: false, vt: -vp, k: (2 * (e.amps ?? MODEL.pinchAmps)) / (vp * vp), gate: true, knee: 0 };
    }
    if (e.form === "igbt") { // nothing goes through it backwards
      const vt = opensAt(e, values.get(e.ref) ?? e.value), u = (e.volts ?? MODEL.igbt.left) - IGBT_KNEE, hard = 2;
      branches.push({ id: `${e.ref}/sd`, a: s, b: d, g: () => 0 }, { id: `${e.ref}/ds`, a: d, b: s, is: 0.01 / Math.exp(MODEL.igbt.breaks / hard), nvt: hard });
      return { ref: e.ref, d, g, s, first, sign: 1, shunt: false, vt, k: (e.amps ?? MODEL.igbt.amps) / u / Math.max(1, MODEL.igbt.gate - vt - u / 2), gate: false, knee: IGBT_KNEE };
    }
    branches.push({ id: `${e.ref}/sd`, ...way(s, d), is: 1e-12, nvt: VT }, { id: `${e.ref}/ds`, ...way(d, s), is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
    return { ref: e.ref, d, g, s, first, sign: e.p ? -1 : 1, shunt: e.kind === "REF", vt: values.get(e.ref) ?? e.value ?? (e.kind === "REF" ? MODEL.refVolts : MODEL.threshold), k: 1 / (e.ohms || MODEL.channelOhms) / MODEL.overdrive, gate: false, knee: 0 };
  });
  /** The current through a channel for the voltages of its gate and drain over its source, and how it goes with each. */
  const channel = (q: (typeof mosfets)[number], vgs: number, vds: number): [i: number, gm: number, gds: number] => {
    if (q.shunt) { // as much as holds its middle end at its voltage, for as long as there is enough across it
      const soft = 1e-3, x = (vgs - q.vt) / soft, i = MODEL.refGain * soft * (x > 40 ? x : Math.log1p(Math.exp(x))), left = vds - MODEL.refLeast, more = Math.exp(-left / 0.05);
      return left <= 0 ? [0, 0, 0] : [i * (1 - more), (MODEL.refGain * (1 - more)) / (1 + Math.exp(-x)), (i * more) / 0.05];
    }
    if (q.knee) { // a junction in the way: what is over it is all its channel has
      const soft = 0.03, x = (vds - q.knee) / soft, [i, gm, gds] = channel({ ...q, knee: 0 }, vgs, x > 40 ? x * soft : soft * Math.log1p(Math.exp(x)));
      return [i, gm, gds / (1 + Math.exp(-x))];
    }
    if (vds < 0) { const [i, gm, gds] = channel(q, vgs - vds, -vds); return [-i, -gm, gm + gds]; }
    const soft = 0.04, x = (vgs - q.vt) / soft, over = x > 40 ? x * soft : soft * Math.log1p(Math.exp(x)), slope = 1 / (1 + Math.exp(-x));
    return vds < over ? [q.k * (over - vds / 2) * vds, q.k * vds * slope, q.k * (over - vds)] : [(q.k * over * over) / 2, q.k * over * slope, 0];
  };
  const ampsAt = amps.map((q) => ({ ...q, out: node(q.e.nets[0]), ins: q.e.nets.slice(1).map(node) }));
  type Amp = (typeof ampsAt)[number];
  /** What the output of an amplifier that only gives so much current gives for what is across its resistance, and how it goes with that. */
  const givenBy = (q: Amp, across: number): [i: number, g: number] => { const x = across / q.ohms / q.e.chip!.short!, r = Math.sqrt(1 + x * x); return [across / q.ohms / r, 1 / q.ohms / (r * r * r)]; };
  /** What drives the output of one, for the voltages there are: a sum of voltages, each so many times. For a gate, by the input that decides. */
  const driveOf = (q: Amp, v: (k: number) => number): { of: [k: number, times: number][]; plus: number } => {
    if (q.e.kind === "OP") return { of: [[q.ins[0]!, 1], [q.ins[1]!, -1]], plus: middles.get(q.e.ref) ?? 0 };
    const { form, schmitt } = q.e.chip!, not = ["NOT", "NAND", "NOR", "XNOR"].includes(form) ? -1 : 1, [a, b] = q.ins as [number, number | undefined], span = q.high - q.lo;
    // with hysteresis the level goes by what the output is already
    const share = (v(q.u) - q.lo) / span, [low, high] = MODEL.schmitt as [number, number], gap = schmitt ? high - low : 0;
    const level = q.lo + span * (!schmitt ? 0.5 : not > 0 ? high - gap * share : low + gap * share), rest = level + not * gap * v(q.u); // but for the part that goes with the output
    const one = (k: number, sign: number) => ({ of: [[k, sign * not], ...(gap ? [[q.u, sign * gap] as [number, number]] : [])] as [number, number][], plus: -sign * not * rest });
    if (b === undefined) return one(a, 1);
    const [x, y] = [v(a) - level, v(b) - level];
    if (form[0] === "X" && a === b) return { of: [], plus: not * -span }; // the two never differ
    if (form[0] === "X") return Math.abs(x) < Math.abs(y) ? one(a, y > 0 ? -1 : 1) : one(b, x > 0 ? -1 : 1);
    return one((form.endsWith("AND") ? x <= y : x >= y) ? a : b, 1);
  };
  // a regulator lets through what its output needs, as long as its input is so much over it
  const regulators = doc.elements.filter((e) => isThrough(e) && e.kind !== "ID" && !regulatorOf(e.chip!.form) && !isGone(e)).map((e) => ({ e, out: node(e.nets[0]), from: node(e.nets[1]), volts: e.kind === "TS" ? warmVolts(e, values.get(e.ref) ?? e.value!) : values.get(e.ref) ?? e.value!, drop: e.chip!.drop }));
  type Regulator = (typeof regulators)[number];
  const stateOf = (q: Regulator, v: (k: number) => number): number => { const most = Math.min(q.volts, v(q.from) - q.drop); return v(q.out) >= most ? 0 : v(q.from) - q.drop < q.volts ? 1 : 2; };
  // what lets through only so much: a diode that is a switch, or a switch for a supply
  type Pass = { id: string; from: number; to: number; /** The net from which both voltages count, if it is not GND. */ foot?: number; way: (vi: number, vo: number) => [number, number, number] };
  let moment = 0; // the time that is worked out, for what goes by how long ago it was turned on
  const passes: Pass[] = doc.elements.filter((e) => e.kind === "ID" && !isGone(e)).map((e) => ({ id: e.ref, from: node(e.nets[1]), to: node(e.nets[0]), way: (vi, vo) => { const [most, more] = idealMost(e, vo); return heldBack(vi, vo, IDEALS[e.chip!.form]!.ohms, most, more, true); } }));
  // a regulator by its name, and what it takes for itself, which ends with its input at nothing
  const named = doc.elements.flatMap((e) => { const its = e.kind === "REG" && regulatorOf(e.chip!.form); return its && !isGone(e) ? [{ e, its }] : []; });
  for (const { e, its } of named) {
    const volts = values.get(e.ref) ?? e.value!, [to, from, ground] = e.nets.map(node) as [number, number, number];
    // what it needs to work goes on to its output, whether something takes it there or not
    const least = (vi: number, vo: number): [number, number, number] => { const x = Math.tanh(vi - vo), by = its.adj!.least * (1 - x * x); return vi > vo ? [its.adj!.least * x, by, -by] : [0, 0, 0]; };
    passes.push({ id: e.ref, from, to, ...(its.adj && { foot: ground }), way: (vi, vo) => { const lets = regulated(volts, its, MODEL.regulatorOhms, vi, vo); return its.adj ? (least(vi, vo).map((x, k) => x + lets[k]!) as typeof lets) : lets; } }, { id: `${e.ref}/G`, from, to: ground, way: (vi, vo) => { const x = Math.tanh(vi - vo), by = its.own * (1 - x * x); return vi > vo ? [its.own * x, by, -by] : [0, 0, 0]; } });
  }
  /** The output of a 555 of a known kind. */
  const timed = (id: string, to: number, t: Timer, on: () => boolean, lo: number, volts: number): Pass => ({ id, from: node(GND), to, way: (_, vo) => { const [i, by] = timerGives(t, on(), volts, vo - lo); return [i, 0, by]; } });
  for (const q of machines) { const t = timerOf(q.e.chip!.form); if (t) passes.push(timed(`${q.e.ref}/q`, node(q.e.nets[0]), t, () => q.on, q.lo, q.span)); }
  for (const { logic, pins, volts } of insides) { const p = pins.get("CONT"); if (logic.timer && p) branches.push({ id: `${pinId(p)}/share`, a: node(p.net), b: node(GND), g: () => 1.5 / logic.timer!.share, volts: () => (2 / 3) * volts }); }
  // a switching regulator charges or empties a capacitor; with what it does for the current too large it is charged at once
  for (const q of insides) { const how = q.logic.switcher, p = q.pins.get("CT"); if (how && p) branches.push({ id: `${pinId(p)}/flow`, a: node(p.net), b: node(GND), amps: () => (q.held[1] ? how.empty : q.at.get("IPK") === false ? -100 * how.charge : -how.charge) }); }
  const tied = tiedIn(doc).map(node);
  // an optocoupler: the diode of its LED, and a transistor that carries so much of the current there
  const couplers = doc.elements.filter((e) => e.kind === "PC" && !isGone(e)).map((e) => {
    const [a, k, c, emitter] = e.nets.map(node) as [number, number, number, number], first = branches.length;
    branches.push({ id: e.ref, a, b: k, is: 0.01 / Math.exp(MODEL.couplerVolts / (2 * VT)), nvt: 2 * VT }, { id: `${e.ref}/ce`, a: c, b: emitter, is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
    return { ref: e.ref, c, e: emitter, first, share: (values.get(e.ref) ?? e.value!) / 100 };
  });
  /** How much of what it could carry its transistor does for the voltage across it, and how that goes with it. */
  const opens = (v: number): [number, number] => (v < 0 ? [v / 0.05, 20] : [1 - Math.exp(-v / 0.05), 20 * Math.exp(-v / 0.05)]);
  const lit = (b: Branch, v: number) => Math.max(0, b.is! * (Math.exp(v / b.nvt!) - 1));
  const highs = new Map<string, number>(); // pins that drive High: a resistance to a voltage of their own
  /** A switch that lets a voltage through only so far, by its gate. */
  const gated = (id: string, from: number, to: number, ohms: number, most: number, on: () => boolean): Pass => {
    const soft = 0.03, up = (v: number): [number, number] => { const x = (most - v) / soft; return x > 40 ? [v, 1] : x < -40 ? [most, 0] : [most - soft * Math.log1p(Math.exp(x)), 1 / (1 + Math.exp(-x))]; };
    return { id, from, to, way: (vi, vo) => { if (!on()) return [0, 0, 0]; const [a, da] = up(vi), [b, db] = up(vo); return [(a - b) / ohms, da / ohms, -db / ohms]; } };
  };
  for (const p of doc.pins) {
    if (p.name === "T-" && logicOf(doc.parts.get(p.part)?.type)?.coupled) branches.push({ id: `${pinId(p)}/ref`, a: node(p.net), b: node(GND), g: () => 1e-3 }); // inside, that is what it measures from
    if (p.kind !== "output" && p.kind !== "open-drain") continue;
    const g = 1 / (p.ohms ?? MODEL.pinOhms), c = drives.get(pinId(p)), f = frees.get(pinId(p));
    const level = levels.get(pinId(p)), high = p.volts ?? vdd;
    const inside = level && insides.find((q) => q.pins.get(p.name) === p), guard = inside && inside.guard;
    if (inside && inside.logic.amp?.out === p.name) continue; // one of the amplifiers
    if (guard && p.gated) {
      const more = (guard.most * (1 - guard.short)) / 5;
      passes.push({ id: pinId(p), from: node(inside.pins.get(guard.from)!.net), to: node(p.net), way: (vi, vo) => (level() ? heldBack(vi, vo, guard.ohms, guard.most * guard.short + more * Math.max(0, Math.min(5, vo)), vo > 0 && vo < 5 ? more : 0, false) : [0, 0, 0]) });
      continue;
    }
    const charge = level && inside!.charge;
    if (charge && p.gated) { const q = inside!, own = pinId(p); passes.push({ id: own, from: node(q.pins.get(charge.from)!.net), to: node(p.net), way: (vi, vo) => (level() ? chargeOf(charge, !!q.at.get("SLOW"), vi, vo) : [0, 0, 0]) }); continue; }
    const feed = level && inside!.logic.feed;
    if (feed) {
      const id = pinId(p), q = inside!, from = node(q.pins.get(feed.from)!.net), to = node(p.net), ground = node(GND);
      const share = () => (feed.rise ? Math.max(0, Math.min(1, (moment - (q.since ?? -Infinity) - feed.wait) / feed.rise)) : 1);
      const way = (vi: number, vo: number): [number, number, number] => {
        if (!level()) return [0, 0, 0];
        if (feed.drop !== undefined) return regulated(p.volts!, { drop: feed.drop, ohms: feed.ohms, most: feed.most, own: 0 }, MODEL.regulatorOhms, vi, vo);
        if (feed.least !== undefined) { const u = 1e-3, x = share(), y = (vi * x - vo - feed.least) / u, over = y > 40 ? y : Math.log1p(Math.exp(y)), g = 1 / (1 + Math.exp(-y)) / feed.ohms; return [(u * over) / feed.ohms, x * g, -g]; }
        const x = share(); // while it turns on its output follows a voltage that goes up, and is not held down to it
        if (x === 1) return [(vi - vo) / feed.ohms, 1 / feed.ohms, -1 / feed.ohms];
        const soft = 1e-3, y = vi * x - vo, g = Math.max(0, Math.min(1, y / soft)) / feed.ohms;
        return [y < soft ? (y * g) / 2 : (y - soft / 2) / feed.ohms, x * g, -g];
      };
      passes.push({ id, from, to, way }, { id: `${id}/own`, from, to: ground, way: (vi, vo) => { const x = Math.tanh(vi - vo), own = feed.own[level() ? 0 : 1], by = own * (1 - x * x); return vi > vo ? [own * x, by, -by] : [0, 0, 0]; } });
      if (feed.empties) branches.push({ id: `${id}/off`, a: to, b: ground, g: () => (level() ? 0 : 1 / feed.empties!) });
      if (feed.back) branches.push({ id: `${id}/back`, a: to, b: from, is: 1e-12, nvt: VT });
      continue;
    }
    const gate = level && inside!.logic.passes, before = gate && inside!.pins.get(gate.from[p.name] ?? "");
    if (gate && before) { // on, it goes as high as its gate lets it
      if (gate.most === undefined) { passes.push(joined(pinId(p), node(before.net), node(p.net), gate.ohms, () => !!level())); if (gate.clamp) branches.push({ id: `${pinId(p)}/l`, a: node(GND), b: node(p.net), is: gate.clamp.amps / Math.exp(gate.clamp.volts / (2 * VT)), nvt: 2 * VT }); continue; }
      passes.push(gated(pinId(p), node(before.net), node(p.net), gate.ohms, gate.most(inside!.volts), () => !!level()));
      continue;
    }
    if (level && p.kind === "open-drain" && (guard || inside!.logic.asks || inside!.logic.pump || inside!.logic.timer || inside!.logic.both || inside!.logic.drains)) { branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => (level() ? g : 0) }); continue; }
    if (level && (inside!.logic.mux || inside!.logic.tap)) continue;
    const eye = level && inside!.logic.eye;
    if (eye) { branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => 1 / (level() ? eye.high : eye.low), volts: () => (level() ? -inside!.volts : 0) }); continue; }
    const swings = level && inside!.logic.swings;
    if (swings && swings.pins.includes(p.name)) { branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => 1 / swings.ohms, volts: () => (level() ? -swings.volts : swings.volts) }); continue; }
    const gives = level && inside!.logic.gives, nth = gives ? gives.pins.indexOf(p.name) : -1;
    if (gives && nth >= 0) { const q = inside!, top = gives.own ?? doc.power.get(q.pins.get(gives.against?.[nth] ?? "")?.net ?? "") ?? q.volts; branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => 1 / (gives.code(q.held, nth).off ?? gives.ohms), volts: () => -Math.min(q.volts, gives.code(q.held, nth).share * top) }); continue; }
    if (level && inside!.logic.follows && p.kind === "output") { const low = inside!.logic.sinks?.[p.name], { grid } = inside!.logic;
      if (grid && !inside!.logic.plain?.includes(p.name)) { // a current from the supply, or a way to ground
        const gives = grid.sources.includes(p.name), from = node(inside!.pins.get(inside!.logic.follows)!.net);
        branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => (level() === false ? 1 / (gives ? grid.off : grid.low) : 0) });
        passes.push(gives ? { id: `${pinId(p)}/h`, from, to: node(p.net), way: (vi, vo) => (level() ? heldBack(vi, vo, grid.ohms, inside!.lights!, 0, false) : [0, 0, 0]) } : joined(`${pinId(p)}/h`, from, node(p.net), grid.high, () => !!level())); continue;
      } branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => (level() ? 0 : g) }); if (low) branches.at(-1)!.a = node(inside!.pins.get(low)!.net); passes.push(joined(`${pinId(p)}/h`, node(inside!.pins.get(inside!.logic.follows)!.net), node(p.net), 1 / g, () => !!level())); continue; }
    const want = wants.get(pinId(p));
    if (want) { branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => g, volts: (now) => -want(now) }); continue; }
    if (level && inside!.logic.pump && p.gated) { passes.push(joined(pinId(p), node(inside!.pins.get("CAP-")!.net), node(p.net), p.ohms!, () => !!level())); continue; }
    const how = level && inside!.logic.switcher;
    if (how) {
      const c = p.name === "SWE" ? inside!.pins.get("SWC") : null;
      passes.push({ id: pinId(p), from: node(c ? c.net : GND), to: node(p.net), way: (vi, vo) => { if (!level()) return [0, 0, 0]; if (c) { const [i, g] = switched(how.above, vi - vo); return [i, g, -g]; } const [i, g] = switched(how.below, vo); return [-i, 0, -g]; } });
      continue;
    }
    if (level && inside!.logic.timer) { passes.push(timed(pinId(p), node(p.net), inside!.logic.timer, () => !!level(), 0, inside!.volts)); continue; }
    const power = level && !inside!.logic.plain?.includes(p.name) && logicOf(doc.parts.get(p.part)?.type)?.power;
    if (power && !isSink(power) && power.bare) { // each of its transistors only one way
      const id = pinId(p), to = node(p.net), from = node(doc.pins.find((q) => q.part === p.part && q.name === power.from)!.net), foot = inside!.pins.get(power.below?.[p.name] ?? ""), { above, below, breaks, diode } = power.bare, over = { is: 0.01 / Math.exp(breaks / 0.1), nvt: 0.1 };
      passes.push({ id, from: foot ? node(foot.net) : node(GND), to, way: (vi, vo) => { if (level() !== false) return [0, 0, 0]; const [i, g] = switched(below, vo - vi); return [-i, g, -g]; } }, { id: `${id}/h`, from, to, way: (vi, vo) => { if (!level()) return [0, 0, 0]; const [i, g] = switched(above, vi - vo); return [i, g, -g]; } });
      if (diode) { const drop = { is: diode.amps / Math.exp(diode.volts / (2 * VT)), nvt: 2 * VT }; branches.push({ id: `${id}/u`, a: to, b: from, ...drop }, { id: `${id}/l`, a: node(GND), b: to, ...drop }); }
      else branches.push({ id: `${id}/o`, a: to, b: node(GND), ...over }, { id: `${id}/l`, a: from, b: to, ...over });
      continue;
    }
    if (power) {
      const id = pinId(p), to = node(p.net), ground = node(GND), from = doc.pins.find((q) => q.part === p.part && q.name === power.from), drop = { is: power.amps / Math.exp(power.drop / (2 * VT)), nvt: 2 * VT };
      if (isSink(power) && power.mos) branches.push({ id, a: ground, b: to, g: () => (level() ? 1 / power.ohms : 0) }, { id: `${id}/o`, a: to, b: ground, is: 0.01 / Math.exp(power.breaks / 0.1), nvt: 0.1 }, ...(from ? [{ id: `${id}/u`, a: to, b: node(from.net), ...drop }] : []));
      else if (isSink(power)) {
        const inner = node(`${id}/in`);
        branches.push({ id, a: inner, b: to, g: () => (level() ? 1 / power.ohms : 0) }, { id: `${id}/j`, a: inner, b: ground, is: 0.1 / Math.exp(power.left / (2 * VT)), nvt: 2 * VT }, { id: `${id}/o`, a: to, b: ground, is: 0.01 / Math.exp(power.breaks / 0.1), nvt: 0.1 }, ...(from ? [{ id: `${id}/u`, a: to, b: node(from.net), ...drop }] : []));
      } else { const foot = power.below?.[p.name], low = foot ? node(inside!.pins.get(foot)!.net) : ground; branches.push({ id, a: low, b: to, g: () => (level() === false ? 1 / power.ohms : 0) }, { id: `${id}/h`, a: node(from!.net), b: to, g: () => (level() ? 1 / power.ohms : 0) }, { id: `${id}/u`, a: to, b: node(from!.net), ...drop }, { id: `${id}/l`, a: low, b: to, ...drop }); }
      continue;
    }
    if (level) { branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => (level() === null ? 0 : g), volts: () => (level() ? -high : 0) }); continue; }
    if (p.kind === "output") highs.set(pinId(p), high);
    branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: p.kind === "output" ? (t) => (isOn(f, t) ? 0 : g) : (t) => (isOn(c, t) ? g : 0) });
  }
  for (const { logic: { mux }, pins } of insides) for (const { common, ways } of mux?.groups ?? []) { const one = pins.get(common); if (one) for (const n of ways) { const p = pins.get(n); if (!p) continue; const level = levels.get(pinId(p))!, [from, to] = p.kind === "input" ? [p, one] : [one, p]; const by = mux!.most && pins.get(mux!.most), on = () => !!level(); passes.push(by ? gated(pinId(p), node(from.net), node(to.net), mux!.ohms, doc.power.get(by.net)! - SHY, on) : joined(pinId(p), node(from.net), node(to.net), mux!.ohms, on)); } }
  for (const q of insides) for (const name of q.logic.swings?.loads.pins ?? []) { const p = q.pins.get(name); if (p) branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: () => 1 / q.logic.swings!.loads.ohms }); }
  // a resistor with a tap, as three between its ends: that comes to the same
  for (const q of insides) if (q.logic.tap) {
    const { a, w, b, ohms, steps, wiper, at } = q.logic.tap, of = () => { const low = (ohms * at(q.held)) / steps, up = ohms - low, all = up * low + wiper * ohms; return { aw: low / all, bw: up / all, ab: wiper / all, a: up + wiper, b: low + wiper }; }, [pa, pw, pb] = [a, w, b].map((n) => q.pins.get(n));
    if (pa && pw) branches.push({ id: `${pinId(pa)}/w`, a: node(pa.net), b: node(pw.net), g: () => (pb ? of().aw : 1 / of().a) });
    if (pb && pw) branches.push({ id: `${pinId(pb)}/w`, a: node(pb.net), b: node(pw.net), g: () => (pa ? of().bw : 1 / of().b) });
    if (pa && pb) branches.push({ id: `${pinId(pa)}/b`, a: node(pa.net), b: node(pb.net), g: () => (pw ? of().ab : 1 / ohms) });
  }
  for (const q of insides) if (q.logic.watch) { const { at, holds } = q.logic.watch, p = q.pins.get(at)!; branches.push({ id: `${pinId(p)}/load`, a: node(GND), b: node(p.net), g: () => (q.held[2] ? 1 / holds : 0) }); }
  for (const q of insides) if (q.logic.pair) for (const name of [q.logic.pair.plus, q.logic.pair.minus]) { const p = q.pins.get(name)!, { loads, rest } = q.logic.pair; branches.push({ id: `${pinId(p)}/load`, a: node(GND), b: node(p.net), g: () => 1 / loads, volts: () => -rest * q.volts }); }
  for (const q of insides) for (const name of q.logic.lifts?.pins ?? []) { const p = q.pins.get(name), { high, low } = q.logic.lifts!.ohms, level = p && levels.get(pinId(p)); if (p) branches.push({ id: `${pinId(p)}/up`, a: node(GND), b: node(p.net), g: () => (level!() ? 1 / (q.at.get(name) === false ? low : high) : 0), volts: () => -p.volts! }); }
  for (const q of insides) q.logic.ports?.pins.forEach((name, k) => { const p = q.pins.get(name), { ohms, ups } = q.logic.ports!; if (p && ohms) branches.push({ id: `${pinId(p)}/up`, a: node(GND), b: node(p.net), g: () => (ups(q.held, k) ? 1 / ohms! : 0), volts: () => -q.volts }); });
  for (const { p, power } of sinks) if (p.kind === "input") branches.push({ id: pinId(p), a: node(`${pinId(p)}/in`), b: node(p.net), g: () => 1 / power.input.ohms }, { id: `${pinId(p)}/j`, a: node(`${pinId(p)}/in`), b: node(GND), is: 1e-3 / Math.exp(power.input.volts / (2 * VT)), nvt: 2 * VT });
  /** A motor over a step: the resistance it shows, and the voltage behind it. */
  const back = ({ l, motor }: Branch, s: State, h: number, k: number): [number, number] => {
    const { wire, c, load } = motor!, beside = 1 / (c / h + 1 / load);
    return [l! / h + wire + beside, beside * (c / h) * s.vc[k]! - (l! / h) * s.il[k]!];
  };
  const push = (b: Branch, t: number, now: number) => (b.volts ? -b.volts(now, t) : highs.has(b.id) && isOn(drives.get(b.id), t) ? highs.get(b.id)! : 0);

  const matrix = () => Array.from({ length: n }, () => new Float64Array(n + 1)), A = matrix(), B = amps.length || doc.show.response ? matrix() : A, volts = new Float64Array(all.length);
  let sums = 0; // so many times the voltages have been worked out
  /** The nets' voltages a time h after `s`; h = Infinity is the steady state. What is switched is as it is at `t`; what a source gives, as it is `now`. Null when it does not settle. `held`: every net is held to where it was by so much. */
  function solve(s: State, h: number, t: number, now = t, held = 0): State | null {
    const x = Float64Array.from(s.x), steady = h === Infinity;
    moment = now;
    const at = (k: number) => (k < n ? x[k]! : volts[k]!);
    fixed.forEach((f, k) => { volts[n + k] = known(f, t)!; });
    // one that is far beyond where its current is steep would come down from there by a hair at a time
    const steep = (b: Branch) => b.nvt! * Math.log(b.nvt! / (Math.SQRT2 * b.is!));
    const junction = branches.map((b) => { if (b.is === undefined) return 0; const v = at(b.a) - at(b.b), crit = steep(b); return v > crit + 10 * b.nvt! ? crit : v; });
    const gates = mosfets.map((q) => [q.sign * (at(q.g) - at(q.s)), q.sign * (at(q.d) - at(q.s))] as [number, number]);
    // where the output of each amplifier is: at its lowest, on its way, at its highest; and by what it goes there
    const zones = ampsAt.map((q) => (x[q.u]! >= q.hi - 1e-9 ? 1 : x[q.u]! <= q.lo + 1e-9 ? -1 : 0)), slow = (q: Amp) => (steady ? 0 : 1 / (h * q.fast)) + held;
    // as far as they get in this time: to their ends, or no further than they can change
    const tops = ampsAt.map((q) => (steady || !q.e.chip!.slew ? q.hi : Math.min(q.hi, Math.max(q.lo, s.x[q.u]! + q.e.chip!.slew * h)))), feet = ampsAt.map((q) => (steady || !q.e.chip!.slew ? q.lo : Math.max(q.lo, Math.min(q.hi, s.x[q.u]! - q.e.chip!.slew * h))));
    const strain = ampsAt.map((q) => at(q.u) - at(q.out));
    let turns = 0;
    const seenBy = (n: number, q: Pass) => at(n) - (q.foot === undefined ? 0 : at(q.foot));
    const ways = regulators.map((q) => stateOf(q, at)), across = couplers.map((q) => at(q.c) - at(q.e)), warm = fuses.map((q) => [at(q.a) - at(q.b), at(q.heat)] as [number, number]), ends = passes.map((q) => [seenBy(q.from, q), seenBy(q.to, q)] as [number, number]);
    for (let round = 0; round < 200; round++) {
      if (++sums > 1_000_000) throw new Error("this circuit moves too fast for the time shown");
      for (let k = 0; k < n; k++) { A[k]!.fill(0); A[k]![k] = GMIN + held; A[k]![n] = held * s.x[k]!; }
      for (const k of tied) A[k]![k]! += 1e-3;
      branches.forEach((b, k) => {
        let g = 0, i0 = 0; // i = g * (va - vb) + i0
        if (b.g) { g = b.g(t); i0 = g * push(b, t, now); }
        else if (b.amps) i0 = b.amps(now, t);
        else if (b.motor) { const [ohms, volts] = back(b, s, h, k); g = 1 / ohms; i0 = -g * volts; }
        else if (b.c !== undefined) { if (!steady) { g = b.c / h; i0 = -g * s.vc[k]!; } }
        else if (b.l !== undefined) { g = steady ? 1e4 : h / b.l; i0 = steady ? 0 : s.il[k]!; }
        else { const e = Math.exp(junction[k]! / b.nvt!); g = (b.is! * e) / b.nvt! + GMIN; i0 = b.is! * (e - 1) + GMIN * junction[k]! - g * junction[k]!; }
        const put = (r: number, o: number, sign: number) => {
          if (r >= n) return;
          const row = A[r]!;
          row[r]! += g; row[n]! -= sign * i0;
          if (o < n) row[o]! -= g; else row[n]! += g * volts[o]!;
        };
        put(b.a, b.b, 1); put(b.b, b.a, -1);
      });
      for (const q of transistors) {
        const be = junction[q.first]!, bc = junction[q.first + 1]!, f = IS * Math.exp(be / VT), r = IS * Math.exp(bc / VT);
        const i0 = f - r - (f * be - r * bc) / VT; // i = f/VT * vbe - r/VT * vbc + i0
        for (const [row, sign] of [[q.c, 1], [q.e, -1]] as const) {
          if (row >= n) continue;
          const add = (k: number, g: number) => { if (k < n) A[row]![k]! += sign * g; else A[row]![n]! -= sign * g * volts[k]!; };
          add(q.b, (f - r) / VT); add(q.e, -f / VT); add(q.c, r / VT);
          A[row]![n]! -= q.s * sign * i0;
        }
      }
      mosfets.forEach((q, k) => {
        const [vgs, vds] = gates[k]!, [i, gm, gds] = channel(q, vgs, vds), i0 = i - gm * vgs - gds * vds;
        for (const [row, sign] of [[q.d, 1], [q.s, -1]] as const) {
          if (row >= n) continue;
          const add = (k: number, g: number) => { if (k < n) A[row]![k]! += sign * g; else A[row]![n]! -= sign * g * volts[k]!; };
          add(q.g, gm); add(q.d, gds + GMIN); add(q.s, -gm - gds - GMIN);
          A[row]![n]! -= q.sign * sign * i0;
        }
      });
      const put = (row: number, k: number, g: number) => { if (row < n) { if (k < n) A[row]![k]! += g; else A[row]![n]! -= g * volts[k]!; } }, give = (row: number, i: number) => { if (row < n) A[row]![n]! += i; };
      for (const { a, b, c, d, g } of steered) { put(a, c, g); put(a, d, -g); put(b, c, -g); put(b, d, g); }
      regulators.forEach((q, k) => {
        const g = 1 / MODEL.regulatorOhms;
        if (!ways[k]) return;
        for (const [row, sign] of [[q.out, 1], [q.from, -1]] as const) { // what comes out of it there
          put(row, q.out, sign * g);
          if (ways[k] === 1) { put(row, q.from, -sign * g); give(row, -sign * g * q.drop); } else give(row, sign * g * q.volts);
        }
      });
      fuses.forEach((q, k) => { // i = v * y(warm), and all of v * i makes it warm
        const [v, w] = warm[k]!, [y, dy] = q.lets(w), [p, dp] = q.gives(w);
        put(q.a, q.a, y); put(q.a, q.b, -y); put(q.a, q.heat, v * dy); give(q.a, v * dy * w);
        put(q.b, q.a, -y); put(q.b, q.b, y); put(q.b, q.heat, -v * dy); give(q.b, -v * dy * w);
        put(q.heat, q.a, -2 * v * y); put(q.heat, q.b, 2 * v * y); put(q.heat, q.heat, dp - v * v * dy); give(q.heat, dp * w - p - v * v * y - v * v * dy * w);
      });
      couplers.forEach((q, k) => {
        const b = branches[q.first]!, v = junction[q.first]!, [open, more] = opens(across[k]!), i = q.share * lit(b, v), g = i > 0 ? (q.share * b.is! * Math.exp(v / b.nvt!)) / b.nvt! : 0;
        for (const [row, sign] of [[q.c, 1], [q.e, -1]] as const) { // i(v, w) = share * lit(v) * open(w)
          put(row, b.a, sign * g * open); put(row, b.b, -sign * g * open); put(row, q.c, sign * i * more); put(row, q.e, -sign * i * more);
          give(row, -sign * (i * open - g * open * v - i * more * across[k]!));
        }
      });
      passes.forEach((q, k) => {
        const [vi, vo] = ends[k]!, [i, byIn, byOut] = q.way(vi, vo);
        for (const [row, sign] of [[q.to, 1], [q.from, -1]] as const) { put(row, q.from, -sign * byIn); put(row, q.to, -sign * byOut); if (q.foot !== undefined) put(row, q.foot, sign * (byIn + byOut)); give(row, sign * (i - byIn * vi - byOut * vo)); }
      });
      for (const { ends, u, turns } of windings) {
        const [a, b, c, d] = ends.map(node) as [number, number, number, number];
        put(a, u, -1 / turns); put(b, u, 1 / turns); put(c, u, 1); put(d, u, -1);
        put(u, a, 1); put(u, b, -1); put(u, c, -turns); put(u, d, turns); put(u, u, turns * MODEL.coilOhms);
      }
      const drives_ = ampsAt.map((q) => driveOf(q, at));
      ampsAt.forEach((q, k) => {
        const g = 1 / q.ohms, row = A[q.u]!, c = slow(q);
        row.fill(0);
        if (zones[k]) { row[q.u] = 1; row[n] = zones[k]! > 0 ? tops[k]! : feet[k]!; }
        else { row[q.u] = 1 / q.gain + c; row[n] = c * s.x[q.u]!; for (const [of, times] of drives_[k]!.of) put(q.u, of, -times); give(q.u, drives_[k]!.plus); }
        if (q.e.chip!.openDrain && zones[k]) put(q.out, q.out, zones[k]! > 0 ? 0 : g);
        else if (q.e.chip!.openDrain) { // it conducts the more the lower it is
          const span = q.hi - q.lo, share = 1 - (at(q.u) - q.lo) / span, v = at(q.out);
          put(q.out, q.out, g * share); put(q.out, q.u, (-g * v) / span); give(q.out, (-g * v * at(q.u)) / span);
        } else if (q.e.chip!.short) { const [i, g] = givenBy(q, strain[k]!); put(q.out, q.out, g); put(q.out, q.u, -g); give(q.out, i - g * strain[k]!); }
        else { put(q.out, q.out, g); put(q.out, q.u, -g); }
      });
      if (B !== A) A.forEach((row, k) => B[k]!.set(row));
      const was = ampsAt.map((q) => [at(q.u), at(q.out)] as const);
      if (!eliminate(A, n)) return null;
      for (let k = 0; k < n; k++) x[k] = A[k]![n]!;
      let settled = true, flipped = false; // where they go over all at once again and again, one at a time does
      ampsAt.forEach((q, k) => {
        const by = (d: ReturnType<typeof driveOf>) => d.of.reduce((sum, [of, times]) => sum + times * at(of), d.plus);
        const u = x[q.u]!, now = by(driveOf(q, at)), c = slow(q), way = zones[k]!, wants = way ? (now + c * s.x[q.u]!) / (1 / q.gain + c) : u;
        const next = way > 0 ? (wants < tops[k]! - 1e-7 ? 0 : 1) : way < 0 ? (wants > feet[k]! + 1e-7 ? 0 : -1) : u > tops[k]! ? 1 : u < feet[k]! ? -1 : 0;
        if (next !== way && (turns < 6 * ampsAt.length || !flipped)) { flipped = true; zones[k] = next; turns++; settled = false; if (next) x[q.u] = next > 0 ? tops[k]! : feet[k]!; }
        if (Math.abs(now - by(drives_[k]!)) > 1e-9) { settled = false; turns++; } // another of its inputs decides; where two are the same, either may
        if (q.e.chip!.short) { const now = at(q.u) - at(q.out), was = strain[k]!, most = Math.max(0.2, Math.abs(was) / 2); if (Math.abs(now - was) > 1e-7) { strain[k] = was + Math.max(-most, Math.min(most, now - was)); settled = false; } }
        if (q.e.chip!.openDrain && !way && Math.abs((was[k]![0] - x[q.u]!) * (was[k]![1] - at(q.out))) > 1e-10 * q.ohms * (q.hi - q.lo)) settled = false; // what the sums leave out
      });
      if (turns > 24 * ampsAt.length + 12) return null; // it goes round
      regulators.forEach((q, k) => { const now = stateOf(q, at); if (now !== ways[k] && ((now && ways[k]) || Math.abs(at(q.out) - Math.min(q.volts, at(q.from) - q.drop)) > 1e-9)) { ways[k] = now; settled = false; } });
      fuses.forEach((q, k) => [at(q.a) - at(q.b), at(q.heat)].forEach((now, j) => { const was = warm[k]![j]!, most = j ? q.most : Infinity; if (Math.abs(now - was) > 1e-6) { warm[k]![j] = was + Math.max(-most, Math.min(most, now - was)); settled = false; } }));
      couplers.forEach((q, k) => { const now = at(q.c) - at(q.e); if (Math.abs(now - across[k]!) > 1e-7) { across[k] = across[k]! + Math.max(-0.5, Math.min(0.5, now - across[k]!)); settled = false; } });
      passes.forEach((q, k) => { const was = ends[k]!, want = [seenBy(q.from, q), seenBy(q.to, q)] as const, next = want.map((v, j) => was[j]! + Math.max(-0.5, Math.min(0.5, v - was[j]!))) as [number, number]; const i = q.way(...want)[0]; if (Math.abs(i - q.way(...was)[0]) > 1e-9 + 1e-5 * Math.abs(i) /* beside a large capacitor and over a very short time the sums themselves are not more exact */ || want.some((v, j) => Math.abs(v - was[j]!) > 1e-6)) settled = false; ends[k] = next; });
      branches.forEach((b, k) => {
        if (b.is === undefined) return;
        // a junction's voltage goes up by a little at a time where its current is steep
        const want = at(b.a) - at(b.b), was = junction[k]!, crit = steep(b);
        const next = want > crit && Math.abs(want - was) > 2 * b.nvt! ? (was > 0 ? was + Math.sign(want - was) * b.nvt! * Math.log(1 + Math.abs(want - was) / b.nvt!) : crit) : round < 30 ? want : was + Math.max(-0.3, Math.min(0.3, want - was)); // by then it goes to and fro, unless it is held back
        // what hardly any current goes by need not be known that well
        if ((Math.abs(next - was) > 1e-7 && (round < 30 || (b.is * Math.exp(next / b.nvt!) * Math.abs(next - was)) / b.nvt! > 1e-11)) || next !== want) settled = false;
        junction[k] = next;
      });
      mosfets.forEach((q, k) => {
        const want = [q.sign * (at(q.g) - at(q.s)), q.sign * (at(q.d) - at(q.s))], was = gates[k]!;
        const next = want.map((v, j) => { const most = Math.max(1, Math.abs(was[j]!) / 2); return Math.min(was[j]! + most, Math.max(was[j]! - most, v)); }) as [number, number];
        if (next.some((v, j) => Math.abs(v - was[j]!) > 1e-7 || v !== want[j])) settled = false;
        gates[k] = next;
      });
      if (settled && !ampsAt.every((q, k) => zones[k] || holdsStill(q.u))) return null;
      if (settled) {
        const vc = new Float64Array(branches.length), il = new Float64Array(branches.length);
        branches.forEach((b, k) => { const v = at(b.a) - at(b.b); if (b.motor) { const [ohms, volts] = back(b, s, h, k), { c, load } = b.motor; il[k] = (v - volts) / ohms; vc[k] = steady ? il[k]! * load : (il[k]! + (c / h) * s.vc[k]!) / (c / h + 1 / load); } else if (b.c !== undefined) vc[k] = v; if (!b.motor && b.l !== undefined) il[k] = steady ? 1e4 * v : s.il[k]! + (h / b.l) * v; });
        return { x, vc, il };
      }
    }
    return null;
  }

  /** An amplifier that is on its way goes back when it is moved a little, not further and further off: such a state is only there on paper. */
  function holdsStill(k: number): boolean {
    B.forEach((row, r) => A[r]!.set(row));
    for (let r = 0; r < n; r++) A[r]![n] = Number(r === k);
    return eliminate(A, n) && A[k]![n]! > 0;
  }

  /** Where transistors drive each other all goes over at once from one state to another, and there is no way there by small
   *  changes. Then the nets are held to where they are, as if each had a little capacitance, and let go bit by bit. */
  function slide(s: State, h: number, t: number, when = t): State | null {
    let now = s, held = 0.1;
    for (let round = 0; round < 400; round++) {
      const next = solve(now, h, t, when, held);
      if (!next) { held *= 8; if (held > 1e6) return null; continue; }
      // what the time that passes changes is counted from where it began
      now = { ...s, x: next.x };
      if (held < 1e-9) return solve(now, h, t, when);
      held /= 2;
    }
    return null;
  }

  const run: Run = { t: [], v: new Map([...nets, ...doc.ports.keys()].map((net) => [net, []])), i: new Map([...branches.map((b) => b.id), ...passes.map((q) => q.id), ...inParts.map((e) => e.ref), ...insides.flatMap((q) => (q.logic.tap ? [q.logic.tap.a, q.logic.tap.w, q.logic.tap.b].flatMap((n) => (q.pins.has(n) ? [pinId(q.pins.get(n)!)] : [])) : q.logic.switcher ? [`${[...q.pins.values()][0]!.part}.SWC`] : q.logic.feed ? [`${q.pins.get(q.logic.feed.to)!.part}.${q.logic.feed.from}`] : q.logic.pump ? [`${q.pins.get("VOUT")!.part}.${q.logic.pump.from}`] : q.logic.passes ? [...q.pins.values()].flatMap((p) => (p.kind !== "open-drain" && Object.values(q.logic.passes!.from).includes(p.name) ? [pinId(p)] : [])) : q.logic.mux ? q.logic.mux.groups.flatMap((g) => { const p = q.pins.get(g.common); return p ? [pinId(p)] : []; }) : q.lights && q.logic.grid!.set ? [`${pinId(q.pins.get(q.logic.grid!.set)!)}/set`] : q.charge ? [q.charge.from, `${q.charge.set}/set`].map((n) => `${q.pins.get(q.charge!.to)!.part}.${n}`) : q.guard ? [q.guard.from, `${q.guard.set}/set`].map((n) => `${q.pins.get(q.guard!.to)!.part}.${n}`) : q.logic.power?.from && q.pins.get(q.logic.power.from)?.kind === "power" ? [pinId(q.pins.get(q.logic.power.from)!)] : [])), ...doc.elements.flatMap((e) => (isTransistor(e) ? [e.ref, `${e.ref}/B`] : e.kind === "VR" ? [e.ref, `${e.ref}/W`] : isPaired(e) || e.kind === "FF" || e.kind === "TMR" ? [e.ref, `${e.ref}/C`] : e.kind === "MOT" ? [e.ref, `${e.ref}/made`] : e.kind === "REG" && regulatorOf(e.chip!.form) ? [e.ref, `${e.ref}/G`, `${e.ref}/I`] : [e.ref]))].map((id) => [id, []])), end, vdd, highs: new Map([...nets, ...doc.ports.keys()].map((net) => [net, highOf(doc, net)])), drives, frees, screens, colours, codes };
  const apart = new Set(passes.map((q) => q.id)); // what those carry is added once it is known
  const keep = (t: number, s: State, was: State | null, h: number, when: number, now = when) => {
    moment = t;
    const at = (k: number) => (k < n ? s.x[k]! : known(all[k]!, when)!);
    run.t.push(t);
    for (const [net, out] of run.v) out.push(node(net) < 0 ? known(net, when) ?? 0 : at(node(net)));
    branches.forEach((b, k) => {
      const v = at(b.a) - at(b.b);
      run.i.get(b.id)!.push(b.amps ? b.amps(now, when) : b.g ? b.g(when) * (v + push(b, when, now)) : b.c !== undefined ? (was ? (b.c * (s.vc[k]! - was.vc[k]!)) / h : 0) : b.l !== undefined ? s.il[k]! : b.is! * (Math.exp(v / b.nvt!) - 1));
    });
    branches.forEach((b, k) => { if (b.motor) run.i.get(`${b.id}/made`)!.push(s.vc[k]!); });
    for (const { ref } of turned) { const [i, on] = ["a", "b"].map((k) => run.i.get(`${ref}/${k}`)!.at(-1)!) as [number, number]; run.i.get(ref)!.push(i); run.i.get(`${ref}/W`)!.push(i - on); }
    for (const [ref, q] of latches) if (!q.over) { // what goes over the most it can stand is its own too
      const last = (id: string) => run.i.get(`${ref}/${id}`)!.at(-1)!, all = run.i.get(q.lit ? `${ref}/C` : ref)!;
      all[all.length - 1]! += last("o") - last("u");
      if (!q.lit) run.i.get(`${ref}/B`)!.push(last("g") - (q.both ? last("h") : 0));
    }
    for (const { ref } of zeners) { const all = run.i.get(ref)!; all[all.length - 1]! -= run.i.get(`${ref}/z`)!.at(-1)!; }
    for (const id of levels.keys()) for (const [part, way] of [["h", 1], ["l", 1], ["u", -1], ["o", -1]] as const) { const more = run.i.get(`${id}/${part}`), all = run.i.get(id)!; if (more && !apart.has(`${id}/${part}`)) all[all.length - 1]! += way * more.at(-1)!; } // all that goes through the output of a driver
    for (const { ref } of lit_) { const all = run.i.get(ref)!; all[all.length - 1]! += run.i.get(`${ref}/lit`)!.at(-1)!; }
    for (const { ref, kind } of doc.elements) if (kind === "PT" && !out.has(ref)) { const all = run.i.get(ref)!; all[all.length - 1]! *= -1; }
    for (const { ref } of beads) { const all = run.i.get(ref)!; all[all.length - 1]! += run.i.get(`${ref}/r`)!.at(-1)!; }
    for (const { ref } of limited) { const all = run.i.get(ref)!; all[all.length - 1]! += run.i.get(`${ref}/a`)!.at(-1)! - run.i.get(`${ref}/b`)!.at(-1)!; }
    for (const q of transistors) {
      const now = (id: string) => run.i.get(`${q.ref}/${id}`)!.at(-1)!, flow = IS * (Math.exp((q.s * (at(q.b) - at(q.e))) / VT) - Math.exp((q.s * (at(q.b) - at(q.c))) / VT));
      run.i.get(q.ref)!.push(q.s * (flow - now("bc") + now("ce")));
      run.i.get(`${q.ref}/B`)!.push(q.s * (now("be") + now("bc")));
    }
    for (const q of mosfets) {
      const now = (id: string) => run.i.get(`${q.ref}/${id}`)!.at(-1)!;
      run.i.get(q.ref)!.push(q.sign * (channel(q, q.sign * (at(q.g) - at(q.s)), q.sign * (at(q.d) - at(q.s)))[0] - now(q.gate ? "gd" : "sd") + now("ds")));
      run.i.get(`${q.ref}/B`)?.push(q.gate ? q.sign * (now("gs") + now("gd")) : 0);
    }
    for (const q of ampsAt) { const v = at(q.out), u = at(q.u); run.i.get(q.e.ref)!.push(q.e.chip!.openDrain ? (-v * (1 - (u - q.lo) / (q.hi - q.lo))) / q.ohms : q.e.chip!.short ? givenBy(q, u - v)[0] : (u - v) / q.ohms); }
    for (const q of passes) { const foot = q.foot === undefined ? 0 : at(q.foot); run.i.get(q.id)!.push(q.way(at(q.from) - foot, at(q.to) - foot)[0]); }
    for (const { e } of named) run.i.get(`${e.ref}/I`)!.push(run.i.get(e.ref)!.at(-1)! + run.i.get(`${e.ref}/G`)!.at(-1)!);
    for (const { logic, pins } of insides) { const e = pins.get("SWE"); if (logic.switcher && e?.kind === "output") run.i.get(pinId(pins.get("SWC")!))!.push(-run.i.get(pinId(e))!.at(-1)!); }
    for (const { logic: { feed }, pins } of insides) if (feed) { const out = pins.get(feed.to)!, id = pinId(out), at = (end: string) => run.i.get(`${id}/${end}`)?.at(-1) ?? 0; const all = run.i.get(id)!; all[all.length - 1]! -= at("back") + at("off"); run.i.get(`${out.part}.${feed.from}`)!.push(-all.at(-1)! - at("off") - at("own")); }
    for (const { logic: { follows, outputs, power }, pins } of insides) if (follows || (power && !isSink(power) && power.bare)) for (const n of outputs) { const p = pins.get(n); if (p && run.i.has(`${pinId(p)}/h`)) { const all = run.i.get(pinId(p))!; all[all.length - 1]! += run.i.get(`${pinId(p)}/h`)!.at(-1)!; } }
    // what its first capacitor gives to its output goes through CAP-
    for (const { logic: { pump }, pins } of insides) if (pump) { const [plus, minus, out] = ["CAP+", "CAP-", "VOUT"].map((n) => run.i.get(pinId(pins.get(n)!))!) as [number[], number[], number[]], one = pins.get("VOUT")!; minus[minus.length - 1]! -= out.at(-1)!; run.i.get(`${one.part}.${pump.from}`)!.push(-(levels.get(`${one.part}.CAP+`)!() ? plus.at(-1)! : 0) - pump.own); }
    for (const { logic: { mux }, pins } of insides) for (const { common, ways } of mux?.groups ?? []) { // out of the one, and into the other: what goes in at a pin counts as less than nothing
      const one = pins.get(common), all = ways.flatMap((n) => { const p = pins.get(n); return p ? [run.i.get(pinId(p))!] : []; });
      if (!one) continue;
      const sum = all.reduce((s, i) => s + i.at(-1)!, 0), into = one.kind === "input";
      run.i.get(pinId(one))!.push(into ? -sum : sum); if (!into) for (const i of all) i[i.length - 1]! *= -1;
    }
    for (const { logic: { tap }, pins } of insides) if (tap) { // out of each of its pins
      const [a, w, b] = [tap.a, tap.w, tap.b].map((n) => (pins.has(n) ? pinId(pins.get(n)!) : "")) as [string, string, string], of = (id: string) => run.i.get(id)?.at(-1) ?? 0, aw = of(`${a}/w`), bw = of(`${b}/w`), ab = of(`${a}/b`);
      run.i.get(a)?.push(-aw - ab); run.i.get(b)?.push(ab - bw); run.i.get(w)?.push(aw + bw);
    }
    for (const { logic: { lifts }, pins } of insides) for (const n of lifts?.pins ?? []) { const p = pins.get(n), i = p && run.i.get(pinId(p))!; if (i) i[i.length - 1]! += run.i.get(`${pinId(p)}/up`)!.at(-1)!; }
    for (const { logic, pins } of insides) if (logic.passes) for (const n of new Set(Object.values(logic.passes.from))) { // what goes on from there comes out of that line
      const one = pins.get(n), more = Object.entries(logic.passes.from).reduce((s, [to, from]) => s + (from === n && pins.has(to) ? run.i.get(pinId(pins.get(to)!))!.at(-1)! : 0), 0), all = one && run.i.get(pinId(one))!;
      if (all) { if (one.kind !== "open-drain") all.push(-more); else all[all.length - 1]! -= more; }
    }
    for (const { logic: { power, outputs, plain }, pins } of insides) { // what a driver takes from its supply, and what comes back from a coil through its diodes
      const one = power?.from ? pins.get(power.from) : undefined;
      if (one?.kind === "power") run.i.get(pinId(one))!.push(outputs.reduce((s, n) => { const p = pins.get(n), of = (end: string) => (p && !plain?.includes(n) && run.i.get(`${pinId(p)}/${end}`)?.at(-1)) || 0; return s + of("u") - of("h"); }, 0));
    }
    for (const { charge, pins } of insides) if (charge) { const { part } = pins.get(charge.to)!; run.i.get(`${part}.${charge.from}`)!.push(-run.i.get(`${part}.${charge.to}`)!.at(-1)!); run.i.get(`${part}.${charge.set}/set`)!.push(charge.most); }
    for (const { lights, logic, pins } of insides) if (lights && logic.grid!.set) run.i.get(`${pinId(pins.get(logic.grid!.set)!)}/set`)!.push(lights);
    for (const { guard, pins } of insides) if (guard) { const { part } = pins.get(guard.to)!; run.i.get(`${part}.${guard.from}`)!.push(-run.i.get(`${part}.${guard.to}`)!.at(-1)!); run.i.get(`${part}.${guard.set}/set`)!.push(guard.most); }
    for (const { ref } of cables) { const [a, b, wire] = ["", "/C", "/wire"].map((end) => run.i.get(ref + end)!) as [number[], number[], number[]], last = a.length - 1; if (!running) { a[last] = wire[last]!; b[last] = -wire[last]!; } }
    for (const q of fuses) { const i = run.i.get(q.ref)!; i[i.length - 1]! += (at(q.a) - at(q.b)) * q.lets(at(q.heat))[0]; }
    for (const q of steered) { const i = run.i.get(q.ref)!; i[i.length - 1]! += q.g * (at(q.c) - at(q.d)); }
    for (const q of regulators) { const way = stateOf(q, at); run.i.get(q.e.ref)!.push(way ? (Math.min(q.volts, at(q.from) - q.drop) - at(q.out)) / MODEL.regulatorOhms : 0); }
    for (const q of couplers) { const b = branches[q.first]!; run.i.get(`${q.ref}/C`)!.push(q.share * lit(b, at(b.a) - at(b.b)) * opens(at(q.c) - at(q.e))[0] + run.i.get(`${q.ref}/ce`)!.at(-1)!); }
    for (const { e, u, turns } of windings) { run.i.get(e.ref)!.push(run.i.get(`${e.ref}/m`)!.at(-1)! - at(u) / turns); run.i.get(`${e.ref}/C`)!.push(at(u)); }
    for (const { e } of machines) { run.i.get(e.ref)!.push((timerOf(e.chip!.form) ? 1 : -1) * run.i.get(`${e.ref}/q`)!.at(-1)!); run.i.get(`${e.ref}/C`)!.push(-(run.i.get(`${e.ref}/n`)?.at(-1) ?? 0)); } // out of it
    for (const e of doc.elements) if (isGone(e)) { if (isPaired(e) || e.kind === "FF" || e.kind === "TMR") run.i.get(`${e.ref}/C`)!.push(0); run.i.get(e.ref)!.push(0); if (isTransistor(e)) run.i.get(`${e.ref}/B`)!.push(0); if (e.kind === "VR") run.i.get(`${e.ref}/W`)!.push(0); if (e.kind === "MOT") run.i.get(`${e.ref}/made`)!.push(0); if (e.kind === "REG" && regulatorOf(e.chip!.form)) for (const end of ["G", "I"]) run.i.get(`${e.ref}/${end}`)!.push(0); }
  };

  const zero = (): State => ({ x: new Float64Array(n), vc: new Float64Array(branches.length), il: new Float64Array(branches.length) });
  let state = solve(zero(), Infinity, 0) ?? slide(zero(), Infinity, 0) ?? (isSteady(doc) ? null : slide(zero(), 1e-12, 0));
  // one that is there only as long as nothing moves at all, as of an oscillator: it begins with all its capacitors empty, as when it is switched on
  let balanced = true;
  if (state && ampsAt.some((q) => state!.x[q.u]! > q.lo && state!.x[q.u]! < q.hi) && !isSteady(doc) && !solve(state, 1e-6, 0)) { state = slide(zero(), 1e-12, 0); balanced = !!state?.x.every((v) => Math.abs(v) < 1e-9); }
  if (!state) throw new Error("no steady state was found to begin from");
  // around where it rests, all goes in proportion as long as the wave is small
  const asked = doc.show.response, source = asked && branches.find((b) => b.id === asked.of);
  if (asked && source && solve(state, Infinity, 0)) {
    const swinging = branches.flatMap((b): Swinging[] => {
      const { a, b: to, c, l, motor } = b;
      if (motor) { const { wire, c, load } = motor, still = 1 / (wire + load); return [{ a, b: to, y: (w) => { const d = 1 / (load * load) + w * w * c * c, r = wire + 1 / load / d, x = w * l! - (w * c) / d, all = r * r + x * x; return [r / all - still, -x / all]; } }]; }
      return c !== undefined ? [{ a, b: to, y: (w) => [0, w * c] }] : l !== undefined ? [{ a, b: to, y: (w) => [-1e4, -1 / (w * l)] }] : [];
    });
    for (const q of ampsAt) if (B[q.u]!.some((v, k) => k < n && k !== q.u && v)) swinging.push({ a: q.u, b: Infinity, y: (w) => [0, w / q.fast] }); // one that is at an end of its supply stays there
    for (const e of cables) { // the wire it is while nothing moves is taken away again
      const [a, b] = e.nets.map(node) as [number, number], late = lateOf(e), z = e.ohms!;
      swinging.push({ a, b, y: (w) => [-1e4, -1 / (z * Math.sin(w * late))] }, ...[a, b].map((k) => ({ a: k, b: Infinity, y: (w: number): [number, number] => [0, Math.tan((w * late) / 2) / z] })));
    }
    const into = new Float64Array(n), g = source.g!(0);
    if (source.a < n) into[source.a] = g;
    if (source.b < n) into[source.b] = -g;
    run.response = respond(B, n, swinging, into, asked.nets.map((net) => [net, node(net)]), asked.from, asked.to);
  }
  /** What moves them: the current in a coil, or the voltage of a net. */
  const movers = new Map([...relays].map(([ref, r]) => [ref, r.unit === "V" ? node(r.of) : branches.findIndex((b) => b.id === r.of)]));
  /** Those thyristors that turn on or off with these voltages. */
  const fired = (s: State, t: number) => [...latches].flatMap(([ref, q]) => {
    const at = (k: number) => (k < n ? s.x[k]! : known(all[k]!, t)!), [main, g, h] = [0, 1, 2].map((k) => branches[q.first + k]!) as [Branch, Branch, Branch], over = (b: Branch) => b.is! * (Math.exp((at(b.a) - at(b.b)) / b.nvt!) - 1);
    if (q.over) { const v = at(main.a) - at(main.b), way = q.way ? ((q.way * v - q.over + MODEL.diac.back) / MODEL.diac.ohms < q.stays ? 0 : q.way) : Math.abs(v) >= q.over ? Math.sign(v) : 0; return way === q.way ? [] : [{ q, way }]; }
    if (q.lit?.ohms) { const way = over(g) >= q.fires * (q.way ? 0.9 : 1) ? 1 : 0; return way === q.way ? [] : [{ q, way }]; }
    const gate = q.both && !q.lit ? Math.max(over(g), over(h)) : over(g), across = at(main.a) - at(main.b), i = q.way * (across - q.way * MODEL.leftVolts) / MODEL.leftOhms;
    const way = q.way ? (i <= 0 || (i < q.stays && gate < q.fires) ? 0 : q.way) : gate >= q.fires && !(Math.abs(across) > (q.lit?.near ?? Infinity)) && (q.both ? Math.abs(across) : across) > MODEL.leftVolts * 1.05 ? Math.sign(across) : 0;
    return way === q.way ? [] : [{ q, way }];
  });
  /** Those that go over with these voltages and currents, and that they do, from `t` on. */
  type Going = ((at: number) => void) & { /** At what share of the step since `before` it was due, where that can be told. */ share?: number };
  const n_ = n;
  /** How hot the wire of a fuse would be for ever with what flows now, and how hot it is by `clock`. */
  const heatOf = (q: Link, s: State, t: number, clock: number): [number, number] => { const at = (net: string) => { const k = node(net); return k < n_ ? s.x[k]! : known(net, t)!; }, part = (at(q.a) - at(q.b)) / MODEL.fuseVolts, most = part * part; return [most, most + (q.hot - most) * Math.exp((q.since - clock) / MODEL.fuse.warms)]; };
  /** Whether the LED whose light a part gets is lit. */
  const lamps = new Map([...doc.parts].flatMap(([name, { sees }]) => { const b = sees && branches.find((b) => b.id === sees && b.is); return b ? [[name, b] as const] : []; }));
  const isLit = (q: Inside, s: State, t: number): boolean => { const b = lamps.get([...q.pins.values()][0]!.part); if (!b) return false; const at = (k: number) => (k < n ? s.x[k]! : known(all[k]!, t)!); return b.is! * (Math.exp((at(b.a) - at(b.b)) / b.nvt!) - 1) > q.logic.eye!.amps; };
  const moved = (s: State, t: number, clock = t, before?: State): Going[] => [
    ...[...relays].filter(([ref, r]) => { const k = movers.get(ref)!, much = r.unit === "A" ? Math.abs(s.il[k] ?? 0) : k >= 0 && k < n ? s.x[k]! : known(r.of, t) ?? 0; return r.on ? much < (r.unit === "A" ? MODEL.release : MODEL.lets) * r.at : much >= r.at; })
      .map(([ref, r]) => (at: number) => { r.on = !r.on; drives.get(ref)!.push([at, r.on]); drives.get(`${ref}/near`)?.push([at, !r.on]); }),
    ...fired(s, t).map(({ q, way }) => () => { q.way = way; }),
    ...[...links].flatMap(([ref, q]) => {
      const { melts, warms } = MODEL.fuse, limit = melts * melts, [most, hot] = q.blown || !before ? [0, 0] : heatOf(q, s, t, clock);
      return hot < limit ? [] : [Object.assign((at: number) => { q.blown = true; drives.set(ref, [[at, true]]); }, { share: Math.max(0, warms * Math.log((most - q.hot) / (most - limit))) / (clock - q.since) })];
    }),
    ...machines.flatMap((q) => {
      const share = (net: string) => { const k = node(net); return ((k < n ? s.x[k]! : known(net, t)!) - q.lo) / q.span; }, [, one, two] = q.e.nets as [string, string, string];
      if (q.e.kind === "TMR") { const on = share(one) < 1 / 3 || (q.on && share(two) <= 2 / 3); return on === q.on ? [] : [() => { q.on = on; }]; }
      const [low, up] = MODEL.clock as [number, number], high = share(two) > (q.high ? low : up);
      if (high === q.high) return [];
      const on = high && awake ? share(one) > 0.5 : q.on;
      return [() => { q.high = high; q.on = on; }];
    }),
    ...insides.flatMap((q) => {
      const switcherAt = ({ logic, pins }: Inside, name: string): [number, number] => { const { from, to, ref, sense } = logic.switcher!; if (name === "CT") return [from, to]; if (name === "FB") return [ref, ref]; const k = node(pins.get("VCC")!.net), at = (k < n ? s.x[k]! : known(all[k]!, t)!) - sense; return [at, at]; };
      const timerAt = ({ pins, volts }: Inside, name: string): [number, number] => { const p = pins.get("CONT"), k = p ? node(p.net) : -1, at = name === "RESET" ? RESETS : (p ? (k < n ? s.x[k]! : known(p.net, t)!) : (2 / 3) * volts) * (name === "TRIG" ? 0.5 : 1); return [at, at]; };
      const seenBy = (q: Inside, name: string): [string, number, number] | undefined => { const seen = q.logic.sees?.[name], by = q.logic.shares ? q.volts : 1; return seen && [seen[0], seen[1] * by, seen[2] * by]; };
      // what the voltage at a resistor for the current of a winding is held against; null while it is not looked at
      const chopAt = ({ logic: { chops }, pins, held }: Inside, name: string): number | null | undefined => { const nth = chops?.senses.indexOf(name) ?? -1; if (nth < 0) return undefined; const over = chops!.over(held, nth); if (typeof over !== "number") return over && (over === "wait" ? NaN : -5e-4); if (chops!.own) return over * chops!.own; const { net } = pins.get(chops!.refs[nth]!)!, k = node(net); return over * (k < n ? s.x[k]! : known(net, t)!); };
      const [low, up] = MODEL.clock as [number, number], now = new Map([...q.logic.inputs, ...(q.logic.both ?? []), ...(q.logic.ports?.pins ?? []), ...(q.logic.lifts?.pins ?? []), ...(q.logic.switcher ? ["CT"] : []), ...(q.logic.pair ? ["BUS"] : []), ...(q.logic.charge ? ["UP", "SLOW", "FULL"] : []), ...(q.logic.chops?.senses ?? []), ...Object.keys(q.logic.sees ?? {}), ...(q.logic.eye ? ["LIGHT"] : []), ...(q.logic.pump || q.logic.asks ? ["OSC"] : [])].map((name): [string, boolean] => {
        if (name === "LIGHT") return [name, isLit(q, s, t)];
        if (name === "OSC") return [name, isOn(drives.get(`${[...q.pins.values()][0]!.part}.OSC`), t)];
        if (q.charge && (name === "UP" || name === "SLOW" || name === "FULL")) { // by the voltages of its supply and of the battery, and what goes into that
          const { from, to, starts, slow: [, under, back], volts, again, full, most } = q.charge, [vi, vb] = [from, to].map((n) => { const { net } = q.pins.get(n)!, k = node(net); return k < n_ ? s.x[k]! : known(net, t)!; }) as [number, number], was = q.at.get(name), up = vi > starts[q.at.get("UP") ? 0 : 1]! && vi > vb + q.charge.lead[q.at.get("UP") ? 1 : 0]!, slow = vb < volts * under - (q.at.get("SLOW") ?? true ? 0 : back);
          return [name, name === "UP" ? up : name === "SLOW" ? slow : up && (was ? vb >= volts * again : !slow && vb > volts * 0.97 && chargeOf(q.charge, false, vi, vb)[0] < full * most)];
        }
        if (name === "BUS") { // the voltage between two of its pins; with nothing there at first, a line is High where that will do
          const { plus, minus, levels: [less, more] } = q.logic.pair!, [one, two] = [plus, minus].map((pin) => { const { net } = q.pins.get(pin)!, k = node(net); return k < n ? s.x[k]! : known(net, t)!; }) as [number, number];
          return [name, one - two > (q.at.get(name) ?? true ? less : more)];
        }
        const seen = q.logic.sees?.[name];
        if (seen) { const [pin, less, more] = seenBy(q, name)!, p = q.pins.get(pin), k = p ? node(p.net) : -1; return [name, !!p && (k < n ? s.x[k]! : known(p.net, t)!) > (q.at.get(name) ? less : more)]; }
        const p = q.pins.get(name);
        if (!p) return [name, q.logic.idle[name] ?? false];
        const trip = chopAt(q, name);
        if (trip === null || Number.isNaN(trip)) return [name, trip !== null && !!q.at.get(name)];
        if (trip !== undefined) { const k = node(p.net), v = k < n ? s.x[k]! : 0; return [name, trip < 0 ? v < trip : v > trip]; }
        const k = node(p.net), v = k < n ? s.x[k]! : known(p.net, t)!, [less, more] = q.logic.timer ? timerAt(q, name) : q.logic.switcher ? switcherAt(q, name) : q.logic.trips?.[name] ?? q.logic.portions?.[name]?.map((s) => s * q.volts) as [number, number] | undefined ?? q.logic.levels ?? [(q.logic.reach?.[0] ?? low) * (q.logic.sides ? p.volts! : q.volts), (q.logic.reach?.[1] ?? up) * (q.logic.sides ? p.volts! : q.volts)];
        return [name, v > (q.at.get(name) ? less : more)];
      }));
      // how far into the step the first of its comparators came to where it goes over
      const due = (): number | undefined => {
        if (!before || !(q.logic.timer || q.logic.switcher || q.logic.chops || q.logic.sees)) return undefined;
        const shares = [...now].flatMap(([name, v]) => { const seen = q.logic.sees?.[name], p = q.pins.get(seen ? seen[0] : name); if (!p || v === q.at.get(name)) return []; const k = node(p.net), trip = chopAt(q, name), [less, more] = seen ? [seenBy(q, name)![1], seenBy(q, name)![2]] : q.logic.timer ? timerAt(q, name) : q.logic.switcher ? switcherAt(q, name) : typeof trip === "number" ? [trip, trip] : [low * q.volts, up * q.volts], was = k < n ? before.x[k]! : known(p.net, t)!, is = k < n ? s.x[k]! : was; return [Math.max(0, Math.min(1, ((v ? more : less) - was) / (is - was) || 0))]; });
        return shares.length ? Math.min(...shares) : undefined;
      };
      const { guard } = q;
      if (guard) {
        const [vi, vo] = [guard.from, guard.to].map((name) => { const k = node(q.pins.get(name)!.net); return k < n ? s.x[k]! : known(all[k]!, t)!; }) as [number, number], up = vi > guard.opens[guard.up ? 0 : 1]!, on = up && q.logic.out(q.held, (name) => now.get(name)!, 0) === true;
        const much = on && !!q.outs?.[0] ? Math.abs((vi - vo) / guard.ohms) / (guard.most * (guard.short + ((1 - guard.short) * Math.max(0, Math.min(5, vo))) / 5)) : 0, back = much > (guard.since === null ? 1 : 0.9), told = back && guard.since !== null && clock - guard.since >= guard.after * (1 - 1e-9);
        const outs: Level[] = [on ? true : null, told];
        if (q.outs && up === guard.up && back === (guard.since !== null) && outs.every((v, k) => v === q.outs![k])) return [];
        return [(at: number) => {
          q.logic.outputs.forEach((name, k) => { const p = q.pins.get(name), was = q.outs?.[k], is = outs[k]!; if (!p || is === was) return; if (!!is !== !!was) drives.get(pinId(p))!.push([at, !!is]); if ((is === null) !== (was === null)) frees.get(pinId(p))!.push([at, is === null]); });
          guard.up = up; guard.since = back ? guard.since ?? at : null; guard.told = told; q.at = now; q.outs = outs;
        }];
      }
      if (q.outs && clock < (q.wake ?? Infinity) * (1 - 1e-12) && [...now].every(([name, v]) => q.at.get(name) === v)) return [];
      const volts = (name: string): number => { const p = q.pins.get(name), k = p ? node(p.net) : -1; return p ? (k < n ? s.x[k]! : known(p.net, t)!) : 0; }, { reads } = q.logic, top = reads?.own ?? (reads && q.pins.has(reads.against) ? volts(reads.against) : q.volts);
      const at = (name: string) => now.get(name)!, held = q.logic.next?.(q.held, at, (name) => awake && at(name) && !q.at.get(name), (name) => awake && !at(name) && !!q.at.get(name), (name) => (name === "°C" || name === "lx" || name === "cm" || name === "°" ? q.warm! : name === "%RH" ? q.damp! : name === "hPa" ? q.press! : name === "now" ? clock : name === "since" ? clock - q.turned : volts(name) / top)) ?? q.held, outs = q.logic.outputs.map((_, k) => q.logic.out(held, at, k));
      return [Object.assign((at: number) => {
        q.logic.outputs.forEach((name, k) => {
          const p = q.pins.get(name), was = q.outs?.[k], is = outs[k]!;
          if (!p || (p.kind === "input" && !p.gated) || is === was) return;
          if (!!is !== !!was) drives.get(pinId(p))!.push([at, !!is]);
          if ((is === null) !== (was === null)) frees.get(pinId(p))!.push([at, is === null]);
        });
        const { lamp } = q.logic, colour = awake && [...now].some(([n, v]) => !v && q.at.get(n)) ? lamp?.colour(held) : undefined;
        if (lamp && typeof colour === "number") { // it shows them once it has been left alone for a while
          const all = colours.get([...q.pins.values()][0]!.part)!, last = all.at(-1);
          if (last && last[0] > at) all.pop();
          all.push([at + lamp.wait, colour]);
        }
        q.logic.gives?.pins.forEach((n, k) => { const p = q.pins.get(n); if (!p) return; const c = q.logic.gives!.code(held, k), is = c.off ? -Infinity : c.code, all = codes.get(pinId(p))!; if (all.at(-1)![1] !== is) all.push([at, is]); });
        if (q.logic.screen && held !== q.held) { const all = screens.get([...q.pins.values()][0]!.part)!, is = q.logic.screen.lines(held); if (is?.join("\n") !== all.at(-1)![1]?.join("\n")) all.push([at, is]); }
        if (q.logic.servo) { const p = q.pins.get(q.logic.servo.pin), all = p && codes.get(pinId(p)), is = q.logic.servo.at(held); if (all && all.at(-1)![1] !== is) all.push([at, is]); }
        if (q.logic.tap) { const p = q.pins.get(q.logic.tap.w), all = p && codes.get(pinId(p)), is = q.logic.tap.at(held); if (all && all.at(-1)![1] !== is) all.push([at, is]); }
        if (!q.outs || [...now].some(([n, v]) => q.at.get(n) !== v)) q.turned = awake ? at : -Infinity;
        if (q.logic.feed && outs[0] !== q.outs?.[0]) q.since = awake ? at : -Infinity;
        q.at = now; q.held = held; q.outs = outs;
        q.logic.chops?.senses.forEach((name, k) => q.at.set(name, typeof q.logic.chops!.over(held, k) === "string")); // what it looks for from here on
        q.wake = q.logic.wakes?.(held, (name) => now.get(name)!, at, q.turned) ?? Infinity;
      }, { share: due() })];
    })];
  const go = (those: ReturnType<typeof moved>, t: number) => { for (const one of those) one(t); };
  let awake = false, those = moved(state, 0); // until then a clock that is High has not gone up
  for (let k = 0; those.length && k <= relays.size + latches.size + 2 * machines.length + 4 * insides.length; those = moved(state, 0), k++) { go(those, 0); state = solve(state, Infinity, 0) ?? slide(state, Infinity, 0) ?? state; }
  // a timer or a diac that never comes to rest begins with all capacitors empty, as when it is switched on
  if (those.length && ([...latches.values()].some((q) => q.over) || machines.some((q) => q.e.kind === "TMR") || insides.some((q) => q.logic.timer || q.logic.switcher)) && !isSteady(doc)) { for (const q of latches.values()) if (q.over) q.way = 0; for (const q of machines) q.on = false; for (const q of insides) if (q.logic.timer || q.logic.switcher) { q.held = q.held.map(() => false); q.at = new Map(); } state = slide(zero(), 1e-12, 0) ?? state; for (let k = 0; k <= machines.length + 2 * insides.length && (those = moved(state, 0)).length; k++) { go(those, 0); state = slide(zero(), 1e-12, 0) ?? state; } }
  awake = true;
  // an oscillator could stay forever where all is in balance: what noise does to a real one, a millivolt at each capacitor does here
  const calm = balanced && !isSteady(doc) && !doc.drives.length && !doc.elements.some((e) => e.wave && !isGone(e)) && (ampsAt.length || doc.elements.some((e) => isTransistor(e) && !isGone(e))) ? { vc: state.vc, il: state.il, amps: Math.max(1e-6, ...state.il.map(Math.abs)) } : null;
  if (calm) state = { ...state, il: calm.il.map((v, k) => (branches[k]!.l === undefined || branches[k]!.motor ? v : v + MODEL.noiseAmps * calm.amps)), vc: calm.vc.map((v, k) => (branches[k]!.c === undefined || branches[k]!.motor ? v : v + MODEL.noiseVolts * (1 + (k % 7) / 10))) };
  keep(0, state, null, 0, 0);
  running = true;
  if (isSteady(doc)) { keep(end, state, null, 0, 0); return run; }
  const stops = [...new Set([...[...drives.values(), ...frees.values()].flat().map((c) => c[0]).filter((t) => t > 0 && t < end), ...doc.elements.flatMap((e) => (e.wave && !isGone(e) ? cornersOf(waveAt(e, values.get(e.ref) ?? e.value!), end) : [])), ...(cables.length ? [0] : []), end])].flatMap((at) => {
    // what jumps comes out of a long line later, and is thrown back and forth in it
    const all = [at];
    for (const late of new Set(cables.map(lateOf))) for (let k = 1; k <= 40 && at + k * late < end; k++) all.push(at + k * late - end * 1e-10);
    return at < end ? all : [at];
  }).filter((t) => t > 0).sort((a, b) => a - b)
    .filter((t, k, all) => k === all.length - 1 || all[k + 1]! - t > end * 1e-9); // two that are the same but for the sums they come from are one
  // as fine as the lower side of a transformer needs
  const least = vdd / Math.max(1, ...windings.map((w) => w.turns)), exactly = [3e-4 * least, 2e-3 * least] as const;
  // `most`: the most current a coil has had; from a microamp on, or a leak that is cut off would show as a kick
  const longest = Math.min(end / 200, ...cables.map(lateOf), ...doc.elements.flatMap((e) => (e.wave && e.wave.shape !== "square" && !isGone(e) ? [1 / (60 * waveAt(e, values.get(e.ref) ?? e.value!).hz)] : []))); // a sine wave is drawn by straight lines
  // each stretch begins with a very short step, but where currents are chopped there are too many of them for that
  const soon = insides.some((q) => q.logic.chops) ? 0.03 : 1e-6;
  let from = 0, most = 1e-6, steps = 0;
  const next = () => Math.min(...insides.map((q) => q.wake ?? Infinity));
  for (let k = 0; k < stops.length; ) {
    // up to the next change from outside, or to when a part goes on by itself
    const woken = next(), early = woken < stops[k]! - end * 1e-9, stop = early ? Math.max(woken, from + end * 1e-9) : stops[k]!;
    if (!early) k++;
    const mid = (from + stop) / 2; // where the switches are looked at: they stand still from one stop to the next
    let anew = false, t = from, h = Math.min((stop - from) * soon, longest), begun = false, tries = 0;
    while (t < stop) {
      // as long as an oscillator has not got far from where it was in balance, by how far it has: with coarse steps it would come to rest there
      const gone = (is: Float64Array, was: Float64Array, what: "c" | "l") => was.reduce((m, v, k) => (branches[k]![what] === undefined ? m : Math.max(m, Math.abs(is[k]! - v))), 0);
      const share = calm ? Math.max(3e-3, Math.min(1, Math.max((10 / vdd) * gone(state.vc, calm.vc, "c"), (3 / calm.amps) * gone(state.il, calm.il, "l")))) : 1, tolV = exactly[0] * share, tolX = exactly[1] * share;
      if (++steps > 100_000) throw new Error("this circuit moves too fast for the time shown");
      const last = t + h >= stop * (1 - 1e-12), dt = last ? stop - t : h;
      let one = solve(state, dt, mid, t + dt), half = one && solve(state, dt / 2, mid, t + dt / 2), two = half && solve(half, dt / 2, mid, t + dt);
      let off = Infinity;
      if (one && half && two) {
        off = 0;
        // by what cannot jump: a capacitor's voltage and a coil's current. A net's voltage can, where a transistor gives out
        for (let k = 0; k < branches.length; k++) { most = Math.max(most, Math.abs(two.il[k]!)); off = Math.max(off, Math.abs(one.vc[k]! - two.vc[k]!) / tolV, Math.abs(one.il[k]! - two.il[k]!) / (1e-3 * most)); }
        // and the middle has to lie on the line drawn from end to end: a bend inside a step shows only there
        for (let k = 0; k < branches.length; k++) off = Math.max(off, Math.abs(2 * half.vc[k]! - state.vc[k]! - two.vc[k]!) / (4 * tolV), Math.abs(2 * half.il[k]! - state.il[k]! - two.il[k]!) / (4e-3 * most));
      }
      if (one && two) for (const q of ampsAt) off = Math.max(off, Math.abs(one.x[q.u]! - two.x[q.u]!) / tolX);
      // so does a bend in a net's voltage, as where a transistor turns on or a diode lets go: followed down to what can be seen
      if (one && half && two && dt > end / 20_000) for (let k = 0; k < n; k++) off = Math.max(off, Math.abs(2 * half.x[k]! - (begun ? state : one).x[k]! - two.x[k]!) / (4 * tolX), Math.abs(one.x[k]! - two.x[k]!) / tolX);
      // all goes over at once: before the steps are so short that the sums are not exact enough for it
      let over = false;
      if (!(one && half && two) && dt < (stop - from) * 1e-6) { one = slide(state, dt, mid, t + dt); half = one && slide(state, dt / 2, mid, t + dt / 2); two = half && slide(half, dt / 2, mid, t + dt); if (two) { over = true; off = 1; } }
      if (!over && off > 1 && dt > (stop - from) * 1e-12) { h = dt * Math.max(0.1, Number.isFinite(off) ? 0.9 / Math.sqrt(off) : 0.1); continue; }
      if (!one || !two || !half) throw new Error("the voltages did not settle: this circuit cannot be worked out");
      // both together tell more than either: what goes over is looked for in that, too
      const mix = (a: Float64Array, b: Float64Array) => a.map((v, k) => 2 * v - b[k]!);
      const then: State = { x: two.x.map((v, k) => (Math.abs(v - one.x[k]!) < 10 * tolV ? 2 * v - one.x[k]! : v)), vc: mix(two.vc, one.vc), il: mix(two.il, one.il) };
      for (const q of ampsAt) then.x[q.u] = Math.max(q.lo, Math.min(q.hi, then.x[q.u]!));
      // what goes on by itself just at the stop does so there, after this step
      const those = moved(then, mid, (t + dt) * (last ? 1 - 1e-11 : 1), state), exact = Math.max((stop - from) * 1e-7, end * 1e-9);
      if (those.length && dt > exact) { // up to the time it goes over: straight there where it can be told, or nearer bit by bit
        const share = those.every((g) => g.share !== undefined) && tries < 8 ? Math.min(...those.map((g) => g.share!)) : null;
        if (share === null) { h = dt / 4; continue; }
        if (dt * (1 - share) > exact) { tries++; h = dt * share + exact / 2; continue; }
      }
      tries = 0;
      if (!begun && from > 0) keep(from, { ...one, vc: state.vc, il: state.il }, null, 0, mid, t + dt); // just after the change
      begun = true;
      keep(last ? stop : t + dt, then, state, dt, mid, last ? stop : t + dt);
      for (const q of links.values()) { q.hot = heatOf(q, then, mid, last ? stop : t + dt)[1]; q.since = last ? stop : t + dt; }
      state = then;
      t = last ? stop : t + dt;
      h = Math.min(dt * Math.min(4, 0.9 / Math.sqrt(Math.max(off, 1e-4))), longest);
      if (those.length && t < stop) { go(those, t); from = t; begun = false; h = Math.min(Math.max((stop - t) * soon, those.every((g) => g.share !== undefined) ? dt / 30 : 0), longest); if (next() < stop - end * 1e-9) { anew = true; break; } } // all begins anew from there, up to another stop if a part goes on before this one
    }
    if (anew) { if (!early) k--; continue; }
    from = stop;
    if (early) go(moved(state, stop, stop), stop);
  }
  return run;
}

/** What a circuit that is steady comes to as one or more of its values go from `from` to `to`, all else as it is: a run whose
 *  "time" is where they are on the slider's scale. */
export function sweep(doc: Doc, refs: string[], from: number, to: number, values: ReadonlyMap<string, number> = new Map(), out: ReadonlySet<string> = new Set()): Run {
  const scale = scaleOf(doc.elements.find((e) => e.ref === refs[0])!, from, to), end = scale.long, steps = 80;
  let all: Run | undefined;
  for (let k = 0; k <= steps; k++) {
    const at = (end * k) / steps, one = simulate(doc, new Map([...values, ...refs.map((r) => [r, scale.at(at)] as const)]), out);
    all ??= { ...one, t: [], v: new Map([...one.v.keys()].map((n) => [n, []])), i: new Map([...one.i.keys()].map((n) => [n, []])), end };
    all.t.push(at);
    for (const [n, y] of one.v) all.v.get(n)!.push(y[0]!);
    for (const [n, y] of one.i) all.i.get(n)!.push(y[0]!);
  }
  return all!;
}

function eliminate(A: Float64Array[], n: number): boolean {
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    if (!Number.isFinite(A[p]![c]!) || A[p]![c] === 0) return false;
    [A[c], A[p]] = [A[p]!, A[c]!];
    for (let r = c + 1; r < n; r++) {
      const f = A[r]![c]! / A[c]![c]!;
      if (f) for (let k = c; k <= n; k++) A[r]![k]! -= f * A[c]![k]!;
    }
  }
  for (let r = n - 1; r >= 0; r--) {
    let s = A[r]![n]!;
    for (let k = r + 1; k < n; k++) s -= A[r]![k]! * A[k]![n]!;
    A[r]![n] = s / A[r]![r]!;
  }
  return true;
}

/** Nets that nothing holds while the switches, the open drains and the transistors but for those that are `on` are off and the outputs that can let go do, or those that do at `t`: their voltage is not known then. */
export function floating(doc: Doc, on: ReadonlySet<Element> = new Set(), t?: number): string[] {
  const lets = (p: Pin) => doc.frees.some((d) => d.target === pinId(p) && (t === undefined || isOn(changes(d), t)));
  const held = new Set([GND, ...doc.power.keys(), ...doc.pins.filter((p) => isEither(logicOf(doc.parts.get(p.part)?.type), p.name)).map((p) => p.net), ...doc.pins.filter((p) => p.kind === "output" && !lets(p)).map((p) => p.net), ...doc.pins.filter((p) => (p.name === "CONT" && timerOf(doc.parts.get(p.part)?.type)) || (p.name === "CT" && switcherOf(doc.parts.get(p.part)?.type)) || p.name === logicOf(doc.parts.get(p.part)?.type)?.watch?.at || (p.name === "T-" && logicOf(doc.parts.get(p.part)?.type)?.coupled)).map((p) => p.net), ...doc.drives.map((d) => d.target), ...doc.elements.filter((e) => (e.kind === "OP" || e.kind === "GATE" || e.kind === "TMR") && !e.chip!.openDrain).map((e) => e.nets[0]), ...doc.elements.flatMap((e) => (e.kind === "FF" ? [e.nets[0], e.nets[3] ?? e.nets[0]] : []))]);
  // of two MOSFETs with their gates on one line, one to a supply and one to ground, one is always on
  for (const p of doc.elements) if (p.kind === "M" && p.p && doc.elements.some((q) => q.kind === "M" && !q.p && q.nets[0] === p.nets[0] && q.nets[1] === p.nets[1] && q.nets[2] === GND && doc.power.has(p.nets[2]!))) held.add(p.nets[0]);
  // and of two transistors that follow one base, one from a supply and one to a lower one, one is on as soon as their emitters are away from it
  for (const q of doc.elements) if (q.kind === "Q" && !q.p && doc.elements.some((r) => r.kind === "Q" && r.p && r.nets[1] === q.nets[1] && r.nets[2] === q.nets[2] && (r.nets[0] === GND || doc.power.has(r.nets[0]))) && doc.power.has(q.nets[0])) held.add(q.nets[2]!);
  for (let more = true; more;) {
    more = false;
    for (const e of doc.elements.flatMap((e) => (e.kind === "T" ? [e, { ...e, nets: [e.nets[2]!, e.nets[3]!] as Element["nets"] }] : e.kind === "CMC" ? [0, 1].map((k) => ({ ...e, nets: [e.nets[k]!, e.nets[k + 2]!] as Element["nets"] })) : e.inner ? [e, { ...e, kind: "R" as const, nets: [e.nets[1], e.nets[2]!] as Element["nets"] }] : [e]))) { // the resistors inside of a transistor hold its base
      if (e.kind === "C" || e.kind === "SW" || e.kind === "I" || e.kind === "G" || e.kind === "CF" || e.kind === "OP" || e.kind === "GATE" || e.kind === "FF" || e.kind === "TMR" || (isTransistor(e) && !on.has(e))) continue;
      if (e.form === "spdt") { if (endsOf(e).every((n) => held.has(n)) && !held.has(e.nets[1])) { held.add(e.nets[1]); more = true; } continue; } // it is always at one of them, or on its way
      const own = e.kind === "VR" ? e.nets : isThrough(e) || isPaired(e) ? [e.nets[0], e.nets[1]] : endsOf(e);
      if (own.some((n) => held.has(n)) && !own.every((n) => held.has(n))) { for (const n of own) held.add(n); more = true; }
    }
  }
  return [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)])].filter((n) => !held.has(n));
}
/** Outputs on one net of which one is High while another is Low, and the first time they are. */
export function fights(doc: Doc): { a: Pin; b: Pin; t: number }[] {
  const of = (all: Doc["drives"], p: Pin) => { const d = all.find((d) => d.target === pinId(p)); return d && changes(d); };
  const outs = doc.pins.filter((p) => p.kind === "output" && !logicOf(doc.parts.get(p.part)?.type)).map((p) => ({ p, on: of(doc.drives, p), free: of(doc.frees, p) }));
  return outs.flatMap((a, k) => outs.slice(k + 1).filter((b) => b.p.net === a.p.net).flatMap((b) => {
    const t = [0, ...[a.on, a.free, b.on, b.free].flatMap((c) => c?.map((e) => e[0]) ?? [])].sort((x, y) => x - y).find((t) => t < endOf(doc) && !isOn(a.free, t) && !isOn(b.free, t) && isOn(a.on, t) !== isOn(b.on, t));
    return t === undefined ? [] : [{ a: a.p, b: b.p, t }];
  }));
}
/** Those of them that nothing holds at some time, as the circuit is driven: just before each change and at the end. */
function loose(doc: Doc): string[] {
  const all = floating(doc), transistors = doc.elements.filter(isTransistor);
  if (!all.length || !(transistors.length || doc.frees.length) || !doc.drives.length) return all;
  const run = simulate(doc), at = (y: number[], t: number) => valueAt(run, y, t), volts = (net: string, t: number) => (net === GND ? 0 : at(run.v.get(net)!, t)), left = new Set<string>();
  for (const t of new Set([...[...doc.drives, ...doc.frees].flatMap((d) => changes(d).map((c) => c[0])).filter((t) => t > 0 && t < run.end), run.end])) {
    const s = t - run.end * 1e-6, on = transistors.filter((e) => {
      const [a, gate, b] = e.nets.map((n) => volts(n, s)) as [number, number, number], way = e.p ? -1 : 1;
      if (e.kind === "TH" || e.kind === "REF") return Math.abs(at(run.i.get(e.ref)!, s)) > 1e-6;
      return e.kind === "Q" ? Math.abs(at(run.i.get(`${e.ref}/B`)!, s)) > 1e-6 : Math.max(way * (gate - a), way * (gate - b)) > opensAt(e, e.value);
    });
    for (const n of floating(doc, new Set(on), s)) left.add(n);
  }
  return all.filter((n) => left.has(n));
}
/** The nets of a part of the circuit that is meant to stand apart, as what is before a transformer does: nothing at all leads from there to ground, to a supply or to a pin. */
function apart(doc: Doc): Set<string> {
  const met = reached(doc, [GND, ...doc.power.keys(), ...doc.ports.keys(), ...doc.pins.map((p) => p.net)]);
  return new Set(doc.elements.flatMap((e) => e.nets).filter((n) => !met.has(n)));
}
/** The net of each part of the circuit that stands apart, from which its voltages are counted: the far end of its first source. With nothing to hold it, it would lie anywhere, and what an SSR carries there would drown in the sums. */
export function tiedIn(doc: Doc): string[] {
  const own = apart(doc), done = new Set<string>();
  return doc.elements.flatMap((e) => {
    if (e.kind !== "V" || !own.has(e.nets[1]) || done.has(e.nets[1])) return [];
    for (const n of reached(doc, [e.nets[1]])) done.add(n);
    return [e.nets[1]];
  });
}
/** What the voltage of a net is counted from: ground, but in a part that stands apart from it. */
export function zeroOf(doc: Doc, net: string): string {
  return tiedIn(doc).find((n) => reached(doc, [n]).has(net)) ?? GND;
}
/** Whether nothing with a voltage of its own is joined to it: what it has comes through a transformer. */
export const isBehind = (doc: Doc, net: string): boolean => !doc.power.size && doc.elements.some((e) => e.kind === "T") && !reached(doc, doc.elements.flatMap((e) => (e.kind === "V" ? e.nets.filter((n) => n !== GND) : []))).has(net);
/** All nets that something leads to from one of these. */
function reached(doc: Doc, from: string[]): Set<string> {
  const met = new Set(from), groups = doc.elements.flatMap((e) => (e.kind === "CMC" ? [[e.nets[0], e.nets[2]!], [e.nets[1], e.nets[3]!]] : isPaired(e) ? [e.nets.slice(0, 2), e.nets.slice(2)] : isChip(e) ? [[GND, ...e.nets]] : [e.nets])) as string[][];
  for (let more = true; more;) { more = false; for (const g of groups) if (g.some((n) => met.has(n)) && !g.every((n) => met.has(n))) { for (const n of g) met.add(n); more = true; } }
  return met;
}
/** What there is to say of a circuit before what is worked out of it is relied on. */
export function doubts(doc: Doc): Diagnostic[] {
  const own = apart(doc);
  return [
    ...loose(doc).filter((net) => !own.has(net) && !isSwung(doc, net)).filter((net) => { // a line with one driver and nothing but switches is read at their other ends
      const pins = doc.pins.filter((p) => p.net === net), on = doc.elements.filter((e) => e.nets.includes(net));
      if (pins.some((p) => logicOf(doc.parts.get(p.part)?.type)?.pump)) return false; // one of its switches always holds it, or its capacitor does
      if (on.some((e) => e.kind === "I") && on.some((e) => e.kind === "Q" && e.nets[1] === net)) return false; // the current goes on through the base
      const between = on.filter((e) => e.kind !== "C"); // what a transistor has of a capacitor in it does not count
      if (!pins.length && (on.length === between.length || between.length > 1) && between.every((e) => e.kind === "SW" || e.form === "spdt" || (isTransistor(e) && e.nets[1] !== net))) return false; // between contacts, or transistors, alone it makes no difference
      if (on.some((e) => e.kind === "C") && on.some((e) => e.by?.unit === "V")) return false; // a capacitor that an analog switch charges is there to hold it
      return pins.length !== 1 || pins[0]!.kind === "input" || pins[0]!.kind === "analog" || !on.length || on.some((e) => e.kind !== "SW");
    }).map((net): Diagnostic => ({ line: Math.min(...[...doc.pins.filter((p) => p.net === net), ...doc.elements.filter((e) => e.nets.includes(net))].map((x) => x.line)), severity: "warning", message: `nothing holds ${net} while all that can let go of it does: its voltage then is not to be relied on` })),
    ...fights(doc).map(({ a, b, t }): Diagnostic => ({ line: b.line, severity: "warning", message: `${pinId(a)} and ${pinId(b)} drive ${b.net} against each other at ${showValue(t, "s")}: one of them has to let go (free)` })),
  ];
}
