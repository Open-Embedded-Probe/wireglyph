import { GND, type Doc, type Measure } from "./parse.ts";
import { MODEL, type Run } from "./sim.ts";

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

/** How an input reads its net, [s, High]: it changes above 70 % and below 30 % of the net's own High, and stays as it was in between. */
export function reads(run: Run, net: string): [number, boolean][] {
  if (net === GND) return [[0, false]];
  const y = run.v.get(net)!, vdd = run.highs.get(net)!, hi = MODEL.high * vdd, lo = MODEL.low * vdd;
  const out: [number, boolean][] = [[0, y[0]! >= vdd / 2]];
  let high = out[0]![1];
  for (let k = 1; k < y.length; k++) {
    if (high ? y[k]! < lo : y[k]! > hi) { high = !high; out.push([cross(run, y, k, high ? hi : lo), high]); }
  }
  return out;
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
export function holds(m: Measure, got: number | null): boolean | null {
  if (!m.limit) return null;
  if (got === null) return false;
  const { kind, value } = m.limit;
  return kind === "is" ? got === value : kind === "max" ? got <= value : got >= value;
}
