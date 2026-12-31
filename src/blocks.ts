// Chips in a row: a line comes in on the left and goes on from the right, and their other ends are seen to here, before the rows are made.
import { endsOf, GND, isChannel, isTransistor, type Doc, type Element } from "./parse.ts";

/** An end of a chip that is not on its row. `k`: which of the element's nets it is; where its lead ends, from the middle of the chip; and what becomes of it there:
 *  `loop`: round to the net that goes on from the chip, `join`: up to the one that comes in, `tie`: to a supply or to ground, `leg`: to an element that goes from there to one,
 *  `back`: what goes back there from the output, over one to a supply or to ground, `name`: it carries its net's name, `round`: under the chip to the lower end on its other side. */
export type Side = { k: number; net: string; x: number; y: number; as: "loop" | "join" | "tie" | "leg" | "back" | "name" | "round"; own: Element[] };
/** `ends`: which of its nets the two on the row are. */
export type Block = { ends: [number, number]; sides: Side[] };

export const isChip = (e: Element): boolean => e.chip !== undefined;
/** Each of an element's ends, as the text has it or as the layout does: which it is, and its net. */
export const endsAll = (e: Element): [number, string][] => (e.block ? [...e.nets.map((n, i): [number, string] => [e.block!.ends[i]!, n]), ...e.block.sides.map((s): [number, string] => [s.k, s.as === "loop" ? e.nets[1] : s.as === "join" ? e.nets[0] : s.net])] : e.nets.map((n, k): [number, string] => [k, n]));
/** Its third end is under it, on ground: a regulator, a temperature sensor or an ideal diode. */
export const isThrough = (e: Element): boolean => e.kind === "REG" || e.kind === "TS" || e.kind === "ID";
/** It has two ends on either side: an optocoupler, a transformer or a choke of two lines. */
export const isPaired = (e: Element): boolean => e.kind === "PC" || e.kind === "SSR" || e.kind === "T" || e.kind === "CMC";
/** It is a box with ends at its four corners, or three of them: one of those that are paired, a flip-flop or a timer. */
export const isWide = (e: Element): boolean => isPaired(e) || e.kind === "FF" || e.kind === "TMR";
/** What a chip and its leads take, around its middle on the row. */
export const roomOf = (e: Element): { x1: number; x2: number; y1: number; y2: number } => (isWide(e) ? { x1: -30, x2: 30, y1: -20, y2: 60 } : isThrough(e) ? { x1: -30, x2: 30, y1: -18, y2: 22 } : { x1: -30, x2: 30, y1: -30, y2: 30 });

/** The text's circuit with each chip as an element of two ends, those on its row. `written`: every end on its own net; `doc`: those that are joined to it by name alone on a line of their own, `aka`. Of those that are to stand `alone` that is each. */
export function arranged(doc: Doc, mark: string, alone: ReadonlySet<string> = new Set()): { written: Doc; doc: Doc; aka: Map<string, string> } {
  const aka = new Map<string, string>(), chips = doc.elements.filter(isChip);
  const isSignal = (n: string) => n !== GND && !doc.power.has(n);
  // a base, a gate or a wiper that is on a supply, or on one of the other two ends, has a line of its own too; but for a MOSFET that lies between two lines
  const middle = new Set(doc.elements.filter((e) => (isTransistor(e) || e.kind === "VR") && ((!isSignal(e.nets[1]) && !(isChannel(e) && endsOf(e).every(isSignal) && doc.power.has(e.nets[1]))) || endsOf(e).includes(e.nets[1]))));
  if (!chips.length && !middle.size) return { written: doc, doc, aka };
  const used = new Set<Element>();
  const plain = (e: Element) => !isChip(e) && !isTransistor(e) && e.kind !== "VR";
  const on = (net: string, but: Element) => doc.elements.filter((e) => e !== but && e.nets.includes(net)), held = (net: string) => doc.pins.some((p) => p.net === net) || doc.ports.has(net);
  const far = (e: Element, net: string) => endsOf(e).find((n) => n !== net)!;
  const apart = (net: string) => { const own = net + mark.repeat(aka.size + 1); aka.set(own, net); return own; };
  /** Which of its inputs is on the row. */
  const mainOf = (e: Element): number => {
    if (isThrough(e)) return 1; // its input, whatever is at its foot
    const n = e.nets;
    if (isPaired(e)) return isSignal(n[0]) || !isSignal(n[1]) ? 0 : 1;
    if (e.kind === "FF" && n[1] === n[3]) return 2; // what comes back to it goes round under it
    if (e.kind !== "OP") return isSignal(n[1]) || !n[2] || !isSignal(n[2]) ? 1 : 2;
    if (n[2] === n[0]) return 1;
    const back = (k: number) => on(n[k]!, e).filter((x) => plain(x) && far(x, n[k]!) === n[0]);
    if (isSignal(n[1]) && back(1).length) return 1;
    if (isSignal(n[2]!) && back(2).length) {
      const rest = on(n[2]!, e).filter((x) => !back(2).includes(x));
      return isSignal(n[1]) && !rest.some((x) => plain(x) && isSignal(far(x, n[2]!))) ? 1 : 2; // what comes in there through an element is on the row
    }
    return isSignal(n[1]) || !isSignal(n[2]!) ? 1 : 2;
  };
  /** With each end that carries a name on a line of its own; what comes round to one is on that too. */
  const named = (sides: Side[]): Side[] => { const own = sides.map((s) => (s.as === "name" ? { ...s, net: apart(s.net) } : s)), low = own.findIndex((s, i) => s.as === "name" && sides.some((o, j) => j !== i && o.as === "round" && o.net === sides[i]!.net)); return own.map((s) => (s.as === "round" && low >= 0 ? { ...s, net: own[low]!.net } : s)); };
  const made = new Map(chips.map((e): [Element, { written: Element; drawn: Element }] => {
    const main = mainOf(e), out = e.kind === "CMC" ? main + 2 : isPaired(e) ? (isSignal(e.nets[2]!) || !isSignal(e.nets[3]!) ? 2 : 3) : 0, paired = isPaired(e), box = isWide(e), nets: Element["nets"] = [e.nets[main]!, e.nets[out]!];
    const sides = e.nets.flatMap((net, k): Side[] => {
      if (k === main || k === out) return [];
      const place = { k, net, ...(isThrough(e) ? { x: 0, y: 30 } : { x: box && (paired ? k > 1 : k > 2) ? 30 : -30, y: box ? 40 : 12 }) }, as = (as: Side["as"], own: Element[] = []): Side[] => { for (const x of own) used.add(x); return [{ ...place, as, own }]; };
      if (net === nets[1] && !paired && (!box || e.nets.length < 4)) return as("loop");
      if (net === nets[0] && !paired && k < 3) return as("join");
      if (!isSignal(net)) return as("tie");
      const across = e.nets[3] !== undefined && !paired && main !== 3 ? e.nets[main === 1 ? 2 : 1] : undefined; // on the other side, as low
      if (k === 3 && net === across && net !== nets[0]) return as("round");
      if (k < 3 && net === e.nets[3] && net === across && !held(net) && !on(net, e).length) return as("round");
      if (alone.has(e.ref)) return as("name");
      const near = on(net, e), free = !held(net) && e.nets.filter((n) => n === net).length === 1 && near.every((x) => plain(x) && !used.has(x)), back = near.filter((x) => far(x, net) === nets[1]), rest = near.filter((x) => !back.includes(x));
      if (free && (e.kind === "OP" || e.kind === "REG") && back.length && rest.length < 2 && rest.every((x) => !isSignal(far(x, net)))) return as("back", [...back, ...rest]);
      if (free && near.length === 1 && !isSignal(far(near[0]!, net))) return as("leg", near);
      return as("name");
    });
    const written: Element = { ...e, nets, block: { ends: [main, out], sides } };
    return [e, { written, drawn: { ...written, nets: nets.map((n, i) => (isSignal(n) && !(i === 1 && n === nets[0]) && !(alone.has(e.ref) && (held(n) || on(n, e).length)) ? n : apart(n))) as Element["nets"], block: { ends: [main, out], sides: named(sides) } } }];
  }));
  // what holds the input of a regulator steady is on its row, where that begins at a supply
  const inputs = new Map([...made].flatMap(([e, { drawn }]) => (isThrough(e) && drawn.nets[0] !== e.nets[1] ? [[e.nets[1], drawn.nets[0]]] : []) as [string, string][]).reverse());
  const beside = (e: Element): Element => (e.kind === "C" && e.nets.includes(GND) ? { ...e, nets: e.nets.map((n) => inputs.get(n) ?? n) as Element["nets"] } : e);
  const as = (which: "written" | "drawn"): Element[] => doc.elements.map((e) => made.get(e)?.[which] ?? (which === "drawn" && inputs.size ? beside(e) : e)), elements = as("drawn").map((e) => (middle.has(e) ? { ...e, nets: e.nets.with(1, apart(e.nets[1])) as Element["nets"] } : e)), ports = new Map(doc.ports);
  for (const e of elements) if (!isChip(e) && e.nets[2] && aka.has(e.nets[1])) ports.set(e.nets[1], 0);
  for (const [own, net] of aka) {
    if (!isSignal(net)) { if (elements.some((e) => e.nets.includes(own))) ports.set(own, 0); continue; } // a row begins there
    // what is left alone at the other end shows that it goes on, too
    const left = elements.reduce((n, e) => n + endsAll(e).filter((x) => x[1] === net).length, 0) + doc.pins.filter((p) => p.net === net).length;
    if (!left) ports.delete(net); else if (left === 1 && !ports.has(net)) ports.set(net, 0);
  }
  return { written: { ...doc, elements: as("written") }, doc: { ...doc, elements, ports }, aka };
}
