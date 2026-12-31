import { isPaired, isChip, isThrough } from "./blocks.ts";
import { endsOf, GND, type Doc, type Limits, type Measure, type Pin } from "./parse.ts";
import { logicOf } from "./logic.ts";
import { MODEL, pinId, type Run } from "./sim.ts";

/** A series' value at a time; at a change, the one just after it. */
export function valueAt(run: Run, y: number[], t: number): number {
  let lo = 0, hi = run.t.length - 1;
  if (t >= run.t[hi]!) return y[hi]!;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (run.t[m]! <= t) lo = m; else hi = m; }
  const a = run.t[lo]!, b = run.t[hi]!;
  return b > a ? y[lo]! + ((y[hi]! - y[lo]!) * (t - a)) / (b - a) : y[hi]!;
}
/** The same, but at a change the one just before it: where a wave that is cut off there ends. */
export function valueBefore(run: Run, y: number[], t: number): number {
  const k = run.t.findIndex((s) => s >= t * (1 - 1e-9));
  if (k < 1) return y[k < 0 ? y.length - 1 : 0]!;
  const a = run.t[k - 1]!, b = run.t[k]!;
  return b > a ? y[k - 1]! + ((y[k]! - y[k - 1]!) * Math.min(1, (t - a) / (b - a))) : y[k - 1]!;
}
const cross = (run: Run, y: number[], k: number, level: number) => {
  const a = y[k - 1]!, b = y[k]!, t = run.t[k - 1]!;
  return a === b ? t : t + ((run.t[k]! - t) * (level - a)) / (b - a);
};

/** How an input reads its net, [s, High]: it changes above 70 % and below 30 % of the net's own High, and stays as it was in between. `own`: the two voltages of an input that has its own. */
export function reads(run: Run, net: string, own?: [number, number]): [number, boolean][] {
  if (net === GND) return [[0, false]];
  const y = run.v.get(net)!, vdd = run.highs.get(net)!, [lo, hi] = own ?? [MODEL.low * vdd, MODEL.high * vdd];
  const out: [number, boolean][] = [[0, own ? y[0]! > hi : y[0]! >= vdd / 2]];
  let high = out[0]![1];
  for (let k = 1; k < y.length; k++) {
    if (high ? y[k]! < lo : y[k]! > hi) { high = !high; out.push([cross(run, y, k, high ? hi : lo), high]); }
  }
  return out;
}

/** The number an analog pin reads its net's voltage as: 0 at 0 V, and all it can be at its own supply and over it. */
export function numberOf(run: Run, pin: Pin, t: number): number {
  const steps = 2 ** (pin.bits ?? 1), v = pin.net === GND ? 0 : valueAt(run, run.v.get(pin.net)!, t);
  return Math.max(0, Math.min(steps - 1, Math.floor((v / (pin.volts ?? run.vdd)) * steps + 1e-3)));
}

/** What a pin that measures shows, by the voltage it has: in its steps, and no more than it can. */
export function readingOf(run: Run, { step, most, from }: NonNullable<Pin["reads"]>, volts: number, t: number): string {
  const v = volts - (from === undefined || from === GND ? 0 : valueAt(run, run.v.get(from)!, t)), read = Math.max(from === undefined ? 0 : -most, Math.min(most, Math.round(v / step) * step));
  return from === undefined || step >= 1e-3 ? `${(read || 0).toFixed(3)} V` : `${(read * 1e3 || 0).toFixed(step < 1e-5 ? 3 : 2)} mV`;
}
/** What was asked for, in SI units; null when it never came to be in the time shown. */
export function measure(doc: Doc, run: Run, m: Measure): number | null {
  const net = doc.pins.find((p) => `${p.part}.${p.name}` === m.of)?.net ?? m.of;
  switch (m.what) {
    case "low": return run.v.get(net)!.reduce((a, b) => Math.min(a, b));
    case "high": return run.v.get(net)!.reduce((a, b) => Math.max(a, b));
    case "swing": {
      const y = run.v.get(net)!, { from, to } = m.within ?? { from: 0, to: run.end }, seen = [valueAt(run, y, from), valueBefore(run, y, Math.min(to, run.end)), ...y.filter((_, k) => run.t[k]! > from && run.t[k]! < to * (1 - 1e-9))];
      return seen.reduce((a, b) => Math.max(a, b)) - seen.reduce((a, b) => Math.min(a, b));
    }
    case "current": return run.i.get(m.of)!.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    case "falls": return reads(run, net).filter((e, k) => k && !e[1]).length;
    case "settle": {
      const off = Math.max(...doc.drives.find((d) => d.target === m.from)!.on.map((r) => r[1])), r = reads(run, net), last = r.at(-1)!;
      // with nothing to slow it the first change is at that very time
      return last[0] >= off && last[1] !== r.findLast((e) => e[0] < off)?.[1] ? last[0] - off : null;
    }
    case "rise": {
      const y = run.v.get(net)!, vdd = run.highs.get(net)!, lo = MODEL.low * vdd, hi = MODEL.high * vdd;
      let from: number | null = null;
      for (let k = 1; k < y.length; k++) {
        if (y[k]! <= lo) from = null;
        else if (y[k - 1]! <= lo) from = cross(run, y, k, lo);
        if (from !== null && y[k]! >= hi) return cross(run, y, k, hi) - from;
      }
      return null;
    }
  }
}
/** Something that gets more than it can stand: the most of it there is, and since when it has been too much. */
export type Over = { id: string; unit: keyof Limits; most: number; limit: number; from: number };
/** What is beyond its limits. A voltage counts at once; a current or heat, once it was too much for a two-hundredth of the time in all: a short pulse is stood. */
export function oversOf(doc: Doc, run: Run): Over[] {
  const out: Over[] = [], volts = (net: string, k: number) => (net === GND ? 0 : run.v.get(net)![k]!);
  const look = (id: string, unit: keyof Limits, limit: number | undefined, at: (k: number) => number) => {
    if (limit === undefined) return;
    let most = 0, long = 0, from: number | null = null;
    run.t.forEach((t, k) => {
      const v = Math.abs(at(k));
      most = Math.max(most, v);
      if (v <= limit * 1.0001) return;
      from ??= t;
      long += (run.t[k + 1] ?? t) - t;
    });
    if (from !== null && (unit === "V" || long >= run.end / 200)) out.push({ id, unit, most, limit, from });
  };
  for (const e of doc.elements) {
    // of a regulator, of the transistor of an optocoupler, and of what an SSR switches, from what goes in there to what comes out
    const [a, b] = isThrough(e) ? [e.nets[1], e.nets[0]] : e.kind === "SSR" ? [e.nets[2]!, e.nets[3]!] : isPaired(e) ? [e.nets[0], e.nets[e.kind === "CMC" ? 2 : 1]!] : isChip(e) ? [e.nets[0], GND] : endsOf(e), i = run.i.get(e.form === "spdt" ? `${e.ref}/W` : e.kind === "SSR" ? `${e.ref}/C` : e.ref);
    if (!i || (e.kind === "F" && run.drives.has(e.ref))) continue; // a fuse that blows does what it is there for, and is marked as blown
    look(e.ref, "V", e.max.V, (k) => volts(a, k) - volts(b, k));
    look(e.ref, "A", e.max.A, (k) => i[k]!);
    look(e.ref, "W", e.max.W, (k) => i[k]! * (volts(a, k) - volts(b, k)));
  }
  for (const p of doc.pins) {
    const max = doc.parts.get(p.part)?.max, i = run.i.get(pinId(p));
    look(pinId(p), "V", max?.V, (k) => volts(p.net, k));
    const inside = p.kind === "power" ? logicOf(doc.parts.get(p.part)?.type) : undefined;
    if (!i || inside?.power || inside?.passes) continue; // the supply of all its outputs: how much one of them can stand says nothing about it
    look(pinId(p), "A", max?.A, (k) => i[k]!);
    // out of the pin while it is High, into it while Low
    look(pinId(p), "A", max?.high, (k) => Math.max(0, i[k]!));
    look(pinId(p), "A", max?.low, (k) => Math.min(0, i[k]!));
  }
  return out;
}
export function holds(m: Measure, got: number | null): boolean | null {
  if (!m.limit) return null;
  if (got === null) return false;
  const { kind, value } = m.limit;
  return kind === "is" ? got === value : kind === "max" ? got <= value : got >= value;
}
