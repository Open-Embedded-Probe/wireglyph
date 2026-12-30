import { bodyOf, labelBox, type Layout } from "../src/layout.ts";

/** The first two things of a drawing that lie over each other, or null. */
export function clash(l: Layout): string | null {
  const own = [...l.netLabels, ...l.elements.flatMap((e) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])]), ...l.supplies.flatMap((s) => s.label ?? [])], all = [...own, ...l.boxes.flatMap((b) => [...b.labels, ...b.pins.flatMap((p) => p.states)])];
  const over = (a: ReturnType<typeof labelBox>, b: ReturnType<typeof labelBox>) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
  for (const [i, a] of all.entries()) {
    const box = labelBox(a);
    for (const b of all.slice(i + 1)) if (over(box, labelBox(b))) return `${a.text} over ${b.text}`;
    for (const w of l.wires) if (over(box, { x1: Math.min(w.x1, w.x2) - 1, x2: Math.max(w.x1, w.x2) + 1, y1: Math.min(w.y1, w.y2) - 1, y2: Math.max(w.y1, w.y2) + 1 })) return `${a.text} over a wire of ${w.net}`;
    for (const e of l.elements) {
      // what is wide in an upright LED, switch or load begins under its lead
      const body = bodyOf(e), parts = e.vertical && ["LED", "SW", "LOAD", "LDR", "PT", "PD"].includes(e.el.kind) ? [{ ...body, y1: e.y - 22 }, { ...body, x1: e.x - 14, x2: e.x + 14 }] : [body];
      if (parts.some((b) => over(box, b))) return `${a.text} over ${e.el.ref}`;
    }
  }
  for (const a of own) for (const b of l.boxes) if (over(labelBox(a), { x1: Math.min(b.edge, b.edge + b.dir * b.width), x2: Math.max(b.edge, b.edge + b.dir * b.width), y1: b.top, y2: b.bottom })) return `${a.text} over ${b.part}`;
  const area = (b: Layout["boxes"][number]) => ({ x1: Math.min(b.edge, b.edge + b.dir * b.width), x2: Math.max(b.edge, b.edge + b.dir * b.width), y1: b.top, y2: b.bottom });
  for (const [i, a] of l.boxes.entries()) {
    for (const b of l.boxes.slice(i + 1)) if (over(area(a), area(b))) return `${a.part} over ${b.part}`;
    for (const e of l.elements) if (over(area(a), { x1: e.x - 14, x2: e.x + 14, y1: e.y - 30, y2: e.y + 30 })) return `${a.part} over ${e.el.ref}`;
  }
  for (const [i, a] of l.elements.entries()) for (const b of l.elements.slice(i + 1)) if (a.vertical === b.vertical && Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 40) return `${a.el.ref} over ${b.el.ref}`;
  // a chip has nothing over it but what is written in it, and no line across it
  for (const c of l.elements.filter((e) => e.el.block)) {
    const body = bodyOf(c), inner = { x1: body.x1 + 9, x2: body.x2 - 9, y1: body.y1 + 2, y2: body.y2 - 2 };
    for (const e of l.elements) if (e !== c && over(inner, bodyOf(e))) return `${e.el.ref} over ${c.el.ref}`;
    for (const s of l.supplies) if (over(inner, { x1: s.x - 11, x2: s.x + 11, y1: s.net === "GND" ? s.y : s.y - 1, y2: s.net === "GND" ? s.y + 11 : s.y + 1 })) return `${s.net} over ${c.el.ref}`;
    for (const w of l.wires) if (over(inner, { x1: Math.min(w.x1, w.x2) - 1, x2: Math.max(w.x1, w.x2) + 1, y1: Math.min(w.y1, w.y2) - 1, y2: Math.max(w.y1, w.y2) + 1 })) return `a wire of ${w.net} over ${c.el.ref}`;
  }
  for (const f of l.frames) {
    const edge = (a: ReturnType<typeof labelBox>) => over(a, f) && !(a.x1 >= f.x1 && a.x2 <= f.x2 && a.y1 >= f.y1 && a.y2 <= f.y2), name = labelBox(f.label);
    for (const a of all) if (edge(labelBox(a)) || over(name, labelBox(a))) return `the frame ${f.label.text} over ${a.text}`;
    for (const e of l.elements) if (!f.refs.includes(e.el.ref) && over(f, bodyOf(e)) || over(name, bodyOf(e))) return `the frame ${f.label.text} over ${e.el.ref}`;
    for (const b of l.boxes) if (over(f, area(b)) || over(name, area(b))) return `the frame ${f.label.text} over ${b.part}`;
  }
  return null;
}
