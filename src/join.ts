import { connectionsHold } from "./check.ts";
import { areasOf, bodyOf, labelBox, placeOf, textsOf, type Layout, type Wire } from "./layout.ts";
import type { Doc, Element } from "./parse.ts";

// Lines that were joined by their name alone are joined by a line, where there is room for one. How it goes about it: docs/inside.md.
const STEP = 10; // between the places a line may go through
const LARGE = 1.5e6; // of a drawing of this size only every second of them is looked at: there are many
const ROUND = 40; // how far round the drawing it may go
const FREE = 10; // from a symbol, a box or a line beside it
const TIGHT = 5; // from a word
const BEND = 25, CROSS = 70; // what a corner and a line that it goes across count for, as a way further round
const MOST = 3; // lines that one line may go across
const MANY = 6; // pieces of a net: with more of them their names are easier to follow than their lines

type Point = { x: number; y: number };
type Piece = { wires: Wire[]; /** The line to the circle at its end, from where on that is not needed any more: nowhere else does a line go on from there. */ stub?: { wire: Wire; from: Point; port: Point } };
type Way = { corners: Point[]; cost: number; /** Which of those that it could have gone to. */ to: number };
type Side = { across: boolean; at: number; from: number; to: number };

const sideOf = (w: Wire): Side => (w.y1 === w.y2 ? { across: true, at: w.y1, from: Math.min(w.x1, w.x2), to: Math.max(w.x1, w.x2) } : { across: false, at: w.x1, from: Math.min(w.y1, w.y2), to: Math.max(w.y1, w.y2) });
const isOn = (p: Point, w: Wire): boolean => p.x >= Math.min(w.x1, w.x2) && p.x <= Math.max(w.x1, w.x2) && p.y >= Math.min(w.y1, w.y2) && p.y <= Math.max(w.y1, w.y2);

/** `held`: the nets with a port of their own in the text, which keep its circle. */
export function join(written: Doc, l: Layout, held: ReadonlySet<string>): Layout {
  const wayOf = (net: string): { net: string; layout: Layout; cost: number } | null => {
    let best: { net: string; layout: Layout; cost: number } | null = null;
    for (const moves of [false, true]) { const next = joined(l, net, held, moves, (best?.cost ?? Infinity) - (moves ? BEND : 0)); if (next && connectionsHold(written, next.layout)) best = { net, layout: next.layout, cost: next.cost + (moves ? BEND : 0) }; }
    return best;
  };
  // the shortest first: it is in the way of the others the least
  const far = (net: string): number => {
    const areas = piecesOf(l.wires.filter((w) => w.net === net)).map(({ wires }) => ({ x1: Math.min(...wires.flatMap((w) => [w.x1, w.x2])), x2: Math.max(...wires.flatMap((w) => [w.x1, w.x2])), y1: Math.min(...wires.flatMap((w) => [w.y1, w.y2])), y2: Math.max(...wires.flatMap((w) => [w.y1, w.y2])) }));
    return areas.reduce((s, a, k) => s + (k ? Math.min(...areas.slice(0, k).map((b) => Math.max(0, a.x1 - b.x2, b.x1 - a.x2) + Math.max(0, a.y1 - b.y2, b.y1 - a.y2))) : 0), 0);
  };
  const order = [...new Set(l.aka.values())].filter((net) => net !== "GND" && !written.power.has(net)).map((net) => ({ net, far: far(net) })).sort((a, b) => a.far - b.far);
  for (const { net } of order) l = wayOf(net)?.layout ?? l;
  return l;
}

/** The drawing with all of a net in one piece, or null. `moves`: its name makes way for the line; `below`: what it may count for at the most. */
function joined(l: Layout, net: string, held: ReadonlySet<string>, moves: boolean, below: number): { layout: Layout; cost: number } | null {
  const own = new Set([net, ...[...l.aka].filter(([, n]) => n === net).map(([o]) => o)]);
  const pieces = piecesOf(l.wires.filter((w) => w.net === net)), ports = l.ports.filter((p) => own.has(p.net)), circles: [Piece, Point][] = [];
  if (pieces.length < 2 || pieces.length > MANY) return null;
  for (const p of ports) { const piece = pieces.find((q) => q.wires.some((w) => isOn(p, w))); if (!piece) return null; if (!(held.has(net) && p.net === net)) circles.push([piece, p]); }
  // of its names one stays: the first, as one reads
  const names = l.netLabels.filter((t) => t.of === undefined && t.text === net), first = names.toSorted((a, b) => a.x - b.x || a.y - b.y)[0], at = l.netLabels.indexOf(first!);
  const netLabels = l.netLabels.filter((t, i) => (t.text !== net || t.of !== undefined || t === first) && (t.of !== net || i === at + 1));
  let now: Layout = { ...l, netLabels, ports: l.ports.filter((p) => !own.has(p.net) || (held.has(net) && p.net === net)) }, cost = 0;
  for (const [piece, { x, y }] of circles) {
    const wire = piece.wires.find((w) => (w.x1 === x && w.y1 === y) || (w.x2 === x && w.y2 === y));
    if (!wire) return null;
    // as far back as another line of it, an end of something or the name that stays
    const { across, from, to } = sideOf(wire), v = across ? x : y, way = v === to ? -1 : 1, name = labelBox(first!), under = !moves && across && Math.abs(first!.y - y) < 30 && name.x1 < to && name.x2 > from;
    const stops = [way < 0 ? from : to, ...piece.wires.flatMap((w) => (w === wire ? [] : [[w.x1, w.y1], [w.x2, w.y2]].flatMap(([a, b]) => (isOn({ x: a!, y: b! }, wire) ? [across ? a! : b!] : [])))), ...(under ? [way < 0 ? Math.min(to, Math.ceil(name.x2)) : Math.max(from, Math.floor(name.x1))] : [])];
    const stop = way < 0 ? Math.max(...stops) : Math.min(...stops);
    piece.stub = { wire, from: across ? { x: stop, y } : { x, y: stop }, port: { x, y } };
  }
  const wires = [...l.wires], dots = [...l.dots], grown: Piece[] = pieces, cut: { port: Point; end: Point }[] = [];
  while (grown.length > 1) {
    const a = grown[0]!, way = wayFrom({ ...now, wires, dots, ...(moves && { netLabels: netLabels.filter((t) => t !== first && t.of !== net) }) }, net, a, grown.slice(1), below - cost);
    if (!way) return null;
    const { corners } = way, b = grown[way.to + 1]!, fresh = corners.slice(1).map((p, i): Wire => ({ net, x1: corners[i]!.x, y1: corners[i]!.y, x2: p.x, y2: p.y }));
    for (const [piece, end] of [[a, corners[0]!], [b, corners.at(-1)!]] as const) if (piece.stub) {
      const { wire, port } = piece.stub, short = { ...wire, ...(wire.x1 === port.x && wire.y1 === port.y ? { x1: end.x, y1: end.y } : { x2: end.x, y2: end.y }) }, rest = short.x1 === short.x2 && short.y1 === short.y2 ? [] : [short];
      cut.push({ port, end }); wires.splice(wires.indexOf(wire), 1, ...rest); piece.wires.splice(piece.wires.indexOf(wire), 1, ...rest);
    }
    wires.push(...fresh); cost += way.cost;
    const whole: Piece = { wires: [...a.wires, ...b.wires, ...fresh] };
    for (const p of [corners[0]!, corners.at(-1)!]) {
      const ends = whole.wires.reduce((n, w) => n + (!isOn(p, w) ? 0 : (w.x1 === p.x && w.y1 === p.y) || (w.x2 === p.x && w.y2 === p.y) ? 1 : 2), 0);
      if (ends > 2 && !dots.some((d) => d.x === p.x && d.y === p.y)) dots.push(p);
    }
    grown.splice(way.to + 1, 1); grown[0] = whole;
  }
  // it goes by the one name from here on
  const real = (n: string) => (own.has(n) ? net : n), rails = new Map<string, number>();
  for (const [n, y] of l.rails) if (!own.has(n) || !rails.has(net)) rails.set(real(n), y);
  now = {
    ...now, wires, dots, rails,
    elements: l.elements.map((e) => ({ ...e, el: named(e.el, real), ...(e.leads && { leads: e.leads.map((d) => { const [x, y] = d.at.at(-1)!, c = cut.find((c) => c.port.x === x && c.port.y === y); return c ? { ...d, at: [...d.at.slice(0, -1), [c.end.x, c.end.y] as [number, number]] } : d; }) }) })),
    boxes: l.boxes.map((b) => ({ ...b, pins: b.pins.map((p) => ({ ...p, pin: { ...p.pin, net: real(p.pin.net) } })) })),
    offs: l.offs.filter((o) => !own.has(o.net)), webs: [...l.webs.filter((n) => !own.has(n)), net], joined: [...l.joined, net],
    aka: new Map([...l.aka].filter(([, n]) => n !== net)),
  };
  return nameOn(now, net) ? { layout: now, cost } : null;
}
/** The name of the net, with room for its voltage, put on one of its lines again where the one that it was on is no more. */
function nameOn(l: Layout, net: string): boolean {
  const at = l.netLabels.findIndex((t) => t.of === undefined && t.text === net), t = l.netLabels[at]!, own = l.wires.filter((w) => w.net === net), box = labelBox(t);
  const clear = l.netLabels.filter((o, i) => i === at || (i === at + 1 && o.of === net)).map(labelBox).every((b) => l.wires.every((w) => Math.max(w.x1, w.x2) < b.x1 - 2 || Math.min(w.x1, w.x2) > b.x2 + 2 || Math.max(w.y1, w.y2) < b.y1 - 1 || Math.min(w.y1, w.y2) > b.y2 + 1));
  if (clear && own.some((w) => Math.max(Math.min(w.x1, w.x2) - box.x2, box.x1 - Math.max(w.x1, w.x2), Math.min(w.y1, w.y2) - box.y2, box.y1 - Math.max(w.y1, w.y2)) < 12)) return true;
  const volts = l.netLabels[at + 1]?.of === net ? l.netLabels[at + 1]! : undefined, rest = l.netLabels.filter((o) => o !== t && o !== volts);
  const solid = [...areasOf({ ...l, netLabels: rest }), ...l.boxes.map(placeOf)], half = Math.max(...[t, ...(volts ? [volts] : [])].map((v) => (labelBox(v).x2 - labelBox(v).x1) / 2)) + 4;
  for (const w of own.toSorted((a, b) => Number(a.x1 === a.x2) - Number(b.x1 === b.x2) || lengthOf(b) - lengthOf(a))) {
    const { across, at: v, from, to } = sideOf(w), middle = (from + to) / 2, lo = from + (across ? half : 20), hi = to - (across ? half : 20);
    const places = Array.from({ length: Math.max(0, Math.floor((hi - lo) / 5) + 1) }, (_, i) => lo + 5 * i).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
    for (const q of places) {
      const put = across ? [{ ...t, x: q, y: v - 9, anchor: "middle" as const }, ...(volts ? [{ ...volts, x: q, y: v + 15, anchor: "middle" as const }] : [])] : [{ ...t, x: v + 10, y: q, anchor: "start" as const }, ...(volts ? [{ ...volts, x: v + 10, y: q + 17, anchor: "start" as const }] : [])];
      if (put.some((n) => { const b = labelBox(n); return solid.some((a) => a.x1 - 6 < b.x2 && b.x1 < a.x2 + 6 && a.y1 - 3 < b.y2 && b.y1 < a.y2 + 3); })) continue;
      l.netLabels = [...rest.slice(0, at), ...put, ...rest.slice(at)];
      return true;
    }
  }
  return false;
}
const lengthOf = (w: Wire): number => Math.abs(w.x2 - w.x1) + Math.abs(w.y2 - w.y1);
const named = (e: Element, real: (net: string) => string): Element => ({ ...e, nets: e.nets.map(real) as Element["nets"], ...(e.block && { block: { ...e.block, sides: e.block.sides.map((s) => ({ ...s, net: real(s.net) })) } }) });

/** The lines that touch, together. */
function piecesOf(wires: Wire[]): Piece[] {
  const pieces: Piece[] = [], left = new Set(wires);
  for (const w of wires) if (left.delete(w)) {
    const all = [w];
    for (const a of all) for (const b of left) if (isOn({ x: a.x1, y: a.y1 }, b) || isOn({ x: a.x2, y: a.y2 }, b) || isOn({ x: b.x1, y: b.y1 }, a) || isOn({ x: b.x2, y: b.y2 }, a)) { all.push(b); left.delete(b); }
    pieces.push({ wires: all });
  }
  return pieces;
}

/** The best line from one piece to the nearest of the others: short, with few corners, across few lines, and over nothing else. */
function wayFrom(l: Layout, net: string, a: Piece, others: Piece[], below: number): Way | null {
  const edge = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const r of [...areasOf(l), ...l.boxes.map(placeOf)]) { edge.x1 = Math.min(edge.x1, r.x1); edge.y1 = Math.min(edge.y1, r.y1); edge.x2 = Math.max(edge.x2, r.x2); edge.y2 = Math.max(edge.y2, r.y2); }
  const step = (edge.x2 - edge.x1) * (edge.y2 - edge.y1) > LARGE ? 2 * STEP : STEP;
  const marks = (own: (p: Point) => number, lo: number, hi: number) => {
    const all = new Set<number>([a, ...others].flatMap((p) => (p.stub ? [own(p.stub.port), own(p.stub.from)] : p.wires.flatMap((w) => [own({ x: w.x1, y: w.y1 }), own({ x: w.x2, y: w.y2 })]))));
    const ends = [...all]; // no step to the side is so small that it looks like a slip
    for (let v = Math.floor((lo - ROUND) / step) * step; v <= hi + ROUND; v += step) if (!ends.some((e) => Math.abs(e - v) < STEP - 2)) all.add(v);
    return [...all].sort((p, q) => p - q);
  };
  const xs = marks((p) => p.x, edge.x1, edge.x2), ys = marks((p) => p.y, edge.y1, edge.y2), W = xs.length, H = ys.length;
  // what may not be gone over: from one place to the next, to the right and down
  const shut = [new Uint8Array(W * H), new Uint8Array(W * H)] as const, over = [new Uint8Array(W * H), new Uint8Array(W * H)] as const, tight = [new Uint8Array(W * H), new Uint8Array(W * H)] as const;
  const first = (all: number[], v: number) => { let lo = 0, hi = all.length; while (lo < hi) { const m = (lo + hi) >> 1; if (all[m]! < v) lo = m + 1; else hi = m; } return lo; };
  /** Every step that goes into this area. */
  const close = (x1: number, y1: number, x2: number, y2: number, ways: [boolean, boolean] = [true, true], into = shut) => {
    for (let j = Math.max(0, first(ys, y1) - 1); j < H && ys[j]! < y2; j++) for (let i = Math.max(0, first(xs, x1) - 1); i < W && xs[i]! < x2; i++) {
      if (ways[0] && ys[j]! > y1 && (xs[i + 1] ?? Infinity) > x1) into[0][j * W + i] = 1;
      if (ways[1] && xs[i]! > x1 && (ys[j + 1] ?? Infinity) > y1) into[1][j * W + i] = 1;
    }
  };
  for (const e of l.elements) { const r = bodyOf(e); close(r.x1 - FREE, r.y1 - FREE, r.x2 + FREE, r.y2 + FREE); }
  for (const e of l.boxes) { const r = placeOf(e); close(r.x1 - FREE, r.y1 - FREE, r.x2 + FREE, r.y2 + FREE); }
  for (const t of textsOf(l)) { const r = labelBox(t); close(r.x1 - TIGHT, r.y1 - TIGHT, r.x2 + TIGHT, r.y2 + TIGHT); }
  for (const s of l.supplies) close(s.x - 12 - FREE, s.y - FREE, s.x + 12 + FREE, s.y + 12 + FREE);
  for (const p of [...l.ports, ...l.dots]) close(p.x - FREE, p.y - FREE, p.x + FREE, p.y + FREE);
  // it goes along no other line, and across one only where that goes on on both sides
  for (const w of l.wires) {
    const s = sideOf(w), mine = w.net === net, end = mine ? 0 : FREE;
    const area = (from: number, to: number, by: number) => (s.across ? [from, s.at - by, to, s.at + by] : [s.at - by, from, s.at + by, to]) as [number, number, number, number];
    close(...area(s.from - end, s.to + end, FREE), [s.across, !s.across]);
    if (mine) continue; // below
    close(...area(s.from, s.to, 2 * FREE), [s.across, !s.across], tight);
    for (const q of [s.from, s.to]) close(...area(q - FREE, q + FREE, 1), [!s.across, s.across]);
    const k = s.across ? 1 : 0, along = s.across ? ys : xs, beside = s.across ? xs : ys;
    for (let i = first(beside, s.from); i < beside.length && beside[i]! <= s.to; i++) for (let j = Math.max(0, first(along, s.at) - 1); j < along.length && along[j]! <= s.at; j++) {
      // a place on the line is half gone over with the step to it, and half with that from it
      const by = along[j]! === s.at ? 1 : along[j + 1] === undefined || along[j + 1]! < s.at ? 0 : along[j + 1] === s.at ? 1 : 2;
      over[k][s.across ? j * W + i : i * W + j]! += by;
    }
  }
  const ends = (p: Piece): Set<number> => {
    if (p.stub) { const { from: q, port } = p.stub, out = new Set<number>(); for (let i = first(xs, Math.min(q.x, port.x)); i < W && xs[i]! <= Math.max(q.x, port.x); i++) for (let j = first(ys, Math.min(q.y, port.y)); j < H && ys[j]! <= Math.max(q.y, port.y); j++) out.add(j * W + i); return out; }
    const out = new Set<number>(), near = (s: Side, v: number) => [s.from, s.to].every((q) => v === q || Math.abs(v - q) >= STEP);
    const shared = p.wires.filter((w) => !w.ref); // a lead goes away with its element
    for (const w of shared.length ? shared : p.wires) {
      const s = sideOf(w), all = s.across ? xs : ys, at = first(s.across ? ys : xs, s.at);
      for (let i = first(all, s.from); i < all.length && all[i]! <= s.to; i++) if (near(s, all[i]!)) {
        const q = s.across ? { x: all[i]!, y: s.at } : { x: s.at, y: all[i]! };
        if (!l.terminals.some((t) => t.x === q.x && t.y === q.y)) out.add(s.across ? at * W + i : i * W + at);
      }
    }
    return out;
  };
  const from = ends(a), to = new Map(others.flatMap((p, k) => [...ends(p)].map((n) => [n, k] as const)));
  // 1: it is on one of the net's own lines, 2: it may begin there, 4: it may end there; other places on them are not gone through
  const mark = new Uint8Array(W * H);
  for (const w of l.wires) if (w.net === net) { const s = sideOf(w), all = s.across ? xs : ys, at = first(s.across ? ys : xs, s.at); if ((s.across ? ys : xs)[at] === s.at) for (let i = first(all, s.from); i < all.length && all[i]! <= s.to; i++) mark[s.across ? at * W + i : i * W + at]! |= 1; }
  for (const n of from) mark[n]! |= 2;
  for (const n of to.keys()) mark[n]! |= 4;
  // the least that is left to go, as if there were nothing in the way
  const goals = others.map((_, k) => { const at = [...to].filter(([, q]) => q === k).map(([n]) => n), gx = at.map((n) => xs[n % W]!), gy = at.map((n) => ys[Math.floor(n / W)]!); return [Math.min(...gx), Math.max(...gx), Math.min(...gy), Math.max(...gy)] as const; });
  const rest = new Float64Array(W * H).fill(-1);
  const left = (n: number): number => {
    if (rest[n]! < 0) { const x = xs[n % W]!, y = ys[Math.floor(n / W)]!; rest[n] = Infinity; for (const [x1, x2, y1, y2] of goals) rest[n] = Math.min(rest[n]!, Math.max(0, x1 - x, x - x2) + Math.max(0, y1 - y, y - y2)); }
    return rest[n]!;
  };
  // a line that goes much further round than the drawing is wide and high would be harder to follow than a name
  const most = Math.min(below, edge.x2 - edge.x1 + edge.y2 - edge.y1 + MOST * CROSS);
  const best = new Float64Array(W * H * 2).fill(Infinity), back = new Int32Array(W * H * 2).fill(-1), crossed = new Uint8Array(W * H * 2), done = new Uint8Array(W * H * 2), keys: number[] = [], heap: number[] = [];
  const push = (c: number, n: number) => { let i = heap.length; for (; i; ) { const p = (i - 1) >> 1; if (keys[p]! <= c) break; keys[i] = keys[p]!; heap[i] = heap[p]!; i = p; } keys[i] = c; heap[i] = n; };
  const pop = (): number => {
    const top = heap[0]!, c = keys.pop()!, n = heap.pop()!, size = heap.length;
    if (size) { let i = 0; for (; ;) { let k = 2 * i + 1; if (k >= size) break; if (k + 1 < size && keys[k + 1]! < keys[k]!) k++; if (keys[k]! >= c) break; keys[i] = keys[k]!; heap[i] = heap[k]!; i = k; } keys[i] = c; heap[i] = n; }
    return top;
  };
  for (const n of from) for (const k of [0, 1]) { best[n * 2 + k] = 0; push(left(n), n * 2 + k); }
  while (heap.length) {
    const n = pop(), place = n >> 1, k = n & 1, c = best[n]!;
    if (done[n]) continue;
    done[n] = 1;
    if (mark[place]! & 4) {
      const corners: Point[] = [];
      for (let m = n; m >= 0; m = back[m]!) { const p = { x: xs[(m >> 1) % W]!, y: ys[Math.floor((m >> 1) / W)]! }, [q, r] = [corners.at(-1), corners.at(-2)]; if (q && r && ((p.x === q.x && q.x === r.x) || (p.y === q.y && q.y === r.y))) corners[corners.length - 1] = p; else if (!q || q.x !== p.x || q.y !== p.y) corners.push(p); }
      return { corners: corners.reverse(), cost: c, to: to.get(place)! };
    }
    const i = place % W, j = Math.floor(place / W);
    for (let way = 0; way < 4; way++) {
      const d = way >> 1, on = way & 1 ? -1 : 1, x = d ? i : i + on, y = d ? j + on : j;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const next = y * W + x, by = on > 0 ? place : next;
      if (shut[d]![by] || mark[next]! & 2 || (mark[next]! & 5) === 1) continue;
      const more = crossed[n]! + over[d]![by]!, cost = c + Math.abs(d ? ys[y]! - ys[j]! : xs[x]! - xs[i]!) * (tight[d]![by] ? 1.5 : 1) + (d !== k && back[n]! >= 0 ? BEND : 0) + (over[d]![by]! * CROSS) / 2;
      if (more > 2 * MOST || cost + left(next) >= most || cost >= best[next * 2 + d]!) continue;
      best[next * 2 + d] = cost; back[next * 2 + d] = n; crossed[next * 2 + d] = more; push(cost + left(next), next * 2 + d);
    }
  }
  return null;
}
