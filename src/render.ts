import { GND, type Doc } from "./parse.ts";
import type { Box, Label, Layout, Placed } from "./layout.ts";

export type RenderOptions = { theme?: "auto" | "light" | "dark"; resistor?: "zigzag" | "box" };
const LIGHT = { bg: "#fbfbfc", ink: "#1d222b", wire: "#0f766e", mute: "#6a7280", box: "#f1f4f6" };
const DARK: typeof LIGHT = { bg: "#12161f", ink: "#e4e8ef", wire: "#5eead4", mute: "#93a0b3", box: "#1b212d" };
const BASE = "text{font-family:system-ui,-apple-system,'Segoe UI','Noto Sans JP','Yu Gothic UI',Meiryo,sans-serif;font-size:15px}"
  + ".w,.s,.a{fill:none;stroke-linecap:round;stroke-linejoin:round}.w,.a{stroke-width:1.75}.s{stroke-width:2.1}.as{stroke-dasharray:4 4}"
  + ".id{font-weight:650}.net{font-weight:650;font-size:14px}.n{font-size:12.5px}.pin{font-size:13px}";
const colours = (c: typeof LIGHT) => `.bg{fill:${c.bg}}.w{stroke:${c.wire}}.dot,.net{fill:${c.wire}}.port{fill:${c.bg};stroke:${c.wire};stroke-width:1.75}.s{stroke:${c.ink}}.si,.id{fill:${c.ink}}`
  + `.a{stroke:${c.mute}}.v,.n,.pin{fill:${c.mute}}.g0{stop-color:${c.box}}.g1{stop-color:${c.mute}}`;

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => String(Math.round(v * 100) / 100);
const path = (cls: string, d: string) => `<path class="${cls}" d="${d}"/>`;
export const text = (l: Label) => l.after
  ? `<text x="${n(l.x)}" y="${n(l.y)}" text-anchor="${l.anchor}"><tspan class="${l.cls}">${esc(l.text)}</tspan><tspan class="${l.after.cls}" dx="6">${esc(l.after.text)}</tspan></text>`
  : `<text class="${l.cls}" x="${n(l.x)}" y="${n(l.y)}" text-anchor="${l.anchor}">${esc(l.text)}</text>`;
const group = (id: string, title: string, inner: string[]) => `<g id="${esc(id)}"><title>${esc(title)}</title>\n  ${inner.join("\n  ")}\n</g>`;

/** Symbols stand upright around 0,0, their ends at 0,-30 (the net named first) and 0,30. */
function symbol(e: Placed["el"], resistor: "zigzag" | "box"): string[] {
  const lead = e.assumed ? "a as" : "w", s = e.assumed ? "a" : "s", si = e.assumed ? "dot" : "si";
  switch (e.kind) {
    case "R": return [path(s, resistor === "box" ? "M-9 -30H9V30H-9Z" : "M0 -30L9 -25L-9 -15L9 -5L-9 5L9 15L-9 25L0 30")];
    case "C": return [path(lead, "M0 -30V-4M0 4V30"), path(s, "M-14 -4H14M-14 4H14")];
    case "L": return [path(lead, "M0 -30V-24M0 24V30"), path(s, "M0 -24a8 8 0 0 1 0 16a8 8 0 0 1 0 16a8 8 0 0 1 0 16")];
    case "Q": return [path("w", "M-30 0H-12"), path(s + " npn", "M-12 -14V14M-12 -7L0 -18V-30M-12 7L0 18V30"), `<path class="${si} npn" d="M-.5 17.5L-9.1 15L-3.7 9.2Z"/>`];
    case "SW": return [path(lead, "M0 -30V-18M0 18V30"), path(s + " plunger", "M-14 -20V20M-14 0H-28M-28 -8V8"), `<circle class="${s}" cy="-14" r="4"/><circle class="${s}" cy="14" r="4"/>`];
    case "LED": case "D": {
      const body = [path(lead, "M0 -30V-9M0 9V30"), path(s, "M-11 -9H11L0 9ZM-11 9H11")];
      if (e.kind === "LED") body.push(path(s, "M-15 -3L-25 4M-15 6L-25 13"), `<path class="${si}" d="M-28 6l7 -.8l-3.7 -5.3zM-28 15l7 -.8l-3.7 -5.3z"/>`);
      return body;
    }
  }
}

function drawBox(b: Box): string {
  const { edge, dir, width, top, bottom } = b, x = (k: number) => n(edge + dir * k), far = x(width), r = 8, sweep = dir < 0 ? 1 : 0;
  const d = `M${far} ${top}H${x(r)}A${r} ${r} 0 0 ${sweep} ${x(0)} ${top + r}V${bottom - r}A${r} ${r} 0 0 ${sweep} ${x(r)} ${bottom}H${far}`;
  // the side away from the circuit fades out: the rest of the part is left out
  const fade = (id: string, cls: string) => `<linearGradient id="${esc(b.id)}-${id}" gradientUnits="userSpaceOnUse" x1="${far}" y1="0" x2="${x(width - 90)}" y2="0"><stop class="${cls}" offset="0" stop-opacity="0"/><stop class="${cls}" offset="1"/></linearGradient>`;
  const inner = [fade("fill", "g0"), fade("line", "g1"), `<path d="${d}" fill="url(#${esc(b.id)}-fill)" stroke="url(#${esc(b.id)}-line)" stroke-width="1.5"/>`];
  for (const { pin, y } of b.pins) {
    const name = `${pin.part}.${pin.name}`;
    if (pin.kind === "open-drain") inner.push(group(name, name, [
      path("w", `M${x(0)} ${y}H${x(50)}V${y + 26}M${x(50)} ${y + 58}V${y + 90}`), path("s fet", `M${x(50)} ${y + 26}H${x(69)}M${x(50)} ${y + 58}H${x(69)}M${x(69)} ${y + 20}V${y + 64}M${x(77)} ${y + 24}V${y + 60}`),
      `<path class="si fet" d="M${x(53)} ${y + 58}L${x(62)} ${y + 53.5}V${y + 62.5}Z"/>`, path("a gate", `M${x(77)} ${y + 42}H${x(width - 16)}`), path("s fet", ground(edge + dir * 50, y + 90))]));
    else {
      const [tip, base] = pin.kind === "input" ? [84, 58] : [58, 84];
      inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(58)}`), path("s", `M${x(base)} ${y - 15}V${y + 15}L${x(tip)} ${y}Z`), path("a", `M${x(84)} ${y}H${x(width - 34)}`)]));
    }
  }
  return group(b.id, b.part, [...inner, ...b.labels.map(text)]);
}
const ground = (x: number, y: number) => `M${n(x - 11)} ${y}H${n(x + 11)}M${n(x - 7)} ${y + 5}H${n(x + 7)}M${n(x - 3)} ${y + 10}H${n(x + 3)}`;

export function render(doc: Doc, l: Layout, options: RenderOptions = {}): string {
  const theme = options.theme ?? doc.style.theme ?? "auto", resistor = options.resistor ?? doc.style.resistor ?? "zigzag";
  const css = BASE + (theme === "dark" ? colours(DARK) : colours(LIGHT) + (theme === "auto" ? `@media (prefers-color-scheme:dark){${colours(DARK)}}` : ""));
  const said = [...doc.elements.map((e) => {
    const p = l.elements.find((q) => q.el === e)!, v = p.labels.flatMap((t) => [t.cls === "id" ? "" : t.text, t.after?.text ?? ""]).filter(Boolean).join(" ");
    return `${e.ref}${v ? " " + v : ""}: ${e.nets.join(" - ")}`;
  }), ...doc.pins.map((p) => `${p.part}.${p.name} (${p.kind}): ${p.net}`)];
  const byNet = Map.groupBy(l.wires, (w) => w.net), { x, y, w, h } = l.bounds;
  const out = [
    ...l.boxes.map(drawBox),
    ...[...byNet].map(([net, ws]) => {
      const d = (es: typeof ws) => es.map((v) => `M${n(v.x1)} ${n(v.y1)}${v.y1 === v.y2 ? "H" + n(v.x2) : "V" + n(v.y2)}`).join("");
      const shared = ws.filter((v) => !v.ref), own = Map.groupBy(ws.filter((v) => v.ref), (v) => v.ref!);
      return group(`net-${net}`, net, [...(shared.length ? [path("w", d(shared))] : []), ...[...own].map(([ref, vs]) => `<path class="${vs[0]!.soft ? "a as" : "w"}" data-for="${esc(ref)}" d="${d(vs)}"/>`)]);
    }),
    ...l.supplies.map((s) => `<g data-for="${esc(s.ref)}">` + (s.net === GND ? path(s.assumed ? "a" : "s", ground(s.x, s.y)) : path("s", `M${n(s.x - 12)} ${s.y}H${n(s.x + 12)}`) + (s.label ? "\n" + text(s.label) : "")) + "</g>"),
    ...l.elements.map((e) => {
      const turn = (e.vertical ? 0 : -90) + (e.flip ? 180 : 0);
      return group(e.el.ref, e.el.ref, [`<g transform="translate(${n(e.x)} ${n(e.y)})${turn ? ` rotate(${turn})` : ""}">${symbol(e.el, resistor).join("")}</g>`, ...e.labels.map(text)]);
    }),
    ...l.dots.map((p) => `<circle class="dot" cx="${n(p.x)}" cy="${n(p.y)}" r="3.6"/>`),
    ...l.ports.map((p) => `<circle class="port" cx="${n(p.x)}" cy="${n(p.y)}" r="4"/>`),
    ...l.netLabels.map(text),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}" role="img">\n<title>${esc(doc.title || "Circuit")}</title>\n<desc>${esc(said.join("; "))}</desc>\n<style>${css}</style>\n`
    + `<rect class="bg" x="${x}" y="${y}" width="${w}" height="${h}"/>\n${out.join("\n")}\n</svg>\n`;
}
