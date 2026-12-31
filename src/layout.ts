import { endsOf, GND, isBox, isLow, isChannel, isTransistor, type Diagnostic, type Doc, type Element, type Pin } from "./parse.ts";
import { arranged, endsAll, isChip, isWide, roomOf } from "./blocks.ts";
import { aboutPart, showLimits, showOf, showRails, showValue } from "./value.ts";
import { connectionsHold } from "./check.ts";
import { join } from "./join.ts";
import { logicOf, saidOf, timerOf } from "./logic.ts";
import { wordsOf } from "./words.ts";

// Rows of signals from left to right, supplies above them and ground below. How it goes about it: docs/inside.md.
const RAIL = 180, TOP = 50, BOTTOM = 270, ABOVE = 115, BELOW = 225;
const DECK = 110; // the line of a transistor's collector, over the row
const CHAIN = 90; // from one element to the next in a chain that stands on it
const DROP = 60; // from a line across of a matrix down to its keys
const HALF = 30; // from a symbol's middle to each of its ends
const VOLTS = "88.88 V"; // the longest a voltage beside a net is taken to be
const PAD = 70; // from a part's first pin to its top, and from its last to its bottom
const STEP = 22; // between lines that go down side by side
const GRID = 10; // one step of a `shift`
const APART = RAIL - DECK; // from a line to the gates over and under it, for the collectors of the two to meet

export type LabelClass = "id" | "v" | "n" | "net" | "pin" | "amp" | "state" | "letter";
export type Label = { cls: LabelClass; x: number; y: number; text: string; anchor: "start" | "middle" | "end"; after?: { cls: LabelClass; text: string }; /** Room for the voltage of this net, in a circuit that moves. */ of?: string };
export type Placed = { el: Element; x: number; y: number; vertical: boolean; flip: boolean; /** Drawn as in a mirror: in the right half of a bridge. */ mirror?: boolean; labels: Label[]; amp?: Label; state?: Label; /** From where to where its current is drawn, and the height of the arrow on it. */ span: [number, number]; arrow: number; /** Of one that is beside another in a row: from where to where on the row it goes round it, and the row's height. */ round?: { x1: number; x2: number; y: number; /** Where it begins, if not there. */ y1?: number }; /** The leads of a chip that are not on its row, each from its end to where it goes: which end, and its corners. */ leads?: { k: number; at: [number, number][] }[] };
/** `ref`: a wire that leads to that element alone. */
export type Wire = { net: string; x1: number; y1: number; x2: number; y2: number; ref?: string; soft?: boolean };
/** `k`: which end of a chip it is. */
export type Terminal = { ref: string; net: string; x: number; y: number; k?: number };
/** Of a display in a part: how wide and high a letter is, and how much there is around them. */
export const SCREEN = { wide: 11, high: 22, margin: 8 };
/** The size of a dot of one that has those. */
export const DOT = 2;
/** How large a display of so many columns and rows is, with its margin. */
export const screenOf = (s: { cols: number; rows: number; dots?: true }): [wide: number, high: number] => [2 * SCREEN.margin + s.cols * (s.dots ? DOT : SCREEN.wide), 2 * SCREEN.margin + s.rows * (s.dots ? 8 * DOT : SCREEN.high)];
export type Supply = { net: string; x: number; y: number; label?: Label; assumed: boolean; ref: string; /** What the line on it goes by, where a row begins there. */ of?: string };
/** `via`: where the line of a pin that is not at the end of its row leaves the row. */
export type BoxPin = { pin: Pin; y: number; states: Label[]; via?: { x: number; y: number } };
/** `id` is the part's name; a part drawn in more than one place has a number after it from the second on. */
export type Box = { /** How much further in the symbols of its pins are, for the names of those to have room. */ inset: number; id: string; part: string; pins: BoxPin[]; edge: number; dir: 1 | -1; width: number; /** How far in the lines of its pins go, where that is not all the way. */ inner?: number; /** The display in it, by its corner to the left and above. */ screen?: { x: number; y: number; cols: number; rows: number; dots?: true }; top: number; bottom: number; labels: Label[] };
export type Layout = {
  /** The height of each net's line across. */
  rails: Map<string, number>;
  elements: Placed[]; boxes: Box[]; wires: Wire[]; terminals: Terminal[]; dots: { x: number; y: number }[];
  ports: { net: string; x: number; y: number }[]; supplies: Supply[]; netLabels: Label[];
  /** Where a branch leaves the line of its net, and how low its own line is. */
  offs: { cut: Cut; net: string; x: number; y: number; to: number }[];
  /** The nets of a matrix of keys, whose lines are more than one across. */
  webs: string[];
  /** Lines that are joined to another by their name alone, which stands on both: what they go by here, and the net they are of. */
  aka: Map<string, string>;
  /** The nets whose lines would have been joined so, but for the room there was for a line between them. */
  joined: string[];
  /** Round what stands together for one thing, with its name. */
  frames: (Area & { refs: string[]; label: Label })[];
  bounds: { x: number; y: number; w: number; h: number };
};

const SIZE: Record<LabelClass, number> = { id: 15, v: 15, n: 12.5, net: 14, pin: 13, amp: 13, state: 13, letter: 17 };
const NAMESAKE = "\u2060"; // of no width: it tells lines of one name apart
/** A label's width without a font at hand: a little more than most fonts take. */
export function textWidth(text: string, cls: LabelClass): number {
  let em = 0;
  for (const c of text) em += c === NAMESAKE ? 0 : c.codePointAt(0)! > 0x2e7f ? 1 : /[MWmw]/.test(c) ? 0.9 : /[ .,:;|iIl]/.test(c) ? 0.33 : 0.62;
  return em * SIZE[cls];
}
export function labelBox(l: Label): { x1: number; y1: number; x2: number; y2: number } {
  const w = textWidth(l.text, l.cls) + (l.after ? 6 + textWidth(l.after.text, l.after.cls) : 0);
  const x = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
  return { x1: x, y1: l.y - SIZE[l.cls] * 0.8, x2: x + w, y2: l.y + SIZE[l.cls] * 0.2 };
}
/** What is taken off a net that too much is on for one line, to begin a line of its own under it: an element with all that is beyond it, a pin, or a transistor whose base or gate is there. */
type Cut = { net: string; el?: Element; pin?: Pin; q?: Element };
/** An end of an element, or a pin, that is taken away from its net altogether: it gets a line of its own, joined to the net by its name. */
type Parting = { part: Element | Pin; at: string };
/** The same, told by names, which stay the same as others are taken away: of an element or of a pin, and the net as the text has it. */
type Spot = { ref: string; pin?: string; net: string };
/** How many times other places for the names of lines are tried, once a circuit can be drawn: there may be some with which it needs fewer. So many for each of its parts, in all: what is large takes longer each time. */
const TRIES = 1500;
/** In how many of them lines are led round in place of the names, to see how it looks, again for each of its parts: that takes longer. */
const LOOKS = 250;
/** A net whose port there is no place for: its name is there all the same. */
type Bare = { port: string };
const notAtEnd = (port: string): string => `${port} is not at an end of the row: its port is not drawn`;
/** `way`: what may be taken off for the rest to be drawn. */
class CannotDraw extends Error { line: number; way?: Cut | Parting | Bare | undefined; constructor(line: number, message: string, way?: Cut | Parting | Bare) { super(message); this.line = line; this.way = way; } }
const partOf = (c: Cut): Parting => ({ part: c.el ?? c.pin ?? c.q!, at: c.net }), lineOf = (c: Cut): number => partOf(c).part.line;
const alike = (a: Element, b: Element) => endsOf(a).toSorted().join(" ") === endsOf(b).toSorted().join(" ");
const isCut = (cuts: Cut[], x: Element | Pin, net: string): boolean => cuts.some((c) => c.net === net && (c.pin === x || c.q === x || (c.el && "ref" in x && !isTransistor(x) && alike(c.el, x)) || c.el === x));

/** Where everything goes. Null, with an error told, when this arrangement cannot hold the circuit. */
/** `live` keeps room for what a moving page writes in: currents, and what is on or off. */
export function layout(doc: Doc, live = false): { layout: Layout | null; diagnostics: Diagnostic[] } {
  const diagnostics: Diagnostic[] = [];
  /** A branch is taken off only where the circuit cannot be drawn without, and a line is joined by its name only where that does not do either. */
  const place = (doc: Doc, told: Diagnostic[], live: boolean): Layout => {
    // where the lines of a chip cannot be drawn as they are, it stands on its own, with names at all its ends
    for (const alone = new Set<string>(), chips = doc.elements.filter(isChip); ;) {
      try { return placeAs(doc, told, live, alone); } catch (e) {
        const left = chips.filter((c) => !alone.has(c.ref)), next = e instanceof CannotDraw && (left.find((c) => c.line === e.line) ?? left[0]);
        if (!next) throw e;
        alone.add(next.ref);
      }
    }
  };
  const placeAs = (doc: Doc, told: Diagnostic[], live: boolean, alone: ReadonlySet<string>): Layout => {
    const { written, doc: drawn, aka } = arranged(doc, NAMESAKE, alone);
    const first = placeFrom(drawn, written, aka, live, [], Infinity)!;
    let tries = 0, best = first;
    const size = drawn.elements.length + drawn.pins.length;
    const spots = (nets: Set<string>): Spot[] => [...drawn.elements.flatMap((e) => e.nets.filter((n) => nets.has(n)).map((net): Spot => ({ ref: e.ref, net }))), ...drawn.pins.filter((p) => nets.has(p.net)).map((p): Spot => ({ ref: p.part, pin: p.name, net: p.net }))];
    const same = (a: Spot, b: Spot) => a.ref === b.ref && a.pin === b.pin && a.net === b.net;
    // one name less: without one of them, or with one that takes the place of two
    for (let better = true; better && best.spots.length > 1;) {
      better = false;
      const now = best.spots, others = spots(new Set(now.map((x) => x.net))).filter((x) => !now.some((y) => same(x, y)));
      const ways = [...now.map((_, i) => now.filter((_, k) => k !== i)), ...now.flatMap((_, i) => now.slice(i + 1).flatMap((_, j) => others.map((x) => [...now.filter((_, k) => k !== i && k !== i + 1 + j), x])))];
      for (const start of ways) {
        if (tries++ >= TRIES / size) break;
        try { const next = placeFrom(drawn, written, aka, live, start, now.length - 1); if (next) { best = next; better = true; break; } } catch (e) { if (!(e instanceof CannotDraw)) throw e; }
      }
    }
    // then with lines after all, where there is room for them between what is drawn
    const held = new Set(written.ports.keys()), lined = (b: typeof best) => ({ by: b, l: join(written, b.layout, held) });
    let { by, l } = lined(best);
    if (first !== best && l.aka.size) { const more = lined(first); if (more.l.aka.size < l.aka.size) ({ by, l } = more); }
    // a part that is drawn in more than one place may be in one with other ends apart, or a few more, and lines to those
    const parts = new Set(l.boxes.map((b) => b.part)).size;
    if (l.joined.length && l.boxes.length > parts) {
      const ends = spots(new Set(drawn.elements.flatMap((e) => e.nets).filter((n) => n !== GND && !doc.power.has(n))));
      let now = { by, l }, looked = 0, led = 0;
      for (let better = true; better && now.l.boxes.length > parts;) {
        better = false;
        if (led >= LOOKS / size) break;
        const has = now.by.spots, others = ends.filter((x) => !has.some((y) => same(x, y)));
        for (const start of [...others.map((x) => [...has, x]), ...has.flatMap((_, k) => others.map((x) => has.with(k, x)))]) {
          if (looked++ >= TRIES / 2 / size) break;
          try {
            const next = placeFrom(drawn, written, aka, live, start, has.length + 1);
            if (!next || next.layout.boxes.length > now.l.boxes.length || easeOf(next.layout) >= easeOf(now.l)) continue; // its lines are still to come
            if (led++ >= LOOKS / size) break;
            const more = lined(next);
            if (more.l.aka.size <= now.l.aka.size && easeOf(more.l) < easeOf(now.l)) { now = more; better = true; break; }
          } catch (e) { if (!(e instanceof CannotDraw)) throw e; }
        }
      }
      if (now.l.boxes.length < l.boxes.length) ({ by, l } = now);
    }
    told.push(...by.told);
    return l.joined.length ? { ...l, bounds: boundsOf(l) } : l;
  };
  /** The circuit with names at these ends of lines, and at as many more as it takes; null where that comes to more than `most`. */
  const placeFrom = (doc: Doc, written: Doc, first_: ReadonlyMap<string, string>, live: boolean, start: Spot[], fewest: number): { layout: Layout; told: Diagnostic[]; spots: Spot[] } | null => {
    const aka = new Map(first_), most = aka.size + 15, bare: Diagnostic[] = [], spots: Spot[] = [], told: Diagnostic[] = [], drawn = doc;
    let first: CannotDraw | undefined;
    const part = ({ part, at }: Parting) => {
      const own = at + NAMESAKE.repeat(aka.size + 1), net = aka.get(at) ?? at;
      spots.push({ ref: "ref" in part ? part.ref : part.part, ...(!("ref" in part) && { pin: part.name }), net: at.includes(NAMESAKE) && drawn.elements.some((e) => e.nets.includes(at)) ? at : net });
      aka.set(own, net);
      // what is left alone at the other end shows that it goes on, too
      const left = doc.elements.flatMap((x) => x.nets).filter((n) => n === at).length + doc.pins.filter((p) => p.net === at).length - 1, ports = new Map(doc.ports).set(own, 0);
      if (!left) ports.delete(at); else if (left < 2 && !ports.has(at)) ports.set(at, 0);
      doc = "ref" in part
        ? { ...doc, ports, elements: apartIn(doc.elements, part, at, own) }
        : { ...doc, ports, pins: doc.pins.map((x) => (x === part ? { ...x, net: own } : x)) };
    };
    for (const { ref, pin, net } of start) {
      const its = pin === undefined ? doc.elements.find((e) => e.ref === ref && e.nets.includes(net)) : doc.pins.find((p) => p.part === ref && p.name === pin && p.net === net);
      if (!its) return null;
      part({ part: its, at: net });
    }
    for (let cuts: Cut[] = []; ;) {
      const own: Diagnostic[] = [];
      try {
        const l = placeWith(doc, own, live, cuts), last = cuts.at(-1);
        // where a line of its own comes out wrong, a name does instead; what is shifted too far is seen to later
        if (last && !doc.hints.some((h) => h.shift) && !connectionsHold(doc, l)) throw new CannotDraw(lineOf(last), `what is on ${last.net} parts in a place where that is not drawn yet`, partOf(last));
        if (aka.size) {
          const whole = underNames(l, aka);
          if (!connectionsHold(doc, l) || !connectionsHold(written, whole)) { first ??= new CannotDraw(0, "the drawing does not match the connections (a fault in WireGlyph)"); first.way = undefined; throw first; }
          told.push(...own.filter((d) => ![...aka].flat().some((n) => d.message === notAtEnd(n))), ...bare); // a name says where such a one goes on
          return { layout: whole, told, spots };
        }
        told.push(...own, ...bare);
        return { layout: l, told, spots };
      } catch (e) {
        if (!(e instanceof CannotDraw)) throw e;
        if (e.way && "net" in e.way && cuts.length <= 30) { cuts.push(e.way); continue; }
        if (e.way && "port" in e.way) {
          const { port } = e.way;
          if (!port.includes(NAMESAKE) && written.ports.has(port)) bare.push({ line: written.ports.get(port)!, severity: "warning", message: notAtEnd(port) });
          doc = { ...doc, ports: new Map([...doc.ports].filter(([n]) => n !== port)) };
          continue;
        }
        first ??= e;
        // a line without a name of its own cannot be found again by it
        if (!e.way || "net" in e.way || aka.size > most || e.way.at.startsWith("_")) throw first;
        if (spots.length >= fewest) return null;
        part(e.way);
        cuts = [];
      }
    }
  };
  try {
    const shifted = doc.hints.some((h) => h.shift);
    let out: Layout | null = null;
    try { out = (shifted ? null : facing(doc, live, place)) ?? place(doc, diagnostics, live); } catch (e) { if (!shifted || !(e instanceof CannotDraw)) throw e; } // it may be the shifts that keep it from being drawn
    if (!out || !connectionsHold(doc, out)) {
      // hints move things about; they never change what is connected
      const unshifted = place({ ...doc, hints: doc.hints.filter((h) => !h.shift) }, [], live);
      diagnostics.push({ line: doc.hints[0]?.line ?? 0, severity: "warning", message: "the shifts in @layout would join or part nets: drawn without them" });
      out = unshifted;
      if (!connectionsHold(doc, out)) throw new CannotDraw(0, "the drawing does not match the connections (a fault in WireGlyph)");
    }
    if (doc.frames.length) { out = { ...out, frames: framed(doc, out, diagnostics) }; out.bounds = boundsOf(out); }
    return { layout: out, diagnostics };
  } catch (e) {
    if (!(e instanceof CannotDraw)) throw e;
    diagnostics.push({ line: e.line, severity: "error", message: e.message });
    return { layout: null, diagnostics };
  }
}

/** Two transistors that share nothing but the line of their emitters, as in a differential pair, face each other: one side is drawn as ever, the other is turned over and stands to its right. Null where a circuit is not like that. */
function facing(doc: Doc, live: boolean, place: (doc: Doc, told: Diagnostic[], live: boolean) => Layout): Layout | null {
  const isSignal = (n: string) => n !== GND && !doc.power.has(n), all = doc.elements.filter((e) => e.kind === "Q" || (e.kind === "M" && e.nets.length > 2));
  for (const [k, one] of all.entries()) for (const other of all.slice(k + 1)) {
    const net = one.nets[2]!;
    if (other.nets[2] !== net || !isSignal(net) || one.kind !== other.kind || one.p !== other.p || one.nets[1] === other.nets[1] || doc.ports.has(net) || doc.pins.some((p) => p.net === net)) continue;
    // all that hangs together with the other one, without that line
    const nets = new Set<string>(), half = new Set<Element>([other]);
    for (let more = true; more;) {
      more = false;
      for (const e of half) for (const n of [...e.nets, ...(e.from?.nets ?? [])]) if (isSignal(n) && n !== net && !nets.has(n)) { nets.add(n); more = true; }
      for (const e of doc.elements) if (!half.has(e) && [...e.nets, ...(e.from?.nets ?? [])].some((n) => nets.has(n))) { half.add(e); more = true; }
    }
    if (half.has(one) || [...half].some((e) => e !== other && e.nets.includes(net)) || doc.pins.some((p) => nets.has(p.net))) continue;
    const part = (keep: (e: Element) => boolean, ports: Doc["ports"]): Doc => ({ ...doc, elements: doc.elements.filter(keep), ports, frames: [], pins: keep(other) ? [] : doc.pins });
    const mine = new Map([...doc.ports].filter(([n]) => nets.has(n))), rest = new Map([...doc.ports].filter(([n]) => !nets.has(n)));
    let left: Layout, right: Layout;
    try { left = place(part((e) => !half.has(e), rest), [], live); right = place(part((e) => half.has(e), new Map([...mine, [net, 0]])), [], live); } catch (e) { if (e instanceof CannotDraw) return null; throw e; }
    const isIts = (t: Label) => (t.cls === "net" && t.text === net) || t.of === net;
    const end = right.ports.find((p) => p.net === net), low = left.rails.get(net), from = left.terminals.find((t) => t.ref === one.ref && t.net === net);
    if (!end || low === undefined || !from || left.aka.size || right.aka.size || left.boxes.some((b) => b.dir > 0)) continue;
    const place_ = mirrored(right, Math.ceil((extent(left).x2 + 40 + extent(right).x2) / 10) * 10), dy = low - end.y;
    const out: Layout = { ...left, rails: new Map(left.rails), elements: [...left.elements], wires: [...left.wires], terminals: [...left.terminals], dots: [...left.dots], ports: [...left.ports], supplies: [...left.supplies], netLabels: left.netLabels.filter((t) => !isIts(t)), offs: [...left.offs], webs: [...left.webs], aka: new Map() };
    const port = place_.ports.find((p) => p.net === net)!, begins = Math.max(...left.wires.filter((w) => w.net === net && w.y1 === low && w.y2 === low).flatMap((w) => [w.x1, w.x2]), from.x);
    const solid = [...left.elements.map(bodyOf), ...textsOf(left).filter((t) => !isIts(t)).map(labelBox), ...left.wires.filter((w) => w.net !== net).map((w) => ({ x1: Math.min(w.x1, w.x2), x2: Math.max(w.x1, w.x2), y1: Math.min(w.y1, w.y2), y2: Math.max(w.y1, w.y2) }))];
    if (solid.some((a) => a.x2 > begins + 4 && a.x1 < port.x && a.y1 - 4 < low && low < a.y2 + 4)) continue;
    place_.ports = place_.ports.filter((p) => p !== port);
    place_.netLabels = place_.netLabels.filter((t) => !isIts(t));
    add(out, place_, dy);
    out.wires.push({ net, x1: begins, y1: low, x2: port.x, y2: low });
    const x = (begins + port.x) / 2, volts = left.netLabels.find((t) => t.of === net);
    if (!net.startsWith("_")) out.netLabels.push({ cls: "net", x, y: low - 9, text: net, anchor: "middle" });
    if (volts) out.netLabels.push({ ...volts, x, y: low + 15, anchor: "middle" });
    if (left.wires.some((w) => w.net === net && w.x1 === w.x2 && w.x1 === begins && Math.max(w.y1, w.y2) > low) && !out.dots.some((d) => d.x === begins && d.y === low)) out.dots.push({ x: begins, y: low });
    out.bounds = boundsOf(out);
    if (connectionsHold(doc, out)) return out;
  }
  return null;
}
/** One element with one of its ends on another net; what is drawn round a chip goes with it. */
function apartIn(all: Element[], part: Element, at: string, own: string): Element[] {
  const onto = (x: Element): Element => ({ ...x, nets: x.nets.with(x.nets.lastIndexOf(at), own) as Element["nets"] }), k = part.nets.lastIndexOf(at);
  const kin = new Map((k === 1 ? part.block?.sides.flatMap((s) => (s.as === "back" ? s.own.filter((x) => x.nets.includes(at)) : [])) ?? [] : []).map((x) => [x, onto(x)]));
  const moved: Element = { ...onto(part), ...(part.block && { block: { ...part.block, sides: part.block.sides.map((s) => ({ ...s, own: s.own.map((x) => kin.get(x) ?? x) })) } }) };
  return all.map((x) => (x === part ? moved : kin.get(x) ?? x));
}
/** The drawing with every line under the name of its net again. */
function underNames(l: Layout, aka: Map<string, string>): Layout {
  const real = (net: string) => aka.get(net) ?? net;
  const kOf = (t: Terminal): number => l.elements.find((e) => e.el.ref === t.ref)?.el.nets.indexOf(t.net) ?? -1; // two of its ends may be on one net
  return { ...l, aka, wires: l.wires.map((w) => ({ ...w, net: real(w.net) })), terminals: l.terminals.map((t) => ({ ...t, net: real(t.net), ...(t.k === undefined && kOf(t) >= 0 && { k: kOf(t) }) })),
    netLabels: l.netLabels.map((t) => ({ ...t, text: real(t.text), ...(t.of !== undefined && { of: real(t.of) }) })) };
}

function placeWith(doc: Doc, diagnostics: Diagnostic[], live: boolean, cuts: Cut[]): Layout {
  const warn = (line: number, message: string) => { if (!diagnostics.some((d) => d.line === line && d.message === message)) diagnostics.push({ line, severity: "warning", message }); };
  const isSignal = (n: string) => n !== GND && !doc.power.has(n);
  const low = (n: string) => isLow(doc, n);
  const above: Element[] = [], below: Element[] = [], series: Element[] = [], across: Element[] = [];
  // a MOSFET from one signal to another, its gate on a supply, lies in its row
  const lies = (e: Element) => isChannel(e) && endsOf(e).every(isSignal) && doc.power.has(e.nets[1]);
  const uppers = stages(doc, collectorSides(doc, doc.elements.filter((e) => isTransistor(e) && !lies(e)), isSignal, cuts), cuts), aloft = new Set(uppers.flatMap((u) => [...u.nets]));
  for (const u of uppers) if (u.leads) aloft.delete(u.q.nets[0]);
  const tails = tailsOf(doc, uppers, isSignal), hung = new Set([...tails.flatMap((t) => t.elements), ...doc.elements.flatMap((e) => e.block?.sides.flatMap((s) => s.own) ?? [])]); // the last are drawn round a chip
  for (const s of doc.elements.flatMap((e) => e.block?.sides ?? [])) if (s.as === "leg" || s.as === "back") aloft.add(s.net);
  for (const j of tails.flatMap((t) => t.joints)) aloft.add(j);
  // on an end of a potentiometer that is on neither a supply nor ground: the one element that goes on from there to one, in line with it, or else its name
  const legs = new Map<string, Element | null>(), legOf = (net: string) => legs.get(net), volts = (net: string): number => (net === GND ? -1 : doc.power.get(net) ?? (legOf(net) ? volts(endsOf(legOf(net)!).find((n) => n !== net)!) : 0));
  for (const e of doc.elements) if (e.kind === "VR") {
    if (!isSignal(e.nets[1])) throw new CannotDraw(e.line, `${e.ref}: only a potentiometer with its wiper on a net is drawn for now`);
    // of two ends that both go to ground one is on top, and ground is never there
    const lows = endsOf(e).every((end) => low(end) || doc.elements.some((x) => x !== e && !isTransistor(x) && x.nets.includes(end) && x.nets.some(low)));
    for (const end of endsOf(e)) if (isSignal(end)) {
      const [next, ...more] = doc.elements.filter((x) => x !== e && x.nets.includes(end)), pinned = doc.pins.some((p) => p.net === end);
      const leg = next && !lows && !more.length && !pinned && !doc.ports.has(end) && !isTransistor(next) && next.kind !== "VR" && !isChip(next) && !isSignal(endsOf(next).find((n) => n !== end)!) ? next : null;
      if (!leg && (next || pinned)) throw new CannotDraw(e.line, `more than one element that goes to a supply or to GND is on ${end}, an end of ${e.ref}: not drawn yet`, { part: e, at: end });
      legs.set(end, leg); aloft.add(end);
      if (leg) hung.add(leg);
    }
  }
  for (const e of doc.elements) {
    if (e.kind === "VR") continue; // it is at the beginning of its row
    if (hung.has(e) || uppers.some((u) => u.elements.has(e))) continue;
    const [s, g] = [e.nets.filter(isSignal).length, e.nets.some(low)];
    if (s === 2) series.push(e);
    else if (s === 1) (g ? below : above).push(e);
    else across.push(e);
  }
  for (const { bridge } of uppers) {
    const up = bridge?.sense && (above.find((e) => e.nets.includes(bridge.sense!)) ?? tails.find((t) => t.up && t.net === bridge.sense)?.elements[0]);
    if (up) throw new CannotDraw(up.line, `${up.ref} goes from ${bridge.sense}, under ${bridge.left.q.ref} and ${bridge.right.q.ref}, to a supply: not drawn yet`, { part: up, at: bridge.sense! });
  }
  const grids = gridsOf(doc, series, above, below), meshed = new Set(grids.flatMap((g) => [...g.across, ...g.down, ...g.leads.flatMap((d) => d?.far ?? []), ...g.cells.flatMap((c) => c.joint ?? [])]));
  for (const g of grids) {
    for (const e of g.cells.flatMap((c) => c.elements)) series.splice(series.indexOf(e), 1);
    for (const e of g.tops) if (e) above.splice(above.indexOf(e), 1);
    for (const d of g.leads) if (d) series.splice(series.indexOf(d.via), 1);
  }
  const nets = [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net), ...doc.ports.keys()].filter((n) => isSignal(n) && !aloft.has(n) && !meshed.has(n)))];
  const tied = doc.pins.filter((p) => !isSignal(p.net)); // held at a supply or at ground
  if (!nets.length && !across.length && !tied.length && !grids.length && !uppers.length) throw new CannotDraw(0, "there is no circuit here");
  for (const p of tied) if (p.kind === "output" || p.kind === "open-drain") throw new CannotDraw(p.line, `${p.part}.${p.name} is on ${p.net}, which nothing can drive: such a pin is an input, analog or power`);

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

  const rows = rowsOf(doc, nets, series, uppers, side, tied, cuts, grids, warn), offsAt = (net: string) => rows.filter((r) => r.off?.net === net).map((r) => r.off!).reverse(); // the last of them goes down furthest left
  for (const u of uppers) if (u.foot) {
    // it is under what hangs from the collector, and what stands on it is under a line that goes on from there
    const nets = u.foot.steps.map((s) => s.net), stood = Math.max(0, ...(u.high ? below : above).filter((e) => e.nets.some((n) => nets.includes(n))).map(() => 1), ...tails.filter((t) => t.up !== u.high && nets.includes(t.net)).map((t) => t.elements.length));
    u.depth = Math.max(BOTTOM + (u.down.length ? 60 + CHAIN * Math.max(...u.down.map((c) => c.joints.length)) : 0), (u.pin || u.port) && stood ? DECK + 100 + CHAIN * stood : 0);
  }
  const blank = (): Layout => ({ rails: new Map(), elements: [], boxes: [], wires: [], terminals: [], dots: [], ports: [], supplies: [], netLabels: [], offs: [], webs: [], aka: new Map(), joined: [], frames: [], bounds: { x: 0, y: 0, w: 0, h: 0 } });
  let out = blank(), upper: Upper | undefined;
  const wire = (net: string, x1: number, y1: number, x2: number, y2: number, e?: Element) => { if (x1 !== x2 || y1 !== y2) out.wires.push({ net, x1, y1, x2, y2, ...(e && { ref: e.ref, soft: e.assumed }) }); };
  /** Puts a net's name in its place and, where the circuit moves, room for its voltage: under it, or under the line where the name is over that, or after it where there is no room lower down. */
  const name = (l: Label, after = false, under = l.anchor === "middle" ? 24 : 17) => {
    out.netLabels.push(l);
    if (live) out.netLabels.push({ cls: "amp", x: l.x + (after ? textWidth(l.text, "net") + 7 : 0), y: l.y + (after ? 0 : under), text: VOLTS, anchor: l.anchor, of: l.text });
    return Math.max(...out.netLabels.slice(live ? -2 : -1).map((l) => labelBox(l).x2));
  };
  const nameWidth = (net: string) => Math.max(textWidth(net, "net"), live ? textWidth(VOLTS, "amp") : 0);
  const L = wordsOf(doc), longest = (...of: string[]) => of.reduce((a, b) => (textWidth(b, "state") > textWidth(a, "state") ? b : a));
  // these two pairs have a place of a fixed size: beside a transistor in a part, and before the waves
  for (const [key, cls, room] of [["on", "state", 40], ["off", "state", 40], ["closed", "n", 56], ["open", "n", 56]] as const)
    if (live && doc.words[key] !== undefined && textWidth(L(key), cls) > room) warn(doc.wordLines.get(key) ?? 0, `"${L(key)}" is long for the word ${key}: it may lie over something`);
  const assumedText = (e: Element) => {
    const most = showLimits(e.kind === "F" && e.max.A === e.value ? { ...e.max, A: undefined } as Element["max"] : e.max);
    return [!e.assumed ? e.note : e.note ? L("assumedNote", e.note) : L("assumed"), most && L("rated", most)].filter(Boolean).join(" / ");
  };
  const valueText = (e: Element) => (e.by ? `${e.by.of} ${e.by.unit === "V" ? "≥ " : ""}${showValue(e.by.at, e.by.unit)}${e.ohms ? ` (${showValue(e.ohms, "Ω")})` : ""}` : e.inner ? e.inner.name : e.value !== null ? showOf(e, e.value) : e.kind === "ID" ? e.chip!.form : [timerOf(e.chip?.form) ? e.chip!.form : "", e.chip?.high ? showRails(e.chip.low, e.chip.high) : ""].filter(Boolean).join(" "));

  const labelsOf = (e: Element, x: number, y: number, vertical: boolean): Label[] => {
    const v = valueText(e), note = assumedText(e), [dx, dy] = shiftOf.get(e.ref + ".label") ?? [0, 0];
    const id: Label = { cls: "id", x, y, text: e.ref, anchor: "start" };
    const ls: Label[] = [id];
    if (isChip(e)) { // over it, its note between
      const top = y + roomOf(e).y1 - 7;
      Object.assign(id, { anchor: "middle", y: note ? top - 17 : top, ...(v && { after: { cls: "v", text: v } }) });
      if (note) ls.push({ cls: "n", x, y: top, text: note, anchor: "middle" });
    } else if (!vertical && isTransistor(e)) { // its gate goes up
      Object.assign(id, { anchor: "middle", y: y + 44, ...(v && { after: { cls: "v", text: v } }) });
      if (note) ls.push({ cls: "n", x, y: y + 62, text: note, anchor: "middle" });
    } else if (e.kind === "VR") { // on the side away from its wiper
      Object.assign(id, { anchor: "end", x: x - 18, y: y - 4 });
      if (v) ls.push({ cls: "v", x: x - 18, y: y + 15, text: v, anchor: "end" });
      if (note) ls.push({ cls: "n", x: x - 18, y: y + (v ? 34 : 15), text: note, anchor: "end" });
    } else if (!vertical) {
      Object.assign(id, { anchor: "middle", y: y - 20 });
      if (v) id.after = { cls: "v", text: v };
      if (note) ls.push({ cls: "n", x, y: y + (isDeep(e) ? 44 : 30), text: note, anchor: "middle" });
    } else {
      const left = isDeep(e);
      const lx = left ? x - 42 : x + (e.kind === "C" ? 24 : isBox(e) ? 32 : e.form === "triac" ? 26 : 20), lines: Label[] = [];
      if (v) lines.push({ cls: "v", x: lx, y: y + 15, text: v, anchor: "start" });
      if (note) lines.push({ cls: "n", x: lx, y: y + (v ? 34 : 14), text: note, anchor: "start" });
      Object.assign(id, { x: lx, y: lines.length ? y - 4 : y + 5 });
      ls.push(...lines);
      if (left) for (const l of ls) l.anchor = "end";
      if (v && note && isTransistor(e)) for (const l of ls) l.y -= 12; // and with its state it has four
      else if (v && note && y < RAIL) for (const l of ls) l.y -= 10; // three lines above the row keep clear of the names on it
    }
    for (const l of ls) { l.x += dx; l.y += dy; }
    return ls;
  };
  const liveOf = (e: Element, x: number, y: number, vertical: boolean): { amp?: Label; state?: Label } => {
    if (!live || e.kind === "C" || isChip(e)) return {};
    const states = longest(L("on"), L("off"), L("partly"), L("over"), ...(e.kind === "M" && isChannel(e) ? [L("diode")] : []));
    if (isTransistor(e)) return { state: vertical ? { cls: "state", x: x + (e.form === "triac" ? 22 : 16), y: y + (assumedText(e) ? (valueText(e) ? 39 : 31) : 34), text: states, anchor: "start" } : { cls: "state", x, y: y + (assumedText(e) ? 80 : 62), text: states, anchor: "middle" } };
    const deep = isDeep(e), under = y + (deep ? 44 : 30) + (assumedText(e) ? 16 : 0);
    if (e.kind === "SW") return { state: vertical ? { cls: "state", x: x - (e.by ? 20 : 42), y: y + (e.by ? 5 : assumedText(e) ? 29 : 22), text: longest(L("closed"), L("open")), anchor: "end" } : { cls: "state", x, y: under, text: longest(L("closed"), L("open")), anchor: "middle" } };
    const text = "88.88 mA";
    if (e.kind === "MOT") return vertical ? { amp: { cls: "amp", x: x - 18, y: y - 4, text, anchor: "end" }, state: { cls: "state", x: x - 18, y: y + 15, text: L("turns", 100), anchor: "end" } } : { amp: { cls: "amp", x, y: under, text, anchor: "middle" }, state: { cls: "state", x, y: under + 17, text: L("turns", 100), anchor: "middle" } };
    if (e.kind === "VR") return { amp: { cls: "amp", x: x - 18, y: y + (assumedText(e) ? 52 : 34) - (valueText(e) ? 0 : 19), text, anchor: "end" } };
    return { amp: !vertical ? { cls: "amp", x, y: under, text, anchor: "middle" } : deep ? { cls: "amp", x: x + 20, y: y + 5, text, anchor: "start" } : { cls: "amp", x: x - (isBox(e) ? 30 : e.kind === "REF" ? 24 : 18), y: y + 5, text, anchor: "end" } };
  };
  /** How far an upright element and its labels reach to either side of its wire. */
  const reach = (e: Element): [number, number] => {
    let l = isBox(e) ? 28 : 16, r = l;
    for (const b of [...labelsOf(e, 0, 0, true), ...Object.values(liveOf(e, 0, 0, true))].map(labelBox)) { l = Math.max(l, -b.x1); r = Math.max(r, b.x2); }
    const p = e.nets.find((n) => doc.power.has(n));
    if (p && !isTransistor(e)) { const b = labelBox(supplyLabel(p, 0, 0)); l = Math.max(l, -b.x1); r = Math.max(r, b.x2); }
    return [l, r];
  };
  /** Its words, over its line or, at the foot, under it. */
  const supplyAt = (net: string, x: number, y: number): Label => { const l = supplyLabel(net, x, y); return low(net) ? { ...l, y: y + 24 } : l; };
  const supplyLabel = (net: string, x: number, y: number): Label => ({ cls: "id", x, y: y - 10, text: net, anchor: "middle", after: { cls: "v", text: showValue(doc.power.get(net)!, "V") } });

  /** The supply or ground that a line of its own by that name is on. */
  const heldAt = (net: string): string | undefined => { const n = net.includes(NAMESAKE) ? net.replaceAll(NAMESAKE, "") : net; return n !== net && !isSignal(n) ? n : undefined; };
  const snap = (x: number) => Math.ceil(x / 10) * 10;
  const upright = (e: Element, x: number, y: number, topNet: string, y1: number, y2: number) => {
    const flip = e.nets[0] !== topNet;
    out.elements.push({ el: e, x, y, vertical: true, flip, labels: labelsOf(e, x, y, true), ...liveOf(e, x, y, true), span: [y1, y2], arrow: y < RAIL ? Math.min(y1 + 18, y - 37) : y2 - (e.nets.includes(GND) ? 12 : 7) });
    const [a, b] = flip ? [e.nets[1], e.nets[0]] : [e.nets[0], e.nets[1]];
    out.terminals.push({ ref: e.ref, net: a, x, y: y - HALF }, { ref: e.ref, net: b, x, y: y + HALF });
    if (doc.power.has(a)) { out.supplies.push({ net: a, x, y: y1, label: supplyLabel(a, x, y1), assumed: e.assumed, ref: e.ref }); }
    if (b === GND) { out.supplies.push({ net: GND, x, y: y2, assumed: e.assumed, ref: e.ref }); }
    else if (doc.power.has(b)) { out.supplies.push({ net: b, x, y: y2, label: { ...supplyLabel(b, x, y2), y: y2 + 24 }, assumed: e.assumed, ref: e.ref }); } // between two supplies: its words are under the line there
    wire(a, x, y1, x, y - HALF, e); wire(b, x, y + HALF, x, y2, e);
  };
  const within = (e: Element, value: number, lo: number, hi: number) => {
    if (value < lo || value > hi) warn(doc.hints.find((h) => h.target === e.ref && h.shift)?.line ?? 0, `${e.ref} is shifted as far as it can go`);
    return Math.min(hi, Math.max(lo, value));
  };
  const box = (id: string, pins: { pin: Pin; y: number; via?: { x: number; y: number } }[], edge: number, dir: 1 | -1): Box => {
    /** The longest it shows. */
    const number = (p: Pin) => (p.sets ? "888.8 mA" : p.reads ? (p.reads.from === undefined || p.reads.step >= 1e-3 ? "88.888 V" : "-888.88 mV") : String(2 ** (p.bits ?? 1) - 1));
    const said = (p: Pin) => (p.kind === "input" ? saidOf(doc.parts.get(p.part)?.type, p.name, doc.pins.some((q) => q.part === p.part && q.name === "CONT"))?.[1] : undefined) ?? "High";
    const inset = Math.ceil(Math.max(0, ...pins.map(({ pin: p }) => (p.kind === "power" || p.kind === "open-drain" ? 0 : textWidth(p.name, "pin") - 40))));
    const inner = (p: Pin) => (p.kind === "power" ? 20 + textWidth(p.name, "pin") : p.kind === "open-drain" ? 77 : p.kind === "analog" ? 92 + inset + (live ? 12 + textWidth(number(p), "state") : 0) : 84 + inset + (live && (p.note || said(p) !== "High") ? 12 + Math.max(28, textWidth(said(p), "state")) : 0)), part = pins[0]!.pin.part;
    const about = doc.parts.get(part), supply = aboutPart(about), rated = about && showLimits(about.max) ? L("ratedPins", showLimits(about.max)) : "";
    const width = Math.max(170, textWidth(part, "id") + (supply ? 6 + Math.max(...[about!.warm, ...doc.show.sliders.flatMap((s) => (s.refs.includes(part) ? [s.from, s.to] : []))].map((t) => textWidth(aboutPart(about, t), "v"))) : 0) + 60, textWidth(rated, "n") + 50, ...pins.map(({ pin: p }) => inner(p) + textWidth(p.note, "n") + 30));
    const inward = dir < 0 ? "end" : "start", outward = dir < 0 ? "start" : "end", top = pins[0]!.y - PAD, end = pins.at(-1)!;
    const labels: Label[] = [{ cls: "id", x: edge + dir * 14, y: top + 25, text: part, anchor: inward, ...(supply && { after: { cls: "v", text: supply } }) }];
    if (rated) labels.push({ cls: "n", x: edge + dir * 14, y: top + 42, text: rated, anchor: inward });
    const placed = pins.map(({ pin: p, y, via }): BoxPin => {
      const od = p.kind === "open-drain", up = p.kind === "power" ? 5 : -9; // with no line inside, its name is beside the end of the one outside
      labels.push({ cls: "pin", x: edge + dir * 10, y: y + up, text: p.name, anchor: inward });
      if (p.note) labels.push({ cls: "n", x: edge + dir * (width - 16), y: y + (od ? 33 : up), text: p.note, anchor: outward });
      const states: Label[] = !live || p.kind === "power" ? [] : od
        ? [{ cls: "state", x: edge + dir * (width - 16), y: y + 61, text: "Low", anchor: outward }, { cls: "state", x: edge + dir * 40, y: y + 47, text: longest(L("on"), L("off")), anchor: outward }]
        : [{ cls: "state", x: edge + dir * ((p.kind === "analog" ? 100 : 92) + inset), y: y - 9, text: p.kind === "analog" ? number(p) : p.tap === "w" ? "256 / 256" : said(p), anchor: inward }];
      return { pin: p, y, states, ...(via && { via }) };
    });
    const low = end.y + (end.pin.kind === "open-drain" ? 120 : PAD), { screen } = logicOf(about?.type) ?? {};
    if (!screen) return { id, part, inset, pins: placed, edge, dir, width, top, bottom: low, labels };
    const [long, tall] = screenOf(screen), from = edge + dir * width, bottom = Math.max(low, top + tall + 2 * SCREEN.margin);
    return { id, part, inset, pins: placed, edge, dir, width: width + long + 60, inner: width, screen: { x: dir > 0 ? from : from - long, y: Math.round((top + bottom - tall) / 2), cols: screen.cols, rows: screen.rows, ...(screen.dots && { dots: true }) }, top, bottom, labels };
  };

  /** How far a chain and the names in it reach to either side. */
  const reachAll = ({ elements, joints }: Chain): [number, number] => {
    const all = elements.map(reach);
    return [Math.max(...all.map((r) => r[0])), Math.max(...all.map((r) => r[1]), ...joints.map((j) => (j.startsWith("_") ? 0 : 10 + textWidth(j, "net") + (live ? 7 + textWidth(VOLTS, "amp") : 0))))];
  };
  /** What stands on a net's line, or hangs from it. */
  const standing = (net: string, up: boolean): Chain[] => [...(up ? above : below).filter((e) => e.nets.includes(net)).map((e) => ({ elements: [e], joints: [] })), ...tails.filter((t) => t.net === net && t.up === up)];
  /** Stands a chain on the line of `net` at the height `y0`, or hangs it from there: its first element `first` from the line, its end `last` beyond the last one. */
  const stand = ({ elements, joints }: Chain, x: number, net: string, y0: number, up: boolean, first: number, last: number) => {
    const way = up ? -1 : 1, at = (d: number) => y0 + way * d;
    for (const e of elements) if (joints.length && shiftOf.has(e.ref)) unmoved(e);
    elements.forEach((e, i) => {
      const y = first + CHAIN * i, end = i === elements.length - 1, near = at(i ? y - CHAIN / 2 : 0), far = at(y + (end ? last : CHAIN / 2));
      const inner = i ? joints[i - 1]! : net, outer = end ? e.nets.find((n) => n !== inner)! : joints[i]!;
      if (up) upright(e, x, at(y), outer, far, near); else upright(e, x, at(y), inner, near, far);
      if (!end && !outer.startsWith("_")) name({ cls: "net", x: x + 10, y: far + 5, text: outer, anchor: "start" }, true);
    });
  };
  const unmoved = (e: Element) => warn(doc.hints.find((h) => h.target === e.ref && h.shift && !h.label)?.line ?? 0, `${e.ref} cannot be shifted yet, only its label`);

  /** A chip with its middle at 0 on the line, what is on its other ends, and what goes round it from the one line on its row to the other; `node`: how far out the last of that leaves the line. */
  function chipOf(e: Element, beside: Element[]): { layout: Layout; node: number } {
    const own = out, [net, other] = e.nets, { ends, sides } = e.block!, room = roomOf(e), y = RAIL, leads: NonNullable<Placed["leads"]> = [];
    out = blank();
    const me: Placed = { el: e, x: 0, y, vertical: false, flip: false, labels: labelsOf(e, 0, y, false), span: [y, y], arrow: y, leads };
    const words = (x: Element) => [...labelsOf(x, 0, 0, false), ...Object.values(liveOf(x, 0, 0, false))].map(labelBox), half = (all: Element[]) => snap(Math.max(56, ...all.map((x) => 10 + Math.max(bodyOf({ el: x, x: 0, y: 0, vertical: false } as Placed).x2, ...words(x).map((w) => w.x2)))));
    /** As high as a label lies over none that is there, with its voltage under it. */
    const below = (from: number, at: (y: number) => Label | null): number => {
      for (let y = from; ; y += 10) {
        const l = at(y), b = l && labelBox(l), clear = (o: Area) => !b || b.x2 + 6 < o.x1 || o.x2 + 6 < b.x1 || o.y2 < b.y1 || b.y2 + (live ? 17 : 0) < o.y1;
        if ([...out.netLabels, ...out.supplies.flatMap((s) => s.label ?? []), ...out.elements.slice(1).flatMap((e) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])])].every((l) => clear(labelBox(l)))) return y;
      }
    };
    let node = HALF;
    out.elements.push(me);
    out.terminals.push({ ref: e.ref, net, x: -HALF, y, k: ends[0] }, { ref: e.ref, net: other, x: HALF, y, k: ends[1] });
    /** One that lies beside the chip, from the line at `x1` to that at `x2`. */
    const lying = (x: Element, at: number, a: string, b: string, r: number, y1: number) => {
      out.elements.push({ el: x, x: 0, y: at, vertical: false, flip: x.nets[0] !== a, labels: labelsOf(x, 0, at, false), ...liveOf(x, 0, at, false), span: [at, at], arrow: at, round: { x1: -r, x2: r, y, ...(y1 !== y && { y1 }) } });
      out.terminals.push({ ref: x.ref, net: a, x: -HALF, y: at }, { ref: x.ref, net: b, x: HALF, y: at });
      wire(a, -r, at, -HALF, at, x); wire(b, HALF, at, r, at, x);
      if (shiftOf.has(x.ref)) unmoved(x);
    };
    if (beside.length) { // over it, one above another
      let top = Math.min(y + room.y1, ...me.labels.map((l) => labelBox(l).y1));
      node = snap(Math.max(half(beside), ...me.labels.map((l) => labelBox(l).x2 + 8)));
      beside.forEach((x, i) => {
        const at = Math.floor((top - 10 - Math.max(bodyOf({ el: x, x: 0, y: 0, vertical: false } as Placed).y2, ...words(x).map((w) => w.y2))) / 10) * 10, was = i ? out.elements.at(-1)!.y : y;
        lying(x, at, net, other, node, y);
        wire(net, -node, was, -node, at); wire(other, node, was, node, at);
        if (i < beside.length - 1) out.dots.push({ x: -node, y: at }, { x: node, y: at });
        top = at + Math.min(-14, ...words(x).map((w) => w.y1));
      });
      out.dots.push({ x: -node, y }, { x: node, y });
    }
    for (const s of sides) {
      const x0 = s.x, y0 = y + s.y, dir = Math.sign(s.x), x1 = x0 + dir * 14, low = y + room.y2;
      const lead = (...at: [number, number][]) => { leads.push({ k: s.k, at: [[x0, y0], ...at] }); at.reduce((a, b) => { wire(s.as === "loop" ? other : s.as === "join" ? net : s.net, a[0], a[1], b[0], b[1]); return b; }, [x0, y0] as [number, number]); };
      out.terminals.push({ ref: e.ref, net: s.as === "loop" ? other : s.as === "join" ? net : s.net, x: x0, y: y0, k: s.k });
      if (s.as === "loop") {
        const r = Math.max(50, node === HALF ? 0 : node), at = low + 16;
        lead([x1, y0], [x1, at], [r, at], [r, y]);
        out.dots.push({ x: r, y });
        node = Math.max(node, r);
      } else if (s.as === "join") {
        lead([x1, y0], [x1, y]);
        out.dots.push({ x: x1, y });
        node = Math.max(node, -x1);
      } else if (s.as === "tie") {
        const at = dir ? below(y0 + 28, (y) => (s.net === GND ? null : { ...supplyLabel(s.net, x1, y), y: y + 24 })) : y0 + 14;
        if (dir) lead([x1, y0], [x1, at]); else lead([x0, at]);
        out.supplies.push({ net: s.net, x: x1, y: at, assumed: e.assumed, ref: e.ref, ...(s.net !== GND && { label: { ...supplyLabel(s.net, x1, at), y: at + 24 } }) });
      } else if (s.as === "leg") {
        const x = s.own[0]!, top = y0 + (live && !s.net.startsWith("_") ? 40 : 20), mid = top + 20 + HALF, end = endsOf(x).find((n) => n !== s.net)!;
        lead([x1, y0], [x1, top]);
        upright(x, x1, mid, s.net, top, end === GND ? mid + HALF + 15 : mid + HALF + 15);
        if (shiftOf.has(x.ref)) unmoved(x);
        if (!s.net.startsWith("_")) name({ cls: "net", x: x1 + (dir || -1) * 10, y: top + (live ? -5 : 5), text: s.net, anchor: dir > 0 ? "start" : "end" });
      } else if (s.as === "round") { // both go down to one line under the chip
        lead([x1, y0], [x1, low + 16], ...(dir > 0 ? [[-x1, low + 16] as [number, number]] : []));
        const met = dir > 0 && sides.find((o) => o.k !== s.k && o.x < 0)!;
        if (met && met.as === "name") out.dots.push({ x: -x1, y: low + 16 });
      } else if (s.as === "name") {
        const at = below(sides.some((o) => o.as === "round") ? low + 34 : y0 + 24, (y) => ({ cls: "net", x: x1, y: y + 19, text: s.net, anchor: "middle" }));
        lead([x1, y0], [x1, at]);
        out.ports.push({ net: s.net, x: x1, y: at });
        name({ cls: "net", x: x1, y: at + 19, text: s.net, anchor: "middle" }, false, 17);
      } else {
        const back = s.own.filter((x) => endsOf(x).includes(other)), rest = s.own.find((x) => !back.includes(x)), r = Math.max(node === HALF ? 0 : node, half(back));
        let from = y0, deep = low;
        const at = back.map((x, i) => {
          const at = snap(deep + 10 + Math.max(14, ...words(x).map((w) => -w.y1)));
          deep = at + Math.max(bodyOf({ el: x, x: 0, y: 0, vertical: false } as Placed).y2, ...words(x).map((w) => w.y2));
          lying(x, at, s.net, other, r, y0);
          wire(s.net, -r, from, -r, at); wire(other, r, i ? from : y, r, at);
          if (i) out.dots.push({ x: r, y: from });
          if (i || rest) out.dots.push({ x: -r, y: i ? from : at });
          return (from = at);
        }).at(-1)!;
        lead([-r, y0]);
        out.dots.push({ x: r, y });
        if (rest) {
          if (at !== y0 && back.length > 1) out.dots.push({ x: -r, y: at });
          const mid = Math.max(at + 20 + HALF, snap(deep + 30 + 4));
          upright(rest, -r, mid, s.net, at, mid + HALF + 15);
          if (shiftOf.has(rest.ref)) unmoved(rest);
        }
        if (!s.net.startsWith("_")) name({ cls: "net", x: -r - 10, y: snap((y0 + at) / 2) - (live ? 5 : 0), text: s.net, anchor: "end" });
        out.webs.push(s.net);
        node = Math.max(node, r);
      }
    }
    const layout = out;
    out = own;
    return { layout, node };
  }

  /** How far from its part the supply of a tied pin stands, and how far its words reach. */
  const tieOf = (p: Pin): { at: number; far: number } => { const half = p.net === GND ? 12 : labelBox(supplyLabel(p.net, 0, 0)).x2, at = snap(half + 12); return { at, far: at + half }; };
  /** A pin at `edge` with its supply or ground beside it, to the right or the left. */
  const tie = (p: Pin, edge: number, y: number, dir: 1 | -1) => {
    const x = edge + dir * tieOf(p).at, end = low(p.net) ? y + 20 : y - 30, id = `${p.part}.${p.name}`;
    out.terminals.push({ ref: id, net: p.net, x: edge, y });
    out.supplies.push({ net: p.net, x, y: end, assumed: false, ref: id, ...(p.net !== GND && { label: supplyAt(p.net, x, end) }) });
    wire(p.net, edge, y, x, y); wire(p.net, x, y, x, end);
  };

  /** The transistor, what stands on its collector and what hangs from it; all upside down where its emitter is on a
   *  supply. Then a pin or a port on the collector, at `rightAt` or further. Gives how far right it all reaches. */
  function placeUpper(x: number, rightAt: number, far: number): number {
    const { q, elements: mine, up: chains, down: hanging, high: over, pin, port, next, foot: row, run, over: mateOver, top } = upper!, me = upper!, net = q.nets[0], emitter = q.nets[2]!, bare = !isSignal(net), shown = !bare && !top && !run && !net.startsWith("_"), need = shown ? nameWidth(net) + 24 : 0;
    const Y = (v: number) => (over ? 2 * RAIL - v : v), deck = Y(DECK), foot = Y(footOf(me));
    for (const e of mine) if (shiftOf.has(e.ref)) unmoved(e);
    const labels = labelsOf(q, x - 4, RAIL, true), more = liveOf(q, x, RAIL, true), supply: Supply | null = row || me.bridge?.sense === emitter ? null : { net: emitter, x, y: foot, assumed: false, ref: q.ref, ...(emitter !== GND && { label: supplyAt(emitter, x, foot) }) };
    out.elements.push({ el: q, x, y: RAIL, vertical: true, flip: over, labels, ...more, span: [deck, foot], arrow: over ? foot + 18 : foot - 12 });
    out.terminals.push({ ref: q.ref, net, x, y: Y(RAIL - HALF) }, { ref: q.ref, net: q.nets[1], x: x - HALF, y: RAIL }, { ref: q.ref, net: emitter, x, y: Y(RAIL + HALF) });
    if (supply) out.supplies.push(supply);
    if (bare) out.supplies.push({ net, x, y: deck, assumed: false, ref: q.ref, ...(net !== GND && { label: supplyAt(net, x, deck) }) });
    wire(net, x, deck, x, Y(RAIL - HALF)); wire(emitter, x, Y(RAIL + HALF), x, foot);
    if (!bare) out.rails.set(net, deck);
    let high = x + (bare && !over ? labelBox(supplyLabel(net, 0, 0)).x2 : 16), low = Math.max(...[...labels, ...(more.state ? [more.state] : []), ...(supply?.label ? [supply.label] : [])].map((l) => labelBox(l).x2)), last = x;
    const xs = [x];
    if (mateOver) high = Math.max(...[...labelsOf(mateOver.q, x - 4, 0, true), ...Object.values(liveOf(mateOver.q, x, 0, true)), supplyLabel(mateOver.q.nets[2]!, x, 0)].map((b) => labelBox(b).x2));
    chains.forEach((c, k) => {
      const [l, r] = reachAll(c);
      if (k || mateOver) { last = snap(Math.max(last + Math.max(110, need), high + 14 + l)); xs.push(last); }
      stand(c, last, net, deck, !over, 65, 65);
      high = last + r;
    });
    for (const c of hanging) {
      const [l, r] = reachAll(c);
      last = snap(Math.max(last + Math.max(110, need), low + 14 + l));
      xs.push(last);
      stand(c, last, net, deck, over, 90, BOTTOM - DECK - 90);
      low = last + r;
    }
    for (const cut of offsAt(net)) { // these go down past everything else
      last = snap(Math.max(last + Math.max(60, need), Math.max(high, low) + 14));
      xs.push(last);
      out.offs.push({ cut, net, x: last, y: deck, to: deck });
      high = low = last + 8;
    }
    const stands = xs.length;
    let beyond = 0;
    if (next) { // the base or gate of another, at the height of this line: drawn as a row of its own is, and put there
      const own = out, n = next.q.nets, l = Math.max(0, ...(next.up[0]?.elements ?? []).map((e) => reach(e)[0]), doc.power.has(n[2]!) ? -labelBox(supplyLabel(n[2]!, 0, 0)).x1 : 0, ...(next.foot ? standing(n[2]!, next.high).map((c) => reachAll(c)[0]) : []));
      last = snap(Math.max(last + Math.max(80, need), Math.max(high, low) + 14 + l - HALF, (next.from ?? 0) - HALF));
      xs.push(last);
      out = blank(); upper = next;
      beyond = placeUpper(last + HALF, rightAt, far);
      const drawn = out;
      out = own;
      add(out, drawn, deck - RAIL);
    }
    let tip = 0, ahead: Area[] = [];
    if (run) { // the line of its collector goes on from the last thing on it
      const own = out, drawn = placeRow(run, rightAt, far, { at: last, up: over ? low : high, down: over ? high : low, high: over, on: true, tight: over && !!more.state && more.state.y > RAIL + 36 });
      out = own;
      add(out, drawn.layout, deck - RAIL);
      tip = drawn.edge;
      ahead = areasOf(drawn.layout).map((a) => ({ ...a, y1: a.y1 + deck - RAIL, y2: a.y2 + deck - RAIL }));
    }
    if (row) { // the line of its emitter goes on from under it as a row does
      const own = out, clear = Math.max(high, low);
      // a box at its end that goes on down is clear of what is there, and any of the lines that go down
      const more = row.right ? tied.filter((p) => p.part === row.right!.part).map((p) => tieOf(p).far) : [], lines = [...out.offs.map((o) => o.x), ...(over && row.right && (more.length || row.right.kind === "open-drain" || doc.pins.some((p) => p !== row.right && p.part === row.right!.part)) ? ahead.map((a) => a.x2) : [])];
      if (over && run && row.steps.some((s) => offsAt(s.net).length)) throw new CannotDraw(q.line, `what is on ${emitter} goes on two ways over what goes on from ${net}: not drawn yet`, partOf(cuts.find((c) => row.steps.some((s) => s.net === c.net))!));
      const drawn = placeRow(row, Math.max(rightAt, snap(clear + 14), lines.length ? snap(Math.max(...lines) + 28 + Math.max(0, ...more)) : 0), far, { at: x, up: over ? x : clear, down: over ? clear : x, high: over }), under = areasOf(drawn.layout);
      out = own;
      // what goes down from the line of the collector may cross this line, but not what is on it
      if (!over && out.offs.some((o) => under.some((a) => a.y2 - a.y1 > 8 && a.x1 - 6 < o.x && o.x < a.x2 + 6))) throw new CannotDraw(q.line, `what is on ${emitter}, under ${q.ref}, is in the way of what goes down from ${net}: not drawn yet`, emitter.includes(NAMESAKE) ? partOf(out.offs.at(-1)!.cut) : { part: q, at: emitter });
      // so low that it is clear of the line of the collector
      const stub = { cls: "net", x: x + 12, y: DECK + 16, text: net, anchor: "start" } as const; // its name, where nothing goes on from it
      const named = [...out.netLabels.filter((t) => t.text === net), ...(shown && !over && xs.length < 2 && !pin && !port ? [stub, ...(live ? [{ ...stub, cls: "amp" as const, y: stub.y + 17, text: VOLTS }] : [])] : [])].map(labelBox);
      const things = [...drawn.layout.elements.map(bodyOf), ...textsOf(drawn.layout).map(labelBox)]; // none of them is on the line that goes on from the collector, either
      const hits = (at: number) => (!bare && (pin || port) && things.some((b) => b.y1 + at - RAIL < deck + 1 && deck - 1 < b.y2 + at - RAIL)) || [...ahead, ...named].some((a) => under.some((b) => a.x1 - 10 < b.x2 && b.x1 < a.x2 + 10 && a.y1 - 10 < b.y2 + at - RAIL && b.y1 + at - RAIL < a.y2 + 10));
      while (hits(Y(footOf(me)))) me.depth = footOf(me) + 10;
      const at = Y(footOf(me)), e = out.elements.find((e) => e.el === q)!;
      wire(emitter, x, foot, x, at);
      e.span[1] = at; e.arrow += at - foot;
      add(out, drawn.layout, at - RAIL);
      if (row.right) tip = drawn.edge;
      low = Math.max(low, ...areasOf(drawn.layout).map((a) => a.x2));
    }
    if (pin || port) {
      last = Math.max(pin ? rightAt : 0, snap(Math.max(last + Math.max(90, need), high + 14, low + 14)));
      xs.push(last);
      if (pin) { out.terminals.push({ ref: `${pin.part}.${pin.name}`, net, x: Math.max(last, far), y: deck }); if (far > last) wire(net, last, deck, far, deck); } else out.ports.push({ net, x: last, y: deck });
    }
    if (!bare) wire(net, x, deck, last, deck);
    // of the ways a point has: left, right, the transistor, and what is on it
    xs.slice(0, stands).forEach((p, k) => { if ((k > 0 ? 1 : 0) + (k < xs.length - 1 || run ? 1 : 0) + (k === 0 ? 1 : 0) + (k > 0 || chains.length || mateOver ? 1 : 0) >= 3) out.dots.push({ x: p, y: deck }); });
    if (shown) {
      const reaches = name(xs.length > 1 ? { cls: "net", x: (xs[0]! + xs[1]!) / 2, y: deck - 9, text: net, anchor: "middle" } : { cls: "net", x: x + 12, y: DECK + 16 + (over ? deck - DECK : 0), text: net, anchor: "start" }, over && xs.length < 2);
      high = Math.max(high, reaches);
    }
    return next ? beyond : pin ? Math.max(last, far) : row?.right || run?.right || run?.upper ? tip : Math.max(high, low, last, tip, ...ahead.map((a) => a.x2));
  }

  /** What hangs under one that lies, side by side with it: how low each is, below the words of the one before, and how far their words reach. */
  function besideOf(first: Element, beside: Element[]): { under: number[]; words: number } {
    const words = (e: Element, y: number) => [...labelsOf(e, 0, y, false), ...Object.values(liveOf(e, 0, y, false))].map(labelBox);
    let depth = 0;
    const under = beside.map((e, i) => {
      const b = i ? beside[i - 1]! : first;
      depth = Math.max(depth + bodyOf({ el: b, x: 0, y: 0, vertical: false } as Placed).y2, ...words(b, depth).map((w) => w.y2));
      return (depth = snap(depth + 10 + Math.max(14, ...words(e, 0).map((w) => -w.y1))));
    });
    return { under, words: Math.max(0, ...beside.flatMap((e) => words(e, 0).map((w) => w.x2))) };
  }
  /** They are drawn round the one at `cx` on the line at `y0`, from `round` before it to as far after it. */
  function drawBeside(beside: Element[], under: number[], cx: number, y0: number, round: number, net: string, other: string): void {
    beside.forEach((e, i) => {
      const y = y0 + under[i]!, x1 = cx - round, x2 = cx + round, from = y0 + (i ? under[i - 1]! : 0), last = i === beside.length - 1 ? e : undefined; // down from the one before
      if (shiftOf.has(e.ref)) unmoved(e);
      out.elements.push({ el: e, x: cx, y, vertical: false, flip: e.nets[0] !== net, labels: labelsOf(e, cx, y, false), ...liveOf(e, cx, y, false), span: [y, y], arrow: y, round: { x1, x2, y: y0 } });
      out.terminals.push({ ref: e.ref, net, x: cx - HALF, y }, { ref: e.ref, net: other, x: cx + HALF, y });
      wire(net, x1, from, x1, y, last); wire(net, x1, y, cx - HALF, y, e);
      wire(other, x2, from, x2, y, last); wire(other, cx + HALF, y, x2, y, e);
      out.dots.push({ x: x1, y: from }, { x: x2, y: from });
    });
  }

  // from left to right: `at` is the last thing on the row, up and down how far what is above and below it reaches
  // the part on the right is at `rightAt` or as far as it has to be; from there its line goes on to `far`
  // `under`: it goes on from the emitter of a transistor there, or from its collector; what is there already reaches to `up` and `down`
  function placeRow(ends: Row, rightAt: number, far = 0, under?: Under): Placing {
    const tight = under?.tight;
    if (ends.mate) return placeBridge(ends, rightAt, far);
    out = blank(); upper = ends.upper;
    if (ends.tied) {
      const l = ends.left ? tieOf(ends.left).far : 0, edge = ends.right ? Math.max(rightAt, far, snap(l + 14 + tieOf(ends.right).far)) : l;
      if (ends.left) tie(ends.left, 0, RAIL, 1);
      if (ends.right) tie(ends.right, edge, RAIL, -1);
      return { layout: out, edge };
    }
    if (ends.grid?.row !== undefined) return placeKeys(ends.grid.grid, ends.grid.row, ends.left);
    const off = (k: number) => !k && !!ends.off; // the line it is off has all else that is on its net
    const row = ends.steps, pinAt = (p: Pin, x: number) => out.terminals.push({ ref: `${p.part}.${p.name}`, net: p.net, x, y: RAIL });
    row.forEach((s, k) => { if (!off(k)) out.rails.set(s.net, RAIL); });
    const from = under?.at ?? (ends.pot ? HALF : 0);
    let at = from, up = under?.up ?? from, down = under?.down ?? from, gap = 80;
    if (ends.pot) {
      const e = ends.pot, high = volts(e.nets[2]!) > volts(e.nets[0]) || (doc.power.has(e.nets[2]!) && volts(e.nets[2]!) === volts(e.nets[0])), [top, low] = high ? [e.nets[2]!, e.nets[0]] : [e.nets[0], e.nets[2]!];
      if (shiftOf.has(e.ref)) unmoved(e);
      // the words of a supply are under its line there
      const joint = CHAIN / 2 + 5, head = isSignal(top) ? RAIL - (legOf(top) ? joint : 90) : TOP, foot = isSignal(low) ? RAIL + (legOf(low) ? joint : 90) : doc.power.has(low) ? BOTTOM - 20 : BOTTOM;
      out.elements.push({ el: e, x: 0, y: RAIL, vertical: true, flip: high, labels: labelsOf(e, 0, RAIL, true), ...liveOf(e, 0, RAIL, true), span: [head, foot], arrow: foot - (isSignal(low) ? 7 : 12) });
      out.terminals.push({ ref: e.ref, net: top, x: 0, y: RAIL - HALF }, { ref: e.ref, net: e.nets[1], x: HALF, y: RAIL }, { ref: e.ref, net: low, x: 0, y: RAIL + HALF });
      for (const [net, y] of [[top, head], [low, foot]] as const) {
        if (isSignal(net)) {
          const leg = legOf(net), way = y === head ? -1 : 1, last = y + way * (joint + 65);
          let reaches = 10 + (net.startsWith("_") ? 0 : textWidth(net, "net") + (live ? 7 + textWidth(VOLTS, "amp") : 0));
          if (!net.startsWith("_")) name({ cls: "net", x: 10, y: leg ? y + 5 : y - way * 12 + 5, text: net, anchor: "start" }, true);
          if (leg) { upright(leg, 0, y + way * joint, way < 0 ? endsOf(leg).find((n) => n !== net)! : net, Math.min(y, last), Math.max(y, last)); reaches = Math.max(reaches, reach(leg)[1]); } else if (doc.ports.has(net)) out.ports.push({ net, x: 0, y });
          if (y === head) up = Math.max(up, reaches); else down = Math.max(down, reaches);
          continue;
        }
        const label = net === GND ? undefined : { ...supplyLabel(net, 0, y), ...(y === foot && { y: y + 24 }) };
        out.supplies.push({ net, x: 0, y, assumed: e.assumed, ref: e.ref, ...(label && { label }) });
        const reaches = label ? labelBox(label).x2 : 12;
        if (y === head) up = Math.max(up, reaches); else down = Math.max(down, reaches);
      }
      wire(top, 0, head, 0, RAIL - HALF, e); wire(low, 0, RAIL + HALF, 0, foot, e);
    }
    let seriesEnd = from; // where the last element in series ends
    if (ends.left) pinAt(ends.left, 0);
    let past = from; // where what goes round it ends
    let wide = 0; // how far its words reach beyond it
    row.forEach(({ net, via }, k) => {
      const shown = !net.startsWith("_") && !off(k) && !heldAt(net), need = shown ? nameWidth(net) + 24 : 0;
      const before = wide;
      wide = 0;
      const points: number[] = []; // where the net's line has something on it
      const startX = via ? seriesEnd : from, lo = via || ends.left || ends.pot || under ? startX : null;
      if (via || ends.left || ends.pot || under) points.push(startX);
      const next = row[k + 1]?.via, beside = row[k + 1]?.beside ?? [];
      const clearOf = via ? past - seriesEnd : 0;
      const guessed = (c: Chain) => c.elements[0]!.assumed && !c.joints.length;
      const [u, own] = off(k) ? [[], []] : [standing(net, true), standing(net, false)], d = own.filter((c) => !guessed(c)), extra = own.filter(guessed);
      const columns: [Chain | undefined, Chain | undefined][] = [
        ...Array.from({ length: Math.max(u.length, d.length) }, (_, i) => [u[i], d[i]] as [Chain | undefined, Chain | undefined]),
        ...extra.map((c) => [undefined, c] as [undefined, Chain]),
      ];
      if (!k && under && !under.on) { // the first of those on the side away from the transistor is right under it
        const on = under.high ? 0 : 1, first = columns.findIndex((c) => c[on]);
        if (first >= 0) {
          const one = columns[first]![on]!, rest = columns.flatMap((c) => c[on] && c[on] !== one ? [c[on]] : []), others = columns.flatMap((c) => c[1 - on] ?? []);
          columns.splice(0, Infinity, under.high ? [one, undefined] : [undefined, one], ...Array.from({ length: Math.max(rest.length, others.length) }, (_, i): [Chain | undefined, Chain | undefined] => under.high ? [rest[i], others[i]] : [others[i], rest[i]]));
        }
      }
      const last = k === row.length - 1;
      const parts = offsAt(net).length > 0 && !off(k); // the rest of it goes on under it
      const portLeft = k === 0 && !ends.left && !ends.pot && !under && (doc.ports.has(net) || (!columns.length && !!next && !parts)) && !(last && !upper && !ends.right && !ends.outer && doc.ports.has(net));
      const portRight = last && !ends.right && !ends.outer && !upper && (doc.ports.has(net) || (!columns.length && !!via && !parts));
      if (doc.ports.has(net) && !portLeft && !portRight) warn(doc.ports.get(net)!, notAtEnd(net));
      const held = portLeft || portRight ? heldAt(net) : undefined, holdAt = (x: number) => { // the row begins or ends at a supply or at ground
        const end = low(held!) ? RAIL + 20 : RAIL - 30;
        out.supplies.push({ net: held!, x, y: end, assumed: false, ref: "", of: net, ...(held !== GND && { label: supplyAt(held!, x, end) }) });
        wire(net, x, RAIL, x, end); points.push(x);
      };
      if (portLeft && held) holdAt(0);
      else if (portLeft) { out.ports.push({ net, x: 0, y: RAIL }); points.push(0); }
      const taps: { c: Chain; x: number; top: boolean }[] = [];
      let first = !points.length || (!k && !!columns[0]?.[under?.high ? 0 : 1] && !!under && !under.on);
      for (const [a, b] of columns) {
        const [al, ar] = a ? reachAll(a) : [0, 0], [bl, br] = b ? reachAll(b) : [0, 0];
        const middle = !k && !taps.length && under?.to ? (from + under.to) / 2 - 55 * (columns.length - 1) : 0;
        const x = first ? from : snap(Math.max(middle, at + Math.max(gap, need), a ? up + 14 + al : 0, b ? down + 14 + bl : 0));
        first = false;
        if (a) { taps.push({ c: a, x, top: true }); up = x + ar; }
        if (b) { taps.push({ c: b, x, top: false }); down = x + br; }
        at = x; gap = 110;
      }
      for (const cut of k || !under?.on ? offsAt(net) : []) {
        // and past the supplies of a part's pins under this one
        const x = first ? from : snap(Math.max(at + Math.max(gap, need), down + 14, ...(ends.left ? tied.filter((p) => p.part === ends.left!.part).map((p) => tieOf(p).far + 14) : [])));
        first = false;
        points.push(x);
        out.offs.push({ cut, net, x, y: RAIL, to: RAIL });
        at = x; down = x + 8; gap = 60;
      }
      if (!k && under?.to) { points.push(under.to); at = Math.max(at, under.to); }
      // the net's right end: a series element, a part or a port
      let hi: number | null = null;
      if (next?.block) {
        const flip = next.nets[0] !== net, chip = chipOf(next, beside), piece = flip ? mirrored(chip.layout, 0) : chip.layout, room = new Set([...points, ...taps.map((t) => t.x)]).size > 1;
        const all = areasOf(piece), high = all.filter((a) => a.y1 < RAIL - 1), low = all.filter((a) => a.y2 > RAIL + 1), left = (of: Area[]) => Math.min(...of.map((a) => a.x1)), right = (of: Area[]) => Math.max(...of.map((a) => a.x2));
        if (shiftOf.has(next.ref)) unmoved(next);
        const half = snap(Math.max(chip.node, ...piece.elements[0]!.labels.map((l) => labelBox(l).x2 + 8)));
        const cx = snap(Math.max(at + (room ? 50 : Math.max(50, need)) + half, up + 14 - left(high), down + 14 - left(low)));
        add(out, mirrored(mirrored(piece, 0), cx), 0);
        hi = cx - HALF;
        points.push(hi);
        wide = half - HALF;
        at = cx + half; seriesEnd = cx + HALF; past = cx + chip.node; gap = 50;
        up = cx + right(high); down = cx + right(low);
      } else if (next) {
        const gate = isTransistor(next) ? next.nets[1] : null, over = gate ? labelBox(supplyLabel(gate, 0, 0)).x2 : 0;
        let half = gate ? HALF : Math.max(HALF, labelBox({ cls: "id", x: 0, y: 0, text: next.ref, anchor: "start", ...(valueText(next) ? { after: { cls: "v" as const, text: valueText(next) } } : {}) }).x2 / 2 + 8);
        const room = new Set([...points, ...taps.map((t) => t.x)]).size > 1; // the net's name has a place already
        let note = Math.max(textWidth(assumedText(next), "n"), ...Object.values(liveOf(next, 0, 0, false)).map((l) => textWidth(l.text, l.cls)), gate ? 2 * labelBox(labelsOf(next, 0, 0, false)[0]!).x2 : 0) / 2;
        const { under, words } = besideOf(next, beside);
        let round = 0;
        if (beside.length) note = Math.max(note, words);
        if (beside.length) half = note = round = snap(Math.max(56, note + 10, half + 4));
        const low = Math.max(note, isDeep(next) ? HALF : 0); // these reach down themselves
        const x = snap(Math.max(at + (room ? 50 : Math.max(50, need)) + half, low ? down + 14 + low : 0, gate ? up + 14 + over : !k && tight ? up + 6 + labelBox(labelsOf(next, 0, 0, false)[0]!).x2 : 0));
        const cx = within(next, x + (shiftOf.get(next.ref)?.[0] ?? 0), at + HALF + 10, Infinity);
        hi = cx - HALF;
        const flip = next.nets[0] !== net;
        out.elements.push({ el: next, x: cx, y: RAIL, vertical: false, flip, labels: labelsOf(next, cx, RAIL, false), ...liveOf(next, cx, RAIL, false), span: [RAIL, RAIL], arrow: RAIL });
        out.terminals.push({ ref: next.ref, net, x: cx - HALF, y: RAIL }, { ref: next.ref, net: endsOf(next)[flip ? 0 : 1], x: cx + HALF, y: RAIL });
        if (gate) {
          out.terminals.push({ ref: next.ref, net: gate, x: cx, y: RAIL - HALF });
          out.supplies.push({ net: gate, x: cx, y: TOP, label: supplyLabel(gate, cx, TOP), assumed: false, ref: next.ref });
          wire(gate, cx, TOP, cx, RAIL - HALF, next);
          up = cx + over;
        }
        points.push(hi);
        drawBeside(beside, under, cx, RAIL, round, net, endsOf(next)[flip ? 0 : 1]);
        wide = half - HALF;
        at = cx + half; seriesEnd = cx + HALF; past = cx + Math.max(HALF, round); gap = 50;
        if (low) down = Math.max(down, cx + low);
      } else if (upper) {
        const { q, high, foot } = upper, half = (net: string) => -labelBox(supplyLabel(net, 0, 0)).x1, chain = upper.up[0] ? reachAll(upper.up[0])[0] : !high && !isSignal(q.nets[0]) ? half(q.nets[0]) : 0;
        const over = foot ? Math.max(0, ...standing(q.nets[2]!, high).map((c) => reachAll(c)[0])) : doc.power.has(q.nets[2]!) ? half(q.nets[2]!) : 0; // what is on its emitter's end
        if (!points.length && !taps.length) points.push(at); // a line of its own, for its name
        const [mine, others] = upper.high ? [down, up] : [up, down]; // what is on the row on the collector's side, and on the emitter's
        hi = snap(Math.max(at + (points.length || taps.length ? Math.max(80, need) : 50), mine + 14 + chain - HALF, others + (over ? 14 + over : 30) - HALF, (upper.from ?? 0) - HALF));
        points.push(hi);
        if (isJoined(upper)) { // one line to the gates of both, which are over and under it
          const own = out, low = upper;
          hi = Math.max(hi, snap(Math.max(up, down) + 14));
          points.push(hi);
          for (const [u, dy] of [[low.over!, -APART], [low, APART]] as const) {
            out = blank(); upper = u;
            at = placeUpper(hi + 30 + HALF, rightAt, far);
            add(own, out, dy);
            out = own;
            wire(net, hi, RAIL, hi, RAIL + dy); wire(net, hi, RAIL + dy, hi + 30, RAIL + dy);
          }
          out.dots.push({ x: hi, y: RAIL });
          up = down = at;
        } else up = down = at = placeUpper(hi + HALF, rightAt, far);
      } else if (ends.right || ends.outer) {
        const alone = !points.length && !taps.length; // a line of its own, for its name
        hi = Math.max(rightAt, snap(Math.max(at + Math.max(points.length || taps.length ? 100 : 80, need), up + 14, down + 14)));
        if (alone) points.push(snap(hi - Math.max(80, need)));
        points.push(hi); at = hi;
        if (far > hi) { wire(net, hi, RAIL, far, RAIL); at = far; }
        if (ends.right) pinAt(ends.right, at);
      } else if (portRight && held) {
        at = hi = snap(Math.max(at + 50, held === GND ? down + 25 : (low(held) ? down : up) + 14 + textWidth(held, "id")));
        holdAt(hi);
      } else if (portRight) {
        hi = snap(Math.max(at + Math.max(80, need)));
        out.ports.push({ net, x: hi, y: RAIL });
        points.push(hi); at = hi;
      }
      for (const t of taps) {
        if (t.c.joints.length) { stand(t.c, t.x, net, RAIL, t.top, t.top ? RAIL - ABOVE : BELOW - RAIL, t.top ? ABOVE - TOP : BOTTOM - BELOW); points.push(t.x); continue; }
        const e = t.c.elements[0]!, [dx, dy] = shiftOf.get(e.ref) ?? [0, 0];
        const x = under && t.x === from ? from : within(e, t.x + dx, lo === null ? -Infinity : lo + clearOf + 10, hi === null ? Infinity : hi - 10 - (beside.length ? past - seriesEnd : 0));
        const y = within(e, (t.top ? ABOVE : BELOW) + dy, t.top ? TOP + HALF : RAIL + HALF, t.top ? RAIL - HALF : BOTTOM - HALF);
        upright(e, x, y, t.top ? e.nets.find((n) => n !== net)! : net, t.top ? TOP : RAIL, t.top ? RAIL : BOTTOM);
        points.push(x);
      }
      const xs = [...new Set(points)].sort((p, q) => p - q);
      if (xs.length) wire(net, xs[0]!, RAIL, xs.at(-1)!, RAIL);
      for (const x of new Set(points)) {
        const ways = (x > xs[0]! ? 1 : 0) + (x < xs.at(-1)! ? 1 : 0) + out.elements.filter((e) => e.vertical && e.x === x && e.el.nets.includes(net)).length + (under && !k && (x === from || x === under.to) ? 1 : 0) + (off(k) ? 0 : out.offs.filter((o) => o.net === net && o.x === x).length);
        if (ways >= 3) out.dots.push({ x, y: RAIL });
      }
      if (shown) {
        const tapped = new Set(out.elements.filter((e) => e.vertical && e.el.nets.includes(net)).map((e) => e.x));
        // between two points, clear of the words of what is in series at either end
        const gaps = xs.slice(1).map((x, i) => ({ a: xs[i]!, b: x, from: xs[i]! + (via && xs[i] === startX ? before : 0), to: x - (next && x === hi ? wide : 0) })).filter((g) => g.to - g.from >= need - 12);
        const g = gaps.find((g) => tapped.has(g.a) && tapped.has(g.b)) ?? gaps.sort((p, q) => Number(q.to - q.from >= need) - Number(p.to - p.from >= need) || q.b - q.a - (p.b - p.a))[0];
        const reaches = name(g ? { cls: "net", x: Math.max(g.from + need / 2 - 6, Math.min(g.to - need / 2 + 6, (g.a + g.b) / 2)), y: RAIL - 9, text: net, anchor: "middle" } : { cls: "net", x: xs.at(-1)! + 12, y: RAIL + 5, text: net, anchor: "start" }, !g);
        if (!g) at = Math.max(at, reaches);
      }
    });
    return { layout: out, edge: at };
  }

  /** How far to either side of the middle of a bridge the lines go down to what is beside its element. */
  const roundOf = ({ el, beside }: Bridge): number => snap(Math.max(56, HALF + 14, ...[el, ...beside].flatMap((e) => [...labelsOf(e, 0, 0, false), ...Object.values(liveOf(e, 0, 0, false))].map((l) => labelBox(l).x2 + 10))));
  /** What stands on the line of one half of a bridge, or hangs from it, from the outside in. */
  function columnsOf({ up, down }: Bridge["on"][number], mirror = false): { width: number; all: { up?: Chain; down?: Chain; x: number }[] } {
    let width = 0;
    const all = Array.from({ length: Math.max(up.length, down.length) }, (_, i) => {
      const both = [up[i], down[i]].filter((c) => c !== undefined).map(reachAll), [l, r] = [0, 1].map((k) => Math.max(...both.map((b) => b[k]!))) as [number, number];
      const x = snap(width + 14 + (mirror ? r : l));
      width = x + (mirror ? l : r);
      return { ...(up[i] && { up: up[i] }), ...(down[i] && { down: down[i] }), x };
    });
    return { width, all };
  }
  /** What goes from one half of a bridge to the other, and what is on its two ends, into a drawing of both halves. */
  function drawBetween(half: Upper, l: Layout): void {
    const own = out, { el, beside, left, right, on, clear, edge } = half.bridge!, x1 = symbolOf(left, l).x, x2 = symbolOf(right, l).x, y = symbolOf(left, l).span[0], [a, b] = [left.q.nets[0], right.q.nets[0]];
    const [from, to] = on.map((s, k) => columnsOf(s, !!k)) as [ReturnType<typeof columnsOf>, ReturnType<typeof columnsOf>];
    const lo = clear[0] + from.width, hi = edge - clear[1] - to.width, mid = snap(from.all.length || to.all.length ? (lo + hi) / 2 : (x1 + x2) / 2), flip = el.nets[0] !== a, alone = beside.length ? undefined : el;
    // in the middle, as far as the words of the transistors on either side let it
    const words = Math.max(HALF, beside.length ? roundOf(half.bridge!) + 6 : 0, ...[...labelsOf(el, 0, 0, false), ...Object.values(liveOf(el, 0, 0, false))].map((l) => labelBox(l).x2)) + 4, cx = Math.max(Math.min(mid, Math.floor((hi - words) / 10) * 10), snap(lo + words) > hi - words ? mid : snap(lo + words));
    out = l;
    out.elements.push({ el, x: cx, y, vertical: false, flip, labels: labelsOf(el, cx, y, false), ...liveOf(el, cx, y, false), span: [y, y], arrow: y });
    out.terminals.push({ ref: el.ref, net: a, x: cx - HALF, y }, { ref: el.ref, net: b, x: cx + HALF, y });
    const ends = [x1, x2];
    for (const [k, { all }] of [from, to].entries()) for (const c of all) {
      const x = k ? edge - clear[1] - c.x : clear[0] + c.x, net = k ? b : a;
      if (c.up) stand(c.up, x, net, y, true, 65, 65);
      if (c.down) stand(c.down, x, net, y, false, 90, BOTTOM - DECK - 90);
      out.dots.push({ x, y });
      ends[k] = k ? Math.min(ends[k]!, x) : Math.max(ends[k]!, x);
    }
    wire(a, x1, y, ends[0]!, y); wire(b, ends[1]!, y, x2, y);
    wire(a, ends[0]!, y, cx - HALF, y, alone); wire(b, cx + HALF, y, ends[1]!, y, alone);
    out.dots.push({ x: x1, y }, { x: x2, y });
    if (beside.length) drawBeside(beside, besideOf(el, beside).under, cx, y, roundOf(half.bridge!), a, b);
    out = own;
  }

  const symbolOf = (u: Upper, l: Layout) => l.elements.find((e) => e.el === u.q)!;
  /** Two halves of a bridge, the right one as in a mirror. */
  function placeBridge(row: Row, rightAt: number, far: number): Placing {
    const [a, b] = [row, row.mate!].map((r) => { const { mate, right, ...half } = r; return placeRow(half, 0).layout; }) as [Layout, Layout], { bridge } = bridgeOf(row)!;
    // what the words of either half, what stands on its line and what is between them take
    const { clear, on, el, beside } = bridge!, round = beside.length ? roundOf(bridge!) : 0;
    const words = Math.max(HALF, round && round + 10, ...[...labelsOf(el, 0, 0, false), ...Object.values(liveOf(el, 0, 0, false))].map((l) => labelBox(l).x2)) + 14;
    clear[0] = Math.max(clear[0], extent(a).x2); clear[1] = Math.max(clear[1], extent(b).x2);
    bridge!.width = Math.max(bridge!.width, snap(clear[0] + clear[1] + columnsOf(on[0]).width + columnsOf(on[1]).width + 2 * words));
    const edge = bridge!.edge = Math.max(bridge!.width, rightAt), pin = row.right;
    add(a, mirrored(b, edge), 0);
    if (!pin || far <= edge) return { layout: a, edge };
    a.terminals.find((t) => t.ref === `${pin.part}.${pin.name}`)!.x = far;
    a.wires.push({ net: pin.net, x1: edge, y1: RAIL, x2: far, y2: RAIL });
    return { layout: a, edge: far };
  }

  // the two of a pair are one over the other
  const each = [...rows, ...rows.flatMap((r) => r.mate ?? [])], apart = uppers.filter((u) => u.over && !isJoined(u));
  for (const u of apart) for (const v of [u.over!, u]) if (!each.some((r) => holds(r, v))) throw new CannotDraw(v.q.line, `no place for ${u.q.ref} right under ${u.over!.q.ref}: not drawn yet`, { part: v.q, at: v.base });
  for (let round = 0, moved = true; moved && round <= apart.length; round++) {
    moved = false;
    for (const u of apart) {
      const two = [u, u.over!], at = Math.max(...two.map((v) => { const { mate, right, ...half } = each.find((r) => holds(r, v))!; return symbolOf(v, placeRow(half, 0).layout).x; }));
      for (const v of two) if (v.from !== at) { v.from = at; moved = true; }
    }
  }
  for (const r of rows) if (r.mate) placeRow(r, 0); // for the width that all of a bridge needs
  // each row by itself, then the parts' edges in line, then one row under another
  const runs = [...runsOf(rows, "left"), ...runsOf(rows, "right")];
  /** A line across of a matrix, with the keys that go from it to the lines down; those are drawn when all is in its place. */
  function placeKeys(grid: Grid, row: number, left: Pin | undefined): Placing {
    const net = grid.across[row]!, y = RAIL + DROP;
    out = blank();
    if (!row) grid.tops.forEach((e, k) => { if (e) upright(e, grid.xs[k]!, ABOVE - 10, e.nets.find((n) => doc.power.has(n))!, TOP, RAIL - HALF); });
    out.rails.set(net, RAIL);
    if (left) out.terminals.push({ ref: `${left.part}.${left.name}`, net, x: 0, y: RAIL }); else out.ports.push({ net, x: 0, y: RAIL });
    const cells = grid.cells.filter((c) => c.row === row).sort((a, b) => a.column - b.column);
    for (const [k, { column, elements, joint }] of cells.entries()) {
      const tap = grid.taps[column]!, end = grid.xs[column]!, spots = spotsOf(grid, column);
      wire(net, tap, RAIL, tap, y);
      if (k < cells.length - 1) out.dots.push({ x: tap, y: RAIL });
      let at = tap, from = net;
      elements.forEach((e, i) => {
        const x = tap + spots.at[i]!, to = i < elements.length - 1 ? joint! : grid.down[column]!;
        out.elements.push({ el: e, x, y, vertical: false, flip: e.nets[0] !== from, labels: labelsOf(e, x, y, false), ...liveOf(e, x, y, false), span: [y, y], arrow: y });
        out.terminals.push({ ref: e.ref, net: from, x: x - HALF, y }, { ref: e.ref, net: to, x: x + HALF, y });
        wire(from, at, y, x - HALF, y);
        if (joint && i && !joint.startsWith("_")) name({ cls: "net", x: (at + x - HALF) / 2, y: y - 9, text: joint, anchor: "middle" });
        at = x + HALF; from = to;
      });
      wire(from, at, y, end, y);
    }
    wire(net, 0, RAIL, grid.taps[cells.at(-1)!.column]!, RAIL);
    if (!net.startsWith("_")) name({ cls: "net", x: grid.taps[0]! / 2, y: RAIL - 9, text: net, anchor: "middle" });
    return { layout: out, edge: 0 };
  }
  /** Where in a column of a matrix the middle of a key and of its diode are from the line across, and how far the line down is. */
  function spotsOf(grid: Grid, column: number): { at: number[]; end: number } {
    const cells = grid.cells.filter((c) => c.column === column), at: number[] = [], wordsOn = (e: Element) => Math.max(...[...labelsOf(e, 0, 0, false), ...Object.values(liveOf(e, 0, 0, false))].map((l) => labelBox(l).x2));
    let end = 0;
    for (let i = 0; i < Math.max(...cells.map((c) => c.elements.length)); i++) {
      const here = cells.flatMap((c) => c.elements[i] ?? []), half = Math.max(2 * HALF, ...here.map((e) => wordsOn(e) + 8));
      const apart = i ? Math.max(0, ...cells.map((c) => (c.joint && !c.joint.startsWith("_") ? 2 * Math.max(HALF, ...c.elements.map(wordsOn)) + nameWidth(c.joint) + 12 : 0))) : 0; // the name in the middle between the two is clear of what is on either side
      at.push(snap(Math.max(end + half, i ? at[i - 1]! + apart : 0)));
      end = at[i]! + half;
    }
    return { at, end: snap(end) };
  }
  for (const grid of grids) {
    const pins = grid.across.flatMap((n) => doc.pins.filter((p) => p.net === n)), room = tied.filter((p) => pins.some((q) => q.part === p.part)).map((p) => tieOf(p).far + 14);
    let x = snap(Math.max(80, ...room, ...grid.across.map((n) => nameWidth(n) + 24)));
    grid.down.forEach((_, k) => {
      const top = grid.tops[k], before = k ? grid.tops[k - 1] : undefined, { end } = spotsOf(grid, k);
      // what stands on the lines down is side by side
      const line = snap(Math.max(x + end, top ? (k ? grid.xs[k - 1]! : 0) + (before ? reach(before)[1] : 0) + 14 + reach(top)[0] : 0));
      grid.taps.push(line - end); grid.xs.push(line);
      x = line + 30;
    });
  }
  /** Where the line of a branch begins: under where it leaves the row it is off. */
  const begins = (r: Row): Under | undefined => {
    if (r.grid?.column !== undefined) { const x = r.grid.grid.xs[r.grid.column]!; return { at: x, up: x, down: x, high: false, on: true }; }
    if (!r.off) return undefined;
    const x = r.from!.x ??= placeRow(r.from!.row, 0, 0, begins(r.from!.row)).layout.offs.find((o) => o.cut === r.off)!.x;
    return { at: x, up: x, down: x, high: false, on: true };
  };
  const natural = rows.map((r) => (r.of ? 0 : placeRow(r, 0, 0, begins(r)).edge)), widest = Math.max(0, ...rows.map((r, k) => (r.right ? natural[k]! : 0)));
  // a pin on a collector is not at the height of its row
  const offOf = (row: Row, side: "left" | "right") => (side === "right" && !row.mate ? stagesOf(row.upper).reduce((y, u) => y + (isJoined(u) ? APART : 0) + (u.high ? -1 : 1) * ((u.foot?.right ? footOf(u) : DECK) - RAIL), 0) : 0);
  // the rows of a bridge end at the same place: where they do not end in one box, that is where all do
  const rightRun = (k: number) => runs.find((r) => r.side === "right" && k >= r.from && k <= r.to), mates = rows.map((r) => (r.mate ? rows.flatMap((s, i) => (s.mate && bridgeOf(s)!.bridge === bridgeOf(r)!.bridge ? [i] : [])) : []));
  const forced = new Set(mates.flatMap((ks) => (new Set(ks.map(rightRun)).size > 1 ? ks.map(rightRun) : [])));
  const wideAt = (k: number) => mates[k]!.some((i) => rows[i]!.right);
  /** Where the row's part is at least. */
  const rightOf = (k: number): number => { const run = rightRun(k), own = run ? Math.max(...natural.filter((_, i) => i >= run.from && i <= run.to && rows[i]!.right)) : 0; return rows[k]!.mate && !wideAt(k) ? 0 : forced.has(run) || widest - own <= 150 ? widest : own; };
  // the line under a bridge goes from one of its halves to the other, and on from there: it may need the parts to be further right
  const feetOf = ({ left, right }: Bridge, l: Layout) => { const x = symbolOf(left, l).x; return { at: x, up: x, down: x, high: false, on: true as const, to: symbolOf(right, l).x }; };
  const lines = rows.flatMap((r) => { if (!r.of) return []; const k = rows.findIndex((s) => holds(s, r.of!.left)), feet = feetOf(r.of, placeRow(rows[k]!, rightOf(k)).layout), { layout: l, edge } = placeRow(r, 0, 0, feet); return [{ r, edge, far: Math.max(edge, extent(l).x2) }]; });
  const stretch = Math.max(0, ...lines.map((s) => (s.r.right ? s.edge : 0)));
  // lines down to the parts that are not at the end of a row stand right of everything else, the first row's furthest right
  const outers = rows.filter((r) => r.outer), clear = outers.length ? Math.max(...lines.map((s) => s.far), ...rows.map((r, k) => r.of ? 0 : Math.max(natural[k]!, extent(placeRow(r, r.mate ? widest : 0, 0, begins(r)).layout).x2))) : 0;
  const downAt = (row: Row) => snap(clear) + STEP * (outers.length - outers.indexOf(row)), beyond = tied.filter((p) => rows.some((r) => r.right === p || r.outer?.some((q) => q.part === p.part)));
  // and between them and the parts there is room for the supplies of tied pins
  const brink = outers.length ? snap(clear) + STEP * (outers.length + 1) + snap(Math.max(0, ...beyond.map((p) => tieOf(p).far))) : 0;
  const all = blank(), ys: number[] = [], taken: Area[] = [];
  // what begins with a source that goes by the row before it stands beside that, as in the books, where nothing else is at the ends of either
  const isFree = (r: Row) => !r.right && !r.outer && !r.off && !r.of && !r.grid && !r.mate && !r.upper && !rows.some((o) => o.from?.row === r);
  const isAside = (row: Row, k: number, l: Layout): boolean => {
    const from = l.elements.toSorted((a, b) => a.x - b.x)[0]?.el.from, before = rows[k - 1];
    return !!from && !!before && !row.left && isFree(row) && isFree(before) && from.nets.some((n) => ys[k - 1] === all.rails.get(n));
  };
  let y = RAIL;
  rows.forEach((row, k) => {
    const { layout: alone } = placeRow(row, row.of && !row.right ? 0 : rightOf(k), row.right || wideAt(k) ? (outers.length ? brink : stretch) : row.outer ? downAt(row) : 0, row.of ? feetOf(row.of, all) : begins(row)), aside = isAside(row, k, alone);
    const l = aside ? mirrored(mirrored(alone, 0), snap(extent(all).x2 + 40 - extent(alone).x1)) : alone, half = stagesOf(row.upper).find((u) => u.bridge?.left === u);
    if (row.mate && half) drawBetween(half, l); // both halves are there
    const areas = [...areasOf(l), ...l.offs.map((o) => ({ x1: o.x - 4, x2: o.x + 4, y1: o.y, y2: o.y + 1000 }))]; // down from it nothing is in the way
    for (const side of ["left", "right"] as const) {
      const p = row[side], off = RAIL + offOf(row, side), ends = (at: "from" | "to") => runs.some((r) => r[at] === k && r.side === side);
      if (!p) continue;
      const edge = l.terminals.find((t) => t.ref === `${p.part}.${p.name}`)!.x, out = side === "left" ? -1000 : 1000;
      areas.push({ x1: Math.min(edge, edge + out), x2: Math.max(edge, edge + out), y1: off - (ends("from") ? PAD + 4 : 30), y2: off + (ends("to") ? (p.kind === "open-drain" ? 124 : PAD + 4) : p.kind === "open-drain" ? 105 : 25) });
    }
    if (k && !aside) {
      // as high as it can be without touching, but under the line of the row before it
      const top = Math.min(...areas.map((a) => a.y1));
      y = snap(y + RAIL - top + 22);
      if (row.grid?.column !== undefined) y = Math.max(y, all.rails.get(row.grid.grid.across.at(-1)!)! + DROP + 40); // under all the keys
      while (areas.some((a) => taken.some((b) => a.x1 - 10 < b.x2 && b.x1 < a.x2 + 10 && a.y1 + y - RAIL - 10 < b.y2 && b.y1 < a.y2 + y - RAIL + 10))) y += 10;
    }
    // a box goes on from one of its pins to the next
    for (const side of ["left", "right"] as const) {
      const p = row[side], last = rows.findLastIndex((r, i) => i < k && r[side]), before = rows[last];
      if (!p || !runs.some((r) => r.side === side && r.from < k && k <= r.to)) continue;
      const edge = l.terminals.find((t) => t.ref === `${p.part}.${p.name}`)!.x, out = side === "left" ? -1000 : 1000;
      taken.push({ x1: Math.min(edge, edge + out), x2: Math.max(edge, edge + out), y1: ys[last]! + offOf(before!, side), y2: y + offOf(row, side) });
    }
    taken.push(...areas.filter((a) => a.y2 - a.y1 < 1000).map((a) => ({ ...a, y1: a.y1 + y - RAIL, y2: a.y2 + y - RAIL })));
    ys.push(y);
    add(all, l, y - RAIL);
    if (row.off) { // down to it from the line it is off
      const o = all.offs.find((o) => o.cut === row.off)!;
      o.to = y;
      all.wires.push({ net: o.net, x1: o.x, y1: o.y, x2: o.x, y2: y });
      taken.push({ x1: o.x - 4, x2: o.x + 4, y1: o.y, y2: y });
    }
  });
  // the lines down of a matrix, from what stands on each, or from its first key, to where it goes on to its end
  for (const grid of grids) {
    all.webs.push(...meshed);
    grid.down.forEach((net, k) => {
      const at = (row: number) => all.rails.get(grid.across[row]!)!, own = grid.cells.filter((c) => c.column === k).map((c) => c.row).sort((a, b) => a - b), x = grid.xs[k]!, from = grid.tops[k] ? at(0) - HALF : at(own[0]!) + DROP;
      all.wires.push({ net, x1: x, y1: from, x2: x, y2: all.rails.get(net)! });
      for (const row of own) if (at(row) + DROP !== from) all.dots.push({ x, y: at(row) + DROP });
    });
  }
  // the line between the two of a pair, and what goes from one pair to the other
  const drawn = (u: Upper) => all.elements.find((e) => e.el === u.q)!, tall: { x: number; y: number; to: number; u: Upper }[] = [];
  for (const u of uppers) if (u.over) {
    const [top, low] = [drawn(u.over), drawn(u)], net = u.q.nets[0], x = low.x, y = low.span[0];
    if (top.span[0] !== y) { all.wires.push({ net, x1: x, y1: top.span[0], x2: x, y2: y }); tall.push({ x, y: top.span[0], to: y, u }); }
    top.span[0] = y;
    all.rails.set(net, y);
  }
  // and from both halves down to the line under them
  for (const { of } of rows) if (of) for (const e of [drawn(of.left), drawn(of.right)]) {
    const y = all.rails.get(of.sense!)!;
    all.wires.push({ net: of.sense!, x1: e.x, y1: e.span[1], x2: e.x, y2: y });
    e.arrow += y - e.span[1]; e.span[1] = y;
  }
  const names = new Map<string, number>();
  for (const { side, part, from, to } of runs) {
    const pins = rows.flatMap((r, i) => (i >= from && i <= to && r[side] ? [{ pin: r[side], y: ys[i]! + offOf(r, side) }] : [])), n = (names.get(part) ?? 0) + 1;
    names.set(part, n);
    const at = all.terminals.find((t) => t.ref === `${part}.${pins[0]!.pin.name}`)!.x;
    all.boxes.push(box(n > 1 ? `${part}-${n}` : part, pins, at, side === "left" ? -1 : 1));
  }
  // the parts that are not at the end of a row: under those that are, on lines that go down to them
  let floor = Math.max(...outers.map((r) => ys[rows.indexOf(r)]! + 30 - PAD), ...all.boxes.filter((b) => b.dir > 0).map((b) => b.bottom + 24)) + PAD;
  const ways = new Map<Row, number[]>(outers.map((r) => [r, []]));
  for (const part of new Set(doc.pins.map((p) => p.part).filter((p) => outers.some((r) => r.outer!.some((q) => q.part === p))))) {
    let at = snap(floor);
    const pins: { pin: Pin; y: number; via?: { x: number; y: number } }[] = [];
    for (const r of outers) for (const pin of r.outer!.filter((p) => p.part === part)) {
      const x = downAt(r);
      pins.push({ pin, y: at, via: { x, y: ys[rows.indexOf(r)]! } });
      all.terminals.push({ ref: `${pin.part}.${pin.name}`, net: pin.net, x: brink, y: at });
      all.wires.push({ net: pin.net, x1: x, y1: at, x2: brink, y2: at });
      ways.get(r)!.push(at);
      at += pin.kind === "open-drain" ? 130 : 50;
    }
    for (const pin of tied.filter((p) => p.part === part)) {
      if (!low(pin.net)) at += 30; // its supply stands over it
      pins.push({ pin, y: at });
      out = all; tie(pin, brink, at, -1);
      at += low(pin.net) && pin.net !== GND ? 70 : 50; // the words of one at the foot are under it
    }
    const n = (names.get(part) ?? 0) + 1, b = box(n > 1 ? `${part}-${n}` : part, pins, brink, 1);
    names.set(part, n);
    all.boxes.push(b);
    floor = b.bottom + 24 + PAD;
  }
  for (const [r, stops] of ways) {
    const x = downAt(r), from = ys[rows.indexOf(r)]!;
    all.wires.push({ net: r.outer![0]!.net, x1: x, y1: from, x2: x, y2: Math.max(...stops) });
    if (r.right) all.dots.push({ x, y: from });
    for (const y of stops) if (y < Math.max(...stops)) all.dots.push({ x, y });
  }
  out = all;
  let edge = rows.length ? extent(all).x2 : null;
  for (const e of across) {
    const [l, r] = reach(e), x = edge === null ? 0 : snap(edge + 30 + l), both = !e.nets.includes(GND), [a, b] = e.nets as [string, string];
    // the higher of two supplies is on top
    upright(e, x, (TOP + BOTTOM) / 2, !both ? e.nets.find((n) => n !== GND)! : doc.power.get(b)! > doc.power.get(a)! ? b : a, TOP, both ? BOTTOM - 20 : BOTTOM);
    edge = x + r;
  }
  const moved = doc.hints.some((h) => h.shift);
  if (!moved) {
    slideNames(all);
    // a box may have in it what is over its pin, or between one pin and the next: one of them is drawn by itself then
    for (const b of all.boxes) {
      const of = placeOf(b);
      const inside = [...all.elements.map(bodyOf), ...textsOf(all).map(labelBox), ...all.ports.map((p) => ({ x1: p.x - 5, x2: p.x + 5, y1: p.y - 5, y2: p.y + 5 }))].find((a) => meet(a, of));
      const pins = inside ? b.pins.filter((p) => !p.pin.net.includes(NAMESAKE) && isSignal(p.pin.net)) : [], pin = (pins.find((p) => p.y > inside!.y1) ?? pins.at(-1))?.pin;
      if (pin) throw new CannotDraw(pin.line, `something is in the way of the box of ${b.part}: not drawn yet`, { part: pin, at: pin.net });
    }
  }
  // a line down to a row crosses others, but nothing else, unless something is shifted there
  const solid = [...all.elements.map(bodyOf), ...textsOf(all).map(labelBox), ...all.boxes.map(placeOf)];
  const crossed = (o: { x: number; y: number; to: number }) => !moved && solid.some((a) => a.x1 - 4 < o.x && o.x < a.x2 + 4 && a.y1 < Math.max(o.y, o.to) && Math.min(o.y, o.to) < a.y2);
  for (const o of tall) if (crossed(o)) throw new CannotDraw(o.u.q.line, `something is in the way between ${o.u.over!.q.ref} and ${o.u.q.ref}: not drawn yet`, { part: o.u.over!.q, at: o.u.q.nets[0] });
  for (const o of all.offs) if (crossed(o)) throw new CannotDraw(lineOf(o.cut), `something is in the way of what goes down from ${o.net}: not drawn yet`, partOf(o.cut));
  all.bounds = boundsOf(all);
  return all;
}
/** How hard a drawing is to follow: by the length of its lines, how often they cross, and how many boxes there are to look at. */
function easeOf(l: Layout): number {
  const [across, down] = [l.wires.filter((w) => w.y1 === w.y2), l.wires.filter((w) => w.x1 === w.x2)], inside = (v: number, a: number, b: number) => Math.min(a, b) < v && v < Math.max(a, b);
  const crossings = across.reduce((n, a) => n + down.filter((d) => d.net !== a.net && inside(d.x1, a.x1, a.x2) && inside(a.y1, d.y1, d.y2)).length, 0);
  return l.wires.reduce((s, w) => s + Math.abs(w.x2 - w.x1) + Math.abs(w.y2 - w.y1), 0) + 70 * crossings + 150 * l.boxes.length;
}
function boundsOf(l: Layout): Layout["bounds"] {
  const m = 28, b = extent(l), x = Math.floor(b.x1 - m), y = Math.floor(b.y1 - m);
  return { x, y, w: Math.ceil(b.x2 + m) - x, h: Math.ceil(b.y2 + m) - y };
}

/** What a row goes on from: where it begins, how far what is there already reaches over and under it, and whether that is the emitter of a transistor on a supply. */
type Under = { at: number; up: number; down: number; high: boolean; /** What is on that is drawn already, as where it is from its collector. */ on?: true; /** The other transistor over it. */ to?: number; /** The words of the transistor over it come down to those over the line. */ tight?: boolean };
/** Keys where lines across meet lines down, each from one to the other, by itself or with a diode after it. */
type Grid = { across: string[]; down: string[]; cells: { row: number; column: number; elements: Element[]; joint?: string }[]; /** What stands on a line down, on a supply. */ tops: (Element | undefined)[]; /** What a line down goes on through to its end. */ leads: ({ via: Element; far: string } | undefined)[]; /** Where each line down is, and where from the lines across it is gone to. */ xs: number[]; taps: number[] };
type Placing = { layout: Layout; /** Where the row's right end is. */ edge: number };
/** `beside`: what goes from net to net as `via` does. */
type Row = { steps: { net: string; via?: Element; beside?: Element[] }[]; upper?: Upper; /** The potentiometer whose wiper it begins with, instead of a pin. */ pot?: Element; left?: Pin; right?: Pin; /** Pins of parts that are not at an end of the row. */ outer?: Pin[]; /** Its pins are each at a supply or at ground, and there is nothing between them. */ tied?: true; /** The right half of a bridge, as if it were a left one. */ mate?: Row; /** The line under both halves of this bridge. */ of?: Bridge; /** A line across or down of a matrix, the latter as it goes on to its right end. */ grid?: { grid: Grid; row?: number; column?: number }; /** What is taken off the line of another row, which begins this one under it. */ off?: Cut; from?: { row: Row; x?: number } };
type Run = { side: "left" | "right"; part: string; from: number; to: number };
/** Rows next to each other that end in the same part on one side: that part is one box there. */
function runsOf(rows: Row[], side: "left" | "right"): Run[] {
  const runs: Run[] = [];
  rows.forEach((r, k) => {
    const part = r[side]?.part, last = runs.at(-1);
    if (part === undefined) return;
    // a row of tied pins of a part on the other side does not come between
    if (last?.part === part && rows.slice(last.to + 1, k).every((q) => q.tied && !q[side])) last.to = k; else runs.push({ side, part, from: k, to: k });
  });
  return runs;
}

/** The signal nets in rows: those joined by elements in series are one row, with a pin at each end at most. */
/** Matrices of keys or of LEDs: what goes round in a ring between some lines and others, each of which has nothing but its pin and, on one side, what holds it at a supply and a resistor on the way to its pin. */
function gridsOf(doc: Doc, series: Element[], above: Element[], below: Element[]): Grid[] {
  const on = (net: string, es: Element[]) => es.filter((e) => e.nets.includes(net)), other = (e: Element, net: string) => endsOf(e).find((n) => n !== net)!;
  const pins = (net: string) => doc.pins.filter((p) => p.net === net), bare = (net: string) => !pins(net).length && !doc.ports.has(net) && !on(net, above).length && !on(net, below).length;
  const isCell = (e: Element) => e.kind === "SW" || e.kind === "LED";
  if (!series.some(isCell)) return [];
  const joints = new Set(series.flatMap((e) => endsOf(e)).filter((n) => { const es = on(n, series); return bare(n) && es.length === 2 && es.some((e) => e.kind === "SW") && es.some((e) => e.kind === "D"); }));
  const links: { from: string; to: string; elements: Element[]; joint?: string }[] = [];
  /** Resistors between a line and a pin that has nothing else on it. */
  const leads = new Map<string, { via: Element; far: string }>();
  for (const e of series) if (e.kind === "R") for (const net of endsOf(e)) {
    const far = other(e, net), cells = on(net, series).filter((x) => x !== e);
    if (!pins(net).length && !doc.ports.has(net) && cells.length > 1 && cells.every((x) => isCell(x) || joints.has(other(x, net))) && pins(far).length === 1 && !doc.elements.some((x) => x !== e && x.nets.includes(far))) leads.set(net, { via: e, far });
  }
  const led = new Set([...leads.values()].map((d) => d.via));
  for (const e of series) {
    if (led.has(e)) continue;
    if (e.kind === "D" && endsOf(e).some((n) => joints.has(n))) continue; // told with its key
    const [a, b] = endsOf(e) as [string, string], joint = [a, b].find((n) => joints.has(n));
    if (!joint) { links.push({ from: a, to: b, elements: [e] }); continue; }
    const second = on(joint, series).find((s) => s !== e)!;
    links.push({ from: other(e, joint), to: other(second, joint), elements: [e, second], joint });
  }
  const seen = new Set<string>(), grids: Grid[] = [];
  for (const { from } of links) {
    if (seen.has(from)) continue;
    // every other line is of the one kind
    const kind = new Map([[from, 0]]);
    let fits = true;
    for (const n of kind.keys()) for (const l of links) if (l.from === n || l.to === n) { const m = l.from === n ? l.to : l.from; if (!kind.has(m)) kind.set(m, 1 - kind.get(n)!); else fits &&= kind.get(m) !== kind.get(n); }
    for (const n of kind.keys()) seen.add(n);
    const own = links.filter((l) => kind.has(l.from)), order = [...new Set([...doc.pins.map((p) => p.net), ...kind.keys()])].filter((n) => kind.has(n));
    if (!fits || own.length < kind.size || own.some((l) => !l.elements.some(isCell)) || new Set(own.map((l) => [l.from, l.to].sort().join(" "))).size < own.length) continue;
    if (order.some((n) => pins(n).length > 1 || on(n, below).length || on(n, above).length > 1 || doc.elements.some((e) => (isTransistor(e) || e.kind === "VR") && e.nets.includes(n)))) continue;
    const sides = [0, 1].map((k) => order.filter((n) => kind.get(n) === k)) as [string[], string[]], held = sides.map((ns) => ns.some((n) => on(n, above).length || leads.has(n))), drives = sides.map((ns) => ns.filter((n) => pins(leads.get(n)?.far ?? n).some((p) => p.kind === "output" || p.kind === "open-drain")).length);
    if (held[0] && held[1]) continue;
    const [across, down] = held[0] || (!held[1] && drives[1]! > drives[0]!) ? [sides[1], sides[0]] : sides;
    grids.push({ across, down, xs: [], taps: [], tops: down.map((n) => on(n, above)[0]), leads: down.map((n) => leads.get(n)), cells: own.map((l) => {
      const turn = across.includes(l.from) ? l : { ...l, from: l.to, to: l.from, elements: l.elements.toReversed() };
      return { row: across.indexOf(turn.from), column: down.indexOf(turn.to), elements: turn.elements, ...(l.joint && { joint: l.joint }) };
    }) });
  }
  return grids;
}

function rowsOf(doc: Doc, nets: string[], series: Element[], uppers: Upper[], hinted: Map<string, "left" | "right">, tied: Pin[], cuts: Cut[], grids: Grid[], warn: (line: number, message: string) => void): Row[] {
  // of those between the same two nets one is in the row, a MOSFET before others, and the rest are beside it
  const between = [...Map.groupBy(series, (e) => endsOf(e).toSorted().join(" ")).values()].map((es) => es.toSorted((a, b) => Number(isTransistor(b)) - Number(isTransistor(a)) || Number(isChip(b)) - Number(isChip(a))));
  for (const [, second] of between) if (second && isTransistor(second)) throw new CannotDraw(second.line, `${second.ref} is beside another MOSFET between the same nets: not drawn yet`, { part: second, at: second.nets[0] });
  for (const [, second] of between) if (second && isChip(second)) throw new CannotDraw(second.line, `${second.ref} is beside another between the same nets: not drawn yet`, { part: second, at: second.nets[1] });
  const besides = new Map(between.map(([first, ...others]) => [first!, others]));
  const joins = new Map(nets.map((n) => [n, [...besides.keys()].filter((e) => e.nets.includes(n))]));
  /** The way between two nets, both of them with it. */
  const wayTo = (from: string, to: string, but?: Element): string[] => {
    const back = new Map<string, string>([[from, from]]);
    for (const n of back.keys()) for (const e of joins.get(n) ?? []) if (e !== but) for (const m of endsOf(e)) if (!back.has(m)) back.set(m, n);
    if (!back.has(to)) return [];
    const way = [to];
    while (way[0] !== from) way.unshift(back.get(way[0]!)!);
    return way;
  };
  /** Where a ring is opened: at what goes back from the output of a chip in it, or as `way` says. */
  const ring = (way: Parting): Parting => {
    for (const at of new Set([way.at, ...nets.filter((n) => wayTo(way.at, n).length)])) for (const c of joins.get(at) ?? []) if (isChip(c) && c.nets[1] === at) {
      const back = joins.get(at)!.find((e) => !isChip(e) && wayTo(endsOf(e).find((n) => n !== at)!, at, e).length);
      if (back) return { part: back, at };
    }
    return way;
  };
  /** Of those that meet at a net the one to take off: one with nothing that drives, and as little beyond it as there is. */
  const least = (net: string): Cut => {
    const all = joins.get(net)!.map((el, k) => {
      const far = endsOf(el).find((n) => n !== net)!, own = nets.filter((n) => wayTo(far, n, el).length);
      if (own.includes(net)) throw new CannotDraw(el.line, "the elements in series go round in a ring: not drawn yet", ring({ part: el, at: net }));
      return { el, k, much: own.length, drives: doc.pins.some((p) => own.includes(p.net) && (p.kind === "output" || p.kind === "open-drain")) || doc.elements.some((e) => (e.kind === "VR" && own.includes(e.nets[1])) || (isSource(e) && e !== el && e.nets.some((n) => own.includes(n)))) };
    });
    return { net, el: all.sort((a, b) => Number(a.drives) - Number(b.drives) || a.much - b.much || b.k - a.k)[0]!.el };
  };
  // what is taken off is on neither of its nets then: from the far one on there is a row of its own
  const offAt = new Map<string, Cut>();
  for (const cut of cuts) if (cut.el) {
    const el = [...besides.keys()].find((e) => alike(e, cut.el!))!, far = endsOf(el).find((n) => n !== cut.net)!;
    for (const n of [cut.net, far]) if (joins.has(n)) joins.set(n, joins.get(n)!.filter((e) => e !== el));
    if (offAt.has(far) || wayTo(far, cut.net).length) throw new CannotDraw(el.line, "the elements in series go round in a ring: not drawn yet", ring({ part: el, at: cut.net }));
    offAt.set(far, cut);
  }
  for (const [n, es] of joins) if (es.length > 2) throw new CannotDraw(es[2]!.line, `three elements in series meet at ${n}: not drawn yet`, least(n));
  const groups: { nets: string[]; pins: Pin[]; outer: Pin[]; upper?: Upper; pot?: Element; off?: Cut }[] = [], seen = new Set<string>();
  for (const n of nets) {
    if (seen.has(n)) continue;
    const group = [n];
    seen.add(n);
    for (const at of group) for (const e of joins.get(at)!) for (const m of endsOf(e)) if (!seen.has(m)) { if (!joins.has(m)) throw new CannotDraw(e.line, `${e.ref} goes on from ${m}, which is over or under a row: not drawn yet`); seen.add(m); group.push(m); }
    const pins = doc.pins.filter((p) => group.includes(p.net) && !isCut(cuts, p, p.net)), at = uppers.filter((u) => group.includes(u.base) && !isCut(cuts, u.q, u.base)), out = at.find((u) => u.pin)?.pin ?? (at[0] && pinOf(at[0]));
    if (at.length === 2 && at[1]!.over === at[0]) at.reverse();
    const both = at.length === 2 && at[0]!.over === at[1] && gatesOnly(at[0]!);
    if (at.length > 1 && !both) {
      // they part where the way from one to the other is nearest to what drives them
      const [one, two] = [at[0]!, at.find((u) => u.base !== at[0]!.base) ?? at[1]!], lead = uppers.find((u) => u.leads && group.includes(u.q.nets[0]))?.q.nets[0] ?? (pins.find((p) => p.kind === "output" || p.kind === "open-drain") ?? pins[0])?.net ?? one.base, way = wayTo(one.base, two.base);
      const from = way.reduce((a, b) => (wayTo(lead, b).length < wayTo(lead, a).length ? b : a)), next = way[way.indexOf(from) + 1], paired = (u: Upper) => !!u.over || !!u.top;
      const cut: Cut | undefined = next ? { net: from, el: joins.get(from)!.find((e) => e.nets.includes(next))! } : !paired(two) ? { net: from, q: two.q } : one.base === two.base && !paired(one) ? { net: from, q: one.q } : undefined;
      throw new CannotDraw(at[1]!.q.line, `${at[0]!.q.ref} and ${at[1]!.q.ref} have their bases in one row: not drawn yet`, cut ?? { part: two.q, at: two.base });
    }
    const off = group.map((n) => offAt.get(n)).find((c) => c), spare = pins.findLast((p) => p.kind !== "output" && p.kind !== "open-drain") ?? pins.at(-1);
    if (at.length && pins.length > (off ? 0 : 1)) throw new CannotDraw(pins.at(-1)!.line, `no place for ${pins.at(-1)!.part}.${pins.at(-1)!.name}: a row that ends in a transistor has one pin`, { net: spare!.net, pin: spare! });
    const [pot, other] = doc.elements.filter((e) => e.kind === "VR" && group.includes(e.nets[1]));
    if (other) throw new CannotDraw(other.line, `${pot!.ref} and ${other.ref} have their wipers in one row: not drawn yet`, { part: other, at: other.nets[1] });
    if (pot && off) throw new CannotDraw(pot.line, `the wiper of ${pot.ref} is not at the beginning of its row: not drawn yet`, { part: pot, at: pot.nets[1] });
    if (pot && at.length && pins.length) throw new CannotDraw(pins[0]!.line, `no place for ${pins[0]!.part}.${pins[0]!.name}: a row that begins at ${pot.ref} and ends in a transistor has no pin`, { net: pins[0]!.net, pin: pins[0]! });
    if (pot && joins.get(pot.nets[1])!.length > 1) throw new CannotDraw(pot.line, `what is on ${pot.nets[1]} goes on two ways from the wiper of ${pot.ref}: not drawn yet`, least(pot.nets[1]));
    if (out) pins.push(out); // after the pin on the base, if there is one
    groups.push({ nets: group, pins, outer: [], ...(at[0] && { upper: at[0] }), ...(pot && { pot }), ...(off && { off }) });
  }
  for (const off of cuts) if (!off.el) { // a pin alone, or a transistor
    const upper = off.q && uppers.find((u) => u.q === off.q)!, own = off.pin ?? (upper && pinOf(upper));
    groups.push({ nets: [], pins: own ? [own] : [], outer: [], off, ...(upper && { upper }) });
  }
  /** The nets one after another from `start`, with what is between them. */
  const walk = (start: string): Row["steps"] => {
    const steps: Row["steps"] = [];
    let net: string | undefined = start, via: Element | undefined;
    while (net) {
      steps.push(via ? { net, via, beside: besides.get(via)! } : { net });
      const here: string = net, next: Element | undefined = joins.get(here)!.find((e) => e !== via);
      via = next;
      net = next && endsOf(next).find((n) => n !== here);
      if (net && steps.some((r) => r.net === net)) throw new CannotDraw(next!.line, "the elements in series go round in a ring: not drawn yet", ring({ part: next!, at: net }));
    }
    return steps;
  };
  // the line under a bridge is a row right under it, with a part at its right end
  const unders: Row[] = [];
  for (const of of new Set(uppers.flatMap((u) => (u.bridge?.sense ? [u.bridge] : [])))) {
    const net = of.sense!, k = groups.findIndex((g) => g.nets.includes(net)), g = groups[k], both = `${of.left.q.ref} and ${of.right.q.ref}`, no = (line: number, why: string, part?: Element | Pin, at = net) => new CannotDraw(line, `${why}: not drawn yet`, part && { part, at });
    const met = g?.upper ?? uppers.find((u) => u !== of.left && u !== of.right && ((u.leads && g?.nets.includes(u.q.nets[0])) || g?.nets.includes(u.q.nets[2]!)));
    if (!g || met) throw no(of.left.q.line, `what is on ${net}, under ${both}, goes to ${met?.q.ref ?? "another transistor"} too`, met && (met === g?.upper ? met.q : met.leads && g?.nets.includes(met.q.nets[0]) ? met.leads : met.q), met && (met === g?.upper ? met.base : met.leads && g?.nets.includes(met.q.nets[0]) ? met.q.nets[0] : met.q.nets[2]!));
    if (g.pot) throw no(g.pot.line, `${g.pot.ref} is under ${both}`, g.pot, g.pot.nets[1]);
    if (joins.get(net)!.length > 1) throw no(of.left.q.line, `${net}, under ${both}, goes on two ways`, least(net).el);
    const steps = walk(net), [right, second] = g.pins;
    if (second) throw no(second.line, `no place for ${second.part}.${second.name} beside ${right!.part}.${right!.name}`, second, second.net);
    if (right && right.net !== steps.at(-1)!.net) throw no(right.line, `${right.part}.${right.name} is on ${right.net}, which is not at the end of what is on ${net}`, right, right.net);
    if (right && hinted.get(right.part) === "left") warn(right.line, `${right.part}.${right.name} is drawn on the right: the other side is taken here`);
    unders.push({ steps, of, ...(right && { right }) });
    groups.splice(k, 1);
  }
  // a row that begins at the emitter of a transistor, or goes on from its collector, is drawn with it; what is at its end is at the end of the transistor's row
  for (const u of uppers) for (const run of [false, true]) {
    const net = u.q.nets[run ? 0 : 2]!, k = groups.findIndex((g) => g.nets.includes(net)), g = groups[k];
    if (!g || (run && !u.leads)) continue;
    const met = uppers.find((v) => (v.leads && !(run && v === u) && g.nets.includes(v.q.nets[0])) || ((run || v !== u) && g.nets.includes(v.q.nets[2]!)));
    // what leads on from it is joined by its name instead; under it, its own end
    const apart: Parting = { part: run ? u.leads! : u.q, at: net };
    if (met) throw new CannotDraw((u.leads ?? u.q).line, `what is on ${net} goes from ${u.q.ref} ${met === u ? "back to it" : `to ${met.q.ref}`}: not drawn yet`, apart);
    const no = (line: number, why: string) => new CannotDraw(line, `${why}: not drawn yet`), whole = groups.find((h) => stagesOf(h.upper).includes(u));
    if (!whole || whole === g) throw new CannotDraw(u.q.line, `what is on ${net} goes back to the base of ${u.q.ref}: not drawn yet`, apart);
    if (g.off) throw new CannotDraw(u.q.line, `what is on ${net} goes on two ways: not drawn yet`, apart);
    if (g.upper && !run) throw new CannotDraw(g.upper.q.line, `${u.q.ref} drives ${g.upper.q.ref} from ${net}: not drawn yet`, g.upper.over || g.upper.top ? apart : { net: g.upper.base, q: g.upper.q });
    if (u.next) throw new CannotDraw(u.q.line, `${u.q.ref} drives ${u.next.q.ref}, and ${net} is neither a supply nor ground: not drawn yet`, { net: u.next.base, q: u.next.q });
    if (g.pot) throw new CannotDraw(g.pot.line, `the wiper of ${g.pot.ref} is on what goes on from ${u.q.ref}: not drawn yet`, apart);
    if (joins.get(net)!.length > 1) throw new CannotDraw(u.q.line, `${net}, ${run ? "on" : "under"} ${u.q.ref}, goes on two ways: not drawn yet`, least(net));
    const steps = walk(net), end = steps.at(-1)!.net;
    if (g.upper) { // it goes on to the base of another; the pin that is after that one is none of this row's
      const own = pinOf(g.upper), stray = g.pins.find((p) => p !== own) ?? u.foot?.right;
      if (stray) throw new CannotDraw(stray.line, `no place for ${stray.part}.${stray.name}: ${u.q.ref} drives ${g.upper.q.ref} there: not drawn yet`, { net: stray.net, pin: stray });
      if (end !== g.upper.base) throw new CannotDraw(g.upper.q.line, `the base of ${g.upper.q.ref} is not at the end of what is on ${net}: not drawn yet`, { net: g.upper.base, q: g.upper.q });
      u.run = { steps, upper: g.upper };
      whole.pins.push(...g.pins);
      groups.splice(k, 1);
      continue;
    }
    const [right, second] = [...g.pins, ...(u.pin ? [u.pin] : []), ...(run && u.foot?.right ? [u.foot.right] : [])];
    if (second) throw new CannotDraw(second.line, `no place for ${second.part}.${second.name} beside ${right!.part}.${right!.name}: not drawn yet`, { net: second.net, pin: second });
    if (g.pins[0] && right!.net !== end) throw new CannotDraw(right!.line, `${right!.part}.${right!.name} is on ${right!.net}, which is not at the end of what is on ${net}: not drawn yet`, { net: right!.net, pin: right! });
    u[run ? "run" : "foot"] = { steps, ...(g.pins[0] && { right: g.pins[0] }) };
    whole.pins.push(...g.pins);
    groups.splice(k, 1);
  }

  // a row has a part at each end; where there are more, or two at one end, one is set apart, with all of its pins
  const named = [...new Set(doc.pins.map((p) => p.part))];
  for (let full; (full = groups.find((g) => !g.upper && (g.pins.length > (g.pot || g.off ? 1 : 2) || (g.nets.length > 1 && g.pins.length === 2 && g.pins[0]!.net === g.pins[1]!.net))));) {
    const parts = [...new Set(full.pins.map((p) => p.part))].sort((a, b) => named.indexOf(b) - named.indexOf(a));
    // the last named that shares its net with another pin here
    const shares = (part: string, all: boolean) => { const own = full.pins.filter((p) => p.part === part); return own.some((p) => full.pins.some((q) => q.part !== part && q.net === p.net)) && (!all || own.every((p) => p.net === own[0]!.net)); };
    // and better one that is nowhere at both ends of a row
    const oneEnd = (part: string) => groups.every((g) => new Set(g.pins.filter((p) => p.part === part).map((p) => p.net)).size < 2);
    const apart = parts.find((p) => shares(p, true) && oneEnd(p)) ?? parts.find((p) => shares(p, true)) ?? parts.find((p) => shares(p, false)) ?? parts[0]!;
    for (const g of groups) if (!g.upper) { g.outer.push(...g.pins.filter((p) => p.part === apart)); g.pins = g.pins.filter((p) => p.part !== apart); }
    if (hinted.get(apart) === "left") warn(full.outer.at(-1)!.line, `${apart} is drawn on the right: there are two parts before it on ${full.outer.at(-1)!.net}`);
  }

  // which side each part is on: the first named keeps its own where two want the same
  const parts = [...new Set(doc.pins.map((p) => p.part))], sides = new Map(parts.map((part) => [part, hinted.get(part) ?? (doc.pins.every((p) => p.part !== part || p.kind === "input" || p.kind === "analog" || p.kind === "power") ? "right" : "left")]));
  const other = (s: "left" | "right" | undefined) => (s === "left" ? "right" : "left");
  for (let round = 0; round < parts.length; round++) {
    for (const { pins: [a, b] } of groups) {
      if (!a || !b || a.part === b.part || sides.get(a.part) !== sides.get(b.part)) continue;
      const [one, two] = parts.indexOf(a.part) < parts.indexOf(b.part) ? [a.part, b.part] : [b.part, a.part];
      const moves = hinted.has(two) && !hinted.has(one) ? one : two;
      sides.set(moves, other(sides.get(moves)));
    }
  }

  /** The first chip on the way from a net at the end of a row, and the net it is come to from. */
  const ahead = (start: string): { e: Element; at: string } | undefined => {
    for (let at = start, was: Element | undefined, n = 0; n <= nets.length; n++) {
      const next: Element | undefined = joins.get(at)!.find((e) => e !== was);
      if (!next || isChip(next)) return next && { e: next, at };
      at = endsOf(next).find((m) => m !== at)!; was = next;
    }
    return undefined;
  };
  /** The end of a row that a source is nearer to: what it gives goes from the left to the right. */
  const fromSource = (group: string[], tips: string[]): string | undefined => {
    const at = doc.elements.find((e) => isSource(e) && e.nets.some((n) => group.includes(n)) && !e.nets.every((n) => group.includes(n)))?.nets.find((n) => group.includes(n)), far = (n: string) => wayTo(n, at!).length;
    return at === undefined || tips.length < 2 || far(tips[0]!) === far(tips[1]!) ? undefined : far(tips[0]!) < far(tips[1]!) ? tips[0] : tips[1];
  };
  const rows = groups.map(({ nets: group, pins, outer, upper, pot, off }): Row => {
    let [left, right] = pins as [Pin | undefined, Pin | undefined];
    if (upper) { right = pinOf(upper); left = pins.find((p) => p !== right); }
    else if (left && right) {
      const swap = left.part === right.part ? ["input", "analog"].includes(left.kind) && !["input", "analog"].includes(right.kind) : sides.get(left.part) !== sides.get(right.part) ? sides.get(left.part) === "right" : parts.indexOf(left.part) > parts.indexOf(right.part);
      if (swap) [left, right] = [right, left];
    } else if (left && sides.get(left.part) === "right") [left, right] = [undefined, left];
    const beyond = outer[0]?.net; // these go down from the right end
    if (beyond && group.length > 1) {
      if (left && right ? right.net !== beyond && left.net === beyond : (left ?? right)?.net === beyond ? !!left : !!right) [left, right] = [right, left];
    }
    if (pot || off) [left, right] = [undefined, right ?? left];
    for (const [p, s] of [[left, "left"], [right, "right"]] as const) if (p && hinted.has(p.part) && hinted.get(p.part) !== s) warn(p.line, `${p.part}.${p.name} is drawn on the ${s}: the other side is taken here`);
    const tips = group.filter((n) => joins.get(n)!.length < 2);
    const far = off?.el && endsOf(off.el).find((n) => n !== off.net)!; // where what is taken off goes to
    if (far && joins.get(far)!.length > 1) throw new CannotDraw(off.el!.line, `${far} goes on two ways: not drawn yet`, least(far));
    const start = off ? far ?? off.net : tips.find((n) => n === (pot ? pot.nets[1] : left?.net)) ?? (upper || right || beyond ? undefined : tips.find((n) => { const chip = ahead(n); return chip && chip.at === chip.e.nets[0]; }) ?? fromSource(group, tips)) ?? tips.find((n) => n !== (upper?.base ?? right?.net ?? beyond)) ?? tips[0];
    if (!start) throw new CannotDraw(joins.get(group[0]!)![0]!.line, "the elements in series go round in a ring: not drawn yet", ring({ part: joins.get(group[0]!)![0]!, at: group[0]! }));
    const steps = off ? [{ net: off.net }, ...(far ? walk(far).map((s, k) => (k ? s : { net: far, via: [...besides.keys()].find((e) => alike(e, off.el!))!, beside: besides.get([...besides.keys()].find((e) => alike(e, off.el!))!)! })) : [])] : walk(start);
    if (left && steps[0]!.net !== left.net) throw new CannotDraw(left.line, `${left.part}.${left.name} is on ${left.net}, which is not at the left end of its row: not drawn yet`, { net: left.net, pin: left });
    if (right && !upper && steps.at(-1)!.net !== right.net) throw new CannotDraw(right.line, `${right.part}.${right.name} is on ${right.net}, which is not at the right end of its row: not drawn yet`, { net: right.net, pin: right });
    if (upper && steps.at(-1)!.net !== upper.base) throw new CannotDraw(upper.q.line, `the base of ${upper.q.ref} is not at the right end of its row: not drawn yet`, upper.over || upper.top ? { part: upper.q, at: upper.base } : { net: upper.base, q: upper.q });
    for (const p of outer) if (p.net !== steps.at(-1)!.net) throw new CannotDraw(p.line, `${p.part}.${p.name} is on ${p.net}, which is not at the right end of its row: not drawn yet`, { net: p.net, pin: p });
    return { steps, ...(outer.length && { outer }), ...(upper && { upper }), ...(pot && { pot }), ...(off && { off }), ...(left && { left }), ...(right && { right }) };
  });
  // the two halves of a bridge are one row, or two; and the row of the upper transistor of a pair is right over that of the lower
  for (const { right } of new Set(uppers.flatMap((u) => u.bridge ?? []))) for (const u of [right, right.over!]) {
    const { left } = right.bridge!, other = u === right ? left : left.over!, k = rows.findIndex((r) => holds(r, u)), l = rows.find((r) => holds(r, other));
    if ((k < 0) !== !l || (l && (l.mate || l === rows[k] || heightOf(l, other) !== heightOf(rows[k]!, u)))) throw new CannotDraw(right.q.line, `${left.q.ref} and ${right.q.ref} are driven in different ways, ${right.bridge!.el.ref} between them: not drawn yet`, { part: right.bridge!.el, at: left.q.nets[0] });
    if (k < 0) continue;
    const [mate] = rows.splice(k, 1);
    l!.mate = mate!;
    if (mate!.left) l!.right = mate!.left;
  }
  // a row that is off another comes under it: of more on one line the one furthest right first, for none to cross another
  const inOrder = (r: Row): string[] => [...r.steps.slice(r.off ? 1 : 0).map((s) => s.net), ...stagesOf(r.upper).flatMap((u) => [u.q.nets[0], ...(u.run?.steps.map((s) => s.net) ?? []), ...(u.foot?.steps.map((s) => s.net) ?? [])])];
  const branches = rows.filter((r) => r.off), under = (row: Row): Row[] => {
    const own = inOrder(row), kids = branches.filter((r) => !r.from && own.includes(r.off!.net));
    for (const r of kids) r.from = { row };
    if (kids.length && (row.mate || row.of || stagesOf(row.upper).some((u) => u.bridge || (u.over && !isJoined(u)) || u.top))) throw new CannotDraw(lineOf(kids[0]!.off!), `what is on ${kids[0]!.off!.net} parts beside a pair of transistors: not drawn yet`, partOf(kids[0]!.off!));
    return kids.map((r, k) => ({ r, k, at: own.indexOf(r.off!.net) })).sort((a, b) => b.at - a.at || a.k - b.k).flatMap(({ r }) => [r, ...under(r)]);
  };
  for (const r of branches) rows.splice(rows.indexOf(r), 1);
  // the rows of one part one after another
  const order = (p: Pin | undefined) => (p ? parts.indexOf(p.part) : parts.length);
  const sorted = rows.map((r, k) => ({ r, k })).sort((a, b) => order(a.r.left) - order(b.r.left) || order(a.r.right) - order(b.r.right) || a.k - b.k).map((e) => e.r);
  const pairsOf = uppers.filter((u) => u.over && !isJoined(u) && sorted.some((r) => holds(r, u))).map((u) => ({ u, low: sorted.find((r) => holds(r, u))!, top: sorted.find((r) => holds(r, u.over!)) }));
  for (let round = 0; round <= pairsOf.length; round++) for (const { u, low, top } of pairsOf) {
    if (top && top !== low && sorted.indexOf(top) === sorted.indexOf(low) - 1) continue;
    if (!top || top === low || round === pairsOf.length) throw new CannotDraw(u.q.line, `no place for ${u.q.ref} right under ${u.over!.q.ref}: not drawn yet`, !u.over!.base.includes(NAMESAKE) ? { part: u.over!.q, at: u.over!.base } : !u.base.includes(NAMESAKE) ? { part: u.q, at: u.base } : { part: u.over!.q, at: u.q.nets[0] });
    sorted.splice(sorted.indexOf(top), 1); sorted.splice(sorted.indexOf(low), 0, top);
  }
  for (const r of [...sorted]) sorted.splice(sorted.indexOf(r) + 1, 0, ...under(r));
  const lone = branches.find((r) => !r.from)?.off;
  if (lone) throw new CannotDraw(lineOf(lone), `what is on ${lone.net} parts in a place where that is not drawn yet`, partOf(lone));
  const pinOn = (net: string) => doc.pins.find((p) => p.net === net);
  for (const grid of grids) sorted.push(
    ...grid.across.map((net, row): Row => { const left = pinOn(net); return { steps: [{ net }], grid: { grid, row }, ...(left && { left }) }; }),
    ...grid.down.map((net, column): Row => { const lead = grid.leads[column], right = pinOn(lead?.far ?? net); return { steps: [{ net }, ...(lead ? [{ net: lead.far, via: lead.via }] : [])], grid: { grid, column }, ...(right && { right }) }; }).reverse(),
  );
  for (const r of unders) sorted.splice(sorted.findIndex((s) => holds(s, r.of!.left)) + 1, 0, r);
  // tied pins come after the others of their part, those of a part on the left beside those of one on the right; one that measures and is named before the other is over that, where nothing keeps rows together there
  const after = new Map<number, { left: Pin[]; right: Pin[] }>();
  for (const part of parts) {
    const own = tied.filter((p) => p.part === part), first = sides.get(part)!;
    if (!own.length || sorted.some((r) => r.outer?.some((p) => p.part === part))) continue;
    const rest = own.filter((p) => {
      const next = p.reads && doc.pins.find((q) => q.part === part && q.line > p.line && !own.includes(q)), k = next ? sorted.findIndex((r) => r.left === next || r.right === next) : -1, r = sorted[k];
      if (!r || r.off || r.of || r.from || r.upper || r.grid || r.mate) return true;
      if (!after.has(k - 1)) after.set(k - 1, { left: [], right: [] });
      after.get(k - 1)![r.left === next ? "left" : "right"].push(p);
      return false;
    });
    if (!rest.length) continue;
    const at = (s: "left" | "right") => sorted.findLastIndex((r) => r[s]?.part === part), s = at(first) >= 0 || at(other(first)) < 0 ? first : other(first), k = at(s) < 0 ? sorted.length - 1 : at(s);
    if (!after.has(k)) after.set(k, { left: [], right: [] });
    after.get(k)![s].push(...rest);
  }
  const pairs = (k: number): Row[] => { const { left, right } = after.get(k) ?? { left: [], right: [] }; return Array.from({ length: Math.max(left.length, right.length) }, (_, i) => ({ steps: [], tied: true, ...(left[i] && { left: left[i] }), ...(right[i] && { right: right[i] }) })); };
  return [...pairs(-1), ...sorted.flatMap((r, k) => [r, ...pairs(k)])];
}

/** Puts one drawing into another, lower by dy. */
function add(to: Layout, l: Layout, dy: number): void {
  const low = (t: Label): Label => ({ ...t, y: t.y + dy }), at = <T extends { y: number }>(o: T): T => ({ ...o, y: o.y + dy });
  for (const [net, y] of l.rails) to.rails.set(net, y + dy);
  to.elements.push(...l.elements.map((e) => ({ ...at(e), labels: e.labels.map(low), ...(e.amp && { amp: low(e.amp) }), ...(e.state && { state: low(e.state) }), span: [e.span[0] + dy, e.span[1] + dy] as [number, number], arrow: e.arrow + dy, ...(e.round && { round: { ...at(e.round), ...(e.round.y1 !== undefined && { y1: e.round.y1 + dy }) } }), ...(e.leads && { leads: e.leads.map((d) => ({ ...d, at: d.at.map(([x, y]): [number, number] => [x, y + dy]) })) }) })));
  to.wires.push(...l.wires.map((w) => ({ ...w, y1: w.y1 + dy, y2: w.y2 + dy })));
  to.terminals.push(...l.terminals.map(at)); to.dots.push(...l.dots.map(at)); to.ports.push(...l.ports.map(at));
  to.supplies.push(...l.supplies.map((v) => ({ ...at(v), ...(v.label && { label: low(v.label) }) })));
  to.netLabels.push(...l.netLabels.map(low)); for (const [a, b] of l.aka) to.aka.set(a, b); to.webs.push(...l.webs); to.offs.push(...l.offs.map((o) => ({ ...at(o), to: o.to + dy })));
}

/** The same drawing from right to left: what was at 0 is at `edge`. */
function mirrored(l: Layout, edge: number): Layout {
  const at = <T extends { x: number }>(o: T): T => ({ ...o, x: edge - o.x }), word = (t: Label): Label => ({ ...at(t), anchor: t.anchor === "start" ? "end" : t.anchor === "end" ? "start" : "middle" });
  return {
    ...l,
    // of one that lies the ends change places
    elements: l.elements.map((e) => ({ ...at(e), ...(e.leads && { leads: e.leads.map((d) => ({ ...d, at: d.at.map(([x, y]): [number, number] => [edge - x, y]) })) }), ...(e.vertical || isChip(e.el) ? { mirror: !e.mirror } : { flip: !e.flip }), labels: e.labels.map(word), ...(e.amp && { amp: word(e.amp) }), ...(e.state && { state: word(e.state) }), ...(e.round && { round: { ...e.round, x1: edge - e.round.x2, x2: edge - e.round.x1 } }) })),
    wires: l.wires.map((w) => ({ ...w, x1: edge - w.x1, x2: edge - w.x2 })),
    terminals: l.terminals.map(at), dots: l.dots.map(at), ports: l.ports.map(at), offs: l.offs.map(at), netLabels: l.netLabels.map(word),
    supplies: l.supplies.map((s) => ({ ...at(s), ...(s.label && { label: word(s.label) }) })),
  };
}

type Upper = { q: Element; base: string; elements: Set<Element>; nets: Set<string>; up: Chain[]; down: Chain[]; /** Its emitter is on a supply. */ high: boolean; /** It is on ground, or on a supply under that. */ grounded?: boolean; pin?: Pin; port: boolean; /** One that its collector drives. */ next?: Upper; /** The line of its emitter, where that is neither on a supply nor on ground. */ foot?: Row; /** How low that line is. */ depth?: number; /** The first element of what goes on from its collector to more than a supply or ground. */ leads?: Element; /** The line of its collector, where that goes on so. */ run?: Row; /** The one on the supply side that is on the same collector. */ over?: Upper; /** It is such a one. */ top?: true; /** Where it is at least, for the two of a pair to be one over the other. */ from?: number; /** What goes from here to the other half of a bridge. */ bridge?: Bridge };
/** Two pairs of transistors, one on top of the other each, with an element between them; `width` is what the drawing needs between the parts at its ends. */
type Bridge = { el: Element; left: Upper; right: Upper; width: number; /** The net under both, where that is not ground. */ sense?: string; /** What is side by side with it. */ beside: Element[]; /** What goes from either end to a supply or to ground. */ on: [Record<"up" | "down", Chain[]>, Record<"up" | "down", Chain[]>]; /** How far each half reaches in from its edge. */ clear: [number, number]; /** Where the right half ends, the last time it was drawn. */ edge: number };
type Chain = { elements: Element[]; joints: string[] };
/** `up`: to a supply; else to ground. */
type Tail = Chain & { net: string; up: boolean };
/** What goes from a net straight to a supply or to ground through nets that nothing else is on, where the net has too many ways
 *  for a row: such a chain stands on the row, or hangs from it. */
function tailsOf(doc: Doc, uppers: Upper[], isSignal: (net: string) => boolean): Tail[] {
  const round = new Set(doc.elements.flatMap((e) => e.block?.sides.flatMap((s) => s.own) ?? [])); // what is drawn round a chip
  const free = doc.elements.filter((e) => !round.has(e) && !uppers.some((u) => u.elements.has(e))), on = (net: string) => free.filter((e) => e.nets.includes(net));
  const ends = (net: string) => doc.pins.filter((p) => p.net === net).length + Number(doc.ports.has(net)) + doc.elements.filter((e) => (isTransistor(e) || e.kind === "VR") && e.nets.includes(net)).length;
  const tails: Tail[] = [];
  for (const net of new Set(free.flatMap((e) => e.nets).filter(isSignal))) {
    const series = on(net).filter((e) => endsOf(e).every(isSignal));
    if (new Set(series.map((e) => endsOf(e).toSorted().join(" "))).size < Math.max(1, 3 - ends(net))) continue;
    for (const first of series) {
      const elements: Element[] = [], joints: string[] = [];
      let at = net, next: Element | undefined = first;
      while (next && !isTransistor(next) && !isChip(next)) {
        elements.push(next);
        at = next.nets.find((n) => n !== at)!;
        if (!isSignal(at)) { if (joints.length && isLow(doc, at) && !ends(net) && isSource(next)) break; tails.push({ net, up: !isLow(doc, at), elements, joints }); break; } // a row begins at a source
        const beyond: Element[] = on(at).filter((e) => e !== next);
        if (at === net || beyond.length !== 1 || ends(at)) break;
        joints.push(at);
        next = beyond[0];
      }
    }
  }
  return tails;
}
/** How low the emitter's end is. */
const footOf = (u: Upper): number => u.depth ?? BOTTOM;
const stagesOf = (u: Upper | undefined): Upper[] => (u ? [u, ...stagesOf(u.next ?? u.run?.upper)] : []);
/** The pin at the right end of a row that ends in this transistor. */
const pinOf = (u: Upper): Pin | undefined => { const last = stagesOf(u).at(-1)!; return last.pin ?? last.run?.right ?? last.foot?.right; };
/** The bridge that a row is of. */
const bridgeOf = (r: Row): Upper | undefined => stagesOf(r.upper).find((u) => u.bridge);
/** The two of a pair have one line to their gates. */
const isJoined = (u: Upper): boolean => u.over?.base === u.base;
const holds = (r: Row, u: Upper): boolean => stagesOf(r.upper).includes(u);
/** How much lower than its row a transistor is. */
const heightOf = (r: Row, u: Upper): number => { const all = stagesOf(r.upper); return all.slice(0, all.indexOf(u)).reduce((y, v) => y + (isJoined(v) ? APART : 0) + (v.high ? 1 : -1) * APART, 0); };
/** The line to the gates of two is drawn as one: they take no current, and there is nothing under the lower one. */
const gatesOnly = (low: Upper): boolean => isJoined(low) && [low, low.over!].every((u) => u.q.kind === "M") && (!!low.grounded || !!low.bridge?.sense);
/** Joins each transistor to the one whose collector its base is on. */
function stages(doc: Doc, uppers: Upper[], cuts: Cut[]): Upper[] {
  const driven = new Set<Upper>();
  for (const u of uppers) {
    if (u.top) continue; // the other of the pair says it
    const c = u.q.nets[0], on = uppers.filter((v) => v.base === c && !isCut(cuts, v.q, c));
    const low = on.find((v) => v.over && on.includes(v.over)), both = low && on.length === 2 && gatesOnly(low);
    if (on.length > 1 && !both) throw new CannotDraw(on[1]!.q.line, `${u.q.ref} drives both ${on[0]!.q.ref} and ${on[1]!.q.ref}: not drawn yet`, on.some((v) => v.over || v.top) ? { part: on[1]!.q, at: c } : { net: c, q: on[1]!.q });
    if (!on[0]) continue;
    if (u.leads) throw new CannotDraw(u.leads.line, `${u.q.ref} drives ${on[0].q.ref} from ${u.q.nets[0]}, and ${u.leads.ref} goes on from there too: not drawn yet`, { net: c, el: u.leads });
    if (u.bridge) throw new CannotDraw(on[0].q.line, `${u.q.ref} is of a bridge, and drives ${on[0].q.ref} too: not drawn yet`, { part: on[0].q, at: c });
    if (u.pin || u.port) throw new CannotDraw(u.pin?.line ?? doc.ports.get(c) ?? 0, `no place for ${u.pin ? `${u.pin.part}.${u.pin.name}` : `the port ${u.q.nets[0]}`}: ${u.q.ref} drives ${on[0].q.ref} there`, u.pin ? { net: c, pin: u.pin } : { port: c });
    if (both) u.run = { steps: [{ net: u.q.nets[0] }], upper: low }; else u.next = on[0]; // the line to the gates of two is a row
    for (const v of on) driven.add(v);
  }
  const seen = new Set(uppers.filter((u) => !driven.has(u)).flatMap((u) => stagesOf(u)).flatMap((u) => (isJoined(u) ? [u, u.over!] : [u])));
  const lost = uppers.find((u) => !seen.has(u));
  if (lost) throw new CannotDraw(lost.q.line, `${lost.q.ref} and others drive each other in a ring: not drawn yet`, { part: lost.q, at: lost.base });
  return uppers;
}
/** A transistor's collector and all that is on it: chains up to a supply, and elements down to ground; or the other way, where
 *  its emitter is on a supply. */
function collectorSide(doc: Doc, q: Element, isSignal: (net: string) => boolean, not: ReadonlySet<Element>, cuts: Cut[]): Upper {
  const elements = new Set<Element>(), nets = new Set<string>(), up: Chain[] = [], down: Chain[] = [];
  let leads: Element | undefined;
  const [c, b, e] = q.nets as [string, string, string], tall = (n: string) => doc.power.has(n) && !isLow(doc, n), high = isSignal(e) ? !!q.p : tall(e), bare = isSignal(e) && (high ? isLow(doc, c) : tall(c)), names = q.kind === "Q" ? ["emitter", "base", "collector"] : ["source", "gate", "drain"];
  if ((!isSignal(c) && !bare) || !isSignal(b) || c === e || b === e) throw new CannotDraw(q.line, `${q.ref}: only a transistor with its ${names[1]} on a net of its own and its ${names[2]} on one too is drawn for now, or with its ${names[2]} on a supply (on GND for a ${q.kind === "Q" ? "PNP" : "P channel"}) and its ${names[0]} on a net${q.kind === "M" ? ", or one between two signals with its gate on a supply" : ""}`);
  if (bare) return { q, base: b, elements: new Set([q]), nets, up, down, high, port: false };
  elements.add(q); nets.add(c);
  const round = new Set(doc.elements.flatMap((x) => x.block?.sides.flatMap((s) => s.own) ?? []));
  const on = (net: string) => doc.elements.filter((x) => !round.has(x) && !elements.has(x) && !not.has(x) && x.nets.includes(net) && !(x.kind !== "Q" && isCut(cuts, x, net)));
  for (const first of on(c)) {
    if (elements.has(first) || (isTransistor(first) && first.nets[1] === c)) continue; // what is driven is drawn by itself
    if (isChip(first)) { leads ??= first; continue; } // a line of its own
    const chain: Chain = { elements: [], joints: [] };
    let at = c, next: Element | undefined = first;
    while (next) {
      const here: Element = next;
      if (isTransistor(here) || here.kind === "VR") throw new CannotDraw(here.line, `${here.ref} is on the collector side of ${q.ref}: not drawn yet`, { part: here, at });
      elements.add(here); chain.elements.push(here);
      const far: string = here.nets.find((n) => n !== at)!;
      if (high ? isLow(doc, far) : tall(far)) { up.push(chain); break; }
      if (high ? tall(far) : isLow(doc, far)) { down.push(chain); break; }
      const beyond = on(far);
      if (isSignal(far) && far !== b && far !== c && far !== e && (beyond.length !== 1 || beyond[0]!.nets.length > 2 || isChip(beyond[0]!) || beyond[0]!.nets.includes(at) || doc.pins.some((p) => p.net === far) || doc.ports.has(far))) { // a line of its own
        for (const x of chain.elements) elements.delete(x);
        for (const n of chain.joints) nets.delete(n);
        leads ??= first;
        break;
      }
      if (!isSignal(far) || far === b || far === c || far === e) throw new CannotDraw(here.line, `${here.ref}: only what goes from the ${names[2]} of ${q.ref} straight to a supply or to ground is drawn for now`, isSignal(far) ? { part: here, at: far } : undefined);
      nets.add(far); chain.joints.push(far);
      at = far; next = beyond[0];
    }
  }
  const pins = doc.pins.filter((p) => nets.has(p.net) && !isCut(cuts, p, p.net)), pin = pins[0];
  if (pins.length > 1 || (pin && pin.net !== c)) throw new CannotDraw(pins.at(-1)!.line, `no place for ${pins.at(-1)!.part}.${pins.at(-1)!.name}: one pin on the ${names[2]} of ${q.ref} is drawn for now`, { net: pins.at(-1)!.net, pin: pins.at(-1)! });
  for (const [n, line] of doc.ports) if (nets.has(n) && n !== c) throw new CannotDraw(line, `the port ${n} is between parts on the ${names[2]} of ${q.ref}: not drawn yet`);
  if (leads && (pin || doc.ports.has(c))) throw new CannotDraw(pin?.line ?? leads.line, `no place for ${pin ? `${pin.part}.${pin.name}` : `the port ${c}`}: ${leads.ref} goes on from the ${names[2]} of ${q.ref} there`, pin ? { net: c, pin } : { port: c });
  return { q, base: b, elements, nets, up, down, high, grounded: isLow(doc, e), port: doc.ports.has(c), ...(leads && { leads }), ...(pin && { pin }) };
}

/** Every transistor with what is on its collector. Of two on one collector, from a supply and from the other side, the lower one has that; two such pairs with an element between them are a bridge. */
function collectorSides(doc: Doc, all: Element[], isSignal: (net: string) => boolean, cuts: Cut[]): Upper[] {
  for (const q of all) {
    const e = q.nets[2]!;
    if (isSignal(e) && !doc.elements.some((x) => x !== q && x.nets.includes(e)) && !doc.pins.some((p) => p.net === e) && !doc.ports.has(e)) throw new CannotDraw(q.line, `there is nothing on ${e}, the ${q.kind === "Q" ? "emitter" : "source"} of ${q.ref}`);
  }
  const pairs = all.flatMap((top) => {
    const net = top.nets[0], low = all.filter((q) => q !== top && q.nets[0] === net);
    return top.p && isSignal(net) && doc.power.has(top.nets[2]!) && !isLow(doc, top.nets[2]!) && low.length === 1 && !low[0]!.p && (isSignal(low[0]!.nets[2]!) || isLow(doc, low[0]!.nets[2]!)) ? [{ top, low: low[0]! }] : [];
  });
  const pairAt = (net: string) => pairs.find((p) => p.low.nets[0] === net);
  const across = doc.elements.filter((e) => { const [a, b] = endsOf(e).map(pairAt); return !isTransistor(e) && a && b && a !== b; });
  const uppers = new Map(all.map((q) => {
    const pair = pairs.find((p) => p.top === q || p.low === q), not = new Set(pair ? [...across, pair.top, pair.low] : []);
    if (pair?.top !== q) return [q, collectorSide(doc, q, isSignal, not, cuts)] as const;
    if (!isSignal(q.nets[1])) throw new CannotDraw(q.line, `${q.ref} has its ${q.kind === "M" ? "gate" : "base"} on ${q.nets[1]}: not drawn yet`);
    return [q, { q, base: q.nets[1], elements: new Set([q]), nets: new Set([q.nets[0]]), up: [], down: [], high: true, port: false, top: true } satisfies Upper] as const;
  }));
  for (const { top, low } of pairs) uppers.get(low)!.over = uppers.get(top)!;
  for (const el of across) {
    const [left, right] = endsOf(el).map((n) => uppers.get(pairAt(n)!.low)!) as [Upper, Upper];
    if (left.bridge && left.bridge === right.bridge) { left.bridge.beside.push(el); left.elements.add(el); continue; }
    const under = left.q.nets[2]!, sense = left.q.nets[2] === right.q.nets[2] && isSignal(under) ? under : undefined;
    for (const u of [left, right]) {
      if (u.bridge) throw new CannotDraw(el.line, `${el.ref} is beside ${u.bridge.el.ref} in a bridge: not drawn yet`, { part: el, at: u.q.nets[0] });
      const other = u.leads, line = u.pin?.line ?? other?.line ?? u.q.line;
      if (other || u.pin || u.port || (isSignal(u.q.nets[2]!) && !sense)) throw new CannotDraw(line, `${u.pin ? `${u.pin.part}.${u.pin.name}` : other?.ref ?? (u.port ? `the port ${u.q.nets[0]}` : u.q.nets[2])} in a bridge, besides the transistors and ${el.ref}: not drawn yet`, { part: u.pin ?? other ?? el, at: u.q.nets[0] });
    }
    const bridge: Bridge = { el, left, right, width: 0, beside: [], on: [{ up: left.up, down: left.down }, { up: right.up, down: right.down }], clear: [0, 0], edge: 0, ...(sense && { sense }) };
    for (const u of [left, right]) { u.up = []; u.down = []; // they are not over the transistor but between the halves
      u.elements.add(el); u.bridge = u.over!.bridge = bridge; }
  }
  return [...uppers.values()];
}

const isSource = (e: Element): boolean => e.kind === "V" || e.kind === "E" || e.kind === "H" || e.kind === "I" || e.kind === "PV";
/** It has something at its side: the light of an LED or on a sensor, the button of a switch. */
const isDeep = (e: Element): boolean => (e.kind === "SW" && !e.by) || e.kind === "LED" || e.kind === "LDR" || e.kind === "PT" || e.kind === "PD" || e.kind === "PV";
type Area = { x1: number; y1: number; x2: number; y2: number };
/** The place of a symbol, with the gate of a MOSFET that lies and the diode in it, with the light of an LED and the button of a switch: to the left, or below where it lies. */
export function bodyOf(e: Placed): Area {
  if (e.el.block) { const r = roomOf(e.el); return { x1: e.x + r.x1, x2: e.x + r.x2, y1: e.y + r.y1, y2: e.y + r.y2 }; }
  if (isBox(e.el)) return e.vertical ? { x1: e.x - 25, x2: e.x + 25, y1: e.y - 30, y2: e.y + 30 } : { x1: e.x - 30, x2: e.x + 30, y1: e.y - 16, y2: e.y + 16 };
  if (e.el.kind === "VR") return { x1: e.x - 14, x2: e.x + 30, y1: e.y - 30, y2: e.y + 30 };
  const aside = isTransistor(e.el) ? 30 : isDeep(e.el) ? 28 : 14;
  return e.vertical ? { x1: e.x - (e.mirror ? 14 : aside), x2: e.x + (e.mirror ? aside : 14), y1: e.y - 30, y2: e.y + 30 } : isTransistor(e.el) ? { x1: e.x - 30, x2: e.x + 30, y1: e.y - 30, y2: e.y + 26 } : { x1: e.x - 30, x2: e.x + 30, y1: e.y - 14, y2: e.y + aside };
}
export const placeOf = (b: Box): Area => ({ x1: Math.min(b.edge, b.edge + b.dir * b.width), x2: Math.max(b.edge, b.edge + b.dir * b.width), y1: b.top, y2: b.bottom });
const meet = (a: Area, b: Area): boolean => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
/** A name over a line across that another line goes through is put where on its line there is room for it. */
function slideNames(l: Layout): void {
  const lines = l.wires.filter((w) => w.x1 === w.x2).map((w) => ({ x1: w.x1 - 1, x2: w.x1 + 1, y1: Math.min(w.y1, w.y2) - 1, y2: Math.max(w.y1, w.y2) + 1 }));
  l.netLabels.forEach((t, k) => {
    if (t.of !== undefined || t.anchor !== "middle") return;
    const own = [t, ...l.netLabels.slice(k + 1, k + 2).filter((v) => v.of === t.text)], boxes = own.map(labelBox);
    const on = l.wires.find((w) => w.net === t.text && w.y1 === w.y2 && Math.abs(w.y1 - t.y - 9) < 1 && Math.min(w.x1, w.x2) <= t.x && t.x <= Math.max(w.x1, w.x2));
    if (!on) return;
    const half = Math.max(...boxes.map((b) => b.x2 - t.x)), lo = Math.min(on.x1, on.x2) + half, hi = Math.max(on.x1, on.x2) - half;
    const rest = [...lines, ...l.elements.map(bodyOf), ...textsOf(l).filter((v) => !own.includes(v)).map(labelBox)];
    if (!boxes.some((b) => rest.some((a) => meet(b, a)))) return;
    const to = Array.from({ length: Math.max(0, Math.floor((hi - lo) / 5) + 1) }, (_, i) => lo + 5 * i).sort((a, b) => Math.abs(a - t.x) - Math.abs(b - t.x)).find((x) => !boxes.some((b) => rest.some((a) => meet({ ...b, x1: b.x1 + x - t.x - 4, x2: b.x2 + x - t.x + 4 }, a))));
    if (to !== undefined) for (const v of own) v.x = to;
  });
}
/** The places a row takes, thing by thing. */
export function areasOf(l: Layout): Area[] {
  return [
    ...l.wires.map((w) => ({ x1: Math.min(w.x1, w.x2), x2: Math.max(w.x1, w.x2), y1: Math.min(w.y1, w.y2), y2: Math.max(w.y1, w.y2) })),
    ...l.elements.map((e) => bodyOf(e)),
    ...l.supplies.map((s) => ({ x1: s.x - 12, x2: s.x + 12, y1: s.y, y2: s.y + (s.net === GND ? 12 : 0) })),
    ...l.ports.map((p) => ({ x1: p.x - 5, x2: p.x + 5, y1: p.y - 5, y2: p.y + 5 })),
    ...textsOf(l).map(labelBox),
  ];
}
export const textsOf = (l: Layout): Label[] => [...l.netLabels, ...l.elements.flatMap((e) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])]), ...l.supplies.flatMap((s) => s.label ?? [])];

/** A frame as near round its elements as there is room for between those and all else, its name where nothing is. */
function framed(doc: Doc, l: Layout, diagnostics: Diagnostic[]): Layout["frames"] {
  const MOST = 10, LEAST = 3, done: Layout["frames"] = [];
  for (const { name, refs, line } of doc.frames) {
    const own = l.elements.filter((e) => refs.includes(e.el.ref)), labels = (e: Placed) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])], foot = (s: Supply): Area[] => [{ x1: s.x - 12, x2: s.x + 12, y1: s.y, y2: s.y + (s.net === GND ? 12 : 0) }, ...(s.label ? [labelBox(s.label)] : [])];
    // the leads of a symbol may go through a frame
    const core = (e: Placed): Area => { const b = bodyOf(e); return isChip(e.el) ? b : e.vertical ? { ...b, y1: b.y1 + 8, y2: b.y2 - 8 } : { ...b, x1: b.x1 + 8, x2: b.x2 - 8 }; };
    const inside = [...own.flatMap((e) => [core(e), ...labels(e).map(labelBox)]), ...l.supplies.filter((s) => refs.includes(s.ref)).flatMap(foot)];
    const others = l.elements.filter((e) => !own.includes(e)), rest = [...others.flatMap((e) => [bodyOf(e), ...labels(e).map(labelBox)]), ...l.boxes.map(placeOf), ...l.supplies.filter((s) => !refs.includes(s.ref)).flatMap(foot), ...l.ports.map((p) => ({ x1: p.x - 5, x2: p.x + 5, y1: p.y - 5, y2: p.y + 5 })), ...done, ...done.map((f) => labelBox(f.label))];
    const nets = new Set(own.flatMap((e) => e.el.nets.map((net) => l.aka.get(net) ?? net))), names = l.netLabels.map((t) => ({ net: t.of ?? t.text, ...labelBox(t) }));
    // the names of its own lines may stand in it, whole
    const around = (): Area => ({ x1: Math.min(...inside.map((a) => a.x1)) - LEAST, y1: Math.min(...inside.map((a) => a.y1)) - LEAST, x2: Math.max(...inside.map((a) => a.x2)) + LEAST, y2: Math.max(...inside.map((a) => a.y2)) + LEAST });
    for (let k: number; (k = names.findIndex((t) => nets.has(t.net) && meet(around(), t))) >= 0;) inside.push(...names.splice(k, 1));
    rest.push(...names);
    const free = (a: Area) => !rest.some((b) => meet(a, b)), round = around();
    if (!free(round)) {
      const among = others.find((e) => meet(round, bodyOf(e))) ?? l.boxes.find((b) => meet(round, placeOf(b)));
      const words = textsOf(l).filter((t) => !own.some((e) => labels(e).includes(t)) && !nets.has(t.of ?? t.text)).find((t) => meet(round, labelBox(t)))?.text;
      diagnostics.push({ line, severity: "warning", message: `${among ? ("el" in among ? among.el.ref : among.part) : words ? `the name ${words}` : "something else"} stands among what the frame "${name}" is round: it is left out` });
      continue;
    }
    for (const [side, way] of [["x1", -1], ["x2", 1], ["y1", -1], ["y2", 1]] as const) for (let more = LEAST; more < MOST && free({ ...round, [side]: round[side] + way }); more++) round[side] += way;
    const lines = l.wires.map((w) => ({ x1: Math.min(w.x1, w.x2) - 2, x2: Math.max(w.x1, w.x2) + 2, y1: Math.min(w.y1, w.y2) - 2, y2: Math.max(w.y1, w.y2) + 2 })), middle = (round.x1 + round.x2) / 2;
    const at = (x: number, y: number, anchor: Label["anchor"]): Label => ({ cls: "pin", x: Math.round(x), y: Math.round(y), text: name, anchor });
    const places = [...[round.y2 + 16, round.y1 - 6].flatMap((y) => [at(middle, y, "middle"), at(round.x1, y, "start"), at(round.x2, y, "end")]), at(round.x2 + 6, (round.y1 + round.y2) / 2 + 4, "start"), at(round.x1 - 6, (round.y1 + round.y2) / 2 + 4, "end"), ...[32, 48, 64].map((d) => at(middle, round.y2 + d, "middle"))];
    const label = places.find((p) => free(labelBox(p)) && !lines.some((w) => meet(labelBox(p), w))) ?? places.find((p) => free(labelBox(p))) ?? places[0]!;
    done.push({ ...round, refs, label });
  }
  return done;
}

function extent(l: Layout): { x1: number; y1: number; x2: number; y2: number } {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const add = (ax: number, ay: number, bx = ax, by = ay) => { x1 = Math.min(x1, ax, bx); y1 = Math.min(y1, ay, by); x2 = Math.max(x2, ax, bx); y2 = Math.max(y2, ay, by); };
  for (const w of l.wires) add(w.x1, w.y1, w.x2, w.y2);
  for (const e of l.elements) add(e.x - 30, e.y - 30, e.x + 30, e.y + 30);
  for (const s of l.supplies) add(s.x - 12, s.y, s.x + 12, s.y + 10);
  for (const f of l.frames) { const b = labelBox(f.label); add(f.x1, f.y1, f.x2, f.y2); add(b.x1, b.y1, b.x2, b.y2); }
  for (const b of l.boxes) add(b.edge, b.top, b.edge + b.dir * b.width, b.bottom);
  for (const t of [...l.netLabels, ...l.elements.flatMap((e) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])]), ...l.boxes.flatMap((b) => b.labels), ...l.supplies.flatMap((s) => s.label ?? [])]) { const b = labelBox(t); add(b.x1, b.y1, b.x2, b.y2); }
  return { x1, y1, x2, y2 };
}
