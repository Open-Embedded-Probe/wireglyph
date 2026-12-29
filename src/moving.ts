// A circuit at a time and the waves over all of it, as SVG: for the page that moves and for a still picture of it.
import { textWidth, type Layout } from "./layout.ts";
import { holds, measure, reads, valueAt } from "./measure.ts";
import { GND, type Doc, type Measure } from "./parse.ts";
import { esc, text, type Moment } from "./render.ts";
import { endOf, isOn, MODEL, pinId, vddOf, type Run } from "./sim.ts";
import { showOf, showValue } from "./value.ts";

const JA = {
  time: "時刻", all: "全体", look: "見る所", symbol: "抵抗の記号", zigzag: "ギザギザ", box: "長方形", reset: "値を戻す", on: "オン", off: "オフ", partly: "半分オン", over: "耐圧超え", fit: (n: string) => `${n} を付ける`, pull: "オン → 引く", free: "オフ → 離す", closed: "閉", open: "開",
  volts: (n: string) => `${n} の電圧`, amps: (n: string) => `${n} の電流`, read: (n: string) => `${n} の読み`, contact: (n: string) => `${n} の接点`, inside: (p: string, n: string) => `${p} の${/^[ -~]/.test(n) ? " " : ""}${n}`, signal: "中の信号", none: "ほぼ 0", never: "この間には起こらない",
  rise: (n: string) => `${n} の立ち上がり（30→70 %）`, low: (n: string) => `${n} のいちばん低い電圧`, high: (n: string) => `${n} のいちばん高い電圧`, falls: (n: string) => `${n} が Low と読まれた回数`, settle: (a: string, b: string) => `${a} を離してから、${b} の読みが落ち着くまで`, current: (n: string) => `${n} の電流の最大`, times: "回",
  ok: { max: (v: string) => `○ ${v} 以内`, min: (v: string) => `○ ${v} 以上`, is: (v: string) => `○ ${v}` }, bad: { max: (v: string) => `× ${v} を超える`, min: (v: string) => `× ${v} に届かない`, is: (v: string) => `× ${v}ではない` },
  ghost: "細い破線は、はじめの値での波形です。", band: "灰色の帯（電源の 30〜70 %）は、High とも Low とも決まらない範囲です。入力の読みは、この中では前のまま変わりません。", assume: "仮定: ", ohms: (n: string, v: string) => `${n} の出力は ${v}`, sw: "閉じたスイッチは 1 Ω", input: "入力に流れる電流は 0", led: "LED は 10 mA で決まった電圧になる", q: `トランジスターは hFE の倍率で電流を流し、${MODEL.breaks} V を超えると耐えられない`, bounce: "接点のはね返り方は 1 つの例", join: "。", stop: "。", failed: "計算できません: ", when: (t: string) => `回路図は、波形の縦の線（${t}）の時の様子です。`,
};
const EN: typeof JA = {
  time: "Time", all: "All", look: "View", symbol: "Resistors", zigzag: "Zigzag", box: "Box", reset: "Reset values", on: "on", off: "off", partly: "partly on", over: "gives way", fit: (n: string) => `${n} fitted`, pull: "on: pulls", free: "off: lets go", closed: "closed", open: "open",
  volts: (n: string) => `${n}, voltage`, amps: (n: string) => `${n}, current`, read: (n: string) => `${n} reads`, contact: (n: string) => `${n}, contact`, inside: (p: string, n: string) => `${p}, ${n}`, signal: "signal inside", none: "about 0", never: "not in this time",
  rise: (n: string) => `${n}, rise time (30→70 %)`, low: (n: string) => `${n}, lowest voltage`, high: (n: string) => `${n}, highest voltage`, falls: (n: string) => `Times ${n} was read going Low`, settle: (a: string, b: string) => `From letting go of ${a} until ${b} reads steady`, current: (n: string) => `${n}, highest current`, times: "",
  ok: { max: (v: string) => `○ within ${v}`, min: (v: string) => `○ at least ${v}`, is: (v: string) => `○ ${v}` }, bad: { max: (v: string) => `× over ${v}`, min: (v: string) => `× under ${v}`, is: (v: string) => `× not ${v}` },
  ghost: "The thin dashed line is the wave at the first values.", band: "In the grey band (30 to 70 % of the supply) a level is neither High nor Low; an input keeps its reading there.", assume: "Assumed: ", ohms: (n: string, v: string) => `${n} drives with ${v}`, sw: "a closed switch is 1 Ω", input: "inputs draw no current", led: "an LED has its set voltage at 10 mA", q: `the transistor carries hFE times its base current and gives way over ${MODEL.breaks} V`, bounce: "the bouncing is one example", join: "; ", stop: ".", failed: "Cannot be worked out: ", when: (t: string) => `The circuit is shown as it is at the upright line in the waves (${t}).`,
};
export type Words = typeof JA;
export const wordsOf = (doc: Doc): Words => (doc.style.lang === "ja" ? JA : EN);

const minmax = (v: number[]): [number, number] => { let a = Infinity, b = -Infinity; for (const x of v) { if (x < a) a = x; if (x > b) b = x; } return [a, b]; };
export type Unit = { by: number; name: string };
export const timeUnitOf = (end: number): Unit => (end < 2e-6 ? { by: 1e9, name: "ns" } : end < 2e-3 ? { by: 1e6, name: "µs" } : end < 2 ? { by: 1e3, name: "ms" } : { by: 1, name: "s" });
export const timeText = (doc: Doc, t: number): string => { const u = timeUnitOf(endOf(doc)); return `${(t * u.by).toFixed(2)} ${u.name}`; };
/** The part of the time that is looked at. */
export type Window = { a: number; b: number };
export const windowOf = (doc: Doc, name?: string): Window => { const z = doc.show.zooms.find((z) => z.name === name), end = endOf(doc); return z ? { a: z.from, b: Math.min(z.to, end) } : { a: 0, b: end }; };
/** The time a page opens at: the one asked for, or one where something is going on. */
export function startOf(doc: Doc): number {
  if (doc.show.at) return doc.show.at.t;
  const lead = doc.drives[0]!, open = doc.pins.find((p) => pinId(p) === lead.target)?.kind === "open-drain";
  return open ? lead.on[0]![1] + endOf(doc) * 0.015 : (lead.on[0]![0] + lead.on[0]![1]) / 2;
}

const head = (x: number, y: number, dx: number, dy: number) => { const p = (a: number, b: number) => `${x + dx * a - dy * b} ${y + dy * a + dx * b}`; return `<path class="head" d="M${p(-4, -7)}L${p(-4, 7)}L${p(7, 0)}Z"/>`; };
const flow = (d: string) => `<path class="flow" d="${d}"/>`;

/** The circuit at the time t. */
export function momentOf(doc: Doc, l: Layout, run: Run, t: number, values: ReadonlyMap<string, number> = new Map(), gone: ReadonlySet<string> = new Set()): Moment {
  const L = wordsOf(doc), ons = new Set<string>(), offs = new Set<string>();
  // a current is drawn from 2 % of the most there is: of its own, or of the others where it comes in spikes
  const peaks = new Map<string, number>();
  for (const e of doc.elements) if (e.kind !== "C" && e.kind !== "SW") for (const id of e.kind === "Q" ? [e.ref, `${e.ref}/B`] : [e.ref]) peaks.set(id, Math.max(...minmax(run.i.get(id)!).map(Math.abs)));
  // a pin's goes by that of the parts it is wired to
  for (const p of doc.pins) {
    const near = doc.elements.flatMap((e) => (e.nets.includes(p.net) ? [peaks.get(e.kind === "Q" && e.nets[1] === p.net ? `${e.ref}/B` : e.ref) ?? 0] : []));
    if (near.some((v) => v > 0)) peaks.set(pinId(p), Math.max(...near));
  }
  const most = Math.max(0, ...peaks.values()), quiet = (id: string) => Math.max((peaks.get(id) ?? most) * 0.02, most * 1e-4, 1e-9);
  const unit = most >= 1e-4 ? { by: 1e3, name: "mA" } : { by: 1e6, name: "µA" };
  const amps = (id: string) => valueAt(run, run.i.get(id)!, t), flows = (i: number, id: string) => Math.abs(i) > quiet(id);
  const paths: string[] = [], live: string[] = [], along = new Map<string, [number, number][]>(), faint = new Map<string, number>();
  const into = (net: string, x: number, i: number, id: string) => {
    if (!l.rails.has(net)) return;
    along.set(net, [...(along.get(net) ?? []), [x, i]]);
    faint.set(net, Math.min(faint.get(net) ?? Infinity, quiet(id)));
  };
  for (const p of l.elements) {
    if (p.el.kind === "Q") {
      const c = amps(p.el.ref), b = amps(p.el.ref + "/B"), at = (net: string) => valueAt(run, run.v.get(net)!, t), on = flows(c, p.el.ref);
      into(p.el.nets[0], p.x, -c, p.el.ref); into(p.el.nets[1], p.x - 30, -b, p.el.ref + "/B");
      if (flows(b, p.el.ref + "/B")) paths.push(flow(`M${p.x - 30} ${p.y}H${p.x - 12}`));
      if (on) paths.push(flow(`M${p.x} ${p.span[0]}V${p.y - 18}L${p.x - 12} ${p.y - 7}V${p.y + 7}L${p.x} ${p.y + 18}V${p.span[1]}`), head(p.x, p.arrow, 0, Math.sign(c)));
      live.push(text({ ...p.state!, text: !on ? L.off : !flows(b, p.el.ref + "/B") ? L.over : at(p.el.nets[0]) < 0.5 ? L.on : L.partly }));
      if (!on) offs.add(p.el.ref);
      continue;
    }
    const i = amps(p.el.ref), down = p.flip ? -i : i; // from its upper or left end to the other
    into(p.el.nets[0], p.x + (p.vertical ? 0 : p.flip ? 30 : -30), -i, p.el.ref); into(p.el.nets[1], p.x + (p.vertical ? 0 : p.flip ? -30 : 30), i, p.el.ref);
    if (flows(i, p.el.ref)) {
      if (!p.vertical) paths.push(flow(`M${p.x - 30} ${p.y}H${p.x + 30}`), head(p.x + (down > 0 ? 40 : -40), p.y, Math.sign(down), 0));
      else paths.push(flow(`M${p.x} ${p.span[0]}V${p.span[1]}`), head(p.x, p.arrow, 0, Math.sign(down)));
    }
    if (p.amp && !gone.has(p.el.ref)) live.push(text({ ...p.amp, text: flows(i, p.el.ref) ? `${(Math.abs(i) * unit.by).toFixed(Math.abs(i) * unit.by < 10 ? 2 : 1)} ${unit.name}` : `${L.none} ${unit.name}` }));
    if (p.state) {
      const on = isOn(run.drives.get(p.el.ref), t);
      live.push(text({ ...p.state, text: on ? L.closed : L.open }));
      if (on) ons.add(p.el.ref);
    }
  }
  for (const [b, at] of l.boxes.flatMap((box) => box.pins.map((p) => [{ ...box, ...p }, p.y] as const))) {
    const x = (k: number) => b.edge + b.dir * k, id = pinId(b.pin);
    if (b.pin.kind === "input") { live.push(text({ ...b.states[0]!, text: reads(run, b.pin.net).findLast((e) => e[0] <= t)![1] ? "High" : "Low" })); continue; }
    const i = amps(id), on = isOn(run.drives.get(id), t);
    into(b.pin.net, b.edge, i, id);
    (on ? ons : offs).add(id);
    live.push(text({ ...b.states[0]!, text: on ? "High" : "Low" }), ...(b.states[1] ? [text({ ...b.states[1], text: on ? L.on : L.off })] : []));
    if (!flows(i, id)) continue;
    if (b.pin.kind === "output") paths.push(flow(`M${x(0)} ${at}H${x(58)}`), head(x(30), at, -b.dir * Math.sign(i), 0));
    else paths.push(flow(`M${x(0)} ${at}H${x(50)}V${at + 26}H${x(69)}V${at + 58}H${x(50)}V${at + 90}`), head(x(50), at + 76, 0, -Math.sign(i)));
  }
  for (const [net, all] of along) {
    const port = l.ports.find((p) => p.net === net);
    if (port && run.drives.has(net)) all.push([port.x, -all.reduce((s, p) => s + p[1], 0)]);
    all.sort((a, b) => a[0] - b[0]);
    let sum = 0;
    all.forEach(([x, i], k) => { sum += i; const to = all[k + 1]?.[0]; if (to !== undefined && to > x && Math.abs(sum) > faint.get(net)!) paths.push(flow(`M${x} ${l.rails.get(net)}H${to}`)); });
  }
  const shown = new Map(doc.elements.filter((e) => values.has(e.ref)).map((e) => [e.ref, showOf(e.kind, values.get(e.ref)!, e.ohms)]));
  // the arrows over all the lines: a line that is not to be seen through would cover them
  const [lines, heads] = [false, true].map((h) => paths.filter((p) => p.startsWith('<path class="head"') === h)) as [string[], string[]];
  return { flows: [...lines, ...heads], live, on: ons, off: offs, gone, values: shown };
}

const X0 = 54; // where the time begins; the names of the levels stand before it
export const timeAt = (x: number, width: number, { a, b }: Window): number => a + (b - a) * Math.max(0, Math.min(1, (x - X0) / (width - 12 - X0)));
const tidy = (v: number) => String(Number(v.toPrecision(6)));
const nice = (span: number, most: number) => { const raw = span / most, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.9999)!; };

/** Where to say a wave's value: beside its point, where the wave itself is covered least. */
export function placeFor(points: [number, number][], x: number, y: number, width: number, room: { left: number; right: number; top: number; low: number }): { side: 1 | -1; base: number } {
  const below = y < (room.top + room.low) / 2, bases = below ? [y + 20, y - 10] : [y - 10, y + 20];
  const places = bases.flatMap((base) => ([1, -1] as const).map((side) => ({ side, base, from: side > 0 ? x + 9 : x - 9 - width, to: side > 0 ? x + 9 + width : x - 9 })))
    .filter((p) => p.from >= room.left && p.to <= room.right + 8 && p.base - 12 >= room.top - 4 && p.base <= room.low + 2);
  const covered = (p: (typeof places)[number]) => {
    let sum = 0;
    for (let k = 1; k < points.length; k++) {
      const [x1, y1] = points[k - 1]!, [x2, y2] = points[k]!;
      if (x2 < p.from || x1 > p.to) continue;
      const at = (q: number) => (x2 === x1 ? y2 : y1 + ((y2 - y1) * (q - x1)) / (x2 - x1)), l = Math.max(x1, p.from), r = Math.min(x2, p.to);
      const [ya, yb] = x2 === x1 ? [y1, y2] : [at(l), at(r)], over = Math.min(Math.max(ya, yb), p.base + 4) - Math.max(Math.min(ya, yb), p.base - 13);
      if (over >= 0) sum += over + r - l;
    }
    return sum;
  };
  const best = places.map((p) => ({ p, c: covered(p) })).reduce<{ p: (typeof places)[number]; c: number } | null>((m, q) => (m && m.c <= q.c ? m : q), null)?.p;
  return best ? { side: best.side, base: best.base } : { side: x > room.right - 80 ? -1 : 1, base: bases[0]! };
}

/** The waves in a width W, with those of `first` behind them where that is another run. */
export function wavesOf(doc: Doc, run: Run, first: Run, t: number, { a, b }: Window, W: number): { inner: string; height: number } {
  const L = wordsOf(doc), same = run === first, timeUnit = timeUnitOf(endOf(doc));
  const names = doc.show.waves.length ? doc.show.waves.map((w) => w.name) : [...new Set(doc.elements.flatMap((e) => e.nets).filter((n) => n !== GND && !doc.power.has(n) && !n.startsWith("_")))];
  const X1 = W - 12, X = (s: number) => X0 + ((X1 - X0) * (s - a)) / (b - a), out: string[] = [], dots: string[] = [];
  const nowX = Number(X(t).toFixed(2)), tall = names.length < 2 ? 160 : names.length < 3 ? 120 : 90;
  let y = 6;
  const tick = (x: number, ty: number, s: string, anchor = "end") => `<text class="tick" x="${x}" y="${ty}" text-anchor="${anchor}">${esc(s)}</text>`;
  const title = (s: string, colour: string) => { y += 12; out.push(`<text class="lane ${colour}" x="${X0}" y="${y}">${esc(s)}</text>`); y += 12; };
  const digital = (name: string, ev: [number, boolean][], hi: string, lo: string, words?: [string, string]) => {
    title(name, "g");
    const h = y + 2, w = y + 30, seen: [number, boolean][] = [[a, isOn(ev, a)], ...ev.filter((e) => e[0] > a && e[0] < b)];
    out.push(tick(X0 - 6, h + 4, hi), tick(X0 - 6, w + 4, lo), `<path class="dig" d="M${X0} ${seen[0]![1] ? h : w}${seen.slice(1).map((e) => `H${X(e[0]).toFixed(2)}V${e[1] ? h : w}`).join("")}H${X1}"/>`);
    if (words) seen.forEach((e, k) => { const p = X(e[0]), q = X(seen[k + 1]?.[0] ?? b), s = words[e[1] ? 0 : 1]; if (q - p > s.length * (L === JA ? 12 : 7) + 8) out.push(tick((p + q) / 2, (h + w) / 2 + 4, s, "middle")); });
    dots.push(`<circle class="nowdot" cx="${nowX}" cy="${isOn(ev, t) ? h : w}" r="4.5"/>`);
    y = w + 14;
  };
  for (const d of doc.drives) {
    const pin = doc.pins.find((p) => pinId(p) === d.target), ev = run.drives.get(d.target)!;
    if (pin) digital(L.inside(pin.part, pin.note || (pin.kind === "output" ? pin.name : L.signal)), ev, "High", "Low", pin.kind === "open-drain" ? [L.pull, L.free] : undefined);
    else if (doc.ports.has(d.target)) digital(d.target, ev, "High", "Low");
    else digital(L.contact(d.target), ev, L.closed, L.open);
  }
  for (const name of names) {
    const volts = run.v.has(name), ys = (r: Run) => (volts ? r.v : r.i).get(name)!, wanted = [...ys(run), ...(same ? [] : ys(first))];
    let lo = Math.min(0, ...minmax(wanted)), hi = Math.max(volts ? run.vdd : 1e-9, ...minmax(wanted));
    if (lo > -0.02 * (volts ? run.vdd : hi)) lo = 0;
    if (volts && hi < 1.02 * run.vdd) hi = run.vdd;
    title(volts ? L.volts(name) : L.amps(name), "t");
    const top = y + 6, low = top + tall - 20, Y = (v: number) => low - ((low - top) * (v - lo)) / (hi - lo), at = valueAt(run, ys(run), t);
    const mark = (v: number, s: string) => out.push(`<path class="grid" d="M${X0} ${Y(v)}H${X1}"/>`, tick(X0 - 6, Y(v) + 4, s));
    if (volts && doc.pins.some((p) => p.kind === "input" && p.net === name)) {
      out.push(`<rect class="band" x="${X0}" y="${Y(MODEL.high * run.vdd)}" width="${X1 - X0}" height="${Y(MODEL.low * run.vdd) - Y(MODEL.high * run.vdd)}"/>`);
      if (hi - lo < 1.5 * run.vdd) { mark(MODEL.low * run.vdd, "30 %"); mark(MODEL.high * run.vdd, "70 %"); }
    }
    mark(0, volts ? "0 V" : "0"); mark(hi, volts ? showValue(Number(hi.toPrecision(3)), "V") : showValue(Number(hi.toPrecision(2)), "A"));
    if (lo < 0) mark(lo, showValue(Number(lo.toPrecision(3)), volts ? "V" : "A"));
    const points = (r: Run): [number, number][] => { const v = ys(r), p: [number, number][] = [[X0, Y(valueAt(r, v, a))]]; r.t.forEach((s, k) => { if (s > a && s < b) p.push([X(s), Y(v[k]!)]); }); return [...p, [X1, Y(valueAt(r, v, b))]]; };
    const trace = (r: Run) => "M" + points(r).map(([x, y], k, all) => `${k && k < all.length - 1 ? x.toFixed(2) : x} ${y.toFixed(2)}`).join("L");
    if (!same) out.push(`<path class="ghost" d="${trace(first)}"/>`);
    out.push(`<path class="trace" d="${trace(run)}"/>`);
    const said = volts ? `${at.toFixed(2)} V` : showValue(Number(at.toPrecision(3)), "A");
    const { side, base } = placeFor(points(run), nowX, Y(at), textWidth(said, "id"), { left: X0, right: X1, top, low });
    dots.push(`<circle class="nowdot" cx="${nowX}" cy="${Y(at)}" r="4.5"/>`, `<text class="amp said" x="${nowX + 9 * side}" y="${base}" text-anchor="${side < 0 ? "end" : "start"}">${said}</text>`);
    y = low + 14;
  }
  for (const p of doc.pins) if (p.kind === "input") digital(L.read(pinId(p)), reads(run, p.net), "High", "Low");
  const step = nice((b - a) * timeUnit.by, Math.floor((X1 - X0) / 80)) / timeUnit.by, ticks: string[] = [];
  for (let k = Math.ceil(a / step - 1e-6); k * step <= b * 1.000001; k++) { const x = X(k * step), last = (k + 1) * step > b * 1.000001; ticks.push(`<path class="grid" d="M${x} 22V${y - 6}"/>`, tick(last ? Math.min(x + 14, W) : x, y + 10, tidy(k * step * timeUnit.by) + (last ? " " + timeUnit.name : ""), last && x > X1 - 30 ? "end" : "middle")); }
  return { inner: `${ticks.join("")}${out.join("")}<path class="now" d="M${nowX} 22V${y - 6}"/>${dots.join("")}`, height: y + 16 };
}

/** What was measured: what it is, how much, and whether it holds. */
export function resultsOf(doc: Doc, run: Run): [string, string, string][] {
  const L = wordsOf(doc);
  const quantity = (m: Measure, v: number) => m.what === "falls" ? `${v}${L === JA ? " " : ""}${L.times}` : showValue(Number(v.toPrecision(3)), { rise: "s", settle: "s", low: "V", high: "V", current: "A" }[m.what]);
  return doc.show.measures.map((q) => {
    const got = measure(doc, run, q), ok = holds(q, got);
    return [q.caption || (q.what === "settle" ? L.settle(q.from!, q.of) : L[q.what](q.of)), got === null ? L.never : quantity(q, got), ok === null ? "" : (ok ? L.ok : L.bad)[q.limit!.kind](quantity(q, q.limit!.value))];
  });
}

/** What the parts were taken to be, in a sentence. */
export function assumedOf(doc: Doc): string {
  const L = wordsOf(doc);
  const taken = [...doc.pins.filter((p) => p.kind !== "input").map((p) => L.ohms(pinId(p), showValue(p.ohms ?? MODEL.pinOhms, "Ω") + (p.kind === "output" ? `, High ${showValue(p.volts ?? vddOf(doc), "V")}` : ""))), ...(doc.elements.some((e) => e.kind === "SW") ? [L.sw] : []), ...(doc.pins.some((p) => p.kind === "input") ? [L.input] : []), ...(doc.elements.some((e) => e.kind === "LED") ? [L.led] : []), ...(doc.elements.some((e) => e.kind === "Q") ? [L.q] : []), ...(doc.drives.some((d) => d.bounce) ? [L.bounce] : [])];
  return taken.length ? L.assume + taken.join(L.join) + L.stop : "";
}
