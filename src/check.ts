import { GND, type Doc } from "./parse.ts";
import type { Layout } from "./layout.ts";

/** Reads the connections back from the lines as drawn, by where they touch alone, and compares them with the text. */
export function connectionsHold(doc: Doc, l: Layout): boolean {
  const group = l.wires.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i]!)));
  const on = (x: number, y: number, w: Layout["wires"][number]) =>
    x >= Math.min(w.x1, w.x2) && x <= Math.max(w.x1, w.x2) && y >= Math.min(w.y1, w.y2) && y <= Math.max(w.y1, w.y2);
  // a line ending on another is joined to it; two that only cross are not
  l.wires.forEach((a, i) => l.wires.forEach((b, j) => {
    if (i !== j && (on(a.x1, a.y1, b) || on(a.x2, a.y2, b))) group[find(i)] = find(j);
  }));
  const at = (x: number, y: number) => { const i = l.wires.findIndex((w) => on(x, y, w)); return i < 0 ? `alone ${x},${y}` : `line ${find(i)}`; };
  // supplies and ground are joined by their names
  const named = new Map<string, string>();
  for (const s of l.supplies) {
    const k = at(s.x, s.y);
    if (named.has(k) && named.get(k) !== s.net) return false;
    named.set(k, s.net);
  }
  const place = (x: number, y: number) => named.get(at(x, y)) ?? at(x, y);

  const wanted = new Map<string, string>();
  for (const e of doc.elements) e.nets.forEach((net, k) => wanted.set(`${e.ref}/${k}`, net));
  for (const p of doc.pins) wanted.set(`${p.part}.${p.name}/0`, p.net);
  const netOf = new Map<string, string>(), placeOf = new Map<string, string>();
  const drawn = new Set<string>();
  for (const t of l.terminals) {
    const el = doc.elements.find((e) => e.ref === t.ref);
    const key = `${t.ref}/${el ? el.nets.indexOf(t.net) : 0}`;
    if (wanted.get(key) !== t.net) return false;
    drawn.add(key);
    const p = place(t.x, t.y);
    if ((netOf.get(p) ?? t.net) !== t.net || (placeOf.get(t.net) ?? p) !== p) return false;
    netOf.set(p, t.net); placeOf.set(t.net, p);
    if ((t.net === GND || doc.power.has(t.net)) && p !== t.net) return false;
  }
  return drawn.size === wanted.size;
}
