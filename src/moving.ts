// A circuit at a time and the waves over all of it, as SVG: for the page that moves and for a still picture of it.
import { isPaired, isChip, isThrough, isWide } from "./blocks.ts";
import { textWidth, DOT, SCREEN, type Layout } from "./layout.ts";
import { SHY, askedFor, feedOf, isSink, logicOf, meterOf, RESETS, DOTS, saidOf, switched, switcherOf, timerOf, type Timer } from "./logic.ts";
import { holds, measure, oversOf, type Over, reads, readingOf, valueAt, valueBefore, numberOf } from "./measure.ts";
import { GND, isBox, isFilament, isSwung, isTransistor, resistorOf, slidOf, type Doc, type Element, type Measure } from "./parse.ts";
import { esc, text, throughOf, type Moment } from "./render.ts";
import { breaksAt, endOf, isOn, isSteady, MODEL, opensAt, pinId, vddOf, type Run, isBehind, zeroOf } from "./sim.ts";
import { bytesOf, tellsBytes } from "./decode.ts";
import { aboutPart, isEven, LIT, LUX, power, scaleOf, IDEALS, regulatorOf, SENSORS, showOf, showTurn, showValue } from "./value.ts";
import { wordsOf } from "./words.ts";

export const minmax = (v: number[]): [number, number] => { let a = Infinity, b = -Infinity; for (const x of v) { if (x < a) a = x; if (x > b) b = x; } return [a, b]; };
export type Unit = { by: number; name: string };
export const timeUnitOf = (end: number): Unit => (end < 2e-6 ? { by: 1e9, name: "ns" } : end < 2e-3 ? { by: 1e6, name: "µs" } : end < 2 ? { by: 1e3, name: "ms" } : { by: 1, name: "s" });
/** With so many digits after the point; two that differ only by how they were worked out come to the same. */
const fixed = (v: number, digits: number): string => Number(v.toPrecision(6)).toFixed(digits);
const largest = new WeakMap<number[], number>();
const largestOf = (v: number[]): number => { let most = largest.get(v); if (most === undefined) { const [a, b] = minmax(v); largest.set(v, (most = Math.max(-a, b))); } return most; };
/** A voltage as it is told beside a net and a wave; what is rounded to nothing has no sign. With all the values there are: one that never gets to 0.1 V is told in mV, while one that only comes down there stays as it was. */
const voltText = (v: number, all?: number[]): string => { const most = all ? largestOf(all) : 1, small = most > 1e-3 && most < 0.0995, x = small ? v * 1e3 : v; return `${fixed(Math.abs(x) < 0.005 ? 0 : x, 2)} ${small ? "mV" : "V"}`; };
export const timeText = (doc: Doc, t: number): string => { const u = timeUnitOf(endOf(doc)); return `${(t * u.by).toFixed(2)} ${u.name}`; };
/** The part of the time that is looked at. */
export type Window = { a: number; b: number };
export const windowOf = (doc: Doc, zoom?: number): Window => { const z = doc.show.zooms[zoom ?? -1], end = endOf(doc); return z ? { a: z.from, b: Math.min(z.to, end) } : { a: 0, b: end }; };
/** The time a page opens at: the one asked for, or one where something is going on. */
export function startOf(doc: Doc): number {
  if (isSteady(doc)) return 0.5;
  if (doc.show.at) return doc.show.at.t;
  const lead = doc.drives[0];
  const wave = doc.elements.find((e) => e.wave)?.wave, hz = wave?.hz;
  if (!lead && hz) { const t = (Math.floor((endOf(doc) * hz) / 2) + (wave?.duty ?? 0.5) / 2) / hz; if (t < endOf(doc)) return t; } // where it is highest
  if (!lead) return endOf(doc) / 2; // it moves by itself, or by an output that lets go
  const open = doc.pins.find((p) => pinId(p) === lead.target)?.kind === "open-drain";
  return open ? lead.on[0]![1] + endOf(doc) * 0.015 : (lead.on[0]![0] + lead.on[0]![1]) / 2;
}

const head = (x: number, y: number, dx: number, dy: number) => { const p = (a: number, b: number) => `${x + dx * a - dy * b} ${y + dy * a + dx * b}`; return `<path class="head" d="M${p(-4, -7)}L${p(-4, 7)}L${p(7, 0)}Z"/>`; };
const flow = (d: string) => `<path class="flow" d="${d}"/>`;

const exceeded = new WeakMap<Run, Over[]>();
const overs = (doc: Doc, run: Run): Over[] => exceeded.get(run) ?? (exceeded.set(run, oversOf(doc, run)), exceeded.get(run)!);
/** What is beyond its limits, in sentences. */
export const alertsOf = (doc: Doc, run: Run): string[] => overs(doc, run).map((o) => wordsOf(doc)("beyond", o.id, showValue(Number(o.most.toPrecision(3)), o.unit), showValue(o.limit, o.unit)));
/** A burst behind what has had more than it can stand, no wider than what is written beside it leaves room for. */
const burst = (x: number, y: number, w = 20, h = 23) => `<path class="burst" d="M${Array.from({ length: 24 }, (_, k) => { const r = k % 2 ? 0.68 : 1, a = (k * Math.PI) / 12; return `${(x + w * r * Math.sin(a)).toFixed(1)} ${(y - h * r * Math.cos(a)).toFixed(1)}`; }).join("L")}Z"/>`;

const levels = new WeakMap<Run, Map<string, number>>();
/** The most a current comes to, but for spikes: what it is over for a hundredth of the time. */
function usual(run: Run, id: string): number {
  const known = levels.get(run) ?? new Map<string, number>();
  levels.set(run, known);
  if (!known.has(id)) {
    const y = run.i.get(id)!, parts = run.t.slice(1).map((t, k) => ({ for: t - run.t[k]!, i: Math.max(Math.abs(y[k]!), Math.abs(y[k + 1]!)) })).sort((a, b) => b.i - a.i);
    let left = run.end / 100;
    known.set(id, (parts.find((p) => (left -= p.for) < 0) ?? parts.at(-1)!).i);
  }
  return known.get(id)!;
}

/** The pins whose reading is shown: those asked for by their names; where there are none, the inputs, but for those held at a supply or ground, and what else is measured. */
export const readersOf = (doc: Doc): Doc["pins"] => {
  const named = doc.pins.filter((p) => p.kind !== "output" && doc.show.waves.some((w) => w.name === pinId(p)));
  if (named.length) return named;
  const asked = new Set([...doc.show.waves.map((w) => w.name), ...doc.show.measures.filter((m) => m.what !== "current").map((m) => m.of)]);
  return doc.pins.filter((p) => (p.kind === "input" && !logicOf(doc.parts.get(p.part)?.type) && p.net !== GND && !doc.power.has(p.net) && !isSwung(doc, p.net)) || ((p.kind === "input" || p.kind === "open-drain") && asked.has(pinId(p))));
};

/** What flows in each piece of the lines of a net that has no ring in it, by what comes into it at its ends. */
function spread(wires: Layout["wires"], ends: { x: number; y: number; i: number }[]): { x1: number; y1: number; x2: number; y2: number; i: number; of: string | undefined }[] {
  const points = wires.flatMap((w) => [[w.x1, w.y1], [w.x2, w.y2]] as [number, number][]), key = (x: number, y: number) => `${x} ${y}`;
  const links = new Map<string, { x: number; y: number; to: { x: number; y: number }; of: string | undefined }[]>();
  for (const w of wires) {
    const on = points.filter(([x, y]) => x >= Math.min(w.x1, w.x2) && x <= Math.max(w.x1, w.x2) && y >= Math.min(w.y1, w.y2) && y <= Math.max(w.y1, w.y2)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    on.slice(1).forEach(([x, y], k) => {
      const [u, v] = on[k]!;
      if (u === x && v === y) return;
      for (const [a, b] of [[{ x: u, y: v }, { x, y }], [{ x, y }, { x: u, y: v }]] as const) links.set(key(a.x, a.y), [...(links.get(key(a.x, a.y)) ?? []), { ...a, to: b, of: w.ref }]);
    });
  }
  const out: ReturnType<typeof spread> = [], seen = new Set<string>();
  const from = (x: number, y: number): number => { // all that comes in from there on
    seen.add(key(x, y));
    let sum = ends.reduce((s, e) => s + (e.x === x && e.y === y ? e.i : 0), 0);
    for (const s of links.get(key(x, y)) ?? []) if (!seen.has(key(s.to.x, s.to.y))) {
      const i = from(s.to.x, s.to.y);
      out.push({ x1: s.to.x, y1: s.to.y, x2: x, y2: y, i, of: s.of });
      sum += i;
    }
    return sum;
  };
  if (points[0]) from(...points[0]);
  return out;
}

/** A regulator of which it is known what it takes for itself. */
const isNamed = (e: Element): boolean => e.kind === "REG" && !!regulatorOf(e.chip!.form);
/** Which current goes in at an end of a chip, and which way: that which is told of an output comes out of it. Null where next to none does. */
const currentAt = (e: Element, k: number): { id: string; way: 1 | -1 } | null =>
  e.kind === "CMC" ? { id: k % 2 ? `${e.ref}/C` : e.ref, way: k < 2 ? 1 : -1 } : k === 3 && !isPaired(e) ? { id: `${e.ref}/C`, way: -1 } : isPaired(e) ? { id: k < 2 ? e.ref : `${e.ref}/C`, way: k % 2 ? -1 : 1 } : k === 0 ? { id: e.ref, way: -1 } : isNamed(e) ? { id: `${e.ref}/${k === 1 ? "I" : "G"}`, way: k === 1 ? 1 : -1 } : isThrough(e) && k === 1 ? { id: e.ref, way: 1 } : null;

/** The circuit at the time t. */
export function momentOf(doc: Doc, l: Layout, run: Run, t: number, values: ReadonlyMap<string, number> = new Map(), gone: ReadonlySet<string> = new Set()): Moment {
  const L = wordsOf(doc), ons = new Set<string>(), offs = new Set<string>(), loose = new Set<string>();
  // a current is drawn from 2 % of the most there is: of its own, or of the others where it comes in spikes
  const peaks = new Map<string, number>();
  for (const e of doc.elements) if (e.kind !== "C" && e.kind !== "SW") for (const id of isTransistor(e) ? [e.ref, `${e.ref}/B`] : e.kind === "VR" ? [e.ref, `${e.ref}/W`] : isPaired(e) || isWide(e) ? [e.ref, `${e.ref}/C`] : isNamed(e) ? [e.ref, `${e.ref}/G`, `${e.ref}/I`] : [e.ref]) peaks.set(id, usual(run, id));
  // a pin's goes by that of the parts it is wired to
  for (const p of doc.pins) {
    const near = doc.elements.flatMap((e) => (isChip(e) ? e.nets.flatMap((n, k) => { const at = n === p.net && currentAt(e, k); return at ? [peaks.get(at.id) ?? 0] : []; }) : e.nets.includes(p.net) ? [peaks.get(e.nets[2] && e.nets[1] === p.net ? `${e.ref}/${e.kind === "VR" ? "W" : "B"}` : e.ref) ?? 0] : []));
    if (near.some((v) => v > 0)) peaks.set(pinId(p), Math.max(...near));
  }
  for (const p of doc.pins) if (p.kind === "input" && run.i.has(pinId(p))) for (const q of doc.pins) if (q.net === p.net) peaks.set(pinId(q), Math.max(usual(run, pinId(p)), peaks.get(pinId(q)) ?? 0));
  const most = Math.max(0, ...peaks.values()), quiet = (id: string) => Math.max((peaks.get(id) ?? most) * 0.02, most * 1e-4, 5e-9);
  const unit = most >= 1e-4 ? { by: 1e3, name: "mA" } : { by: 1e6, name: "µA" };
  const ampText = (i: number, flows: boolean) => i > 100 ? "> 100 A" : i >= 9.995 ? `${fixed(i, 1)} A` : i >= 0.99995 ? `${fixed(i, 2)} A` : flows && unit.by === 1e3 && i < 9.95e-6 ? `${fixed(i * 1e6, 1)} µA` : `${flows ? fixed(i * unit.by, i * unit.by < 10 ? 2 : 1) : L("none")} ${unit.name}`;
  const amps = (id: string) => valueAt(run, run.i.get(id)!, t), flows = (i: number, id: string) => Math.abs(i) > quiet(id);
  const broken = new Set(overs(doc, run).filter((o) => o.from <= t).map((o) => o.id)), marks: string[] = [];
  const valueAtNet = (net: string) => (net === GND ? 0 : valueAt(run, run.v.get(net)!, t));
  const real = (net: string) => l.aka.get(net) ?? net;
  const paths: string[] = [], live: string[] = [], along = new Map<string, [number, number][]>(), faint = new Map<string, number>();
  // what is on the line of a branch comes down to it, or goes up from it, where that leaves the line of its net
  const branches = new Map(l.offs.map((o) => [o, [] as [number, number][]]));
  // on a line that was led round afterwards, what comes in at each end of something goes the way the line does
  const led = new Map(l.joined.map((net) => [net, { ends: [] as { x: number; y: number; i: number }[], least: Infinity }]));
  const into = (net: string, x: number, i: number, id: string, y?: number) => {
    const by = led.get(net);
    if (by) {
      const ref = id.split("/")[0]!, away = (t: Layout["terminals"][number]) => Math.abs(t.x - x) + (y === undefined ? 0 : Math.abs(t.y - y));
      const at = l.terminals.filter((t) => t.net === net && t.ref === ref).sort((a, b) => away(a) - away(b))[0];
      if (at) { by.ends.push({ x: at.x, y: at.y, i }); by.least = Math.min(by.least, quiet(id)); }
      return;
    }
    if (!l.rails.has(net) || l.webs.includes(net)) return;
    const off = l.offs.find((o) => o.net === net && o.to === y);
    if (off) branches.get(off)!.push([x, i]); else along.set(net, [...(along.get(net) ?? []), [x, i]]);
    faint.set(net, Math.min(faint.get(net) ?? Infinity, quiet(id)));
  };
  for (const p of l.elements) {
    if (isChip(p.el)) {
      const { ends, sides } = p.el.block!, turn = p.mirror ? -1 : 1, x = (k: number) => p.x + turn * k, box = isPaired(p.el);
      if (broken.has(p.el.ref)) marks.push(burst(p.x, p.y + (isWide(p.el) ? 20 : 0), 42, isWide(p.el) ? 52 : 40));
      const at = (k: number) => { const c = currentAt(p.el, k), i = c ? c.way * amps(c.id) : 0; return { i, id: c?.id ?? p.el.ref, on: c !== null && flows(i, c.id) }; }; // what goes in there
      ends.forEach((k, side) => {
        const { i, id, on } = at(k), dir = side ? 1 : -1;
        into(p.el.nets[side]!, x(30 * dir), -i, id, p.y);
        if (!on) return;
        if (!box) paths.push(flow(`M${x(isThrough(p.el) ? 0 : (isWide(p.el) ? 27 : 20) * dir)} ${p.y}H${x(30 * dir)}`));
        if (side || box) paths.push(head(x(40 * dir), p.y, -Math.sign(i) * dir * turn, 0));
      });
      if (p.el.kind === "CMC") { for (const k of [0, 1]) if (at(k).on) paths.push(flow(`M${x(-30)} ${p.y + (k === ends[0] ? 0 : 40)}H${x(30)}`)); }
      else if (box) for (const [k, d] of [[0, `M${x(-30)} ${p.y}H${x(p.el.kind === "T" ? -14 : -10)}V${p.y + 40}H${x(-30)}`], [2, p.el.kind === "SSR" ? `M${x(30)} ${p.y}H${x(p.el.ohms ? 16 : 14)}${p.el.ohms ? `V${p.y + 8}H${x(11)}V${p.y + 14}H${x(16)}V${p.y + 26}H${x(11)}V${p.y + 32}H${x(16)}` : ""}V${p.y + 40}H${x(30)}` : p.el.kind === "T" ? `M${x(30)} ${p.y}H${x(14)}V${p.y + 40}H${x(30)}` : `M${x(30)} ${p.y}H${x(16)}V${p.y + 8}L${x(8)} ${p.y + 16}V${p.y + 24}L${x(16)} ${p.y + 32}V${p.y + 40}H${x(30)}`]] as const) if (at(k).on) paths.push(flow(d));
      for (const { k, at: corners } of p.leads ?? []) {
        const { i, id, on } = at(k), side = sides.find((s) => s.k === k)!, end = corners.at(-1)!;
        if (side.as === "join" || side.as === "loop") into(p.el.nets[side.as === "loop" ? 1 : 0], end[0], -i, id, p.y);
        else if (led.has(side.net)) into(side.net, end[0], -i, id, end[1]);
        if (on && side.as !== "back") paths.push(flow("M" + corners.map((c) => c.join(" ")).join("L")));
      }
      continue;
    }
    if (broken.has(p.el.ref)) marks.push(p.vertical ? burst(p.x, p.y, isBox(p.el) ? 29 : 17, 33) : burst(p.x, p.y, 36, isBox(p.el) ? 22 : 19));
    if (isTransistor(p.el)) {
      const c = amps(p.el.ref), b = amps(p.el.ref + "/B"), at = (net: string) => valueAtNet(real(net));
      const y = (k: number) => p.y + (p.flip ? -k : k), x = (k: number) => p.x + (p.mirror ? k : -k), [from, , to] = p.el.nets as [string, string, string];
      // a MOSFET's channel goes by the end that is nearer to being on; against its arrow a current also gets through the diode in it
      const way = p.el.p ? -1 : 1, over = Math.max(way * (at(p.el.nets[1]) - at(from)), way * (at(p.el.nets[1]) - at(to)));
      const plain = p.el.kind === "TH" || p.el.kind === "REF"; // its current goes straight down
      const driven = plain ? flows(c, p.el.ref) : p.el.kind === "Q" ? flows(b, p.el.ref + "/B") : over > opensAt(p.el, values.get(p.el.ref) ?? p.el.value) - 0.1;
      const across = Math.abs(at(from) - at(to)), igbt = p.el.form === "igbt", little = igbt ? (p.el.volts ?? MODEL.igbt.left) + 1 : 0.5, on = flows(c, p.el.ref) || (driven && across < little);
      const diode = p.el.kind === "M" && !igbt && !driven && c * way < 0, breaks = !driven && across > breaksAt(p.el) - 2;
      live.push(text({ ...p.state!, text: !on ? L("off") : p.el.kind === "TH" ? L("on") : diode ? L("diode") : breaks ? L("over") : across < little ? L("on") : L("partly") }));
      if (!on || diode) offs.add(p.el.ref);
      if (!p.vertical) {
        const side = p.flip ? 1 : -1; // of its drain
        into(from, p.x + side * 30, -c, p.el.ref, p.y); into(to, p.x - side * 30, c, p.el.ref, p.y);
        if (flows(c, p.el.ref)) paths.push(flow(`M${p.x - 30} ${p.y}H${p.x - (diode ? 20 : 11)}V${p.y + (diode ? 17 : -10)}H${p.x + (diode ? 20 : 11)}V${p.y}H${p.x + 30}`), head(p.x - side * Math.sign(c) * 40, p.y, -side * Math.sign(c), 0));
        continue;
      }
      into(p.el.nets[0], p.x, -c, p.el.ref); into(p.el.nets[1], x(30), -b, p.el.ref + "/B", p.y); into(p.el.nets[2]!, p.x, c + b, p.el.ref);
      if (flows(b, p.el.ref + "/B")) paths.push(flow(p.el.kind === "TH" ? `M${x(30)} ${p.y}H${x(p.el.form === "triac" ? 23 : 21)}L${x(p.el.form === "triac" ? 12 : 10)} ${y(9)}` : `M${x(30)} ${p.y}H${x(p.el.inner ? 7 : 12)}`));
      if (flows(c, p.el.ref)) paths.push(flow(plain ? `M${p.x} ${p.span[0]}V${p.span[1]}` : p.el.inner ? `M${p.x} ${p.span[0]}V${y(-14)}L${x(7)} ${y(-5)}V${y(5)}L${p.x} ${y(14)}V${p.span[1]}` : p.el.kind === "Q" || igbt ? `M${p.x} ${p.span[0]}V${y(-18)}L${x(12)} ${y(-7)}V${y(7)}L${p.x} ${y(18)}V${p.span[1]}` : `M${p.x} ${p.span[0]}V${y(-11)}H${x(10)}V${y(11)}H${p.x}V${p.span[1]}`), head(p.x, p.arrow, 0, Math.sign(c) * (p.flip ? -1 : 1)));
      continue;
    }
    if (p.el.form === "spdt") {
      const [w, turn] = [`${p.el.ref}/W`, p.flip ? -1 : 1], i = amps(p.el.ref), out = amps(w), on = isOn(run.drives.get(p.el.ref), t), near = run.drives.get(`${p.el.ref}/near`);
      into(p.el.nets[0], p.x, -i, p.el.ref); into(p.el.nets[1], p.x + 30, out, w, p.y); into(p.el.nets[2]!, p.x, i - out, p.el.ref);
      if (on) ons.add(p.el.ref); else if (near && !isOn(near, t)) offs.add(`${p.el.ref}/near`);
      const up = on === !!p.flip ? 1 : -1; // where the moving contact lies
      if (flows(out, w)) paths.push(flow(`M${p.x} ${up > 0 ? p.span[0] : p.span[1]}V${p.y - up * 12}L${p.x + 22} ${p.y}H${p.x + 30}`), head(p.x, up < 0 ? p.arrow : 2 * p.y - p.arrow, 0, up * Math.sign(out)));
      if (p.amp && !gone.has(p.el.ref)) live.push(text({ ...p.amp, text: ampText(Math.abs(out), flows(out, w)) }));
      continue;
    }
    if (p.el.kind === "VR") { // what comes in at one end goes out at the other, but for what leaves by the wiper
      const [w, turn] = [`${p.el.ref}/W`, p.flip ? -1 : 1], i = amps(p.el.ref) * turn, out = amps(w), [top, low] = p.flip ? [i + out, i] : [i, i - out];
      into(p.el.nets[1], p.x + 30, out, w);
      for (const [k, i] of [[0, -amps(p.el.ref)], [2, amps(p.el.ref) - out]] as const) if (led.has(p.el.nets[k]!)) into(p.el.nets[k]!, p.x, i, p.el.ref, p.y + ((k === 0) === !p.flip ? -30 : 30));
      if (flows(top, p.el.ref)) paths.push(flow(`M${p.x} ${p.span[0]}V${p.y}`));
      if (flows(low, p.el.ref)) paths.push(flow(`M${p.x} ${p.y}V${p.span[1]}`), head(p.x, p.arrow, 0, Math.sign(low)));
      if (flows(out, w)) paths.push(flow(`M${p.x} ${p.y}H${p.x + 30}`));
      if (p.amp && !gone.has(p.el.ref)) live.push(text({ ...p.amp, text: ampText(Math.abs(i), flows(i, p.el.ref)) }));
      continue;
    }
    const i = amps(p.el.ref), down = p.flip ? -i : i; // from its upper or left end to the other
    const [x1, x2] = p.vertical ? [p.x, p.x] : p.round ? [p.round.x1, p.round.x2] : [p.x - 30, p.x + 30];
    const line = p.vertical ? undefined : p.round?.y ?? p.y;
    into(p.el.nets[0], p.flip ? x2 : x1, -i, p.el.ref, line); into(p.el.nets[1], p.flip ? x1 : x2, p.el.kind === "TL" && run.i.has(`${p.el.ref}/C`) ? -amps(`${p.el.ref}/C`) : i, p.el.ref, line);
    if (p.el.kind === "TL" && !p.round && run.i.has(`${p.el.ref}/C`)) { // what goes in at one end is not what comes out at the other
      const far = -amps(`${p.el.ref}/C`) * (p.flip ? -1 : 1), [first, last] = p.flip ? [far, down] : [down, far];
      for (const [part, much] of [[0, first], [1, last]] as const) if (flows(much, p.el.ref)) paths.push(flow(p.vertical ? `M${p.x} ${p.span[part]}V${p.y}` : `M${part ? x2 : x1} ${p.y}H${p.x}`), p.vertical ? head(p.x, part ? p.y + 26 : p.y - 26, 0, Math.sign(much)) : head(p.x + (part ? 40 : -40), p.y, Math.sign(much), 0));
    } else if (flows(i, p.el.ref)) {
      // the letter in a motor stays clear
      const H = (x: number) => (p.el.kind === "MOT" ? `H${p.x - 13}M${p.x + 13} ${p.y}H${x}` : `H${x}`), V = (y: number) => (p.el.kind === "MOT" ? `V${p.y - 13}M${p.x} ${p.y + 13}V${y}` : `V${y}`);
      if (!p.vertical) paths.push(flow(p.round?.y1 !== undefined ? (l.webs.includes(p.el.nets[p.flip ? 1 : 0]) ? `M${x1} ${p.y}${H(x2)}V${p.round.y}` : `M${x1} ${p.round.y}V${p.y}${H(x2)}`) : p.round ? `M${x1} ${p.round.y}V${p.y}${H(x2)}V${p.round.y}` : `M${x1} ${p.y}${H(x2)}`), head(p.x + (down > 0 ? 40 : -40), p.y, Math.sign(down), 0));
      else paths.push(flow(`M${p.x} ${p.span[0]}${V(p.span[1])}`), head(p.x, p.arrow, 0, Math.sign(down)));
    }
    if (p.amp && !gone.has(p.el.ref) && p.el.kind !== "X" && !doc.pins.some((q) => q.sets && p.el.nets.includes(q.net))) live.push(text({ ...p.amp, ...(Math.abs(i) > (p.el.max.A ?? Infinity) && { cls: "amp bad" as "amp" }), text: ampText(Math.abs(i), flows(i, p.el.ref)) }));
    if (p.el.kind === "MOT") { // how fast it turns, by the voltage it makes: all of what it gets with nothing to move
      if (p.state && !gone.has(p.el.ref)) live.push(text({ ...p.state, text: L("turns", Math.round((100 * valueAt(run, run.i.get(`${p.el.ref}/made`)!, t)) / p.el.volts!)) }));
    } else if (p.el.kind === "F") { // melted
      if (isOn(run.drives.get(p.el.ref), t)) live.push(text({ cls: "state", x: p.x, y: p.y + 5, text: "×", anchor: "middle" }));
    } else if (p.state) {
      const on = isOn(run.drives.get(p.el.ref), t);
      live.push(text({ ...p.state, text: on ? L("closed") : L("open") }));
      if (on) ons.add(p.el.ref);
    }
  }
  const told = new Set(doc.pins.filter((p) => p.sets).map((p) => p.net)); // what is on such a line is not worked out
  for (const t of l.netLabels) if (t.of !== undefined && !told.has(real(t.of)) && !isSwung(doc, real(t.of))) live.push(text({ ...t, text: voltText(valueAtNet(t.of), run.v.get(real(t.of))) }));
  const colourOf = (part: string) => run.colours.get(part)?.findLast((c) => c[0] <= t)?.[1] ?? 0;
  for (const b of l.boxes) for (const { pin, y } of b.pins) if (pin.name === "DIN" && logicOf(doc.parts.get(b.part)?.type)?.lamp) { // as it looks: what is sent goes by the light, not by how bright it seems
    const v = colourOf(b.part), rgb = [16, 8, 0].map((k) => Math.round(255 * power(((v >> k) & 255) / 255, 1 / 2.2)));
    live.push(`<circle class="lamp" cx="${b.edge + b.dir * (b.width - 22)}" cy="${y}" r="12" style="fill:rgb(${rgb.join(" ")})"/>`);
  }
  /** What the charger gives by now, or the number a voltage is made of. */
  const ofCharger = (p: Doc["pins"][number]): string | null => { const code = run.codes.get(pinId(p))?.findLast((c) => c[0] <= t)?.[1]; if (code !== undefined) return code === -Infinity ? L("off") : String(code).replace("-", "−"); const asks = logicOf(doc.parts.get(p.part)?.type)?.asks; if (!asks || p.name !== asks.to) return null; const r = resistorOf(doc, p.part); return showValue(isOn(run.drives.get(`${p.part}.OSC`), t) ? askedFor(asks, !r || gone.has(r.ref) ? null : values.get(r.ref) ?? r.value!) : asks.first, "V"); };
  const ofMux = (p: Doc["pins"][number]): boolean => !!logicOf(doc.parts.get(p.part)?.type)?.mux;
  /** Whether a switch that lets a voltage through only so far is off by that: where both of its ends are over it. */
  const held = (p: Doc["pins"][number]): boolean => {
    const mux = logicOf(doc.parts.get(p.part)?.type)?.mux, own = (n: string) => doc.pins.find((q) => q.part === p.part && q.name === n), group = mux?.most ? mux.groups.find((g) => g.common === p.name || g.ways.includes(p.name)) : undefined;
    return !!group && [group.common, ...group.ways].every((n) => { const q = own(n); return !q || valueAtNet(real(q.net)) > doc.power.get(own(mux!.most!)!.net)! - SHY - 0.03; });
  };
  for (const { part, screen } of l.boxes) if (screen) {
    const lines = run.screens.get(part)?.findLast((c) => c[0] <= t)?.[1] ?? [];
    if (screen.dots) { const d = dotsPath(lines, screen.x + SCREEN.margin, screen.y + SCREEN.margin); if (d) live.push(`<path class="si" d="${d}"/>`); }
    else lines.forEach((line, k) => [...line].forEach((c, j) => { if (c !== " ") live.push(text({ cls: "letter", x: screen.x + SCREEN.margin + (j + 0.5) * SCREEN.wide, y: screen.y + SCREEN.margin + (k + 0.76) * SCREEN.high, text: c, anchor: "middle" })); }));
  }
  /** What a 555 makes of the voltage at this pin of it. */
  const ofTimer = (p: Doc["pins"][number]): string | null => {
    const type = doc.parts.get(p.part)?.type, how = switcherOf(type), pair = logicOf(type)?.pair;
    const turns = logicOf(type)?.servo;
    if (turns?.pin === p.name) return `${Math.round(turnedTo(run.codes.get(pinId(p)) ?? [], t, turns.speed))}°`;
    if (logicOf(type)?.lamp && p.name === "DIN") return `#${colourOf(p.part).toString(16).toUpperCase().padStart(6, "0")}`;
    if (pair && (p.name === pair.plus || p.name === pair.minus)) { // what counts is the voltage between the two
      const at = (n: string) => valueAtNet(real(doc.pins.find((q) => q.part === p.part && q.name === n)!.net));
      return p.name === pair.plus ? `${pair.plus} − ${pair.minus} ${voltText(at(pair.plus) - at(pair.minus))}` : "";
    }
    const group = logicOf(type)?.mux?.groups.find((g) => g.common === p.name);
    if (group) return group.ways.find((n) => isOn(run.drives.get(`${p.part}.${n}`), t)) ?? L("loose"); // which of them it is joined to
    if (how) { const said = saidOf(type, p.name, false); return said && said[valueAtNet(real(p.net)) > (p.name === "FB" ? how.ref : valueAtNet(real(doc.pins.find((q) => q.part === p.part && q.name === "VCC")!.net)) - how.sense) ? 1 : 0]; }
    if (!timerOf(type)) return null;
    const v = valueAtNet(real(p.net)), cont = doc.pins.find((q) => q.part === p.part && q.name === "CONT"), said = saidOf(type, p.name, !!cont), top = cont ? valueAtNet(real(cont.net)) : (2 / 3) * (p.volts ?? vddOf(doc));
    return said ? said[v > (p.name === "TRIG" ? top / 2 : top) ? 1 : 0] : v > RESETS ? "High" : "Low";
  };
  for (const [b, at] of l.boxes.flatMap((box) => box.pins.map((p) => [{ ...box, ...p, box }, p.y] as const))) {
    const x = (k: number) => b.edge + b.dir * k, id = pinId(b.pin);
    if (broken.has(id)) marks.push(b.pin.kind === "power" ? burst(b.edge, at) : b.pin.kind === "open-drain" ? burst(x(62), at + 42) : burst(x(71 + b.inset), at));
    if (b.pin.kind === "power" && run.i.has(id)) { const i = amps(id); into(b.pin.net, b.via?.x ?? b.edge, i, id, b.via?.y ?? at);
      const out = l.wires.find((w) => w.net === b.pin.net && w.x1 === b.edge && w.y1 === at && w.y2 === at), up = out && l.wires.find((w) => w.net === out.net && w.x1 === out.x2 && w.x2 === out.x2 && w.y1 === at); // from a supply beside it
      if (up && !l.rails.has(b.pin.net) && flows(i, id)) paths.push(flow(`M${b.edge} ${at}H${up.x1}V${up.y2}`), head((b.edge + up.x1) / 2, at, -b.dir * Math.sign(i), 0));
    }
    const asks = b.pin.sets && logicOf(doc.parts.get(b.pin.part)?.type)?.asks;
    if (asks) { const r = resistorOf(doc, b.pin.part); live.push(text({ ...b.states[0]!, text: showValue(askedFor(asks, !r || gone.has(r.ref) ? null : values.get(r.ref) ?? r.value!), "V") })); continue; }
    if (b.pin.sets) { live.push(text({ ...b.states[0]!, text: showValue(Number(amps(`${id}/set`).toPrecision(3)), "A") })); continue; }
    if (b.pin.kind === "power" || isSwung(doc, real(b.pin.net))) continue;
    if (b.pin.kind === "analog") { live.push(text({ ...b.states[0]!, text: b.pin.reads ? readingOf(run, b.pin.reads, valueAtNet(real(b.pin.net)), t) : String(numberOf(run, { ...b.pin, net: real(b.pin.net) }, t)) })); continue; }
    const tap = b.pin.tap === "w" ? logicOf(doc.parts.get(b.pin.part)?.type)!.tap! : undefined;
    if (tap) live.push(text({ ...b.states[0]!, text: `${run.codes.get(id)!.findLast((c) => c[0] <= t)?.[1] ?? 0} / ${tap.steps}` }));
    const still = b.pin.through || logicOf(doc.parts.get(b.pin.part)?.type)?.amp?.out === b.pin.name; // nothing to say but its voltage and its current
    if (b.pin.kind === "input") { if (run.i.has(id)) { const i = amps(id); into(b.pin.net, b.via?.x ?? b.edge, i, id, b.via?.y ?? at); const mate = b.pin.through ? throughOf(b.box, b.pin) : null; if (flows(i, id)) paths.push(flow(`M${x(0)} ${at}H${x(mate?.x ?? 58 + b.inset)}${mate ? `V${mate.y}${mate.x > 58 + b.inset ? `H${x(58 + b.inset)}` : ""}` : ""}`), head(x(30), at, -b.dir * Math.sign(i), 0)); } if (!still) live.push(text({ ...b.states[0]!, text: b.pin.gated ? L((isOn(run.drives.get(id), t) && !held(b.pin) ? ons : offs).add(id) === ons ? "on" : "off") : ofTimer(b.pin) ?? (reads(run, real(b.pin.net), tripsOf(doc, b.pin)).findLast((e) => e[0] <= t)![1] ? "High" : "Low") })); continue; }
    const i = amps(id), on = isOn(run.drives.get(id), t) && !held(b.pin), free = isOn(run.frees.get(id), t);
    if (free) loose.add(id);
    into(b.pin.net, b.via?.x ?? b.edge, i, id, b.via?.y ?? at);
    (on ? ons : offs).add(id);
    if (!still) live.push(text({ ...b.states[0]!, text: b.pin.gated ? L(on ? "on" : "off") : b.pin.kind === "output" && ofMux(b.pin) ? ofTimer(b.pin)! : ofCharger(b.pin) ?? (free ? L("loose") : on ? "High" : "Low") }), ...(b.states[1] ? [text({ ...b.states[1], text: on ? L("on") : L("off") })] : []));
    if (!flows(i, id)) continue;
    if (b.via) paths.push(flow(`M${b.edge} ${at}H${b.via.x}V${b.via.y}`));
    if (b.pin.kind === "output") paths.push(flow(`M${x(0)} ${at}H${x(58 + b.inset)}`), head(x(30), at, -b.dir * Math.sign(i), 0));
    else if (!on && logicOf(doc.parts.get(b.pin.part)?.type)?.pump) paths.push(flow(`M${x(0)} ${at}H${x(50)}`)); // it goes on to the other switch, at VOUT
    else paths.push(flow(`M${x(0)} ${at}H${x(50)}V${at + 26}${b.pin.npn ? `L${x(66)} ${at + 36}V${at + 48}L${x(50)} ${at + 58}` : `H${x(69)}V${at + 58}H${x(50)}`}V${at + 90}`), head(x(50), at + 76, 0, -Math.sign(i)));
  }
  const lineOf = (net: string, all: [number, number][], y: number) => {
    all.sort((a, b) => a[0] - b[0]);
    let sum = 0;
    all.forEach(([x, i], k) => { sum += i; const to = all[k + 1]?.[0]; if (to !== undefined && to > x && Math.abs(sum) > faint.get(net)!) paths.push(flow(`M${x} ${y}H${to}`)); });
  };
  for (const [o, own] of branches) {
    const all = own.reduce((s, p) => s + p[1], 0);
    if (!own.length) continue;
    along.set(o.net, [...(along.get(o.net) ?? []), [o.x, all]]);
    if (Math.abs(all) > faint.get(o.net)!) paths.push(flow(`M${o.x} ${o.y}V${o.to}`));
    lineOf(o.net, [[o.x, -all], ...own], o.to);
  }
  for (const net of l.webs) if (!led.has(net)) {
    const near = doc.elements.flatMap((e) => (e.nets.includes(net) ? [quiet(e.ref)] : []));
    const ends = l.terminals.flatMap((t) => { // what comes into the net, and where
      if (t.net !== net) return [];
      const e = doc.elements.find((e) => e.ref === t.ref), pin = e ? undefined : doc.pins.find((p) => pinId(p) === t.ref), chip = e && isChip(e) ? currentAt(e, t.k!) : undefined;
      if (chip !== undefined) return chip ? [{ x: t.x, y: t.y, i: -chip.way * amps(chip.id) }] : [];
      return e ? [{ x: t.x, y: t.y, i: (e.nets[0] === net ? -1 : 1) * amps(e.ref) }] : pin?.kind === "output" || pin?.kind === "open-drain" ? [{ x: t.x, y: t.y, i: amps(t.ref) }] : [];
    });
    for (const s of spread(l.wires.filter((w) => w.net === net), ends)) if (!s.of && Math.abs(s.i) > Math.min(...near)) paths.push(flow(`M${s.x1} ${s.y1}${s.y1 === s.y2 ? `H${s.x2}` : `V${s.y2}`}`));
  }
  for (const [net, { ends, least }] of led) {
    const port = l.ports.find((p) => p.net === net);
    if (port && run.drives.has(net)) ends.push({ x: port.x, y: port.y, i: -ends.reduce((s, e) => s + e.i, 0) });
    for (const s of spread(l.wires.filter((w) => w.net === net), ends)) if (Math.abs(s.i) > least) paths.push(flow(`M${s.x1} ${s.y1}${s.y1 === s.y2 ? `H${s.x2}` : `V${s.y2}`}`));
  }
  for (const [net, all] of along) {
    const port = l.ports.find((p) => p.net === net);
    // what goes off by the name of the line
    const named = [...l.aka.values()].includes(net), word = named ? l.netLabels.find((t) => t.text === net && t.of === undefined && Math.abs(t.y - l.rails.get(net)!) < 20) : undefined, from = l.supplies.find((s) => s.of === net), off = from?.x ?? (port && (run.drives.has(net) || l.aka.has(net) || named) ? port.x : word?.x);
    if (from && Math.abs(all.reduce((s, p) => s + p[1], 0)) > faint.get(net)!) paths.push(flow(`M${from.x} ${l.rails.get(net)!}V${from.y}`));
    if (off !== undefined) all.push([off, -all.reduce((s, p) => s + p[1], 0)]);
    lineOf(net, all, l.rails.get(net)!);
  }
  const shown = new Map([...doc.elements.filter((e) => values.has(e.ref)).map((e) => [e.ref, showOf(e, values.get(e.ref)!)] as const), ...[...doc.parts].flatMap(([name, p]) => (p.warm !== undefined && values.has(name) ? [[name, aboutPart(p, values.get(name)!)] as const] : []))]);
  // the arrows over all the lines: a line that is not to be seen through would cover them
  const [lines, heads] = [false, true].map((h) => paths.filter((p) => p.startsWith('<path class="head"') === h)) as [string[], string[]];
  return { flows: [...marks, ...lines, ...heads], live, on: ons, off: offs, gone, loose, values: shown };
}

/** Where a servo is, that was told to turn to one place after the other, so fast. */
const turnedTo = (told: [number, number][], t: number, speed: number): number => told.reduce((at, [from, to], k) => { const most = speed * (Math.min(t, told[k + 1]?.[0] ?? Infinity) - from); return most <= 0 ? at : at + Math.max(-most, Math.min(most, to - at)); }, 0);
/** Under the first an input of an IC is Low and over the second it is High, where those are its own. */
function tripsOf(doc: Doc, p: Doc["pins"][number]): [number, number] | undefined {
  const logic = logicOf(doc.parts.get(p.part)?.type), volts = p.volts ?? vddOf(doc);
  return !logic?.inputs.includes(p.name) ? undefined : logic.trips?.[p.name] ?? logic.levels ?? (logic.reach && [logic.reach[0] * volts, logic.reach[1] * volts]);
}

const X0 = 54; // where the time begins; the names of the levels stand before it
export const timeAt = (x: number, width: number, { a, b }: Window): number => a + (b - a) * Math.max(0, Math.min(1, (x - X0) / (width - 12 - X0)));
const tidy = (v: number) => String(Number(v.toPrecision(6)));
export const nice = (span: number, most: number) => { const raw = span / most, p = power(10, Math.floor(Math.log10(raw))); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.9999)!; };

/** The dots of a display that are lit, those beside each other in one piece. */
export function dotsPath(lines: string[], x: number, y: number): string {
  const out: string[] = [];
  lines.forEach((line, page) => {
    for (let k = 0; k < 8; k++) for (let j = 0, from = -1; j <= line.length; j++) {
      const lit = j < line.length && !!(((line.charCodeAt(j) - DOTS) >> k) & 1);
      if (lit && from < 0) from = j; else if (!lit && from >= 0) { out.push(`M${x + from * DOT} ${y + (8 * page + k) * DOT}h${(j - from) * DOT}v${DOT}h${(from - j) * DOT}z`); from = -1; }
    }
  });
  return out.join("");
}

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

/** What is driven, from the top of the circuit down, as it is drawn there. */
const drivenOf = (doc: Doc, l: Layout) => {
  const y = (name: string) => l.boxes.flatMap((b) => b.pins).find((p) => pinId(p.pin) === name)?.y ?? l.elements.find((e) => e.el.ref === name)?.y ?? l.rails.get(name) ?? 0;
  return [...doc.drives, ...doc.frees.filter((f) => !doc.drives.some((d) => d.target === f.target)), ...doc.elements.flatMap((e) => (e.by ? [{ target: e.ref }] : []))].sort((a, b) => y(a.target) - y(b.target));
};
/** What the waves go along where that is not time but a value: where to say what of it, and what it is. */
export type Axis = { ticks: [number, string][]; name: string };
/** Along a slider's values, for what `sweep` works out. */
export function axisOf(doc: Doc, k: number, W: number): Axis {
  const { refs, from, to } = doc.show.sliders[k]!, e = slidOf(doc, refs[0]!), all: [number, string][] = [], scale = scaleOf(e, from, to), name = `${refs.join(", ")}${e.note ? ` ${e.note}` : ""}`;
  if (isEven(e)) {
    const step = nice(to - from, Math.floor((W - 12 - X0) / 60));
    for (let v = Math.ceil(from / step - 1e-6) * step; v <= to + step * 1e-6; v += step) all.push([scale.of(v), showTurn(e, Number(v.toPrecision(6)))]);
    return { ticks: all, name };
  }
  const room = (W - 12 - X0) / Math.log10(to / from); // for each ten times
  for (let d = Math.floor(Math.log10(from)); d <= Math.log10(to); d++) for (const m of room > 260 ? [1, 2, 5] : room > 75 ? [1] : d % 2 ? [] : [1]) {
    const v = Number(`${m}e${d}`);
    if (v >= from * 0.9999 && v <= to * 1.0001) all.push([scale.of(v), showTurn(e, v)]);
  }
  if (all.length < 2) all.splice(0, Infinity, [0, showTurn(e, from)], [scale.long, showTurn(e, to)]);
  return { ticks: all, name };
}

/** How the lines in one frame are told apart, by more than their colours. */
const KINDS = ["", " two", " three", " four"];
/** The waves in a width W, with those of `first` behind them where that is another run, and what there is at the time `when`, if any. */
export function wavesOf(doc: Doc, l: Layout, run: Run, first: Run, when: number | null, { a, b }: Window, W: number, tabs = false, axis?: Axis): { inner: string; height: number } {
  const L = wordsOf(doc), same = run === first, timeUnit = timeUnitOf(endOf(doc)), t = when ?? a;
  const asked = doc.show.waves.map((w) => w.name).filter((n) => !doc.pins.some((p) => pinId(p) === n && p.kind !== "output")), readers = axis ? [] : readersOf(doc);
  const names = asked.length ? asked : [...new Set(doc.elements.flatMap((e) => e.nets).filter((n) => n !== GND && !doc.power.has(n) && !n.startsWith("_") && !isSwung(doc, n)))];
  // those asked for together share a frame
  const lanes = asked.length ? doc.show.waves.filter((w) => asked.includes(w.name)).reduce<{ of?: number; names: string[] }[]>((all, w) => { const last = all.at(-1); if (last && w.together !== undefined && last.of === w.together) last.names.push(w.name); else all.push({ ...(w.together !== undefined && { of: w.together }), names: [w.name] }); return all; }, []).map((l) => l.names) : names.map((n) => [n]);
  const X1 = W - 12, X = (s: number) => X0 + ((X1 - X0) * (s - a)) / (b - a), out: string[] = [], dots: string[] = [];
  const nowX = Number(X(t).toFixed(2)), each = lanes.length < 2 ? 160 : lanes.length < 3 ? 120 : 90;
  // the parts of the time that have a name, to be looked at closer
  const parts = tabs ? doc.show.zooms.map((z, k) => ({ k, name: z.name, x1: X(z.from), x2: X(Math.min(z.to, b)) })) : [];
  let y = parts.length ? 26 : 6, said = -Infinity;
  const top = y + 16, named = parts.map((p) => {
    const w = textWidth(p.name, "n") + 16, x = Math.max(X0, Math.min(X1 - w, (p.x1 + p.x2 - w) / 2)), room = x >= said + 4;
    if (room) said = x + w;
    return { ...p, x, w, room };
  });
  // a wave that goes up and down many times in little room is drawn thinner, or it would be one block
  const thin = (turns: number, most: number) => { const w = (X1 - X0) / Math.max(1, turns) / 3; return w < most ? ` style="stroke-width:${Math.max(0.6, w).toFixed(1)}"` : ""; };
  /** How many turns there would be were it everywhere as busy as in its busiest eighth. */
  const busy = (at: number[], whole: number) => { let j = 0, most = 0; const w = whole / 8; at.forEach((t, k) => { while (at[j]! < t - w) j++; most = Math.max(most, k - j + 1); }); return most * 8; };
  const tick = (x: number, ty: number, s: string, anchor = "end") => `<text class="tick" x="${x}" y="${ty}" text-anchor="${anchor}">${esc(s)}</text>`;
  const title = (s: string, colour: string) => { y += 12; out.push(`<text class="lane ${colour}" x="${X0}" y="${y}">${esc(s)}</text>`); y += 12; };
  // null: neither, where an output has let go; drawn half-way up
  type Level = boolean | null;
  const digital = (name: string, ev: [number, Level][], hi: string, lo: string, words?: string[]) => {
    const levelAt = (s: number): Level => { const e = ev.findLast((e) => e[0] <= s); return e ? e[1] : false; };
    title(name, "g");
    const h = y + 2, w = y + 30, at = (v: Level) => (v === null ? (h + w) / 2 : v ? h : w), seen: [number, Level][] = [[a, levelAt(a)], ...ev.filter((e) => e[0] > a && e[0] < b)];
    out.push(tick(X0 - 6, h + 4, hi), tick(X0 - 6, w + 4, lo), `<path class="dig" d="M${X0} ${at(seen[0]![1])}${seen.slice(1).map((e) => `H${X(e[0]).toFixed(2)}V${at(e[1])}`).join("")}H${X1}"${thin(busy(seen.map((e) => e[0]), b - a), 2.2)}/>`);
    seen.forEach((e, k) => { const p = X(e[0]), q = X(seen[k + 1]?.[0] ?? b), s = e[1] === null ? words?.[2] ?? L("loose") : words?.[e[1] ? 0 : 1]; if (s && q - p > textWidth(s, "n") + 8) out.push(tick((p + q) / 2, (h + w) / 2 + (e[1] === null ? -4 : 4), s, "middle")); });
    dots.push(`<circle class="nowdot" cx="${nowX}" cy="${at(levelAt(t))}" r="4.5"/>`);
    y = w + 14;
  };
  for (const d of drivenOf(doc, l)) {
    const pin = doc.pins.find((p) => pinId(p) === d.target), when = run.drives.get(d.target), free = run.frees.get(d.target);
    const ev: [number, Level][] = free ? [...new Set([...(when ?? []), ...free].map((e) => e[0]))].sort((p, q) => p - q).map((s) => [s, isOn(free, s) ? null : isOn(when, s)]) : when!;
    const alike = pin && doc.pins.filter((p) => p.part === pin.part && p.kind === "open-drain" && !p.note).length > 1; // which of them it is in
    if (pin) digital(L("inside", alike && pin.kind === "open-drain" && !pin.note ? d.target : pin.part, pin.note || (pin.kind === "output" ? pin.name : L("signal"))), ev, "High", "Low", pin.kind === "open-drain" ? [L("pull"), L("free")] : undefined);
    else if (doc.ports.has(d.target)) digital(d.target, ev, "High", "Low");
    else if (run.drives.has(`${d.target}/near`)) { // to which of its ends it leads
      const near = run.drives.get(`${d.target}/near`)!, [low, , high] = doc.elements.find((e) => e.ref === d.target)!.nets;
      digital(L("contact", d.target), [...new Set([...ev, ...near].map((e) => e[0]))].sort((p, q) => p - q).map((s) => [s, isOn(ev as [number, boolean][], s) ? true : isOn(near, s) ? false : null]), high!, low, ["", "", ""]);
    }
    else if (ev.some((e) => e[1] !== ev[0]![1])) digital(L("contact", d.target), ev, L("closed"), L("open"));
  }
  for (const lane of lanes) {
    const name = lane[0]!, many = lane.length > 1, tall = many ? Math.max(130, each) : each, volts = run.v.has(name), vdd = Math.max(...lane.map((n) => run.highs.get(n) ?? run.vdd));
    const ys = (r: Run, n: string) => (volts ? r.v.get(n)! : doc.elements.some((e) => e.ref === n && e.p) ? r.i.get(n)!.map((v) => -v) : r.i.get(n)!), wanted = lane.flatMap((n) => [...ys(run, n), ...(same ? [] : ys(first, n))]);
    const [least, greatest] = minmax(wanted) as [number, number], most = Math.max(-least, greatest);
    let lo = Math.min(0, least), hi = Math.max(volts ? vdd : 1e-9, ...minmax(wanted));
    if (lo > -0.02 * (volts ? vdd : hi)) lo = 0;
    if (!volts && hi < -0.02 * lo) hi = 0;
    if (volts && lane.every((n) => isBehind(doc, n))) hi = Math.max(0, greatest); // no supply to hold it against
    else if (volts && hi < 1.02 * vdd) hi = vdd;
    // one that is small all the time has a scale of its own, where nothing reads it as High or Low
    if (volts && most > 1e-3 && most < 0.1 * vdd && !readers.some((p) => lane.includes(p.net))) { hi = Math.max(0, greatest); lo = least < -0.02 * hi ? least : 0; }
    // what goes about as far down as up has as much room there
    if (lo < 0 && -lo < 1.3 * hi && hi < -1.3 * lo) { hi = Math.max(hi, -lo); lo = -hi; }
    const zero = volts ? zeroOf(doc, lane[0]!) : GND;
    title(zero === GND || lane.includes(zero) ? L(volts ? "volts" : "amps", lane.join(", ")) : L("voltsFrom", lane.join(", "), zero), "t");
    const bytes = volts && !many ? bytesOf(doc, run).get(name) : undefined;
    if (bytes) { // what they say, over the wave they are read from
      const mid = y + 7;
      for (const { from, to, told } of bytes) {
        const p = Math.max(X0, X(from)) + 0.5, q = Math.min(X1, X(to)) - 0.5, s = told.find((s) => q - p > textWidth(s, "n") + 10), slant = Math.min(4, (q - p) / 2);
        if (q - p < 7) continue;
        out.push(`<path class="dig" style="stroke-width:1" d="M${p.toFixed(1)} ${mid}L${(p + slant).toFixed(1)} ${mid - 9}H${(q - slant).toFixed(1)}L${q.toFixed(1)} ${mid}L${(q - slant).toFixed(1)} ${mid + 9}H${(p + slant).toFixed(1)}Z"/>`);
        if (s) out.push(tick(Number(((p + q) / 2).toFixed(1)), mid + 4, s, "middle"));
      }
      y += 16;
    }
    const told = (n: string) => { const at = valueAt(run, ys(run, n), t); return volts ? voltText(at, ys(run, n)) : showValue(Math.abs(at) < 1e-5 * (hi - lo) ? 0 : Number(at.toPrecision(3)), "A"); };
    if (many) { // which line is which, and what each has at that time
      let x = X0;
      for (const [k, n] of lane.entries()) {
        const s = `${n}${when === null ? "" : `: ${told(n)}`}`;
        (when === null ? out : dots).push(`<path class="trace${KINDS[k]}" d="M${x.toFixed(1)} ${y + 3}h26"/>`, `<text class="key said" x="${(x + 32).toFixed(1)}" y="${y + 7}">${esc(s)}</text>`);
        x += 50 + textWidth(s, "id");
      }
      y += 12;
    }
    const top = y + 6, low = top + tall - 20, Y = (v: number) => low - ((low - top) * (v - lo)) / (hi - lo);
    // what is written at a line close to that of nothing keeps clear of it
    const mark = (v: number, s: string) => { const off = Y(v) - Y(0); out.push(`<path class="grid" d="M${X0} ${Y(v)}H${X1}"/>`, tick(X0 - 6, 4 + (off && Math.abs(off) < 13 ? Y(0) + 13 * Math.sign(off) : Y(v)), s)); };
    if (volts && readers.some((p) => lane.includes(p.net))) {
      out.push(`<rect class="band" x="${X0}" y="${Y(MODEL.high * vdd)}" width="${X1 - X0}" height="${Y(MODEL.low * vdd) - Y(MODEL.high * vdd)}"/>`);
      if (hi - lo < 1.5 * vdd) { mark(MODEL.low * vdd, "30 %"); mark(MODEL.high * vdd, "70 %"); }
    }
    mark(0, volts ? "0 V" : "0"); if (hi > 0) mark(hi, showValue(Number(hi.toPrecision(3)), volts ? "V" : "A"));
    if (lo < 0) mark(lo, showValue(Number(lo.toPrecision(3)), volts ? "V" : "A"));
    const points = (r: Run, n: string): [number, number][] => { const v = ys(r, n), p: [number, number][] = [[X0, Y(valueAt(r, v, a))]]; r.t.forEach((s, k) => { if (s > a && s < b) p.push([X(s), Y(v[k]!)]); }); return [...p, [X1, Y(valueBefore(r, v, b))]]; };
    const trace = (p: [number, number][]) => "M" + p.map(([x, y], k, all) => `${k && k < all.length - 1 ? x.toFixed(2) : x} ${y.toFixed(2)}`).join("L");
    if (!same) for (const n of lane) { const was = points(first, n); out.push(`<path class="ghost" d="${trace(was)}"${thin(busy(turnsAt(was), X1 - X0), 1.4)}/>`); }
    for (const [k, n] of lane.entries()) {
      const own = points(run, n), at = Y(valueAt(run, ys(run, n), t));
      out.push(`<path class="trace${KINDS[k]}" d="${trace(own)}"${thin(busy(turnsAt(own), X1 - X0), 2.4)}/>`);
      dots.push(`<circle class="nowdot" cx="${nowX}" cy="${at}" r="${many ? 3.5 : 4.5}"/>`);
      if (many) continue;
      const { side, base } = placeFor(own, nowX, at, textWidth(told(n), "id"), { left: X0, right: X1, top, low });
      dots.push(`<text class="amp said" x="${nowX + 9 * side}" y="${base}" text-anchor="${side < 0 ? "end" : "start"}">${told(n)}</text>`);
    }
    y = low + 14;
  }
  for (const p of readers) digital(L("read", pinId(p)), reads(run, p.net, tripsOf(doc, p)), "High", "Low");
  const step = nice((b - a) * timeUnit.by, Math.floor((X1 - X0) / 80)) / timeUnit.by, ticks: string[] = [];
  if (axis) {
    for (const [at, s] of axis.ticks) { const x = X(at), half = textWidth(s, "n") / 2; ticks.push(`<path class="grid" d="M${x.toFixed(1)} ${top}V${y - 6}"/>`, x + half > W ? tick(W, y + 10, s) : tick(x, y + 10, s, "middle")); }
    y += 18;
    ticks.push(`<text class="lane t" x="${(X0 + X1) / 2}" y="${y + 12}" text-anchor="middle">${esc(axis.name)}</text>`);
  } else for (let k = Math.ceil(a / step - 1e-6); k * step <= b * 1.000001; k++) { const x = X(k * step), last = (k + 1) * step > b * 1.000001; ticks.push(`<path class="grid" d="M${x} ${top}V${y - 6}"/>`, tick(last ? Math.min(x + 14, W) : x, y + 10, tidy(k * step * timeUnit.by) + (last ? " " + timeUnit.name : ""), last && x > X1 - 30 ? "end" : "middle")); }
  const marked = named.map((p) => `<rect class="span" x="${p.x1.toFixed(1)}" y="20" width="${(p.x2 - p.x1).toFixed(1)}" height="${y - 26}"/>${p.room ? `<g class="name" data-part="${p.k}"><rect class="tab" x="${p.x.toFixed(1)}" y="0" width="${p.w.toFixed(1)}" height="20" rx="5"/><text class="named" x="${(p.x + p.w / 2).toFixed(1)}" y="14.5" text-anchor="middle">${esc(p.name)}</text></g>` : ""}`).join("");
  return { inner: `${marked}${ticks.join("")}${out.join("")}${when === null ? "" : `<path class="now" d="M${nowX} ${top}V${y - (axis ? 24 : 6)}"/>${dots.join("")}`}`, height: y + 16 };
}

/** Where a line goes from up to down or back, but for what cannot be seen. */
function turnsAt(points: [number, number][]): number[] {
  const at: number[] = [];
  let way = 0, last = points[0]![1];
  for (const [x, y] of points) { if (Math.abs(y - last) < 2) continue; const now = Math.sign(y - last); if (now !== way) at.push(x); way = now; last = y; }
  return at;
}
export const STRIP = 46;
/** The whole of the time in little, and where in it the part is that is looked at: over the waves of that part. */
export function stripOf(doc: Doc, run: Run, t: number, { a, b }: Window, W: number): string {
  const X1 = W - 12, X = (s: number) => X0 + ((X1 - X0) * s) / run.end, top = 6, low = STRIP - 10, L = wordsOf(doc);
  // of the voltages shown, the one that says most with the fewest ups and downs
  const asked = doc.show.waves.map((w) => w.name).filter((n) => run.v.has(n)), nets = asked.length ? asked : [...run.v.keys()].filter((n) => n !== GND && !doc.power.has(n) && !n.startsWith("_") && !isSwung(doc, n));
  const lines = nets.map((n) => { const v = run.v.get(n)!, [lo, hi] = minmax([0, run.highs.get(n) ?? run.vdd, ...v]); return run.t.map((s, k): [number, number] => [X(s), low - ((low - top) * (v[k]! - lo)) / (hi - lo)]); });
  const line = lines.map((p) => ({ p, n: turnsAt(p).length })).reduce<{ p: [number, number][]; n: number } | null>((m, q) => (m && m.n <= q.n ? m : q), null);
  const width = line && Math.max(0.5, Math.min(1.5, (X1 - X0) / Math.max(1, line.n) / 3));
  // the part that is seen is marked wide enough to be found, however short it is
  const marked = Math.max(10, X(b) - X(a)), from = Math.max(X0, Math.min(X1 - marked, (X(a) + X(b) - marked) / 2));
  return `<rect class="whole" x="${X0}" y="2" width="${X1 - X0}" height="${STRIP - 8}" rx="4"/><text class="tick" x="${X0 - 6}" y="${STRIP / 2 + 2}" text-anchor="end">${esc(L("all"))}</text>`
    + (line ? `<path class="trace" style="stroke-width:${width!.toFixed(1)}" d="M${line.p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}"/>` : "")
    + `<rect class="seen" x="${from.toFixed(1)}" y="2" width="${marked.toFixed(1)}" height="${STRIP - 8}" rx="4"/><path class="now" d="M${X(t).toFixed(1)} 2V${STRIP - 6}"/>`;
}

/** What was measured: what it is, how much, and whether it holds. */
export function resultsOf(doc: Doc, run: Run): [string, string, string][] {
  const L = wordsOf(doc);
  const quantity = (m: Measure, v: number) => m.what === "falls" ? L("times", v) : showValue(Math.abs(v) < (m.what === "current" ? 1e-9 : 1e-12) ? 0 : Number(v.toPrecision(3)), { rise: "s", settle: "s", low: "V", high: "V", swing: "V", current: "A" }[m.what]);
  const span = (m: Measure) => { const u = timeUnitOf(endOf(doc)), { from, to } = m.within ?? { from: 0, to: run.end }; return `${tidy(from * u.by)}–${tidy(to * u.by)} ${u.name}`; };
  return doc.show.measures.map((q) => {
    const got = measure(doc, run, q), ok = holds(q, got);
    return [q.caption || (q.what === "settle" ? L("settle", q.from!, q.of) : q.what === "swing" ? L("swing", q.of, span(q)) : L(isSteady(doc) ? ({ low: "volts", high: "volts", current: "amps" } as Partial<Record<Measure["what"], "volts" | "amps">>)[q.what] ?? q.what : q.what, q.of)), got === null ? L("never") : quantity(q, got), ok === null ? "" : L(`${ok ? "ok" : "bad"}.${q.limit!.kind}`, quantity(q, q.limit!.value))];
  });
}

/** What the parts were taken to be, in a sentence. */
/** What the frames over a wave say, where there are any. */
export const bytesNote = (doc: Doc): string => { const L = wordsOf(doc); return tellsBytes(doc) ? (doc.sends.every((s) => s.bus === "ws2812") ? L("colours") : L("bytes")) + (doc.sends.some((s) => s.bus === "i2c") ? (/^(ja|zh)/.test(doc.lang) ? "" : " ") + L("bytesI2c") : "") : ""; };
/** The lines that are joined by their names alone. */
export function joinedOf(doc: Doc, l: Layout): string {
  const names = [...new Set(l.aka.values())].filter((n) => n !== GND && !doc.power.has(n)); // those have symbols of their own
  return names.length ? wordsOf(doc)("same", names.join(", ")) : "";
}
export function assumedOf(doc: Doc): string {
  const L = wordsOf(doc), has = (is: (e: Element) => boolean) => doc.elements.some(is);
  const inLogic = (p: Doc["pins"][number]) => !!logicOf(doc.parts.get(p.part)?.type); // its outputs are all alike
  const drives = (p: Doc["pins"][number]) => !logicOf(doc.parts.get(p.part)?.type)?.plain?.includes(p.name) && logicOf(doc.parts.get(p.part)?.type)?.power;
  const timers = new Map<string, Timer>([...[...doc.parts].flatMap(([name, { type }]) => (timerOf(type) && doc.pins.some((p) => p.part === name) ? [[type!, timerOf(type)!] as const] : [])), ...doc.elements.flatMap((e) => (e.kind === "TMR" && timerOf(e.chip!.form) ? [[e.chip!.form, timerOf(e.chip!.form)!] as const] : []))]), isPair = (p: Doc["pins"][number]) => { const pair = logicOf(doc.parts.get(p.part)?.type)?.pair; return !!pair && p.ohms === pair.drives && (p.name === pair.plus || p.name === pair.minus); }, inTimer = (p: Doc["pins"][number]) => !!timerOf(doc.parts.get(p.part)?.type), inSwitcher = (p: Doc["pins"][number]) => !!switcherOf(doc.parts.get(p.part)?.type);
  const known = [...doc.parts].flatMap(([name, { type, volts }]): string[] => {
    if (!doc.pins.some((p) => p.part === name)) return [];
    const power = logicOf(type)?.power, guard = logicOf(type)?.guard, how = switcherOf(type), meter = meterOf(type);
    if (meter) return [L("meter", name, meter.plus, meter.minus, showValue(meter.shunt.step, "V"), showValue(meter.shunt.most, "V"), showValue(meter.bus.step, "V"), showValue(meter.bus.most, "V"))];
    const charge = logicOf(type)?.charge;
    if (charge) return [L("charge", name, String(charge.per), charge.set, showValue(charge.volts, "V"), `${charge.slow[0] * 100} %`, showValue(Number((charge.volts * charge.slow[1]).toPrecision(3)), "V"), `${charge.full * 100} %`, showValue(Number((charge.volts * charge.again).toPrecision(3)), "V"))];
    const watch = logicOf(type)?.watch, grid = logicOf(type)?.grid;
    if (grid && !grid.set) return [L("lights", name, showValue(Number(grid.each.toPrecision(3)), "s"), String(grid.turn), String(grid.sinks.length), showValue(grid.amps(0), "A"), showValue(grid.low, "Ω"))];
    if (grid) return [L("grid", name, showValue(Number(grid.each.toPrecision(3)), "s"), grid.set!, logicOf(type)!.follows!, ...[12e3, 28e3].flatMap((ohms) => [showValue(ohms, "Ω"), showValue(Number(grid.amps(ohms).toPrecision(2)), "A")]), showValue(grid.low, "Ω"))];
    if (watch) return [L("watch", name, ...[watch.over, watch.under].flatMap(([from, back, after]) => [showValue(from, "V"), showValue(back, "V"), showValue(after, "s")]), ...[watch.much, watch.short].flatMap(([volts, after]) => [showValue(volts, "V"), showValue(after, "s")]))];
    if (guard) return [L("guard", name, showValue(guard.ohms, "Ω"), guard.set, `${guard.volts / 1e3}k`, `${guard.short * 100} %`, guard.flag, showValue(guard.after, "s"))];
    if (how) { // what is left over its switch at 1 A
      const { volts, ohms } = doc.pins.some((p) => p.part === name && p.name === "SWE" && p.kind === "output") ? how.above : how.below;
      return [L("switcher", name, `${how.ref} V`, showValue(how.sense, "V"), showValue(Number((volts + 0.357 + ohms).toPrecision(2)), "V"))];
    }
    const ports = logicOf(type)?.ports, pair = logicOf(type)?.pair, feed = feedOf(type);
    if (feed?.least !== undefined) return [L("oneWay", name, showValue(feed.least, "V"), showValue(feed.ohms, "Ω"), showValue(feed.rise, "s"))];
    if (feed) return [feed.drop === undefined ? L("feed", name, showValue(feed.ohms, "Ω"), showValue(feed.wait, "s"), showValue(feed.rise, "s")) : L("regulatorOf", type!, showValue(feed.own[0], "A"), showValue(Number((feed.drop + feed.ohms * 0.1).toPrecision(2)), "V"), showValue(feed.most, "A")), ...(feed.empties ? [L("empties", name, showValue(feed.empties, "Ω"))] : [])];
    if (pair) { // once for all of them that are alike
      const alike = [...doc.parts].flatMap(([n, o]) => (logicOf(o.type)?.pair === pair && o.volts === doc.parts.get(name)!.volts && doc.pins.some((p) => p.part === n) ? [n] : []));
      if (alike[0] !== name) return [];
      name = alike.join(", ");
    }
    if (pair) return [L("pair", name, pair.plus, pair.minus, ...[pair.levels[1], pair.levels[0], pair.drives, pair.loads].map((v, k) => showValue(v, k < 2 ? "V" : "Ω")), pair.rest ? showValue(pair.rest * (volts ?? vddOf(doc)), "V") : GND)];
    const { mux, pump } = logicOf(type) ?? {};
    const asks = logicOf(type)?.asks;
    if (logicOf(type)?.lamp) return [...doc.parts].find(([, o]) => logicOf(o.type)?.lamp)![0] === name ? [L("lamp", type!)] : [];
    if (logicOf(type)?.gives?.stairs) return [L("stairs", name, showValue(logicOf(type)!.gives!.ohms, "Ω"))];
    if (logicOf(type)?.gives) return [L("gives", name, showValue(logicOf(type)!.gives!.ohms, "Ω"), showValue(logicOf(type)!.gives!.settles, "s"))];
    const resets = logicOf(type)?.resets;
    if (resets) return [L("resets", name, showValue(resets.volts, "V"), resets.high ? "High" : "Low", showValue(resets.after, "s"))];
    const keeps = logicOf(type)?.keeps;
    const { tap, swings, flash, far, servo, called, eye, screen, tilt } = logicOf(type) ?? {};
    if (screen?.dots) return [L("dots", name)];
    if (screen) return [L("screen", name, showValue(screen.busy, "s"), showValue(screen.clears, "s")), ...(screen.faint ? [L("faint", name)] : [])];
    if (eye) return [L("eye", name, doc.parts.get(name)!.sees!, showValue(eye.hz, "Hz"), String(eye.waves), showValue(eye.high, "Ω"))];
    if (far) return [L("sonar", name, showValue(far.waits, "s"), showValue(far.cm, "s"), String(far.least), String(far.most))];
    if (tilt) return [L("leans", name, showValue(tilt.late, "s"))];
    if (servo) return [L("servo", name, String(servo.speed / 10))];
    if (called) return [L("called", name, showValue(called.low, "s"), showValue(called.every, "s"))];
    if (tap) return [L("tapped", name, showValue(tap.ohms, "Ω"), String(tap.steps), showValue(tap.wiper, "Ω"))];
    if (swings) return [L("swings", name, showValue(swings.volts, "V"), showValue(swings.ohms, "Ω"), showValue(swings.loads.ohms, "Ω"))];
    if (flash) return [L("flash", name, String(flash.bytes), showValue(flash.writes, "s"), showValue(flash.wipes, "s"))];
    if (keeps) return [L("keeps", name, String(keeps.bytes), showValue(keeps.busy, "s"))];
    if (logicOf(type)?.clocked) return [L("clocked", name)];
    if (asks) return [L("asks", name, showValue(asks.first, "V"), showValue(asks.wait, "s"), showValue(asks.ohms, "Ω"))];
    if (mux?.most) {
      const { lifts } = logicOf(type)!, side = doc.pins.find((p) => p.part === name && p.name === mux.most)!, top = showValue(Number((doc.power.get(side.net)! - SHY).toPrecision(2)), "V");
      return [L("gates", name, showValue(mux.ohms, "Ω"), top), ...(lifts ? [L("lifts", name, lifts.ohms.high === lifts.ohms.low ? showValue(lifts.ohms.high, "Ω") : `${showValue(lifts.ohms.high, "Ω")} (High), ${showValue(lifts.ohms.low, "Ω")} (Low)`)] : [])];
    }
    const { amp } = logicOf(type) ?? {};
    if (amp && mux) return [L("hall", name, amp.plus, amp.minus, showValue(mux.ohms, "Ω"), showValue(Number((amp.gain * mux.ohms).toPrecision(3)), "V"), amp.out, showValue(Number((amp.middle * (volts ?? vddOf(doc))).toPrecision(3)), "V"), showValue(amp.band, "Hz"))];
    if (mux) return [L("mux", name, showValue(mux.ohms, "Ω"))];
    if (pump) return [L("pump", name, showValue(pump.hz, "Hz"), showValue(pump.ohms, "Ω"), showValue(pump.own, "A"))];
    const { measures, takes, dated } = logicOf(type) ?? {};
    const { passes, lit, rounds, coupled } = logicOf(type) ?? {};
    if (coupled) return [L("coupled", name, showValue(coupled, "V"))];
    if (rounds) return [L("rounds", name, showValue(rounds.low, "s"), rounds.by, showValue(rounds.high, "s"), String(rounds.first))];
    if (passes) return [passes.most ? L("gates", name, showValue(passes.ohms, "Ω"), showValue(Number(passes.most(volts ?? vddOf(doc)).toPrecision(2)), "V")) : L("lets", name, showValue(passes.ohms, "Ω"), Object.values(passes.from)[0]!)];
    if (lit) return [L("looks", name, ...takes!.toReversed().map((t) => showValue(t, "s")))];
    if (takes) return [L("takes", name, [...new Set(takes)].map((t) => showValue(Number(t.toPrecision(3)), "s")).join("–"))];
    if (measures) return [L("measures", name, ...measures.map((t) => showValue(t, "s")))];
    if (dated) return [L("dated", name)];
    if (logicOf(type)?.warm || logicOf(type)?.reads?.own) return [L("atOnce", name)];
    if (ports?.fixed) return [ports.ohms ? L("pulled", name, showValue(ports.ohms, "Ω")) : L("unpulled", name)];
    if (ports?.ohms) return [L(logicOf(type)!.drains ? "quasi" : "ports", name, showValue(ports.ohms, "Ω"))];
    if (!power) return [];
    const chops = logicOf(type)?.chops;
    if (isSink(power) && power.mos) return [L("pulls", name, showValue(power.ohms, "Ω"), showValue(logicOf(type)!.levels?.[1] ?? logicOf(type)!.reach![1] * (volts ?? vddOf(doc)), "V"))];
    if (!isSink(power) && power.bare?.diode) { const { above, below, diode } = power.bare, over = [above, below].map((t) => showValue(Number((t.volts + 0.0517 * Math.log(diode.amps / 1e-3) + t.ohms * diode.amps).toPrecision(2)), "V")); return [L("clamped", name, power.from, ...over, showValue(diode.amps, "A"), showValue(diode.volts, "V"))]; }
    if (!isSink(power) && power.bare) return [L("undioded", name, power.from, ...[power.bare.above, power.bare.below].map((t) => showValue(Number((t.volts + 0.357 + t.ohms).toPrecision(2)), "V")), showValue(1, "A"), showValue(power.bare.breaks, "V"))];
    return [isSink(power) ? L("sink", name, showValue(Number((power.left + power.ohms / 10).toPrecision(2)), "V"), showValue(logicOf(type)!.levels![1], "V"), showValue(power.input.ohms, "Ω"), showValue(power.input.volts, "V")) : L("bridge", name, showValue(power.ohms, "Ω"), power.from, showValue(power.amps, "A"), showValue(power.drop, "V")), ...(chops?.own ? [L("limits", name, showValue(chops.own, "V"), showValue(chops.off, "s"), showValue(chops.blank, "s"))] : chops ? [L(chops.beats ? "beats" : "chops", name, [...new Set(chops.refs)].join(", "), String(1 / chops.share), showValue(Number(chops.off.toPrecision(2)), "s"), showValue(chops.blank, "s"), showValue(Number((chops.off * chops.fast).toPrecision(2)), "s"))] : [])];
  });
  const taken = [...doc.pins.filter((p, _, all) => (p.kind === "output" || p.kind === "open-drain") && !drives(p) && !p.gated && !isPair(p) && (logicOf(doc.parts.get(p.part)?.type)?.plain?.includes(p.name) || !logicOf(doc.parts.get(p.part)?.type)?.grid) && !logicOf(doc.parts.get(p.part)?.type)?.gives?.pins.includes(p.name) && !logicOf(doc.parts.get(p.part)?.type)?.mux && !logicOf(doc.parts.get(p.part)?.type)?.pump && !logicOf(doc.parts.get(p.part)?.type)?.asks && !inTimer(p) && !inSwitcher(p) && !(inLogic(p) && (all.find((q) => q.part === p.part && q.kind === p.kind && q.ohms === p.ohms && q.volts === p.volts) !== p || (p.kind === "open-drain" && all.some((q) => q.part === p.part && q.kind === "output" && q.ohms === p.ohms))))).map((p) => L("ohms", inLogic(p) ? p.part : pinId(p), showValue(p.ohms ?? MODEL.pinOhms, "Ω") + (p.kind === "output" && !(logicOf(doc.parts.get(p.part)?.type)?.drains && logicOf(doc.parts.get(p.part)?.type)?.ports) ? `, High ${showValue(p.volts ?? vddOf(doc), "V")}` : ""))), ...(doc.elements.some((e) => (e.kind === "SW" || e.form === "spdt") && !e.ohms) ? [L("sw")] : []), ...(doc.elements.some((e) => e.kind === "MOT") ? [L("motor")] : []), ...(doc.elements.some((e) => e.kind === "X") ? [L("crystal")] : []), ...(doc.elements.some((e) => e.by?.unit === "A") ? [L("relay", MODEL.release * 100)] : []), ...(doc.elements.some((e) => e.by?.unit === "V") ? [L("byVolts", MODEL.lets * 100)] : []), ...known, ...[...timers].map(([name, { high, low, empties }]) => (high.volts ? L("bipolar", name, `${high.volts} V`, showValue(low, "Ω"), showValue(empties, "Ω")) : L("cmos", name, showValue(high.ohms, "Ω"), showValue(low, "Ω"), showValue(empties, "Ω")))), ...(doc.pins.some((p) => { const power = drives(p); return p.kind === "analog" || (p.kind === "input" && !(power && isSink(power))); }) ? [L("input")] : []), ...doc.pins.flatMap((p) => (p.bits ? [`${pinId(p)} ${p.bits} bit: 0–${showValue(p.volts ?? vddOf(doc), "V")} → 0–${2 ** p.bits - 1}`] : [])), ...(doc.pins.some((p) => p.kind === "power" && !feedOf(doc.parts.get(p.part)?.type) && !logicOf(doc.parts.get(p.part)?.type)?.pump) ? [L("supply")] : []), ...(doc.elements.some((e) => e.kind === "LED") ? [L("led", [...new Set(doc.elements.flatMap((e) => (e.kind === "LED" ? [showValue(e.amps ?? MODEL.ledAmps, "A")] : [])))].join(", "))] : []), ...(doc.elements.some((e) => e.kind === "D" && e.value !== null && !e.form) ? [L("zener", showValue(MODEL.zenerAmps, "A"))] : []), ...(doc.elements.some((e) => e.kind === "LOAD") ? [L("loadAs")] : []), ...(doc.elements.some((e) => e.kind === "Q") ? [L("q", MODEL.breaks)] : []), ...(doc.elements.some((e) => e.kind === "M" && e.form !== "igbt") ? [L("m", showValue(MODEL.channelOhms, "Ω"), MODEL.breaks)] : []),
    ...(has((e) => e.kind === "OP" && e.value === null) ? [L("opamp", showValue(MODEL.bandOp, "Hz"))] : []), ...[...new Set(doc.elements.flatMap((e) => (e.kind === "OP" && e.value !== null ? [e.chip!.band ?? MODEL.bandOp] : [])))].map((band) => L("amplifier", showValue(band, "Hz"))), ...(has((e) => e.form === "tvs") ? [L("tvs", showValue(MODEL.zenerAmps, "A"))] : []), ...(has((e) => e.form === "vdr") ? [L("varistor")] : []), ...(has((e) => e.form === "diac") ? [L("diac", showValue(MODEL.diac.back, "V"))] : []), ...(has((e) => e.kind === "GATE" && !e.chip!.schmitt) ? [L("gate")] : []), ...(has((e) => e.kind === "GATE" && e.chip!.schmitt) ? [L("schmitt", MODEL.schmitt[1]! * 100, MODEL.schmitt[0]! * 100)] : []),
    ...(has((e) => e.kind === "REG" && !isNamed(e)) ? [L("regulator")] : []), ...[...new Set(doc.elements.flatMap((e) => (isNamed(e) ? [e.chip!.form] : [])))].map((n) => { const d = regulatorOf(n)!; return L("regulatorOf", n, showValue(d.own, "A"), showValue(Number((d.drop + d.ohms * 0.1).toPrecision(2)), "V"), showValue(d.most, "A")); }), ...[...new Map(doc.elements.flatMap((e) => (e.inner ? [[e.inner.name, e.inner.ohms] as const] : [])))].map(([n, ohms]) => L("inner", n, ...ohms.map((r) => showValue(r, "Ω")))), ...[...new Set(doc.elements.flatMap((e) => (e.kind === "ID" ? [e.chip!.form] : [])))].map((n) => { const d = IDEALS[n]!; return L("ideal", n, showValue(d.ohms, "Ω"), showValue(d.most, "A"), showValue(d.under, "V"), showValue(d.short, "A")); }), ...[...new Set(doc.elements.flatMap((e) => (e.kind === "TS" ? [e.chip!.form] : [])))].map((n) => L("warmth", n, showValue(SENSORS[n]!.at0, "V"), showValue(SENSORS[n]!.per, "V"))), ...(has((e) => e.kind === "PC") ? [L("coupler", showValue(MODEL.couplerVolts, "V"))] : []), ...(has((e) => e.kind === "SSR") ? [L("ssr", showValue(MODEL.couplerVolts, "V"))] : []), ...(has((e) => e.kind === "SSR" && !!e.chip!.near) ? [L("ssrZero", showValue(doc.elements.find((e) => e.chip?.near)!.chip!.near!, "V"))] : []), ...(has((e) => e.kind === "TH") ? [L("thyristor", `${MODEL.leftVolts} V`, MODEL.most)] : []), ...(has((e) => e.kind === "REF") ? [L("reference", showValue(MODEL.refLeast, "V"))] : []), ...(has((e) => e.form === "igbt") ? [L("igbt", MODEL.igbt.gate, MODEL.igbt.breaks)] : []), ...(has((e) => e.kind === "FB") ? [L("bead")] : []), ...(has((e) => e.kind === "TMR") ? [L("timer", "TR", "TH")] : []), ...(doc.pins.some(inTimer) ? [L("timer", "TRIG", "THRES")] : []), ...(has((e) => e.kind === "FF") ? [L("flipflop")] : []), ...(has((e) => e.kind === "J") ? [L("j", MODEL.breaks)] : []), ...(has((e) => e.kind === "T") ? [L("transformer", showValue(MODEL.coil, "H"))] : []), ...(has((e) => e.kind === "CMC") ? [L("choke")] : []), ...(has((e) => e.form === "schottky") ? [L("schottky")] : []), ...(has((e) => e.kind === "I") ? [L("source", MODEL.sourceVolts)] : []),
    ...[...new Set(doc.elements.flatMap((e) => e.beta ?? []))].map((b) => L("ntc", b)), ...(has((e) => e.kind === "LDR") ? [L("ldr", LUX)] : []), ...(has((e) => e.kind === "PT" || e.kind === "PD") ? [L("photo", LIT)] : []), ...(has((e) => e.kind === "PV") ? [L("solar")] : []), ...(has((e) => e.kind === "F") ? [L("fuse", MODEL.fuse.melts)] : []), ...doc.elements.flatMap((e) => (isFilament(e) ? [L("filament", e.ref, Math.round(power(MODEL.filament.cold, -MODEL.filament.climbs)), showValue(e.start!, "s"))] : [])), ...doc.elements.flatMap((e) => (e.chip?.slew ? [L("slew", e.ref, `${Number((e.chip.slew / 1e6).toPrecision(3))} V/µs`)] : [])), ...doc.elements.flatMap((e) => (e.chip?.short ? [L("short", e.ref, showValue(e.chip.short, "A"))] : [])), ...(has((e) => e.kind === "PTC") ? [L("polyfuse", 1.5)] : []), ...(doc.drives.some((d) => d.bounce) ? [L("bounce")] : [])];
  return taken.length ? L("assume") + taken.join(L("join")) + L("stop") : "";
}
