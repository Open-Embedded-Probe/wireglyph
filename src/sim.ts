import { endOf, endsOf, GND, isTransistor, type Diagnostic, type Doc, type Element, type Pin } from "./parse.ts";
import { scaleOf, showValue } from "./value.ts";
import { valueAt } from "./measure.ts";
export { endOf };

/** What the parts are taken to be. The page says these to the reader. */
export const MODEL = { pinOhms: 50, switchOhms: 1, volts: 3.3, ledVolts: 2, ledAmps: 0.02, gain: 100, breaks: 40, threshold: 1.5, channelOhms: 0.1, overdrive: 2, low: 0.3, high: 0.7, zenerAmps: 5e-3 };
const GMIN = 1e-12; // siemens from every net to ground, so that a net left alone still has an answer
const VT = 0.02585;

export type Run = {
  /** Times; between two of them everything is taken as a straight line. A time stands twice where something switches. */
  t: number[];
  v: Map<string, number[]>;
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
};

export const vddOf = (doc: Doc): number => [...doc.power.values()][0] ?? doc.pins.find((p) => p.volts !== null)?.volts ?? MODEL.volts;
/** What a net is High at: the supply of a pin that reads it, that at the other end of its pull-up, or the High of its output; else the first supply. */
export function highOf(doc: Doc, net: string): number {
  if (doc.power.has(net)) return doc.power.get(net)!;
  const pins = doc.pins.filter((p) => p.net === net && p.volts !== null), ups = new Set(doc.elements.flatMap((e) => ((e.kind === "R" || e.kind === "LOAD") && e.nets.includes(net) ? e.nets.flatMap((n) => doc.power.get(n) ?? []) : [])));
  return pins.find((p) => p.kind !== "output")?.volts ?? (ups.size === 1 ? [...ups][0] : pins[0]?.volts) ?? vddOf(doc);
}
export const pinId = (p: Pin): string => `${p.part}.${p.name}`;

// one example of how a contact bounces, in ms after it is pressed and after it is let go
const PRESS = [0, 0.2, 0.45, 0.7, 1.1, 1.4, 1.55, 2, 2.3], RELEASE = [0, 0.4, 0.5, 0.9, 1, 1.6, 1.7];
export function changes(d: Doc["drives"][number]): [number, boolean][] {
  const out: [number, boolean][] = [];
  for (const [a, b] of d.on) {
    if (d.bounce && b - a > 2.3e-3) PRESS.forEach((ms, k) => out.push([a + ms / 1e3, k % 2 === 0])); else out.push([a, true]);
    if (d.bounce) RELEASE.forEach((ms, k) => out.push([b + ms / 1e3, k % 2 === 1])); else out.push([b, false]);
  }
  return out.sort((p, q) => p[0] - q[0]);
}
export const isOn = (c: [number, boolean][] | undefined, t: number): boolean => c?.findLast((e) => e[0] <= t)?.[1] ?? false;

type Branch = { id: string; a: number; b: number; el?: Element; g?: (t: number) => number; c?: number; l?: number; is?: number; nvt?: number };
type State = { x: Float64Array; vc: Float64Array; il: Float64Array };

/** Nothing in it changes with time: there is one state for each set of values. */
export const isSteady = (doc: Doc): boolean => !doc.drives.length && !doc.frees.length;
/** There is something to try in it, or to look at closer than in its drawing alone. */
export const isLively = (doc: Doc): boolean => !isSteady(doc) || [doc.show.sliders, doc.show.toggles, doc.show.waves, doc.show.measures].some((s) => s.length);

/** The voltages and currents over time, from a steady start. Backward Euler, each step against two half steps and
 *  extrapolated from the two; a step is as long as the difference of the two allows. */
export function simulate(doc: Doc, values: ReadonlyMap<string, number> = new Map(), out: ReadonlySet<string> = new Set()): Run {
  const vdd = vddOf(doc), end = isSteady(doc) ? 1 : endOf(doc);
  const [drives, frees] = [doc.drives, doc.frees].map((all) => new Map(all.map((d) => [d.target, changes(d)]))) as [Run["drives"], Run["drives"]];
  const nets = [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)])].filter((n) => n !== GND);
  const known = (net: string, t: number): number | null => net === GND ? 0 : doc.power.get(net) ?? (doc.ports.has(net) && drives.has(net) ? (isOn(drives.get(net), t) ? vdd : 0) : null);
  const free = nets.filter((n) => known(n, 0) === null), fixed = [GND, ...nets.filter((n) => known(n, 0) !== null)];
  let n = free.length;
  const all = [...free, ...fixed], node = (net: string) => all.indexOf(net);

  const isGone = (e: Element) => out.has(e.ref), wound = doc.elements.filter((e) => e.kind === "L" && e.ohms && !isGone(e));
  for (const e of wound) all.splice(n + wound.indexOf(e), 0, `${e.ref}/wire`); // between a coil and the resistance of its wire
  n += wound.length;
  const branches: Branch[] = doc.elements.filter((e) => !isTransistor(e) && e.kind !== "VR" && !isGone(e)).map((e) => {
    const b: Branch = { id: e.ref, a: node(e.nets[0]), b: node(e.nets[1]), el: e }, value = values.get(e.ref) ?? e.value;
    if (e.kind === "SW") return { ...b, g: (t) => (isOn(drives.get(e.ref), t) ? 1 / MODEL.switchOhms : 0) };
    if (e.kind === "D") return { ...b, is: 2.52e-9, nvt: 1.752 * VT };
    if (e.kind === "LED") return { ...b, is: (e.amps ?? MODEL.ledAmps) / Math.exp((value ?? MODEL.ledVolts) / (2 * VT)), nvt: 2 * VT };
    if (!value) throw new Error(`${e.ref} has no value`);
    if (e.kind === "LOAD") return { ...b, g: () => value / e.volts! };
    if (e.ohms) return { ...b, b: node(`${e.ref}/wire`), l: value };
    return e.kind === "R" ? { ...b, g: () => 1 / value } : e.kind === "C" ? { ...b, c: value } : { ...b, l: value };
  });
  for (const e of wound) branches.push({ id: `${e.ref}/wire`, a: node(`${e.ref}/wire`), b: node(e.nets[1]), g: () => 1 / e.ohms! });
  // a potentiometer: two resistors, neither ever quite nothing
  const turned = doc.elements.filter((e) => e.kind === "VR" && !isGone(e));
  for (const e of turned) {
    const share = (values.get(e.ref) ?? e.value!) / 100, [a, w, b] = e.nets.map(node) as [number, number, number], g = (part: number) => { const s = 1 / (e.ohms! * Math.max(part, 1e-4)); return () => s; };
    branches.push({ id: `${e.ref}/a`, a, b: w, g: g(1 - share) }, { id: `${e.ref}/b`, a: w, b, g: g(share) });
  }
  // a Zener diode backwards: its voltage is that at a few milliamperes
  const zeners = doc.elements.filter((e) => e.kind === "D" && e.value !== null && !isGone(e));
  for (const e of zeners) branches.push({ id: `${e.ref}/z`, a: node(e.nets[1]), b: node(e.nets[0]), is: MODEL.zenerAmps / Math.exp((values.get(e.ref) ?? e.value!) / 0.1), nvt: 0.1 });
  // a transistor: its two junctions, the current from collector to emitter they set, and the voltage it cannot stand
  const IS = 1e-14, transistors = doc.elements.filter((e) => e.kind === "Q" && !isGone(e)).map((e) => {
    const [c, b, emitter] = [node(e.nets[0]), node(e.nets[1]), node(e.nets[2]!)], first = branches.length;
    // in a PNP every current goes the other way
    const way = (a: number, b: number) => (e.p ? { a: b, b: a } : { a, b });
    branches.push({ id: `${e.ref}/be`, ...way(b, emitter), is: IS / (values.get(e.ref) ?? e.value ?? MODEL.gain), nvt: VT }, { id: `${e.ref}/bc`, ...way(b, c), is: IS / 5, nvt: VT }, { id: `${e.ref}/ce`, ...way(c, emitter), is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
    return { ref: e.ref, c, b, e: emitter, first, s: e.p ? -1 : 1 };
  });
  // a MOSFET: its channel, the diode every one has from source to drain, and the voltage it cannot stand
  const mosfets = doc.elements.filter((e) => e.kind === "M" && !isGone(e)).map((e) => {
    const [d, g, s] = [node(e.nets[0]), node(e.nets[1]), node(e.nets[2]!)], first = branches.length;
    const way = (a: number, b: number) => (e.p ? { a: b, b: a } : { a, b });
    branches.push({ id: `${e.ref}/sd`, ...way(s, d), is: 1e-12, nvt: VT }, { id: `${e.ref}/ds`, ...way(d, s), is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
    return { ref: e.ref, d, g, s, first, sign: e.p ? -1 : 1, vt: values.get(e.ref) ?? e.value ?? MODEL.threshold, k: 1 / (e.ohms || MODEL.channelOhms) / MODEL.overdrive };
  });
  /** The current through a channel for the voltages of its gate and drain over its source, and how it goes with each. */
  const channel = (q: (typeof mosfets)[number], vgs: number, vds: number): [i: number, gm: number, gds: number] => {
    if (vds < 0) { const [i, gm, gds] = channel(q, vgs - vds, -vds); return [-i, -gm, gm + gds]; }
    const soft = 0.04, x = (vgs - q.vt) / soft, over = x > 40 ? x * soft : soft * Math.log1p(Math.exp(x)), slope = 1 / (1 + Math.exp(-x));
    return vds < over ? [q.k * (over - vds / 2) * vds, q.k * vds * slope, q.k * (over - vds)] : [(q.k * over * over) / 2, q.k * over * slope, 0];
  };
  const highs = new Map<string, number>(); // pins that drive High: a resistance to a voltage of their own
  for (const p of doc.pins) {
    if (p.kind !== "output" && p.kind !== "open-drain") continue;
    const g = 1 / (p.ohms ?? MODEL.pinOhms), c = drives.get(pinId(p)), f = frees.get(pinId(p));
    if (p.kind === "output") highs.set(pinId(p), p.volts ?? vdd);
    branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: p.kind === "output" ? (t) => (isOn(f, t) ? 0 : g) : (t) => (isOn(c, t) ? g : 0) });
  }
  const push = (b: Branch, t: number) => (highs.has(b.id) && isOn(drives.get(b.id), t) ? highs.get(b.id)! : 0);

  const A = Array.from({ length: n }, () => new Float64Array(n + 1)), volts = new Float64Array(all.length);
  let sums = 0; // so many times the voltages have been worked out
  /** The nets' voltages a time h after `s`; h = Infinity is the steady state. Null when it does not settle. `held`: every net is held to where it was by so much. */
  function solve(s: State, h: number, t: number, held = 0): State | null {
    const x = Float64Array.from(s.x), steady = h === Infinity;
    const at = (k: number) => (k < n ? x[k]! : volts[k]!);
    fixed.forEach((f, k) => { volts[n + k] = known(f, t)!; });
    // one that is far beyond where its current is steep would come down from there by a hair at a time
    const steep = (b: Branch) => b.nvt! * Math.log(b.nvt! / (Math.SQRT2 * b.is!));
    const junction = branches.map((b) => { if (b.is === undefined) return 0; const v = at(b.a) - at(b.b), crit = steep(b); return v > crit + 10 * b.nvt! ? crit : v; });
    const gates = mosfets.map((q) => [q.sign * (at(q.g) - at(q.s)), q.sign * (at(q.d) - at(q.s))] as [number, number]);
    for (let round = 0; round < 200; round++) {
      if (++sums > 1_000_000) throw new Error("this circuit moves too fast for the time shown");
      for (let k = 0; k < n; k++) { A[k]!.fill(0); A[k]![k] = GMIN + held; A[k]![n] = held * s.x[k]!; }
      branches.forEach((b, k) => {
        let g = 0, i0 = 0; // i = g * (va - vb) + i0
        if (b.g) { g = b.g(t); i0 = g * push(b, t); }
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
      if (!eliminate(A, n)) return null;
      for (let k = 0; k < n; k++) x[k] = A[k]![n]!;
      let settled = true;
      branches.forEach((b, k) => {
        if (b.is === undefined) return;
        // a junction's voltage goes up by a little at a time where its current is steep
        const want = at(b.a) - at(b.b), was = junction[k]!, crit = steep(b);
        const next = want > crit && Math.abs(want - was) > 2 * b.nvt! ? (was > 0 ? was + Math.sign(want - was) * b.nvt! * Math.log(1 + Math.abs(want - was) / b.nvt!) : crit) : round < 30 ? want : was + Math.max(-0.3, Math.min(0.3, want - was)); // by then it goes to and fro, unless it is held back
        if (Math.abs(next - was) > 1e-7 || next !== want) settled = false;
        junction[k] = next;
      });
      mosfets.forEach((q, k) => {
        const want = [q.sign * (at(q.g) - at(q.s)), q.sign * (at(q.d) - at(q.s))], was = gates[k]!;
        const next = want.map((v, j) => { const most = Math.max(1, Math.abs(was[j]!) / 2); return Math.min(was[j]! + most, Math.max(was[j]! - most, v)); }) as [number, number];
        if (next.some((v, j) => Math.abs(v - was[j]!) > 1e-7 || v !== want[j])) settled = false;
        gates[k] = next;
      });
      if (settled) {
        const vc = new Float64Array(branches.length), il = new Float64Array(branches.length);
        branches.forEach((b, k) => { const v = at(b.a) - at(b.b); if (b.c !== undefined) vc[k] = v; if (b.l !== undefined) il[k] = steady ? 1e4 * v : s.il[k]! + (h / b.l) * v; });
        return { x, vc, il };
      }
    }
    return null;
  }

  /** Where transistors drive each other all goes over at once from one state to another, and there is no way there by small
   *  changes. Then the nets are held to where they are, as if each had a little capacitance, and let go bit by bit. */
  function slide(s: State, h: number, t: number): State | null {
    let now = s, held = 0.1;
    for (let round = 0; round < 400; round++) {
      const next = solve(now, h, t, held);
      if (!next) { held *= 8; if (held > 1e6) return null; continue; }
      // what the time that passes changes is counted from where it began
      now = { ...s, x: next.x };
      if (held < 1e-9) return solve(now, h, t);
      held /= 2;
    }
    return null;
  }

  const run: Run = { t: [], v: new Map([...nets, ...doc.ports.keys()].map((net) => [net, []])), i: new Map([...branches.map((b) => b.id), ...doc.elements.flatMap((e) => (isTransistor(e) ? [e.ref, `${e.ref}/B`] : e.kind === "VR" ? [e.ref, `${e.ref}/W`] : [e.ref]))].map((id) => [id, []])), end, vdd, highs: new Map([...nets, ...doc.ports.keys()].map((net) => [net, highOf(doc, net)])), drives, frees };
  const keep = (t: number, s: State, was: State | null, h: number, when: number) => {
    const at = (k: number) => (k < n ? s.x[k]! : known(all[k]!, when)!);
    run.t.push(t);
    for (const [net, out] of run.v) out.push(node(net) < 0 ? known(net, when) ?? 0 : at(node(net)));
    branches.forEach((b, k) => {
      const v = at(b.a) - at(b.b);
      run.i.get(b.id)!.push(b.g ? b.g(when) * (v + push(b, when)) : b.c !== undefined ? (was ? (b.c * (s.vc[k]! - was.vc[k]!)) / h : 0) : b.l !== undefined ? s.il[k]! : b.is! * (Math.exp(v / b.nvt!) - 1));
    });
    for (const { ref } of turned) { const [i, on] = ["a", "b"].map((k) => run.i.get(`${ref}/${k}`)!.at(-1)!) as [number, number]; run.i.get(ref)!.push(i); run.i.get(`${ref}/W`)!.push(i - on); }
    for (const { ref } of zeners) { const all = run.i.get(ref)!; all[all.length - 1]! -= run.i.get(`${ref}/z`)!.at(-1)!; }
    for (const q of transistors) {
      const now = (id: string) => run.i.get(`${q.ref}/${id}`)!.at(-1)!, flow = IS * (Math.exp((q.s * (at(q.b) - at(q.e))) / VT) - Math.exp((q.s * (at(q.b) - at(q.c))) / VT));
      run.i.get(q.ref)!.push(q.s * (flow - now("bc") + now("ce")));
      run.i.get(`${q.ref}/B`)!.push(q.s * (now("be") + now("bc")));
    }
    for (const q of mosfets) {
      const now = (id: string) => run.i.get(`${q.ref}/${id}`)!.at(-1)!;
      run.i.get(q.ref)!.push(q.sign * (channel(q, q.sign * (at(q.g) - at(q.s)), q.sign * (at(q.d) - at(q.s)))[0] - now("sd") + now("ds")));
      run.i.get(`${q.ref}/B`)!.push(0);
    }
    for (const e of doc.elements) if (isGone(e)) { run.i.get(e.ref)!.push(0); if (isTransistor(e)) run.i.get(`${e.ref}/B`)!.push(0); if (e.kind === "VR") run.i.get(`${e.ref}/W`)!.push(0); }
  };

  const zero = (): State => ({ x: new Float64Array(n), vc: new Float64Array(branches.length), il: new Float64Array(branches.length) });
  let state = solve(zero(), Infinity, 0) ?? slide(zero(), Infinity, 0);
  if (!state) throw new Error("no steady state was found to begin from");
  keep(0, state, null, 0, 0);
  if (isSteady(doc)) { keep(end, state, null, 0, 0); return run; }
  const stops = [...new Set([...[...drives.values(), ...frees.values()].flat().map((c) => c[0]).filter((t) => t > 0 && t < end), end])].sort((a, b) => a - b)
    .filter((t, k, all) => k === all.length - 1 || all[k + 1]! - t > end * 1e-9); // two that are the same but for the sums they come from are one
  const tolV = 3e-4 * vdd, tolX = 2e-3 * vdd;
  // `most`: the most current a coil has had; from a microamp on, or a leak that is cut off would show as a kick
  let from = 0, most = 1e-6, steps = 0;
  for (const stop of stops) {
    const mid = (from + stop) / 2; // where the switches are looked at: they stand still from one stop to the next
    let t = from, h = (stop - from) * 1e-6, begun = false;
    while (t < stop) {
      if (++steps > 100_000) throw new Error("this circuit moves too fast for the time shown");
      const last = t + h >= stop * (1 - 1e-12), dt = last ? stop - t : h;
      let one = solve(state, dt, mid), half = one && solve(state, dt / 2, mid), two = half && solve(half, dt / 2, mid);
      let off = Infinity;
      if (one && half && two) {
        off = 0;
        // by what cannot jump: a capacitor's voltage and a coil's current. A net's voltage can, where a transistor gives out
        for (let k = 0; k < branches.length; k++) { most = Math.max(most, Math.abs(two.il[k]!)); off = Math.max(off, Math.abs(one.vc[k]! - two.vc[k]!) / tolV, Math.abs(one.il[k]! - two.il[k]!) / (1e-3 * most)); }
        // and the middle has to lie on the line drawn from end to end: a bend inside a step shows only there
        for (let k = 0; k < branches.length; k++) off = Math.max(off, Math.abs(2 * half.vc[k]! - state.vc[k]! - two.vc[k]!) / (4 * tolV), Math.abs(2 * half.il[k]! - state.il[k]! - two.il[k]!) / (4e-3 * most));
      }
      // so does a bend in a net's voltage, as where a transistor turns on or a diode lets go: followed down to what can be seen
      if (one && half && two && dt > end / 20_000) for (let k = 0; k < n; k++) off = Math.max(off, Math.abs(2 * half.x[k]! - (begun ? state : one).x[k]! - two.x[k]!) / (4 * tolX), Math.abs(one.x[k]! - two.x[k]!) / tolX);
      // all goes over at once: before the steps are so short that the sums are not exact enough for it
      let over = false;
      if (!(one && half && two) && dt < (stop - from) * 1e-6) { one = slide(state, dt, mid); half = one && slide(state, dt / 2, mid); two = half && slide(half, dt / 2, mid); if (two) { over = true; off = 1; } }
      if (!over && off > 1 && dt > (stop - from) * 1e-12) { h = dt * Math.max(0.1, Number.isFinite(off) ? 0.9 / Math.sqrt(off) : 0.1); continue; }
      if (!one || !two || !half) throw new Error("the voltages did not settle: this circuit cannot be worked out");
      const mix = (a: Float64Array, b: Float64Array) => a.map((v, k) => 2 * v - b[k]!);
      const next: State = { x: two.x.map((v, k) => (Math.abs(v - one.x[k]!) < 10 * tolV ? 2 * v - one.x[k]! : v)), vc: mix(two.vc, one.vc), il: mix(two.il, one.il) };
      if (!begun && from > 0) keep(from, { ...one, vc: state.vc, il: state.il }, null, 0, mid); // just after the change
      begun = true;
      keep(last ? stop : t + dt, next, state, dt, mid);
      state = next;
      t = last ? stop : t + dt;
      h = Math.min(dt * Math.min(4, 0.9 / Math.sqrt(Math.max(off, 1e-4))), end / 200);
    }
    from = stop;
  }
  return run;
}

/** What a circuit that is steady comes to as one or more of its values go from `from` to `to`, all else as it is: a run whose
 *  "time" is where they are on the slider's scale. */
export function sweep(doc: Doc, refs: string[], from: number, to: number, values: ReadonlyMap<string, number> = new Map(), out: ReadonlySet<string> = new Set()): Run {
  const scale = scaleOf(doc.elements.find((e) => e.ref === refs[0])!.kind, from, to), end = scale.long, steps = 80;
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

/** Nets that nothing holds while the switches, the open drains and the transistors but for those that are `on` are off and the outputs that can let go do: their voltage is not known then. */
export function floating(doc: Doc, on: ReadonlySet<Element> = new Set()): string[] {
  const held = new Set([GND, ...doc.power.keys(), ...doc.pins.filter((p) => p.kind === "output" && !doc.frees.some((d) => d.target === pinId(p))).map((p) => p.net), ...doc.drives.map((d) => d.target)]);
  // of two MOSFETs with their gates on one line, one to a supply and one to ground, one is always on
  for (const p of doc.elements) if (p.kind === "M" && p.p && doc.elements.some((q) => q.kind === "M" && !q.p && q.nets[0] === p.nets[0] && q.nets[1] === p.nets[1] && q.nets[2] === GND && doc.power.has(p.nets[2]!))) held.add(p.nets[0]);
  for (let more = true; more;) {
    more = false;
    for (const e of doc.elements) {
      if (e.kind === "C" || e.kind === "SW" || (isTransistor(e) && !on.has(e))) continue;
      const own = e.kind === "VR" ? e.nets : endsOf(e);
      if (own.some((n) => held.has(n)) && !own.every((n) => held.has(n))) { for (const n of own) held.add(n); more = true; }
    }
  }
  return [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)])].filter((n) => !held.has(n));
}
/** Outputs on one net of which one is High while another is Low, and the first time they are. */
export function fights(doc: Doc): { a: Pin; b: Pin; t: number }[] {
  const of = (all: Doc["drives"], p: Pin) => { const d = all.find((d) => d.target === pinId(p)); return d && changes(d); };
  const outs = doc.pins.filter((p) => p.kind === "output").map((p) => ({ p, on: of(doc.drives, p), free: of(doc.frees, p) }));
  return outs.flatMap((a, k) => outs.slice(k + 1).filter((b) => b.p.net === a.p.net).flatMap((b) => {
    const t = [0, ...[a.on, a.free, b.on, b.free].flatMap((c) => c?.map((e) => e[0]) ?? [])].sort((x, y) => x - y).find((t) => t < endOf(doc) && !isOn(a.free, t) && !isOn(b.free, t) && isOn(a.on, t) !== isOn(b.on, t));
    return t === undefined ? [] : [{ a: a.p, b: b.p, t }];
  }));
}
/** Those of them that nothing holds at some time, as the circuit is driven: just before each change and at the end. */
function loose(doc: Doc): string[] {
  const all = floating(doc), transistors = doc.elements.filter(isTransistor);
  if (!all.length || !transistors.length || !doc.drives.length) return all;
  const run = simulate(doc), at = (y: number[], t: number) => valueAt(run, y, t), volts = (net: string, t: number) => (net === GND ? 0 : at(run.v.get(net)!, t)), left = new Set<string>();
  for (const t of new Set([...[...doc.drives, ...doc.frees].flatMap((d) => changes(d).map((c) => c[0])).filter((t) => t > 0 && t < run.end), run.end])) {
    const s = t - run.end * 1e-6, on = transistors.filter((e) => {
      const [a, gate, b] = e.nets.map((n) => volts(n, s)) as [number, number, number], way = e.p ? -1 : 1;
      return e.kind === "Q" ? Math.abs(at(run.i.get(`${e.ref}/B`)!, s)) > 1e-6 : Math.max(way * (gate - a), way * (gate - b)) > (e.value ?? MODEL.threshold);
    });
    for (const n of floating(doc, new Set(on))) left.add(n);
  }
  return all.filter((n) => left.has(n));
}
/** What there is to say of a circuit before what is worked out of it is relied on. */
export function doubts(doc: Doc): Diagnostic[] {
  return [
    ...loose(doc).filter((net) => { // a line with one driver and nothing but switches is read at their other ends
      const pins = doc.pins.filter((p) => p.net === net), on = doc.elements.filter((e) => e.nets.includes(net));
      return pins.length !== 1 || pins[0]!.kind === "input" || pins[0]!.kind === "analog" || !on.length || on.some((e) => e.kind !== "SW");
    }).map((net): Diagnostic => ({ line: Math.min(...[...doc.pins.filter((p) => p.net === net), ...doc.elements.filter((e) => e.nets.includes(net))].map((x) => x.line)), severity: "warning", message: `nothing holds ${net} while all that can let go of it does: its voltage then is not to be relied on` })),
    ...fights(doc).map(({ a, b, t }): Diagnostic => ({ line: b.line, severity: "warning", message: `${pinId(a)} and ${pinId(b)} drive ${b.net} against each other at ${showValue(t, "s")}: one of them has to let go (free)` })),
  ];
}
