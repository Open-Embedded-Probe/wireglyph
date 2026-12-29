import { isTransistor, GND, type Doc } from "./parse.ts";
import type { Box, Label, Layout, Placed } from "./layout.ts";
import { styles, type Theme } from "./theme.ts";
import { wordsOf, type Lang } from "./words.ts";

/** The standard the symbols are of. `ansi`: ANSI Y32.2, which the old JIS C 0301 is close to; `iec`: IEC 60617, which today's JIS C 0617 takes over. */
export type Symbols = "ansi" | "iec";
export const symbolsOf = (doc: Doc, options: RenderOptions): Symbols => options.symbols ?? doc.style.symbols ?? "iec";
export type RenderOptions = { theme?: Theme; symbols?: Symbols; /** The language of the words, where the text has them in it. */ lang?: Lang };
/** The circuit at one time. Pins go by PART.PIN. */
export type Moment = {
  flows: string[]; live: string[];
  on: ReadonlySet<string>; off: ReadonlySet<string>; gone: ReadonlySet<string>;
  /** Outputs that have let go of their lines. */
  loose: ReadonlySet<string>;
  /** Values other than the text's, as they are shown. */
  values: ReadonlyMap<string, string>;
};
const STILL: Moment = { flows: [], live: [], on: new Set(), off: new Set(), gone: new Set(), loose: new Set(), values: new Map() };

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => String(Math.round(v * 100) / 100);
const path = (cls: string, d: string) => `<path class="${cls}" d="${d}"/>`;
export const text = (l: Label) => l.after
  ? `<text x="${n(l.x)}" y="${n(l.y)}" text-anchor="${l.anchor}"><tspan class="${l.cls}">${esc(l.text)}</tspan><tspan class="${l.after.cls}" dx="6">${esc(l.after.text)}</tspan></text>`
  : `<text class="${l.cls}" x="${n(l.x)}" y="${n(l.y)}" text-anchor="${l.anchor}">${esc(l.text)}</text>`;
const group = (id: string, title: string, inner: string[]) => `<g id="${esc(id)}"><title>${esc(title)}</title>\n  ${inner.join("\n  ")}\n</g>`;

/** Symbols stand upright around 0,0, their ends at 0,-30 (the net named first) and 0,30. */
function symbol(e: Placed["el"], of: Symbols, m: Moment, lies: boolean): string[] {
  const off = m.off.has(e.ref) ? " off" : "", lead = e.assumed ? "a as" : "w", s = e.assumed ? "a" : "s", si = e.assumed ? "dot" : "si";
  // a transistor on its own stands in a circle; IEC leaves it out
  const round = (x: number, r: number) => (of === "ansi" ? [`<circle class="env" cx="${x}" cy="0" r="${r}"/>`] : []);
  switch (e.kind) {
    case "R": return [path(s, of === "iec" ? "M-9 -30H9V30H-9Z" : "M0 -30L9 -25L-9 -15L9 -5L-9 5L9 15L-9 25L0 30")];
    // its wiper comes from the side
    case "VR": return [path(s, of === "iec" ? "M-9 -30H9V30H-9Z" : "M0 -30L9 -25L-9 -15L9 -5L-9 5L9 15L-9 25L0 30"), path(lead, `M30 0H${of === "iec" ? 18 : 13}`), `<path class="${si}" d="M${of === "iec" ? 9.5 : 4} 0l10 -5v10Z"/>`];
    // a box with a word in it, which is written over it and not turned with it
    case "LOAD": return [path(lead, lies ? "M0 -30V-25M0 25V30" : "M0 -30V-16M0 16V30"), path(e.assumed ? "a load" : "s load", lies ? "M-16 -25H16V25H-16Z" : "M-25 -16H25V16H-25Z")];
    case "C": return [path(lead, "M0 -30V-4M0 4V30"), path(s, "M-14 -4H14M-14 4H14")];
    case "L": return [path(lead, "M0 -30V-24M0 24V30"), path(s, "M0 -24a8 8 0 0 1 0 16a8 8 0 0 1 0 16a8 8 0 0 1 0 16")];
    case "Q": return [...round(-8, 21), path("w", "M-30 0H-12"), path(s + off, "M-12 -14V14M-12 -7L0 -18V-30M-12 7L0 18V30"), `<path class="${si}${off}" d="${e.p ? "M-9.6 9.2L-6.2 18L-.5 11.8Z" : "M-.5 17.5L-9.1 15L-3.7 9.2Z"}"/>`];
    case "M": return [...(lies ? round(3, 27) : round(-8, 21)), path("w", "M-30 0H-17"), path(s + off, "M-17 -13V13M-11 -17V-7M-11 -4V4M-11 7V17M-11 -12H0V-30M-11 12H0V30M0 12V0H-11"), `<path class="${si}${off}" d="${e.p ? "M-1 0L-8 -4V4Z" : "M-10.5 0L-3.5 -4V4Z"}"/>`,
      // where it lies in a row, a current can go either way: one of them is through the diode in it
      ...(lies ? [path("a", `M0 -20H17V20H0${e.p ? "M10 6H24M10 -6H24L17 6Z" : "M10 -6H24M10 6H24L17 -6Z"}`), `<circle class="dot" cy="-20" r="2.6"/><circle class="dot" cy="20" r="2.6"/>`] : [])];
    case "SW": return of === "iec"
      // a contact that closes, and what is pushed to close it
      ? [path(lead, "M0 -30V-13M0 13V30"), path(s, m.on.has(e.ref) ? "M0 13V-13" : "M0 13L-12 -13"), path("a as", `M${m.on.has(e.ref) ? 0 : -6} 0H-22`), path(s, "M-23 -7H-28V7H-23M-28 0H-23")]
      : [path(lead, "M0 -30V-18M0 18V30"), path(s, m.on.has(e.ref) ? "M-4 -20V20M-4 0H-18M-18 -8V8" : "M-14 -20V20M-14 0H-28M-28 -8V8"), `<circle class="${s}" cy="-14" r="4"/><circle class="${s}" cy="14" r="4"/>`];
    case "LED": case "D": {
      const body = [path(lead, "M0 -30V-9M0 9V30"), path(s, `M-11 -9H11L0 9Z${e.kind === "LED" || e.value === null ? "M-11 9H11" : of === "iec" ? "M-11 9H11V3" : "M-15 14L-11 9H11L15 4"}`), ...(of === "iec" ? [path(lead, "M0 -9V9")] : [])];
      if (e.kind === "LED") body.push(path(s, "M-15 -3L-25 4M-15 6L-25 13"), `<path class="${si}" d="M-28 6l7 -.8l-3.7 -5.3zM-28 15l7 -.8l-3.7 -5.3z"/>`);
      return body;
    }
  }
}

/** A part: what is behind the currents, and what is over them. */
function drawBox(b: Box, m: Moment): { back: string; front: string } {
  const { edge, dir, width, top, bottom } = b, x = (k: number) => n(edge + dir * k), far = x(width), r = 8, sweep = dir < 0 ? 1 : 0;
  const d = `M${far} ${top}H${x(r)}A${r} ${r} 0 0 ${sweep} ${x(0)} ${top + r}V${bottom - r}A${r} ${r} 0 0 ${sweep} ${x(r)} ${bottom}H${far}`;
  // the side away from the circuit fades out: the rest of the part is left out
  const fade = (id: string, cls: string) => `<linearGradient id="${esc(b.id)}-${id}" gradientUnits="userSpaceOnUse" x1="${far}" y1="0" x2="${x(width - 90)}" y2="0"><stop class="${cls}" offset="0" stop-opacity="0"/><stop class="${cls}" offset="1"/></linearGradient>`;
  const back = [fade("fill", "g0"), fade("line", "g1"), `<path d="${d}" fill="url(#${esc(b.id)}-fill)" stroke="url(#${esc(b.id)}-line)" stroke-width="1.5"/>`].join(""), inner: string[] = [];
  for (const { pin, y } of b.pins) {
    const name = `${pin.part}.${pin.name}`, fet = m.off.has(name) ? " off" : "";
    if (pin.kind === "open-drain") inner.push(group(name, name, [
      path("w", `M${x(0)} ${y}H${x(50)}V${y + 26}M${x(50)} ${y + 58}V${y + 90}`), path("s" + fet, `M${x(50)} ${y + 26}H${x(69)}M${x(50)} ${y + 58}H${x(69)}M${x(69)} ${y + 20}V${y + 64}M${x(77)} ${y + 24}V${y + 60}`),
      `<path class="si${fet}" d="M${x(53)} ${y + 58}L${x(62)} ${y + 53.5}V${y + 62.5}Z"/>`, path(m.on.has(name) ? "a gate on" : "a gate", `M${x(77)} ${y + 42}H${x(width - 16)}`), path("s" + fet, ground(edge + dir * 50, y + 90))]));
    else if (pin.kind === "analog") { // a converter: its point is where the voltage comes in
      const p = [x(58), x(68), x(92)];
      inner.push(group(name, name, [path("w", `M${p[0]} ${y}H${x(0)}`), path("s", `M${p[0]} ${y}L${p[1]} ${y - 13}H${p[2]}V${y + 13}H${p[1]}Z`), path("a", `M${p[2]} ${y}H${x(width - 34)}`), text({ cls: "n", x: edge + dir * 78, y: y + 4.5, text: "AD", anchor: "middle" })]));
    } else if (pin.kind !== "power") {
      const [tip, base] = pin.kind === "input" ? [84, 58] : [58, 84], loose = m.loose.has(name) ? " off" : "";
      inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(58)}`), path("s" + loose, `M${x(base)} ${y - 15}V${y + 15}L${x(tip)} ${y}Z`), path("a", `M${x(84)} ${y}H${x(width - 34)}`)]));
    }
  }
  return { back, front: group(b.id, b.part, [...inner, ...b.labels.map(text)]) };
}
const ground = (x: number, y: number) => `M${n(x - 11)} ${y}H${n(x + 11)}M${n(x - 7)} ${y + 5}H${n(x + 7)}M${n(x - 3)} ${y + 10}H${n(x + 3)}`;

/** The drawing alone, without its frame. */
export function picture(doc: Doc, l: Layout, options: RenderOptions = {}, m: Moment = STILL): string {
  const of = symbolsOf(doc, options), L = wordsOf(doc);
  const byNet = Map.groupBy(l.wires, (w) => w.net), boxes = l.boxes.map((b) => drawBox(b, m)), faint = (ref: string) => (m.gone.has(ref) ? " gone" : "");
  const labels = (e: Placed) => {
    const v = m.values.get(e.el.ref);
    return e.labels.map((t) => text(v === undefined ? t : t.cls === "v" ? { ...t, text: v } : t.after?.cls === "v" ? { ...t, after: { ...t.after, text: v } } : t));
  };
  return [
    ...boxes.map((b) => b.back),
    ...m.flows,
    ...boxes.map((b) => b.front),
    ...[...byNet].map(([net, ws]) => {
      const d = (es: typeof ws) => es.map((v) => `M${n(v.x1)} ${n(v.y1)}${v.y1 === v.y2 ? "H" + n(v.x2) : "V" + n(v.y2)}`).join("");
      const shared = ws.filter((v) => !v.ref), own = Map.groupBy(ws.filter((v) => v.ref), (v) => v.ref!);
      return group(`net-${net}`, net, [...(shared.length ? [path("w", d(shared))] : []), ...[...own].map(([ref, vs]) => path((vs[0]!.soft ? "a as" : "w") + faint(ref), d(vs)))]);
    }),
    ...l.supplies.map((s) => {
      const drawn = s.net === GND ? path(s.assumed ? "a" : "s", ground(s.x, s.y)) : path("s", `M${n(s.x - 12)} ${s.y}H${n(s.x + 12)}`) + (s.label ? "\n" + text(s.label) : "");
      return faint(s.ref) ? `<g class="gone">${drawn}</g>` : drawn;
    }),
    ...l.elements.map((e) => {
      // turned over by a mirror, not by half a turn: what an LED or a switch has at its side stays on the side away from the labels
      const lies = !e.vertical, turn = (e.vertical ? "" : " rotate(-90)") + (lies && isTransistor(e.el) ? ` scale(-1 ${e.flip ? -1 : 1})` : e.flip || e.mirror ? ` scale(${e.mirror ? -1 : 1} ${e.flip ? -1 : 1})` : ""); // a gate goes up
      const drawn = group(e.el.ref, e.el.ref, [`<g transform="translate(${n(e.x)} ${n(e.y)})${turn}">${symbol(e.el, of, m, lies).join("")}</g>`, ...(e.el.kind === "LOAD" ? [text({ cls: "n", x: e.x, y: e.y + 4.5, text: L("load"), anchor: "middle" })] : []), ...labels(e)]);
      return faint(e.el.ref) ? `<g class="gone">${drawn}</g>` : drawn;
    }),
    ...l.dots.map((p) => `<circle class="dot" cx="${n(p.x)}" cy="${n(p.y)}" r="3.6"/>`),
    ...l.ports.map((p) => `<circle class="port" cx="${n(p.x)}" cy="${n(p.y)}" r="4"/>`),
    ...l.netLabels.filter((t) => t.of === undefined).map(text),
    ...m.live,
  ].join("\n");
}
/** The circuit in words, for who does not see it. */
export function inWords(doc: Doc, l: Layout): string {
  return [...doc.elements.map((e) => {
    const p = l.elements.find((q) => q.el.ref === e.ref)!, v = p.labels.flatMap((t) => [t.cls === "id" ? "" : t.text, t.after?.text ?? ""]).filter(Boolean).join(" ");
    return `${e.ref}${v ? " " + v : ""}: ${e.nets.join(" - ")}`;
  }), ...doc.pins.map((p) => `${p.part}.${p.name} (${p.kind}): ${p.net}`)].join("; ");
}
export const frame = (doc: Doc, l: Layout, view: { x: number; y: number; w: number; h: number }, css: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${view.w}" height="${view.h}" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" role="img" lang="${doc.lang}">\n<title>${esc(doc.title || "Circuit")}</title>\n<desc>${esc(inWords(doc, l))}</desc>\n`
  + `${css && `<style>${css}</style>\n`}<rect class="bg" x="${view.x}" y="${view.y}" width="${view.w}" height="${view.h}"/>\n${inner}\n</svg>\n`;

export function render(doc: Doc, l: Layout, options: RenderOptions = {}): string {
  return frame(doc, l, l.bounds, styles(options.theme ?? doc.style.theme ?? "auto", doc.lang), picture(doc, l, options));
}
