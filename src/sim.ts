import { GND, type Doc, type Element, type Pin } from "./parse.ts";

/** What the parts are taken to be. The page says these to the reader. */
export const MODEL = { pinOhms: 50, switchOhms: 1, volts: 3.3, ledVolts: 2, gain: 100, breaks: 40, low: 0.3, high: 0.7 };
const GMIN = 1e-12; // siemens from every net to ground, so that a net left alone still has an answer
const VT = 0.02585;

export type Run = {
  /** Times; between two of them everything is taken as a straight line. A time stands twice where something switches. */
  t: number[];
  v: Map<string, number[]>;
  /** Through an element from the net named first to the second; out of a pin into its net. Of a transistor Q1, into
   *  the collector, and as Q1/B into the base. */
  i: Map<string, number[]>;
  end: number; vdd: number;
  /** When each driven thing changes, [s, on]. */
  drives: Map<string, [number, boolean][]>;
};

export const vddOf = (doc: Doc): number => [...doc.power.values()][0] ?? doc.pins.find((p) => p.volts !== null)?.volts ?? MODEL.volts;
export const pinId = (p: Pin): string => `${p.part}.${p.name}`;
export const endOf = (doc: Doc): number => doc.time ?? 1.25 * Math.max(0, ...doc.drives.flatMap((d) => d.on.map((r) => r[1])));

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

/** The voltages and currents over time, from a steady start. Backward Euler, each step against two half steps and
 *  extrapolated from the two; a step is as long as the difference of the two allows. */
export function simulate(doc: Doc, values: Map<string, number> = new Map(), out: ReadonlySet<string> = new Set()): Run {
  const vdd = vddOf(doc), end = endOf(doc);
  if (!(end > 0)) throw new Error("nothing moves: there is no @drive");
  const drives = new Map(doc.drives.map((d) => [d.target, changes(d)]));
  const nets = [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)])].filter((n) => n !== GND);
  const known = (net: string, t: number): number | null => net === GND ? 0 : doc.power.get(net) ?? (doc.ports.has(net) && drives.has(net) ? (isOn(drives.get(net), t) ? vdd : 0) : null);
  const free = nets.filter((n) => known(n, 0) === null), fixed = [GND, ...nets.filter((n) => known(n, 0) !== null)];
  let n = free.length;
  const all = [...free, ...fixed], node = (net: string) => all.indexOf(net);

  const isGone = (e: Element) => out.has(e.ref), wound = doc.elements.filter((e) => e.ohms && !isGone(e));
  for (const e of wound) all.splice(n + wound.indexOf(e), 0, `${e.ref}/wire`); // between a coil and the resistance of its wire
  n += wound.length;
  const branches: Branch[] = doc.elements.filter((e) => e.kind !== "Q" && !isGone(e)).map((e) => {
    const b: Branch = { id: e.ref, a: node(e.nets[0]), b: node(e.nets[1]), el: e }, value = values.get(e.ref) ?? e.value;
    if (e.kind === "SW") return { ...b, g: (t) => (isOn(drives.get(e.ref), t) ? 1 / MODEL.switchOhms : 0) };
    if (e.kind === "D") return { ...b, is: 2.52e-9, nvt: 1.752 * VT };
    if (e.kind === "LED") return { ...b, is: 0.01 / Math.exp((value ?? MODEL.ledVolts) / (2 * VT)), nvt: 2 * VT };
    if (!value) throw new Error(`${e.ref} has no value`);
    if (e.ohms) return { ...b, b: node(`${e.ref}/wire`), l: value };
    return e.kind === "R" ? { ...b, g: () => 1 / value } : e.kind === "C" ? { ...b, c: value } : { ...b, l: value };
  });
  for (const e of wound) branches.push({ id: `${e.ref}/wire`, a: node(`${e.ref}/wire`), b: node(e.nets[1]), g: () => 1 / e.ohms! });
  // a transistor: its two junctions, the current from collector to emitter they set, and the voltage it cannot stand
  const IS = 1e-14, transistors = doc.elements.filter((e) => e.kind === "Q" && !isGone(e)).map((e) => {
    const [c, b, emitter] = [node(e.nets[0]), node(e.nets[1]), node(e.nets[2]!)], first = branches.length;
    branches.push({ id: `${e.ref}/be`, a: b, b: emitter, is: IS / (values.get(e.ref) ?? e.value ?? MODEL.gain), nvt: VT }, { id: `${e.ref}/bc`, a: b, b: c, is: IS / 5, nvt: VT }, { id: `${e.ref}/ce`, a: c, b: emitter, is: 0.01 / Math.exp(MODEL.breaks / 0.1), nvt: 0.1 });
    return { ref: e.ref, c, b, e: emitter, first };
  });
  const highs = new Map<string, number>(); // pins that drive High: a resistance to a voltage of their own
  for (const p of doc.pins) {
    if (p.kind === "input") continue;
    const g = 1 / (p.ohms ?? MODEL.pinOhms), c = drives.get(pinId(p));
    if (p.kind === "output") highs.set(pinId(p), p.volts ?? vdd);
    branches.push({ id: pinId(p), a: node(GND), b: node(p.net), g: p.kind === "output" ? () => g : (t) => (isOn(c, t) ? g : 0) });
  }
  const push = (b: Branch, t: number) => (highs.has(b.id) && isOn(drives.get(b.id), t) ? highs.get(b.id)! : 0);

  const A = Array.from({ length: n }, () => new Float64Array(n + 1)), volts = new Float64Array(all.length);
  /** The nets' voltages a time h after `s`; h = Infinity is the steady state. Null when it does not settle. */
  function solve(s: State, h: number, t: number): State | null {
    const x = Float64Array.from(s.x), steady = h === Infinity;
    const at = (k: number) => (k < n ? x[k]! : volts[k]!);
    fixed.forEach((f, k) => { volts[n + k] = known(f, t)!; });
    const junction = branches.map((b) => (b.is === undefined ? 0 : at(b.a) - at(b.b)));
    for (let round = 0; round < 200; round++) {
      for (let k = 0; k < n; k++) { A[k]!.fill(0); A[k]![k] = GMIN; }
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
          A[row]![n]! -= sign * i0;
        }
      }
      if (!eliminate(A, n)) return null;
      for (let k = 0; k < n; k++) x[k] = A[k]![n]!;
      let settled = true;
      branches.forEach((b, k) => {
        if (b.is === undefined) return;
        // a junction's voltage goes up by a little at a time where its current is steep
        const want = at(b.a) - at(b.b), was = junction[k]!, crit = b.nvt! * Math.log(b.nvt! / (Math.SQRT2 * b.is));
        const next = want > crit && Math.abs(want - was) > 2 * b.nvt! ? (was > 0 ? was + Math.sign(want - was) * b.nvt! * Math.log(1 + Math.abs(want - was) / b.nvt!) : crit) : want;
        if (Math.abs(next - was) > 1e-7 || next !== want) settled = false;
        junction[k] = next;
      });
      if (settled) {
        const vc = new Float64Array(branches.length), il = new Float64Array(branches.length);
        branches.forEach((b, k) => { const v = at(b.a) - at(b.b); if (b.c !== undefined) vc[k] = v; if (b.l !== undefined) il[k] = steady ? 1e4 * v : s.il[k]! + (h / b.l) * v; });
        return { x, vc, il };
      }
    }
    return null;
  }

  const run: Run = { t: [], v: new Map([...nets, ...doc.ports].map((net) => [net, []])), i: new Map([...branches.map((b) => b.id), ...doc.elements.flatMap((e) => (e.kind === "Q" ? [e.ref, `${e.ref}/B`] : [e.ref]))].map((id) => [id, []])), end, vdd, drives };
  const keep = (t: number, s: State, was: State | null, h: number, when: number) => {
    const at = (k: number) => (k < n ? s.x[k]! : known(all[k]!, when)!);
    run.t.push(t);
    for (const [net, out] of run.v) out.push(node(net) < 0 ? known(net, when) ?? 0 : at(node(net)));
    branches.forEach((b, k) => {
      const v = at(b.a) - at(b.b);
      run.i.get(b.id)!.push(b.g ? b.g(when) * (v + push(b, when)) : b.c !== undefined ? (was ? (b.c * (s.vc[k]! - was.vc[k]!)) / h : 0) : b.l !== undefined ? s.il[k]! : b.is! * (Math.exp(v / b.nvt!) - 1));
    });
    for (const q of transistors) {
      const now = (id: string) => run.i.get(`${q.ref}/${id}`)!.at(-1)!, flow = IS * (Math.exp((at(q.b) - at(q.e)) / VT) - Math.exp((at(q.b) - at(q.c)) / VT));
      run.i.get(q.ref)!.push(flow - now("bc") + now("ce"));
      run.i.get(`${q.ref}/B`)!.push(now("be") + now("bc"));
    }
    for (const e of doc.elements) if (isGone(e)) { run.i.get(e.ref)!.push(0); if (e.kind === "Q") run.i.get(`${e.ref}/B`)!.push(0); }
  };

  const zero = (): State => ({ x: new Float64Array(n), vc: new Float64Array(branches.length), il: new Float64Array(branches.length) });
  let state = solve(zero(), Infinity, 0);
  if (!state) throw new Error("no steady state was found to begin from");
  keep(0, state, null, 0, 0);
  const stops = [...new Set([...[...drives.values()].flat().map((c) => c[0]).filter((t) => t > 0 && t < end), end])].sort((a, b) => a - b);
  const tolV = 3e-4 * vdd;
  let from = 0, most = 1e-9, steps = 0;
  for (const stop of stops) {
    const mid = (from + stop) / 2; // where the switches are looked at: they stand still from one stop to the next
    let t = from, h = (stop - from) * 1e-6, begun = false;
    while (t < stop) {
      if (++steps > 100_000) throw new Error("this circuit moves too fast for the time shown");
      const last = t + h >= stop * (1 - 1e-12), dt = last ? stop - t : h;
      const one = solve(state, dt, mid), half = one && solve(state, dt / 2, mid), two = half && solve(half, dt / 2, mid);
      let off = Infinity;
      if (one && half && two) {
        off = 0;
        // by what cannot jump: a capacitor's voltage and a coil's current. A net's voltage can, where a transistor gives out
        for (let k = 0; k < branches.length; k++) { most = Math.max(most, Math.abs(two.il[k]!)); off = Math.max(off, Math.abs(one.vc[k]! - two.vc[k]!) / tolV, Math.abs(one.il[k]! - two.il[k]!) / (1e-3 * most)); }
        // and the middle has to lie on the line drawn from end to end: a bend inside a step shows only there
        for (let k = 0; k < branches.length; k++) off = Math.max(off, Math.abs(2 * half.vc[k]! - state.vc[k]! - two.vc[k]!) / (4 * tolV), Math.abs(2 * half.il[k]! - state.il[k]! - two.il[k]!) / (4e-3 * most));
      }
      if (off > 1 && dt > (stop - from) * 1e-12) { h = dt * Math.max(0.1, Number.isFinite(off) ? 0.9 / Math.sqrt(off) : 0.1); continue; }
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

/** Nets that nothing holds while the switches and open drains are off: their voltage is not known then. */
export function floating(doc: Doc): string[] {
  const held = new Set([GND, ...doc.power.keys(), ...doc.pins.filter((p) => p.kind === "output").map((p) => p.net), ...doc.drives.map((d) => d.target)]);
  for (let more = true; more;) {
    more = false;
    for (const e of doc.elements) {
      if (e.kind === "C" || e.kind === "SW" || e.kind === "Q") continue;
      const [a, b] = e.nets;
      if (held.has(a) !== held.has(b)) { held.add(a).add(b); more = true; }
    }
  }
  return [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net)])].filter((n) => !held.has(n));
}
