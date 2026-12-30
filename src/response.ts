// What becomes of a small wave of each frequency on its way through a circuit: how large it comes out, and how late.
import { textWidth } from "./layout.ts";
import type { Doc } from "./parse.ts";
import { esc } from "./render.ts";
import { showValue, waveAt } from "./value.ts";
import { wordsOf } from "./words.ts";

/** By how much it comes out larger, in dB, and by how many degrees it is ahead, for each net and at each frequency. */
export type Response = { hz: number[]; of: Map<string, { gain: number[]; turn: number[] }> };
/** What stands between two of the unknown voltages, or one and what is fixed, for a wave of 2π times so many a second: the real and the imaginary part of its conductance. */
export type Swinging = { a: number; b: number; y: (w: number) => [number, number] };

/** `rows`: the sums around the voltages the circuit rests at, without what swings. `into`: the current that goes into each net for a wave of 1 V at the source. */
export function respond(rows: Float64Array[], n: number, swinging: Swinging[], into: Float64Array, nets: [string, number][], from: number, to: number): Response {
  const long = Math.log10(to / from), steps = Math.max(80, Math.round(50 * long)), hz = Array.from({ length: steps + 1 }, (_, k) => from * Math.exp(Math.LN10 * long * (k / steps)));
  const of = new Map(nets.map(([net]) => [net, { gain: [] as number[], turn: [] as number[] }]));
  for (const f of hz) {
    const re = rows.map((r, k) => { const row = Float64Array.from(r); row[n] = into[k]!; return row; }), im = rows.map(() => new Float64Array(n + 1));
    for (const { a, b, y } of swinging) {
      const [g, s] = y(2 * Math.PI * f);
      for (const [r, o] of [[a, b], [b, a]] as const) if (r < n) { re[r]![r]! += g; im[r]![r]! += s; if (o < n) { re[r]![o]! -= g; im[r]![o]! -= s; } }
    }
    solve(re, im, n);
    for (const [net, k] of nets) {
      const { gain, turn } = of.get(net)!, x = re[k]![n]!, y = im[k]![n]!, last = turn.at(-1);
      let way = (Math.atan2(y, x) * 180) / Math.PI;
      if (last === undefined) way = way < -179.5 ? way + 360 : way; // upside down is half a turn ahead
      else way += 360 * Math.round((last - way) / 360);
      gain.push(20 * Math.log10(Math.max(1e-12, Math.hypot(x, y)))); turn.push(way);
    }
  }
  return { hz, of };
}
function solve(re: Float64Array[], im: Float64Array[], n: number): void {
  const size = (r: number, c: number) => Math.abs(re[r]![c]!) + Math.abs(im[r]![c]!);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (size(r, c) > size(p, c)) p = r;
    [re[c], re[p]] = [re[p]!, re[c]!]; [im[c], im[p]] = [im[p]!, im[c]!];
    const a = re[c]![c]!, b = im[c]![c]!, d = a * a + b * b || 1e-300;
    for (let k = c; k <= n; k++) { const x = re[c]![k]!, y = im[c]![k]!; re[c]![k] = (x * a + y * b) / d; im[c]![k] = (y * a - x * b) / d; }
    for (let r = 0; r < n; r++) {
      const x = re[r]![c]!, y = im[r]![c]!;
      if (r === c || (!x && !y)) continue;
      for (let k = c; k <= n; k++) { const u = re[c]![k]!, v = im[c]![k]!; re[r]![k]! -= x * u - y * v; im[r]![k]! -= x * v + y * u; }
    }
  }
}

const X0 = 54, clear = (v: number, digits: number) => { const s = v.toFixed(digits); return /^-0(\.0*)?$/.test(s) ? s.slice(1) : s; };
/** At this frequency, between the two that were worked out beside it. */
function at(r: Response, y: number[], f: number): number {
  const k = Math.max(1, r.hz.findIndex((h) => h >= f * (1 - 1e-9))), a = r.hz[k - 1]!, b = r.hz[k]!;
  return y[k - 1]! + ((y[k]! - y[k - 1]!) * Math.log(Math.max(1, f / a))) / Math.log(b / a);
}
/** Where in a width the frequency is. */
export const tuneAt = (x: number, W: number, { hz }: Response): number => hz[0]! * Math.exp(Math.log(hz.at(-1)! / hz[0]!) * Math.max(0, Math.min(1, (x - X0) / (W - 12 - X0))));

/** The frequency the source goes at, with these values. */
export const tunedOf = (doc: Doc, values: ReadonlyMap<string, number> = new Map()): number => { const e = doc.elements.find((e) => e.ref === doc.show.response!.of)!; return waveAt(e, values.get(e.ref) ?? e.value!).hz; };

/** The graph in a width W, with that of `first` behind it, and what there is at the frequency `now`, if any. */
export function toneOf(doc: Doc, r: Response, first: Response, now: number | null, W: number): { inner: string; height: number } {
  const L = wordsOf(doc), X1 = W - 12, from = r.hz[0]!, long = Math.log(r.hz.at(-1)! / from), X = (f: number) => X0 + ((X1 - X0) * Math.log(f / from)) / long, out: string[] = [], dots: string[] = [];
  const mark = now !== null && now >= from * (1 - 1e-9) && now <= r.hz.at(-1)! * (1 + 1e-9) ? now : null, tick = (x: number, y: number, s: string, anchor = "end") => `<text class="tick" x="${x.toFixed(1)}" y="${y}" text-anchor="${anchor}">${esc(s)}</text>`;
  let y = 6;
  const top = y + 16;
  const lane = (title: string, ys: (r: Response) => number[], tall: number, steps: number[], unit: string, bounds: (lo: number, hi: number) => [number, number], say: (v: number) => string) => {
    y += 12; out.push(`<text class="lane t" x="${X0}" y="${y}">${esc(title)}</text>`); y += 12;
    const all = [...ys(r), ...ys(first)], [least, most] = bounds(Math.min(...all), Math.max(...all)), step = steps.find((s) => (most - least) / s <= 5) ?? steps.at(-1)!;
    const lo = Math.floor(least / step + 1e-6) * step, hi = Math.max(lo + step, Math.ceil(most / step - 1e-6) * step), high = y + 6, low = high + tall, Y = (v: number) => low - ((low - high) * (Math.max(lo, v) - lo)) / (hi - lo);
    for (let v = lo; v <= hi + 1e-6; v += step) out.push(`<path class="grid" d="M${X0} ${Y(v).toFixed(1)}H${X1}"/>`, tick(X0 - 6, Math.round(Y(v)) + 4, `${clear(v, 0)}${unit}`));
    const path = (q: Response) => "M" + ys(q).map((v, k) => `${X(q.hz[k]!).toFixed(1)} ${Y(v).toFixed(1)}`).join("L");
    if (first !== r) out.push(`<path class="ghost" d="${path(first)}"/>`);
    out.push(`<path class="trace" d="${path(r)}"/>`);
    if (mark !== null) {
      const v = at(r, ys(r), mark), x = X(mark), s = say(v), w = textWidth(s, "id"), side = x + 12 + w > X1 ? -1 : 1, h = Y(v), below = h - 14 < high;
      dots.push(`<circle class="nowdot" cx="${x.toFixed(1)}" cy="${h.toFixed(1)}" r="4.5"/>`, `<text class="amp said" x="${(x + 9 * side).toFixed(1)}" y="${(h + (below ? 20 : -9)).toFixed(1)}" text-anchor="${side < 0 ? "end" : "start"}">${esc(s)}</text>`);
    }
    y = low + 14;
  };
  const by = doc.show.response!.of;
  for (const [net, { gain, turn }] of r.of) {
    const own = first.of.get(net)!, of = (what: "gain" | "turn") => (q: Response) => (q === first ? own : { gain, turn })[what];
    lane(L("gain", net, by), of("gain"), 120, [1, 2, 5, 10, 20, 40], " dB", (lo, hi) => { const m = Math.max(hi, 0 < lo + 10 ? 0 : hi); return [Math.max(Math.min(lo, m - 6), m - 100), m]; }, (v) => `${showTimes(v)} (${clear(v, 1)} dB)`);
    lane(L("phase", net, by), of("turn"), 80, [15, 30, 45, 90, 180], "°", (lo, hi) => [Math.min(lo, 0), Math.max(hi, 0)], (v) => `${clear(v, 0)}°`);
  }
  const ticks: string[] = [], room = ((X1 - X0) / long) * Math.LN10, put = (f: number) => { const x = X(f), s = showValue(f, "Hz"); ticks.push(`<path class="grid" d="M${x.toFixed(1)} ${top}V${y - 6}"/>`, tick(Math.min(x, W - textWidth(s, "n") / 2), y + 10, s, "middle")); };
  for (let d = Math.floor(Math.log10(from)); d <= Math.log10(r.hz.at(-1)!) + 1e-9; d++) for (const m of room > 260 ? [1, 2, 5] : [1]) { const f = Number(`${m}e${d}`); if (f >= from * 0.9999 && f <= r.hz.at(-1)! * 1.0001) put(f); }
  y += 18;
  ticks.push(`<text class="lane t" x="${(X0 + X1) / 2}" y="${y + 12}" text-anchor="middle">${esc(L("frequency"))}</text>`);
  const x = mark === null ? 0 : X(mark).toFixed(1);
  return { inner: `${ticks.join("")}${out.join("")}${mark === null ? "" : `<path class="now" d="M${x} ${top}V${y - 24}"/>${dots.join("")}`}`, height: y + 18 };
}
/** So many times as large. */
const showTimes = (dB: number): string => { const v = Math.exp((dB / 20) * Math.LN10); return `×${v >= 1000 ? Math.round(v) : Number(v.toPrecision(v < 1e-3 ? 1 : 2))}`; };
