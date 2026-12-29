import { endsAll } from "./blocks.ts";
import { GND, type Doc } from "./parse.ts";
import { labelBox, type Layout } from "./layout.ts";

/** Reads the connections back from the lines as drawn, by where they touch and by the names that join them, and compares them with the text. */
export function connectionsHold(doc: Doc, l: Layout): boolean {
  const group = l.wires.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i]!)));
  const on = (x: number, y: number, w: Layout["wires"][number]) =>
    x >= Math.min(w.x1, w.x2) && x <= Math.max(w.x1, w.x2) && y >= Math.min(w.y1, w.y2) && y <= Math.max(w.y1, w.y2);
  // a line ending on another is joined to it; two that only cross are not
  l.wires.forEach((a, i) => l.wires.forEach((b, j) => {
    if (i !== j && (on(a.x1, a.y1, b) || on(a.x2, a.y2, b))) group[find(i)] = find(j);
  }));
  // what is joined by its name: a line that the name stands on, and any other with it
  for (const net of new Set(l.aka.values())) {
    const named = l.netLabels.filter((t) => t.of === undefined && t.text === net).map((t) => {
      const b = labelBox(t), far = (w: Layout["wires"][number]) => Math.max(Math.min(w.x1, w.x2) - b.x2, b.x1 - Math.max(w.x1, w.x2), Math.min(w.y1, w.y2) - b.y2, b.y1 - Math.max(w.y1, w.y2));
      const near = l.wires.map((w, i) => ({ i, d: w.net === net ? far(w) : Infinity })).sort((p, q) => p.d - q.d)[0];
      return near && near.d < 16 ? near.i : -1;
    });
    if (named.includes(-1)) return false; // a line without its name is found below: its net is in two places
    for (const i of named) group[find(i)] = find(named[0]!);
  }
  const at = (x: number, y: number) => { const i = l.wires.findIndex((w) => on(x, y, w)); return i < 0 ? `alone ${x},${y}` : `line ${find(i)}`; };
  // supplies and ground are joined by their names
  const named = new Map<string, string>();
  for (const s of l.supplies) {
    const k = at(s.x, s.y), net = l.aka.size ? s.net : s.of ?? s.net; // where a line still goes by a name of its own, that
    if (named.has(k) && named.get(k) !== net) return false;
    named.set(k, net);
  }
  const place = (x: number, y: number) => named.get(at(x, y)) ?? at(x, y);

  const wanted = new Map<string, string>();
  for (const e of doc.elements) for (const [k, net] of endsAll(e)) wanted.set(`${e.ref}/${k}`, net);
  for (const p of doc.pins) wanted.set(`${p.part}.${p.name}/0`, p.net);
  const netOf = new Map<string, string>(), placeOf = new Map<string, string>();
  const drawn = new Set<string>();
  for (const t of l.terminals) {
    const el = doc.elements.find((e) => e.ref === t.ref);
    const key = `${t.ref}/${t.k ?? (el ? el.nets.indexOf(t.net) : 0)}`;
    if (wanted.get(key) !== t.net) return false;
    drawn.add(key);
    const p = place(t.x, t.y);
    if ((netOf.get(p) ?? t.net) !== t.net || (placeOf.get(t.net) ?? p) !== p) return false;
    netOf.set(p, t.net); placeOf.set(t.net, p);
    if ((t.net === GND || doc.power.has(t.net)) && p !== t.net) return false;
  }
  return drawn.size === wanted.size;
}
