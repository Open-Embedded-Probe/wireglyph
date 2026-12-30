// One voltage or current over another, as an oscilloscope shows them on X and Y: a characteristic, a loop, a figure of Lissajous.
import { textWidth } from "./layout.ts";
import { valueAt } from "./measure.ts";
import { minmax, nice } from "./moving.ts";
import type { Doc } from "./parse.ts";
import { esc } from "./render.ts";
import type { Run } from "./sim.ts";
import { showValue } from "./value.ts";
import { wordsOf } from "./words.ts";

const X0 = 54, TALL = 230, WIDE = 420;
/** The graph in a width W at most, with that of `first` behind it where that is another run, and where it is at the time `now`, if any. */
export function pairOf(doc: Doc, run: Run, first: Run, now: number | null, W: number): { inner: string; height: number } {
  const L = wordsOf(doc), { x, y, from, to } = doc.show.xy!, a = from, b = Math.min(to, run.end), out: string[] = [];
  const volts = (n: string) => run.v.has(n), title = (n: string) => esc(L(volts(n) ? "volts" : "amps", n)), say = (n: string, v: number) => showValue(Number(v.toPrecision(3)), volts(n) ? "V" : "A");
  const of = (r: Run, n: string) => (volts(n) ? r.v.get(n)! : doc.elements.some((e) => e.ref === n && e.p) ? r.i.get(n)!.map((v) => -v) : r.i.get(n)!);
  const cut = (r: Run, n: string) => { const v = of(r, n); return [valueAt(r, v, a), ...v.filter((_, k) => r.t[k]! > a && r.t[k]! < b), valueAt(r, v, b)]; };
  const own = [cut(run, x), cut(run, y)] as const, was = run === first ? own : ([cut(first, x), cut(first, y)] as const);
  /** From one step to another with all in between. */
  const scale = (all: number[], most: number) => { const [lo, hi] = minmax(all) as [number, number], far = Math.max(Math.abs(lo), Math.abs(hi), 1e-12), slack = 0.02 * (hi - lo), step = nice(Math.max(hi - lo, 0.02 * far), most); return { step, lo: Math.floor((lo + slack) / step) * step, hi: Math.ceil((hi - slack) / step) * step }; };
  const right = Math.min(W - 12, X0 + WIDE), top = 32, low = top + TALL, across = scale([...own[0], ...was[0]], Math.floor((right - X0) / 70)), up = scale([...own[1], ...was[1]], 5);
  if (across.hi <= across.lo) across.hi = across.lo + across.step;
  if (up.hi <= up.lo) up.hi = up.lo + up.step;
  const X = (v: number) => X0 + ((right - X0) * (v - across.lo)) / (across.hi - across.lo), Y = (v: number) => low - ((low - top) * (v - up.lo)) / (up.hi - up.lo);
  const tick = (px: number, py: number, s: string, anchor: string) => `<text class="tick" x="${px.toFixed(1)}" y="${py.toFixed(1)}" text-anchor="${anchor}">${esc(s)}</text>`, count = (s: typeof up) => Array.from({ length: Math.round((s.hi - s.lo) / s.step) + 1 }, (_, k) => Number((s.lo + k * s.step).toPrecision(6)));
  out.push(`<text class="lane t" x="${X0}" y="18">${title(y)}</text>`);
  for (const v of count(across)) out.push(`<path class="grid" d="M${X(v).toFixed(1)} ${top}V${low}"/>`, tick(X(v), low + 16, say(x, v), "middle"));
  for (const v of count(up)) out.push(`<path class="grid" d="M${X0} ${Y(v).toFixed(1)}H${right.toFixed(1)}"/>`, tick(X0 - 6, Y(v) + 4, say(y, v), "end"));
  out.push(`<text class="lane t" x="${((X0 + right) / 2).toFixed(1)}" y="${low + 34}" text-anchor="middle">${title(x)}</text>`);
  // what is closer together than can be seen is left out
  const points = ([xs, ys]: readonly [number[], number[]]) => xs.map((v, k): [number, number] => [X(v), Y(ys[k]!)]).reduce<[number, number][]>((all, p, k, whole) => { const l = all.at(-1); if (!l || k === whole.length - 1 || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.6) all.push(p); return all; }, []);
  const path = (p: [number, number][]) => `M${p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("L")}`, line = points(own);
  if (was !== own) out.push(`<path class="ghost" d="${path(points(was))}"/>`);
  out.push(`<path class="trace" d="${path(line)}"/>`);
  // which way round it goes, where it does not come back on itself
  const inside = Math.abs(line.reduce((s, [px, py], k) => { const [qx, qy] = line[(k + 1) % line.length]!; return s + px * qy - qx * py; }, 0)) / 2;
  if (inside > 0.01 * (right - X0) * TALL) {
    const far: number[] = [0];
    for (let k = 1; k < line.length; k++) far.push(far[k - 1]! + Math.hypot(line[k]![0] - line[k - 1]![0], line[k]![1] - line[k - 1]![1]));
    for (const share of [0.12, 0.37, 0.62, 0.87]) {
      const k = Math.max(1, far.findIndex((f) => f >= share * far.at(-1)!)), [p, q] = [line[k - 1]!, line[k]!], turn = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
      out.push(`<path class="dot way" d="M7 0L-5 -5.5V5.5Z" transform="translate(${((p[0] + q[0]) / 2).toFixed(1)} ${((p[1] + q[1]) / 2).toFixed(1)}) rotate(${turn.toFixed(0)})"/>`);
    }
  }
  if (now !== null && now >= a && now <= b) {
    const vx = valueAt(run, of(run, x), now), vy = valueAt(run, of(run, y), now), px = X(vx), py = Y(vy), s = `${x} ${say(x, vx)}, ${y} ${say(y, vy)}`, w = textWidth(s, "id"), side = px + 9 + w > Math.max(right, W - 12) ? -1 : 1;
    out.push(`<circle class="nowdot" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5"/>`, `<text class="amp said" x="${(side < 0 && px - 9 < w ? w + 4 : px + 9 * side).toFixed(1)}" y="${(py - top < 18 ? py + 20 : py - 9).toFixed(1)}" text-anchor="${side < 0 ? "end" : "start"}">${esc(s)}</text>`);
  }
  return { inner: out.join(""), height: low + 42 };
}
