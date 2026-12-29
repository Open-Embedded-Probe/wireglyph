import { GND, type Diagnostic, type Doc, type Element, type Pin } from "./parse.ts";
import { showOf, showValue } from "./value.ts";
import { connectionsHold } from "./check.ts";

// One line of signals from left to right, supplies above it and ground below it.
const RAIL = 180, TOP = 50, BOTTOM = 270, ABOVE = 115, BELOW = 225;
const DECK = 110; // the line of a transistor's collector, over the row
const CHAIN = 90; // from one element to the next in a chain that stands on it
const HALF = 30; // from a symbol's middle to each of its ends
const GRID = 10; // one step of a `shift`

export type LabelClass = "id" | "v" | "n" | "net" | "pin" | "amp" | "state";
export type Label = { cls: LabelClass; x: number; y: number; text: string; anchor: "start" | "middle" | "end"; after?: { cls: LabelClass; text: string } };
export type Placed = { el: Element; x: number; y: number; vertical: boolean; flip: boolean; labels: Label[]; amp?: Label; state?: Label; /** From where to where its current is drawn, and the height of the arrow on it. */ span: [number, number]; arrow: number };
/** `ref`: a wire that leads to that element alone. */
export type Wire = { net: string; x1: number; y1: number; x2: number; y2: number; ref?: string; soft?: boolean };
export type Terminal = { ref: string; net: string; x: number; y: number };
export type Supply = { net: string; x: number; y: number; label?: Label; assumed: boolean; ref: string };
export type Box = { part: string; pin: Pin; edge: number; dir: 1 | -1; width: number; top: number; bottom: number; labels: Label[]; states: Label[] };
export type Layout = {
  /** The height of each net's line across. */
  rails: Map<string, number>;
  elements: Placed[]; boxes: Box[]; wires: Wire[]; terminals: Terminal[]; dots: { x: number; y: number }[];
  ports: { net: string; x: number; y: number }[]; supplies: Supply[]; netLabels: Label[];
  bounds: { x: number; y: number; w: number; h: number };
};

const SIZE: Record<LabelClass, number> = { id: 15, v: 15, n: 12.5, net: 14, pin: 13, amp: 13, state: 13 };
/** A label's width without a font at hand: a little more than most fonts take. */
export function textWidth(text: string, cls: LabelClass): number {
  let em = 0;
  for (const c of text) em += c.codePointAt(0)! > 0x2e7f ? 1 : /[MWmw]/.test(c) ? 0.9 : /[ .,:;|iIl]/.test(c) ? 0.33 : 0.62;
  return em * SIZE[cls];
}
export function labelBox(l: Label): { x1: number; y1: number; x2: number; y2: number } {
  const w = textWidth(l.text, l.cls) + (l.after ? 6 + textWidth(l.after.text, l.after.cls) : 0);
  const x = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
  return { x1: x, y1: l.y - SIZE[l.cls] * 0.8, x2: x + w, y2: l.y + SIZE[l.cls] * 0.2 };
}
class CannotDraw extends Error { line: number; constructor(line: number, message: string) { super(message); this.line = line; } }

/** Where everything goes. Null, with an error told, when this arrangement cannot hold the circuit. */
/** `live` keeps room for what a moving page writes in: currents, and what is on or off. */
export function layout(doc: Doc, live = false): { layout: Layout | null; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  try {
    let out = place(doc, diagnostics, live);
    if (!connectionsHold(doc, out)) {
      // hints move things about; they never change what is connected
      diagnostics.push({ line: doc.hints[0]?.line ?? 0, severity: "warning", message: "the shifts in @layout would join or part nets: drawn without them" });
      out = place({ ...doc, hints: doc.hints.filter((h) => !h.shift) }, [], live);
      if (!connectionsHold(doc, out)) throw new CannotDraw(0, "the drawing does not match the connections (a fault in WireGlyph)");
    }
    return { layout: out, diagnostics };
  } catch (e) {
    if (!(e instanceof CannotDraw)) throw e;
    diagnostics.push({ line: e.line, severity: "error", message: e.message });
    return { layout: null, diagnostics };
  }
}

function place(doc: Doc, diagnostics: Diagnostic[], live: boolean): Layout {
  const warn = (line: number, message: string) => { diagnostics.push({ line, severity: "warning", message }); };
  const isSignal = (n: string) => n !== GND && !doc.power.has(n);
  const above: Element[] = [], below: Element[] = [], series: Element[] = [], across: Element[] = [];
  const upper = collectorSide(doc, isSignal), aloft = new Set([...upper.nets]);
  for (const e of doc.elements) {
    if (upper.elements.has(e)) continue;
    const [s, g] = [e.nets.filter(isSignal).length, e.nets.includes(GND)];
    if (s === 2) series.push(e);
    else if (s === 1) (g ? below : above).push(e);
    else if (g) across.push(e);
    else throw new CannotDraw(e.line, `${e.ref} joins two supplies: not drawn yet`);
  }
  const nets = [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net), ...doc.ports].filter((n) => isSignal(n) && !aloft.has(n)))];
  if (!nets.length && !across.length) throw new CannotDraw(0, "there is no circuit here");
  for (const p of doc.pins) if (!isSignal(p.net)) throw new CannotDraw(p.line, `${p.part}.${p.name} is on ${p.net}: a pin on a supply or ground is not drawn yet`);

  // hints
  const known = new Set([...doc.elements.map((e) => e.ref), ...doc.pins.map((p) => p.part)]);
  const shiftOf = new Map<string, [number, number]>(), side = new Map<string, "left" | "right">();
  for (const h of doc.hints) {
    const isPart = doc.pins.some((p) => p.part === h.target);
    if (!known.has(h.target)) warn(h.line, `there is no ${h.target}: passed over`);
    else if (h.side && !isPart) warn(h.line, `${h.target} is not a part with pins: left and right are for those`);
    else if (h.side) side.set(h.target, h.side);
    else if (isPart) warn(h.line, `${h.target} cannot be shifted yet, only put left or right`);
    else shiftOf.set(h.target + (h.label ? ".label" : ""), [h.shift![0] * GRID, h.shift![1] * GRID]);
  }

  // parts at the two ends
  const ends: { left?: Pin; right?: Pin } = {};
  for (const p of doc.pins) {
    if (doc.pins.some((q) => q !== p && q.part === p.part)) throw new CannotDraw(p.line, `${p.part} has more than one pin: not drawn yet`);
    const want = side.get(p.part) ?? (p.kind === "input" ? "right" : "left"), other = want === "left" ? "right" : "left";
    const at = !ends[want] ? want : !ends[other] && !side.has(p.part) ? other : null;
    if (!at) throw new CannotDraw(p.line, `no place for ${p.part}: one part on the left and one on the right are drawn for now`);
    ends[at] = p;
  }

  // the nets in a row, joined by the elements in series
  const joins = new Map(nets.map((n) => [n, series.filter((e) => e.nets.includes(n))]));
  for (const [n, es] of joins) if (es.length > 2) throw new CannotDraw(es[2]!.line, `three elements in series meet at ${n}: not drawn yet`);
  const row: { net: string; via?: Element }[] = [];
  if (nets.length) {
    const tips = nets.filter((n) => joins.get(n)!.length < 2);
    let net: string | undefined = tips.find((n) => n === ends.left?.net) ?? tips.find((n) => n !== (ends.right?.net ?? upper.base)) ?? tips[0];
    if (!net) throw new CannotDraw(series[0]!.line, "the elements in series go round in a ring: not drawn yet");
    let via: Element | undefined;
    while (net) {
      row.push(via ? { net, via } : { net });
      const here: string = net, next: Element | undefined = joins.get(here)!.find((e) => e !== via);
      via = next;
      net = next?.nets.find((n) => n !== here);
      if (net && row.some((r) => r.net === net)) throw new CannotDraw(next!.line, `${next!.ref} is beside another element between the same nets: not drawn yet`);
    }
    const missed = nets.find((n) => !row.some((r) => r.net === n));
    if (missed) throw new CannotDraw(0, `${missed} is not joined to ${row[0]!.net} by any element: circuits apart from each other are not drawn yet`);
  }
  for (const [which, at] of [["left", 0], ["right", row.length - 1]] as const) {
    const p = ends[which];
    if (p && row[at]!.net !== p.net) throw new CannotDraw(p.line, `${p.part} is on ${p.net}, which is not at the ${which} end of the row: not drawn yet`);
  }

  if (upper.q) {
    if (ends.right) throw new CannotDraw(ends.right.line, `${ends.right.part} has no place on the right, where ${upper.q.ref} is: not drawn yet`);
    if (row.at(-1)!.net !== upper.base) throw new CannotDraw(upper.q.line, `the base of ${upper.q.ref} is not at the right end of the row: not drawn yet`);
  }
  const out: Layout = { rails: new Map(row.map((r) => [r.net, RAIL])), elements: [], boxes: [], wires: [], terminals: [], dots: [], ports: [], supplies: [], netLabels: [], bounds: { x: 0, y: 0, w: 0, h: 0 } };
  const wire = (net: string, x1: number, y1: number, x2: number, y2: number, e?: Element) => { if (x1 !== x2 || y1 !== y2) out.wires.push({ net, x1, y1, x2, y2, ...(e && { ref: e.ref, soft: e.assumed }) }); };
  const assumedText = (e: Element) => {
    if (!e.assumed) return e.note;
    return doc.style.lang === "ja" ? (e.note ? `${e.note}（仮定）` : "仮定") : e.note ? `${e.note} (assumed)` : "assumed";
  };
  const valueText = (e: Element) => (e.value === null ? "" : showOf(e.kind, e.value, e.ohms));

  const labelsOf = (e: Element, x: number, y: number, vertical: boolean): Label[] => {
    const v = valueText(e), note = assumedText(e), [dx, dy] = shiftOf.get(e.ref + ".label") ?? [0, 0];
    const id: Label = { cls: "id", x, y, text: e.ref, anchor: "start" };
    const ls: Label[] = [id];
    if (!vertical) {
      Object.assign(id, { anchor: "middle", y: y - 20 });
      if (v) id.after = { cls: "v", text: v };
      if (note) ls.push({ cls: "n", x, y: y + (e.kind === "LED" || e.kind === "SW" ? 44 : 30), text: note, anchor: "middle" });
    } else {
      const left = e.kind === "SW" || e.kind === "LED";
      const lx = left ? x - 42 : x + (e.kind === "C" ? 24 : 20), lines: Label[] = [];
      if (v) lines.push({ cls: "v", x: lx, y: y + 15, text: v, anchor: "start" });
      if (note) lines.push({ cls: "n", x: lx, y: y + (v ? 34 : 14), text: note, anchor: "start" });
      Object.assign(id, { x: lx, y: lines.length ? y - 4 : y + 5 });
      ls.push(...lines);
      if (left) for (const l of ls) l.anchor = "end";
      if (v && note && y < RAIL) for (const l of ls) l.y -= 10; // three lines above the row keep clear of the names on it
    }
    for (const l of ls) { l.x += dx; l.y += dy; }
    return ls;
  };
  const liveOf = (e: Element, x: number, y: number, vertical: boolean): { amp?: Label; state?: Label } => {
    if (!live || e.kind === "C") return {};
    if (e.kind === "Q") return { state: { cls: "state", x: x + 16, y: y + 34, text: "半分オン", anchor: "start" } };
    const deep = e.kind === "LED" || e.kind === "SW", under = y + (deep ? 44 : 30) + (assumedText(e) ? 16 : 0);
    if (e.kind === "SW") return { state: vertical ? { cls: "state", x: x - 42, y: y + (assumedText(e) ? 31 : 22), text: "開", anchor: "end" } : { cls: "state", x, y: under, text: "開", anchor: "middle" } };
    const text = "88.88 mA";
    return { amp: !vertical ? { cls: "amp", x, y: under, text, anchor: "middle" } : e.kind === "LED" ? { cls: "amp", x: x + 20, y: y + 5, text, anchor: "start" } : { cls: "amp", x: x - 18, y: y + 5, text, anchor: "end" } };
  };
  /** How far an upright element and its labels reach to either side of its wire. */
  const reach = (e: Element): [number, number] => {
    let l = 16, r = 16;
    for (const b of [...labelsOf(e, 0, 0, true), ...Object.values(liveOf(e, 0, 0, true))].map(labelBox)) { l = Math.max(l, -b.x1); r = Math.max(r, b.x2); }
    const p = e.nets.find((n) => doc.power.has(n));
    if (p) { const b = labelBox(supplyLabel(p, 0, 0)); l = Math.max(l, -b.x1); r = Math.max(r, b.x2); }
    return [l, r];
  };
  const supplyLabel = (net: string, x: number, y: number): Label => ({ cls: "id", x, y: y - 10, text: net, anchor: "middle", after: { cls: "v", text: showValue(doc.power.get(net)!, "V") } });

  const snap = (x: number) => Math.ceil(x / 10) * 10;
  const upright = (e: Element, x: number, y: number, topNet: string, y1: number, y2: number) => {
    const flip = e.nets[0] !== topNet;
    out.elements.push({ el: e, x, y, vertical: true, flip, labels: labelsOf(e, x, y, true), ...liveOf(e, x, y, true), span: [y1, y2], arrow: y < RAIL ? Math.min(y1 + 18, y - 37) : y2 - 12 });
    const [a, b] = flip ? [e.nets[1], e.nets[0]] : [e.nets[0], e.nets[1]];
    out.terminals.push({ ref: e.ref, net: a, x, y: y - HALF }, { ref: e.ref, net: b, x, y: y + HALF });
    if (doc.power.has(a)) { out.supplies.push({ net: a, x, y: y1, label: supplyLabel(a, x, y1), assumed: e.assumed, ref: e.ref }); }
    if (b === GND) { out.supplies.push({ net: GND, x, y: y2, assumed: e.assumed, ref: e.ref }); }
    wire(a, x, y1, x, y - HALF, e); wire(b, x, y + HALF, x, y2, e);
  };
  const within = (e: Element, value: number, lo: number, hi: number) => {
    if (value < lo || value > hi) warn(doc.hints.find((h) => h.target === e.ref && h.shift)?.line ?? 0, `${e.ref} is shifted as far as it can go`);
    return Math.min(hi, Math.max(lo, value));
  };
  const box = (p: Pin, edge: number, dir: 1 | -1): Box => {
    const od = p.kind === "open-drain", inner = od ? 77 : 84 + (live && p.note ? 40 : 0);
    const width = Math.max(170, inner + textWidth(p.note, "n") + 30, textWidth(p.part, "id") + 60);
    const anchor = dir < 0 ? "end" : "start";
    const labels: Label[] = [{ cls: "id", x: edge + dir * 14, y: 135, text: p.part, anchor }, { cls: "pin", x: edge + dir * 10, y: RAIL - 9, text: p.name, anchor }];
    if (p.note) labels.push({ cls: "n", x: edge + dir * (width - 16), y: (od ? 222 : RAIL) - 9, text: p.note, anchor: dir < 0 ? "start" : "end" });
    out.terminals.push({ ref: `${p.part}.${p.name}`, net: p.net, x: edge, y: RAIL });
    const from = dir < 0 ? "start" : "end", to = dir < 0 ? "end" : "start";
    const states: Label[] = !live ? [] : od
      ? [{ cls: "state", x: edge + dir * (width - 16), y: 241, text: "Low", anchor: from }, { cls: "state", x: edge + dir * 40, y: 227, text: "オフ", anchor: from }]
      : [{ cls: "state", x: edge + dir * 92, y: RAIL - 9, text: "High", anchor: to }];
    return { part: p.part, pin: p, edge, dir, width, top: 110, bottom: od ? 300 : 250, labels, states };
  };

  /** The transistor, what stands on its collector and what hangs from it. Gives how far right it all reaches. */
  function placeUpper(x: number): number {
    const q = upper.q!, net = q.nets[0], shown = !net.startsWith("_"), need = shown ? textWidth(net, "net") + 24 : 0;
    for (const e of upper.elements) if (shiftOf.has(e.ref)) warn(doc.hints.find((h) => h.target === e.ref && h.shift && !h.label)?.line ?? 0, `${e.ref} cannot be shifted yet, only its label`);
    const labels = labelsOf(q, x - 4, RAIL, true), more = liveOf(q, x, RAIL, true);
    out.elements.push({ el: q, x, y: RAIL, vertical: true, flip: false, labels, ...more, span: [DECK, BOTTOM], arrow: BOTTOM - 12 });
    out.terminals.push({ ref: q.ref, net, x, y: RAIL - HALF }, { ref: q.ref, net: q.nets[1], x: x - HALF, y: RAIL }, { ref: q.ref, net: GND, x, y: RAIL + HALF });
    out.supplies.push({ net: GND, x, y: BOTTOM, assumed: false, ref: q.ref });
    wire(net, x, DECK, x, RAIL - HALF); wire(GND, x, RAIL + HALF, x, BOTTOM);
    out.rails.set(net, DECK);
    let high = x + 16, low = Math.max(...[...labels, ...(more.state ? [more.state] : [])].map((l) => labelBox(l).x2)), last = x;
    const xs = [x];
    upper.up.forEach(({ elements, joints }, k) => {
      const all = elements.map(reach), l = Math.max(...all.map((r) => r[0])), r = Math.max(...all.map((r) => r[1]), ...joints.map((j) => (j.startsWith("_") ? 0 : 10 + textWidth(j, "net"))));
      if (k) { last = snap(Math.max(last + Math.max(110, need), high + 14 + l)); xs.push(last); }
      elements.forEach((e, i) => {
        const y = DECK - 65 - CHAIN * i, top = i === elements.length - 1, above = top ? e.nets.find((n) => doc.power.has(n))! : joints[i]!;
        upright(e, last, y, above, top ? y - 65 : y - CHAIN / 2, i ? y + CHAIN / 2 : DECK);
        if (!top && !above.startsWith("_")) out.netLabels.push({ cls: "net", x: last + 10, y: y - CHAIN / 2 + 5, text: above, anchor: "start" });
      });
      high = last + r;
    });
    for (const e of upper.down) {
      const [l, r] = reach(e);
      last = snap(Math.max(last + Math.max(110, need), low + 14 + l));
      xs.push(last);
      upright(e, last, (DECK + BOTTOM) / 2 + 10, net, DECK, BOTTOM);
      low = last + r;
    }
    wire(net, x, DECK, last, DECK);
    xs.forEach((p, k) => { if ((k > 0 ? 1 : 0) + (k < xs.length - 1 ? 1 : 0) + (k === 0 ? 1 : 0) + (k > 0 || upper.up.length ? 1 : 0) >= 3) out.dots.push({ x: p, y: DECK }); });
    if (shown) {
      out.netLabels.push(xs.length > 1 ? { cls: "net", x: (xs[0]! + xs[1]!) / 2, y: DECK - 9, text: net, anchor: "middle" } : { cls: "net", x: x + 12, y: DECK + 16, text: net, anchor: "start" });
      high = Math.max(high, labelBox(out.netLabels.at(-1)!).x2);
    }
    return Math.max(high, low, last);
  }

  // from left to right: `at` is the last thing on the row, up and down how far what is above and below it reaches
  let at = 0, up = 0, down = 0, gap = 80;
  let seriesEnd = 0; // where the last element in series ends
  if (ends.left) { const b = box(ends.left, 0, -1); out.boxes.push(b); }
  row.forEach(({ net, via }, k) => {
    const shown = !net.startsWith("_"), need = shown ? textWidth(net, "net") + 24 : 0;
    const points: number[] = []; // where the net's line has something on it
    const startX = via ? seriesEnd : 0, lo = via || ends.left ? startX : null;
    if (via || ends.left) points.push(startX);
    const next = row[k + 1]?.via;
    const mine = (es: Element[]) => es.filter((e) => e.nets.includes(net));
    const u = mine(above), d = mine(below).filter((e) => !e.assumed), extra = mine(below).filter((e) => e.assumed);
    const columns: [Element | undefined, Element | undefined][] = [
      ...Array.from({ length: Math.max(u.length, d.length) }, (_, i) => [u[i], d[i]] as [Element | undefined, Element | undefined]),
      ...extra.map((e) => [undefined, e] as [undefined, Element]),
    ];
    const last = k === row.length - 1;
    const portLeft = k === 0 && !ends.left && (doc.ports.has(net) || (!columns.length && !!next)) && !(last && !upper.q && doc.ports.has(net));
    const portRight = last && !ends.right && !upper.q && (doc.ports.has(net) || (!columns.length && !!via));
    if (doc.ports.has(net) && !portLeft && !portRight) warn(0, `${net} is not at an end of the row: its port is not drawn`);
    if (portLeft) { out.ports.push({ net, x: 0, y: RAIL }); points.push(0); }
    const taps: { e: Element; x: number; y: number; top: boolean }[] = [];
    let first = !points.length;
    for (const [a, b] of columns) {
      const [al, ar] = a ? reach(a) : [0, 0], [bl, br] = b ? reach(b) : [0, 0];
      const x = first ? 0 : snap(Math.max(at + Math.max(gap, need), a ? up + 14 + al : 0, b ? down + 14 + bl : 0));
      first = false;
      if (a) { taps.push({ e: a, x, y: ABOVE, top: true }); up = x + ar; }
      if (b) { taps.push({ e: b, x, y: BELOW, top: false }); down = x + br; }
      at = x; gap = 110;
    }
    // the net's right end: a series element, a part or a port
    let hi: number | null = null;
    if (next) {
      const half = Math.max(HALF, labelBox({ cls: "id", x: 0, y: 0, text: next.ref, anchor: "start", ...(valueText(next) ? { after: { cls: "v" as const, text: valueText(next) } } : {}) }).x2 / 2 + 8);
      const room = columns.length + (lo === null && !portLeft ? 0 : 1) > 1; // the net's name has a place already
      const note = Math.max(textWidth(assumedText(next), "n"), ...Object.values(liveOf(next, 0, 0, false)).map((l) => textWidth(l.text, l.cls))) / 2;
      const x = snap(Math.max(at + (room ? 50 : Math.max(50, need)) + half, note ? down + 14 + note : 0));
      const cx = within(next, x + (shiftOf.get(next.ref)?.[0] ?? 0), at + HALF + 10, Infinity);
      hi = cx - HALF;
      const flip = next.nets[0] !== net;
      out.elements.push({ el: next, x: cx, y: RAIL, vertical: false, flip, labels: labelsOf(next, cx, RAIL, false), ...liveOf(next, cx, RAIL, false), span: [RAIL, RAIL], arrow: RAIL });
      out.terminals.push({ ref: next.ref, net, x: cx - HALF, y: RAIL }, { ref: next.ref, net: next.nets[flip ? 0 : 1], x: cx + HALF, y: RAIL });
      points.push(hi);
      at = cx + half; seriesEnd = cx + HALF; gap = 50;
      if (note) down = cx + note;
    } else if (ends.right) {
      hi = snap(Math.max(at + Math.max(points.length || taps.length ? 100 : 80, need), up + 14, down + 14));
      out.boxes.push(box(ends.right, hi, 1));
      points.push(hi); at = hi;
    } else if (upper.q) {
      const left = upper.up[0] ? Math.max(...upper.up[0].elements.map((e) => reach(e)[0])) : 0;
      hi = snap(Math.max(at + (points.length || taps.length ? Math.max(80, need) : 50), up + 14 + left - HALF, down + 30 - HALF));
      points.push(hi);
      up = down = at = placeUpper(hi + HALF);
    } else if (portRight) {
      hi = snap(Math.max(at + Math.max(80, need)));
      out.ports.push({ net, x: hi, y: RAIL });
      points.push(hi); at = hi;
    }
    for (const t of taps) {
      const [dx, dy] = shiftOf.get(t.e.ref) ?? [0, 0];
      const x = within(t.e, t.x + dx, lo === null ? -Infinity : lo + 10, hi === null ? Infinity : hi - 10);
      const y = within(t.e, t.y + dy, t.top ? TOP + HALF : RAIL + HALF, t.top ? RAIL - HALF : BOTTOM - HALF);
      upright(t.e, x, y, t.top ? t.e.nets.find((n) => n !== net)! : net, t.top ? TOP : RAIL, t.top ? RAIL : BOTTOM);
      points.push(x);
    }
    const xs = [...new Set(points)].sort((p, q) => p - q);
    if (xs.length) wire(net, xs[0]!, RAIL, xs.at(-1)!, RAIL);
    for (const x of new Set(points)) {
      const ways = (x > xs[0]! ? 1 : 0) + (x < xs.at(-1)! ? 1 : 0) + out.elements.filter((e) => e.vertical && e.x === x && e.el.nets.includes(net)).length;
      if (ways >= 3) out.dots.push({ x, y: RAIL });
    }
    if (shown) {
      const tapped = new Set(out.elements.filter((e) => e.vertical && e.el.nets.includes(net)).map((e) => e.x));
      const gaps = xs.slice(1).map((x, i) => ({ a: xs[i]!, b: x })).filter((g) => g.b - g.a >= need - 12);
      const g = gaps.find((g) => tapped.has(g.a) && tapped.has(g.b)) ?? gaps.sort((p, q) => q.b - q.a - (p.b - p.a))[0];
      out.netLabels.push(g ? { cls: "net", x: (g.a + g.b) / 2, y: RAIL - 9, text: net, anchor: "middle" } : { cls: "net", x: xs.at(-1)! + 12, y: RAIL + 5, text: net, anchor: "start" });
      if (!g) at = Math.max(at, labelBox(out.netLabels.at(-1)!).x2);
    }
  });
  for (const e of across) {
    const [l, r] = reach(e), edge = Math.max(up, down, at + (ends.right ? out.boxes.at(-1)!.width : 0));
    const x = row.length || out.elements.length ? snap(edge + 30 + l) : 0;
    upright(e, x, (TOP + BOTTOM) / 2, e.nets.find((n) => n !== GND)!, TOP, BOTTOM);
    up = down = x + r;
  }

  out.bounds = bounds(out);
  return out;
}

type Chain = { elements: Element[]; joints: string[] };
/** A transistor's collector and all that is on it: chains up to a supply, and elements down to ground. */
function collectorSide(doc: Doc, isSignal: (net: string) => boolean): { q?: Element; base?: string; elements: Set<Element>; nets: Set<string>; up: Chain[]; down: Element[] } {
  const [q, second] = doc.elements.filter((e) => e.kind === "Q"), elements = new Set<Element>(), nets = new Set<string>(), up: Chain[] = [], down: Element[] = [];
  if (!q) return { elements, nets, up, down };
  const [c, b, e] = q.nets;
  if (second) throw new CannotDraw(second.line, "more than one transistor: not drawn yet");
  if (e !== GND || !isSignal(c) || !isSignal(b)) throw new CannotDraw(q.line, `${q.ref}: only a transistor with its emitter on GND, and its base and collector on nets of their own, is drawn for now`);
  elements.add(q); nets.add(c);
  const on = (net: string) => doc.elements.filter((x) => !elements.has(x) && x.nets.includes(net));
  for (const first of on(c)) {
    if (elements.has(first)) continue;
    const chain: Chain = { elements: [], joints: [] };
    let at = c, next: Element | undefined = first;
    while (next) {
      const here: Element = next;
      elements.add(here); chain.elements.push(here);
      const far: string = here.nets.find((n) => n !== at)!;
      if (doc.power.has(far)) { up.push(chain); break; }
      if (far === GND && chain.elements.length === 1) { down.push(here); break; }
      const beyond = on(far);
      if (far === GND || far === b || far === c || beyond.length !== 1 || doc.pins.some((p) => p.net === far) || doc.ports.has(far)) throw new CannotDraw(here.line, `${here.ref}: only what goes from the collector of ${q.ref} straight to a supply or to ground is drawn for now`);
      nets.add(far); chain.joints.push(far);
      at = far; next = beyond[0];
    }
  }
  for (const p of doc.pins) if (nets.has(p.net)) throw new CannotDraw(p.line, `${p.part}.${p.name} is on the collector of ${q.ref}: not drawn yet`);
  for (const n of doc.ports) if (nets.has(n)) throw new CannotDraw(0, `the port ${n} is on the collector of ${q.ref}: not drawn yet`);
  return { q, base: b, elements, nets, up, down };
}

function bounds(l: Layout): Layout["bounds"] {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const add = (ax: number, ay: number, bx = ax, by = ay) => { x1 = Math.min(x1, ax, bx); y1 = Math.min(y1, ay, by); x2 = Math.max(x2, ax, bx); y2 = Math.max(y2, ay, by); };
  for (const w of l.wires) add(w.x1, w.y1, w.x2, w.y2);
  for (const e of l.elements) add(e.x - 30, e.y - 30, e.x + 30, e.y + 30);
  for (const s of l.supplies) add(s.x - 12, s.y, s.x + 12, s.y + 10);
  for (const b of l.boxes) add(b.edge, b.top, b.edge + b.dir * b.width, b.bottom);
  for (const t of [...l.netLabels, ...l.elements.flatMap((e) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])]), ...l.boxes.flatMap((b) => b.labels), ...l.supplies.flatMap((s) => s.label ?? [])]) { const b = labelBox(t); add(b.x1, b.y1, b.x2, b.y2); }
  const m = 28;
  const x = Math.floor(x1 - m), y = Math.floor(y1 - m);
  return { x, y, w: Math.ceil(x2 + m) - x, h: Math.ceil(y2 + m) - y };
}
