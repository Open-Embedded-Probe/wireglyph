import assert from "node:assert/strict";
import { test } from "node:test";
import { labelBox, layout, type Layout } from "../src/layout.ts";
import { parse } from "../src/parse.ts";
import { circuit } from "./random.ts";

function clash(l: Layout): string | null {
  const own = [...l.netLabels, ...l.elements.flatMap((e) => [...e.labels, ...(e.amp ? [e.amp] : []), ...(e.state ? [e.state] : [])]), ...l.supplies.flatMap((s) => s.label ?? [])], all = [...own, ...l.boxes.flatMap((b) => [...b.labels, ...b.pins.flatMap((p) => p.states)])];
  const over = (a: ReturnType<typeof labelBox>, b: ReturnType<typeof labelBox>) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
  for (const [i, a] of all.entries()) {
    const box = labelBox(a);
    for (const b of all.slice(i + 1)) if (over(box, labelBox(b))) return `${a.text} over ${b.text}`;
    for (const w of l.wires) if (over(box, { x1: Math.min(w.x1, w.x2) - 1, x2: Math.max(w.x1, w.x2) + 1, y1: Math.min(w.y1, w.y2) - 1, y2: Math.max(w.y1, w.y2) + 1 })) return `${a.text} over a wire of ${w.net}`;
    for (const e of l.elements) if (over(box, e.vertical ? { x1: e.x - 14, x2: e.x + 14, y1: e.y - 30, y2: e.y + 30 } : { x1: e.x - 30, x2: e.x + 30, y1: e.y - 14, y2: e.y + 14 })) return `${a.text} over ${e.el.ref}`;
  }
  for (const a of own) for (const b of l.boxes) if (over(labelBox(a), { x1: Math.min(b.edge, b.edge + b.dir * b.width), x2: Math.max(b.edge, b.edge + b.dir * b.width), y1: b.top, y2: b.bottom })) return `${a.text} over ${b.part}`;
  const area = (b: Layout["boxes"][number]) => ({ x1: Math.min(b.edge, b.edge + b.dir * b.width), x2: Math.max(b.edge, b.edge + b.dir * b.width), y1: b.top, y2: b.bottom });
  for (const [i, a] of l.boxes.entries()) {
    for (const b of l.boxes.slice(i + 1)) if (over(area(a), area(b))) return `${a.part} over ${b.part}`;
    for (const e of l.elements) if (over(area(a), { x1: e.x - 14, x2: e.x + 14, y1: e.y - 30, y2: e.y + 30 })) return `${a.part} over ${e.el.ref}`;
  }
  for (const [i, a] of l.elements.entries()) for (const b of l.elements.slice(i + 1)) if (a.vertical === b.vertical && Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 40) return `${a.el.ref} over ${b.el.ref}`;
  return null;
}
test("random circuits: no label is over another, a wire, a symbol or a part", () => {
  const bad: string[] = [];
  for (let seed = 1; seed <= 1500; seed++) {
    const text = circuit(seed, false), c = clash(layout(parse(text), seed % 2 === 0).layout!);
    if (c) bad.push(`${seed}: ${c}\n${text}`);
  }
  assert.equal(bad.length, 0, `${bad.length} of 1500; the first:\n${bad.slice(0, 3).join("\n\n")}`);
});
