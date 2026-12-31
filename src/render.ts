import { isChip, isWide, isThrough } from "./blocks.ts";
import { isBox, isTransistor, GND, type Doc, type Pin } from "./parse.ts";
import { SCREEN, type Box, type Label, type Layout, type Placed } from "./layout.ts";
import { styles, type Theme } from "./theme.ts";
import { wordsOf, type Lang } from "./words.ts";
/** How the letters on a display look; said at each of them, as other pictures have none. */
const LETTER = "font-family:ui-monospace,Menlo,Consolas,'Noto Sans Mono CJK JP',monospace;font-size:17px";

/** The standard the symbols are of. `ansi`: ANSI Y32.2, which the old JIS C 0301 is close to; `iec`: IEC 60617, which today's JIS C 0617 takes over. */
export type Symbols = "ansi" | "iec";
export const symbolsOf = (doc: Doc, options: RenderOptions): Symbols => options.symbols ?? doc.style.symbols ?? "iec";
export type RenderOptions = { theme?: Theme; symbols?: Symbols; /** The language of the words, where the text has them in it. */ lang?: Lang; /** A page shows the text it is made from too, as an example of how to write one. */ source?: true; /** Where a link of a page back to the list it is chosen from leads. */ index?: string };
/** The circuit at one time. Pins go by PART.PIN. */
export type Moment = {
  flows: string[]; live: string[];
  on: ReadonlySet<string>; off: ReadonlySet<string>; gone: ReadonlySet<string>;
  /** Outputs that have let go of their lines. */
  loose: ReadonlySet<string>;
  /** Values other than the text's, as they are shown. */
  values: ReadonlyMap<string, string>;
};
export const STILL: Moment = { flows: [], live: [], on: new Set(), off: new Set(), gone: new Set(), loose: new Set(), values: new Map() };

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number) => String(Math.round(v * 100) / 100);
const path = (cls: string, d: string) => `<path class="${cls}" d="${d}"/>`;
export const text = (l: Label) => l.after
  ? `<text x="${n(l.x)}" y="${n(l.y)}" text-anchor="${l.anchor}"><tspan class="${l.cls}">${esc(l.text)}</tspan><tspan class="${l.after.cls}" dx="6">${esc(l.after.text)}</tspan></text>`
  : `<text class="${l.cls === "letter" ? `id" style="${LETTER}` : l.cls}" x="${n(l.x)}" y="${n(l.y)}" text-anchor="${l.anchor}">${esc(l.text)}</text>`;
const group = (id: string, title: string, inner: string[]) => `<g id="${esc(id)}"><title>${esc(title)}</title>\n  ${inner.join("\n  ")}\n</g>`;

/** Symbols stand upright around 0,0, their ends at 0,-30 (the net named first) and 0,30. */
function symbol(e: Placed["el"], of: Symbols, m: Moment, lies: boolean): string[] {
  const off = m.off.has(e.ref) ? " off" : "", lead = e.assumed ? "a as" : "w", s = e.assumed ? "a" : "s", si = e.assumed ? "dot" : "si";
  // a transistor on its own stands in a circle; IEC leaves it out
  const round = (x: number, r: number) => (of === "ansi" ? [`<circle class="env" cx="${x}" cy="0" r="${r}"/>`] : []);
  switch (e.kind) {
    case "MOT": return [path(lead, "M0 -30V-13M0 13V30"), `<circle class="${s}" cy="0" r="13"/>`]; // with an M in it, which is not turned either
    case "X": return [path(lead, "M0 -30V-10M0 10V30"), path(s, "M-10 -10H10M-10 10H10M-12 -5H12V5H-12Z")];
    case "R": if (e.form === "speaker") return [path(lead, "M0 -30V-9M0 9V30"), path(s, "M-5 -9H4V9H-5ZM4 -9L13 -16V16L4 9")];
      return [path(s, of === "iec" ? "M-9 -30H9V30H-9Z" : "M0 -30L9 -25L-9 -15L9 -5L-9 5L9 15L-9 25L0 30")];
    case "VR": if (e.form === "spdt") { // its moving contact comes from the side, and lies at the end named first
      const y = m.on.has(e.ref) ? 12 : m.off.has(`${e.ref}/near`) ? 0 : -12, r = of === "ansi" ? 3 : 0;
      return [path(lead, `M0 -30V${-12 - r}M0 ${12 + r}V30M30 0H${22 + r}`), path(s, `M${22 - r} ${y / 8}L${y ? r : -2} ${y - (r * y) / 24}`), ...(r ? [[0, -12], [0, 12], [22, 0]].map(([x, y]) => `<circle class="${s}" cx="${x}" cy="${y}" r="3"/>`) : [`<circle class="${si}" cx="22" r="2.2"/>`])];
    }
    // its wiper comes from the side
      return [path(s, of === "iec" ? "M-9 -30H9V30H-9Z" : "M0 -30L9 -25L-9 -15L9 -5L-9 5L9 15L-9 25L0 30"), path(lead, `M30 0H${of === "iec" ? 18 : 13}`), `<path class="${si}" d="M${of === "iec" ? 9.5 : 4} 0l10 -5v10Z"/>`];
    // a box with a word in it, which is written over it and not turned with it
    case "LOAD":
      if (e.form === "lamp") return [path(lead, "M0 -30V-13M0 13V30"), `<circle class="${s}" cy="0" r="13"/>`, path(s, "M-9.2 -9.2L9.2 9.2M-9.2 9.2L9.2 -9.2")];
      if (e.form === "buzzer") return [path(lead, "M0 -30V-14M0 14V30"), path(s, "M0 -14A14 14 0 0 1 0 14Z")];
      return [path(lead, lies ? "M0 -30V-25M0 25V30" : "M0 -30V-16M0 16V30"), path(e.assumed ? "a load" : "s load", lies ? "M-16 -25H16V25H-16Z" : "M-25 -16H25V16H-25Z")];
    case "C": return e.form !== "polar" ? [path(lead, "M0 -30V-4M0 4V30"), path(s, "M-14 -4H14M-14 4H14")]
      : [path(lead, "M0 -30V-4M0 4V30"), path(s, of === "iec" ? "M-14 -4H14M-14 4H14" : "M-14 -4H14M-14 8Q0 0 14 8"), path(s, "M5 -11H12M8.5 -14.5V-7.5")];
    // a wave lies the same way whichever way its symbol is turned
    case "V": case "I": {
      if (e.form === "battery") return [path(lead, "M0 -30V-4M0 4V30"), path(s, `M-14 -4H14M5 -11H12M8.5 -14.5V-7.5`), `<path class="${si}" d="M-7 2.5H7V6H-7Z"/>`];
      const wave = e.wave ? [path(s, ({ square: ["M5 -8H-5V0H5V8H-5", "M-8 5V-5H0V5H8V-5"], triangle: ["M0 -8L-5 -4L5 4L0 8", "M-8 0L-4 -5L4 5L8 0"], sine: ["M0 -8C-7 -8 -7 0 0 0S7 8 0 8", "M-8 0C-8 -7 0 -7 0 0S8 7 8 0"] } as const)[e.wave.shape ?? "sine"][lies ? 0 : 1])] : [], round = `<circle class="${s}" cy="0" r="13"/>`, inside = of === "iec" || !!e.wave;
      if (e.kind === "V") return [path(lead, of === "iec" && !e.wave ? "M0 -30V30" : "M0 -30V-13M0 13V30"), round, ...wave, path(s, inside ? "M5 -21H12M8.5 -24.5V-17.5" : `M-3.5 -6H3.5M0 -9.5V-2.5${lies ? "M0 3V10" : "M-3.5 6.5H3.5"}`)];
      const tip = `<path class="${si}" d="${inside ? "M0 27l-5 -9h10Z" : "M0 9l-5 -9h10Z"}"/>`; // the way a positive current goes
      return [path(lead, "M0 -30V-13M0 13V30"), round, ...wave, ...(e.wave ? [] : [path(s, of === "iec" ? "M-13 0H13" : "M0 -9V0")]), tip];
    }
    case "E": case "G": case "H": case "CF": return [path(lead, "M0 -30V-17M0 17V30"), path(s, `M0 -17L14 0L0 17L-14 0Z${e.kind === "E" || e.kind === "H" ? `M-3.5 -7H3.5M0 -10.5V-3.5${lies ? "M0 4V11" : "M-3.5 7.5H3.5"}` : "M0 -10V2"}`), ...(e.kind === "E" || e.kind === "H" ? [] : [`<path class="${si}" d="M0 11l-4.5 -9h9Z"/>`])];
    case "TL": return [path(lead, "M0 -30V-23M0 20V30"), path(s, "M-7 -20A7 3 0 0 1 7 -20V20A7 3 0 0 1 -7 20ZM-7 20A7 3 0 0 1 7 20")]; // a cable, seen from one of its ends
    case "PV": return [path(lead, "M0 -30V-3.5M0 3.5V30"), `<circle class="${s}" cy="0" r="13"/>`, path(s, "M-8 -3.5H8M-4.5 3.5H4.5M5 -21H12M8.5 -24.5V-17.5M-34 -13L-24 -6M-34 0L-24 7"), `<path class="${si}" d="M-17.5 -1.5l-7 -.8l3.7 -5.3zM-17.5 11.5l-7 -.8l3.7 -5.3z"/>`]; // light falls on a cell
    case "NTC": case "PTC": case "LDR": case "F": {
      const box = e.kind === "F" ? [path(lead, "M0 -30V30"), path(s, "M-7 -20H7V20H-7Z")] : [path(s, of === "iec" ? "M-9 -30H9V30H-9Z" : "M0 -30L9 -25L-9 -15L9 -5L-9 5L9 15L-9 25L0 30")];
      if (e.kind === "PTC") box.push(path(s, "M-14 24V17L14 -20M15 -26H21M18 -29V-23"));
      if (e.kind === "NTC") box.push(path(s, "M-14 24V17L14 -20"));
      if (e.kind === "LDR") box.push(path(s, "M-28 -11L-18 -4M-28 2L-18 9"), `<path class="${si}" d="M-12 0l-7 -.8l3.7 -5.3zM-12 13l-7 -.8l3.7 -5.3z"/>`);
      return box;
    }
    case "FB": return [path(lead, "M0 -30V-10.4M0 10.4V30"), path(s, "M-13 -6L8 -14.8L13 6L-8 14.8Z")]; // a block on a wire, askew
    // light falls on them from the side
    case "PT": return [path(lead, "M0 -30V-18M0 18V30"), path(s, "M-12 -14V14M-12 -7L0 -18M-12 7L0 18M-34 -11L-24 -4M-34 2L-24 9"), `<path class="${si}" d="M-.5 17.5L-9.1 15L-3.7 9.2ZM-18 0l-7 -.8l3.7 -5.3zM-18 13l-7 -.8l3.7 -5.3z"/>`];
    case "L": if (e.form === "relay" && of === "iec") return [path(lead, "M0 -30V-9M0 9V30"), path(s, "M-15 -9H15V9H-15Z")]; // the coil of a relay
      return [path(lead, "M0 -30V-24M0 24V30"), path(s, "M0 -24a8 8 0 0 1 0 16a8 8 0 0 1 0 16a8 8 0 0 1 0 16")];
    case "Q": if (e.inner) { // its two resistors, and a frame round all of it
        const [one, two] = of === "iec" ? ["M-28 -3.5H-17V3.5H-28Z", "M-16 5H-10V15H-16Z"] : ["M-28 0L-26.6 -3.5L-23.9 3.5L-21.1 -3.5L-18.4 3.5L-17 0", "M-13 5L-9.5 6.3L-16.5 8.8L-9.5 11.3L-16.5 13.8L-13 15"];
        return [`<rect class="env" x="-33" y="-25" width="42" height="50" rx="5"/>`, path("w", `M-30 0H-28M-17 0H-7M-13 0V5M-13 15V21H0`), path(s, one + two), `<circle class="dot" cx="-13" cy="0" r="1.8"/><circle class="dot" cx="0" cy="21" r="1.8"/>`, path(s + off, "M-7 -12V12M-7 -5L0 -14V-30M-7 5L0 14V30"), `<path class="${si}${off}" d="${e.p ? "M-6.2 6L-4.2 13.4L.4 9.2Z" : "M-.3 13.6L-6.6 11.2L-2.2 7.2Z"}"/>`];
      }
      return [...round(-8, 21), path("w", "M-30 0H-12"), path(s + off, "M-12 -14V14M-12 -7L0 -18V-30M-12 7L0 18V30"), `<path class="${si}${off}" d="${e.p ? "M-9.6 9.2L-6.2 18L-.5 11.8Z" : "M-.5 17.5L-9.1 15L-3.7 9.2Z"}"/>`];
    case "M": if (e.form === "igbt") return [...round(-8, 21), path("w", "M-30 0H-17"), path(s + off, "M-17 -11V11M-12 -14V14M-12 -7L0 -18V-30M-12 7L0 18V30"), `<path class="${si}${off}" d="M-.5 17.5L-9.1 15L-3.7 9.2Z"/>`];
      return [...(lies ? round(3, 27) : round(-8, 21)), path("w", "M-30 0H-17"), path(s + off, "M-17 -13V13M-11 -17V-7M-11 -4V4M-11 7V17M-11 -12H0V-30M-11 12H0V30M0 12V0H-11"), `<path class="${si}${off}" d="${e.p ? "M-1 0L-8 -4V4Z" : "M-10.5 0L-3.5 -4V4Z"}"/>`,
      // where it lies in a row, a current can go either way: one of them is through the diode in it
      ...(lies ? [path("a", `M0 -20H17V20H0${e.p ? "M10 6H24M10 -6H24L17 6Z" : "M10 -6H24M10 6H24L17 -6Z"}`), `<circle class="dot" cy="-20" r="2.6"/><circle class="dot" cy="20" r="2.6"/>`] : [])];
    case "J": return [...(lies ? round(3, 27) : round(-8, 21)), path("w", "M-30 0H-11"), path(s + off, "M-11 -13V13M-11 -9H0V-30M-11 9H0V30"), `<path class="${si}${off}" d="${e.p ? "M-20 0l8 -4v8Z" : "M-12 0l-8 -4v8Z"}"/>`];
    case "TH": return e.form === "triac" ? [path(lead, "M0 -30V-9M0 9V30"), path("w", "M-30 0H-23L-12 9"), path(s + off, "M-12 -9H12M-12 9H12M-12 -9L-6 9L0 -9M0 9L6 -9L12 9")]
      : [path(lead, "M0 -30V-9M0 9V30"), path("w", "M-30 0H-21L-10 9"), path(s + off, "M-10 -9H10L0 9ZM-10 9H10")];
    case "REF": return [path(lead, "M0 -30V-9M0 9V30"), path("w", e.nets.length > 2 ? "M-30 0H-5" : "M-5 0H-16V-20H0"), ...(e.nets.length > 2 ? [] : [`<circle class="dot" cy="-20" r="2.6"/>`]), path(s + off, "M-10 9H10L0 -9ZM-10 -4V-9H10V-14")];
    case "SW": { // a contact that closes, and what is pushed to close it, where that is not a coil
      const on = m.on.has(e.ref), push = !e.by;
      return of === "iec"
        ? [path(lead, "M0 -30V-13M0 13V30"), path(s, on ? "M0 13V-13" : "M0 13L-12 -13"), ...(push ? [path("a as", `M${on ? 0 : -6} 0H-22`), path(s, "M-23 -7H-28V7H-23M-28 0H-23")] : [])]
        : [path(lead, "M0 -30V-18M0 18V30"), path(s, !push ? (on ? "M0 10V-10" : "M0 10L-12 -14") : on ? "M-4 -20V20M-4 0H-18M-18 -8V8" : "M-14 -20V20M-14 0H-28M-28 -8V8"), `<circle class="${s}" cy="-14" r="4"/><circle class="${s}" cy="14" r="4"/>`];
    }
    case "LED": case "D": case "PD": {
      if (e.form === "diac") return [path(lead, "M0 -30V-9M0 9V30"), path(s, "M-12 -9H12M-12 9H12M-12 -9L-6 9L0 -9M0 9L6 -9L12 9")];
      if (e.form === "vdr") return [path(lead, "M0 -30V-16M0 16V30"), path(s, "M-8 -16H8V16H-8ZM-20 20V13L16 -17")];
      if (e.form === "tvs") return [path(lead, "M0 -30V-15M0 15V30"), path(s, "M-10 -15H10L0 0ZM-10 15H10L0 0ZM-13 5V0H13V-5")]; // two in a row, against each other
      const body = [path(lead, "M0 -30V-9M0 9V30"), path(s, `M-11 -9H11L0 9Z${e.form === "schottky" ? "M-7 14H-11V9H11V4H7" : e.kind !== "D" || e.value === null ? "M-11 9H11" : of === "iec" ? "M-11 9H11V3" : "M-15 14L-11 9H11L15 4"}`), ...(of === "iec" ? [path(lead, "M0 -9V9")] : [])];
      if (e.kind === "LED") body.push(path(s, "M-15 -3L-25 4M-15 6L-25 13"), `<path class="${si}" d="M-28 6l7 -.8l-3.7 -5.3zM-28 15l7 -.8l-3.7 -5.3z"/>`);
      if (e.kind === "PD") body.push(path(s, "M-31 -11L-21 -4M-31 2L-21 9"), `<path class="${si}" d="M-15 0l-7 -.8l3.7 -5.3zM-15 13l-7 -.8l3.7 -5.3z"/>`);
      return body;
    }
    default: return chip(e, of);
  }
}
/** A chip is not turned: what comes in is on its left at -30,0, what goes on from it on its right at 30,0. */
function chip(e: Placed["el"], of: Symbols): string[] {
  const { form, openDrain, schmitt } = e.chip!, [main, out] = e.block!.ends;
  // of two inputs the one on the row goes up to its place
  const two = path("w", "M-30 0V-12H-20M-20 12H-30"), sign = (y: number, plus: boolean) => `M-16 ${y}H-8${plus ? `M-12 ${y - 4}V${y + 4}` : ""}`;
  const mark = (x: number) => [...(openDrain ? [path("s", `M${x} -5L${x + 5} 0L${x} 5L${x - 5} 0ZM${x - 5} 8H${x + 5}`)] : []), ...(schmitt ? [path("s", form === "NOT" || form === "BUF" ? "M-13 5H-4V-5M-8 5V-5H1" : "M-13 6H-4V-4M-8 6V-4H1")] : [])];
  if (e.kind === "OP") return [two, path("w", "M24 0H30"), path("s", `M-20 -28V28L24 0Z${sign(-12, main === 1)}${sign(12, main !== 1)}`), ...mark(4)];
  if (isThrough(e)) return [path("w", "M-30 0H-22M22 0H30M0 22V30"), path("s", `M-22 -18H22V22H-22Z${e.kind === "ID" ? "M-22 0H-7M7 0H22M-7 -9V9L7 0ZM7 -9V9" : ""}`)];
  if (e.kind === "FF" || e.kind === "TMR") { // its clock is where the wedge is
    const y = main === 2 ? 0 : 40;
    return [path("w", `M-30 0H-27M-30 40H-27M27 0H30${e.block!.sides.length > 1 ? "M27 40H30" : ""}`), path("s", `M-27 -20H27V60H-27Z${e.kind === "FF" ? `M-27 ${y - 6}L-17 ${y}L-27 ${y + 6}` : ""}`), ...(e.kind === "FF" && e.block!.sides.length > 1 ? [path("a", "M12.5 32.5H21.5")] : [])]; // the line over a Q is drawn: few fonts have it
  }
  if (e.kind === "T") { // a dot is where both coils go up together
    const coil = (x: number, way: number) => `M${x} 0a6.67 6.67 0 0 ${way} 0 13.33a6.67 6.67 0 0 ${way} 0 13.34a6.67 6.67 0 0 ${way} 0 13.33`, dot = (x: number, up: boolean) => `<circle class="si" cx="${x}" cy="${up ? -7 : 47}" r="2.4"/>`;
    return [path("w", "M-30 0H-14M-30 40H-14M30 0H14M30 40H14"), path("s", `${coil(-14, 1)}${coil(14, 0)}M-2.5 -2V42M2.5 -2V42`), dot(-14, main === 0), dot(14, out === 2)];
  }
  if (e.kind === "CMC") { // each line goes on through a coil of its own; the dots are where a current that goes in there adds to the other's
    const coil = (y: number, way: number) => `M-20 ${y}${"a6.67 6.67 0 0 W 13.33 0".replace("W", String(way)).repeat(3)}`;
    return [path("w", "M-30 0H-20M-30 40H-20M20 0H30M20 40H30"), path("s", `${coil(0, 1)}${coil(40, 0)}M-20 17.5H20M-20 22.5H20`), ...[8, 32].map((y) => `<circle class="si" cx="-20" cy="${y}" r="2.4"/>`)];
  }
  if (e.kind === "SSR") { // two MOSFETs with their sources joined, so that it holds either way, or a triac
    const led = main === 0 ? "M-17 14H-3L-10 26ZM-17 26H-3" : "M-17 26H-3L-10 14ZM-17 14H-3", light = (y: number) => [path("s", `M-1 ${y}H3`), `<path class="si" d="M6 ${y}l-4 -2v4z"/>`];
    return [path("w", `M-30 0H-10V14M-10 26V40H-30M30 0H${e.ohms ? "16V8H11M11 32H16V40" : "14V14M14 26V40"}H30`), path("s", `M-24 -14H24V54H-24Z${led}${e.ohms ? "M11 5V17M8 5V17M11 23V35M8 23V35M11 14H16V26H11" : "M8 14H20M8 26H20M8 14L11 26L14 14M14 26L17 14L20 26"}`), ...light(e.ohms ? 11 : 17), ...light(e.ohms ? 29 : 23)];
  }
  if (e.kind === "PC") {
    const led = main === 0 ? "M-17 14H-3L-10 26ZM-17 26H-3" : "M-17 26H-3L-10 14ZM-17 14H-3", y = out === 2 ? 32 : 8, d = out === 2 ? 1 : -1;
    return [path("w", "M-30 0H-10V14M-10 26V40H-30M30 0H16V8M16 32V40H30"), path("s", `M-24 -14H24V54H-24Z${led}M8 11V29M8 16L16 8M8 24L16 32`), `<path class="si" d="M16 ${y}l${-6} ${-1.4 * d}l${4.4} ${-4.6 * d}Z"/>`, path("s", "M-2 17H4M-2 23H4"), `<path class="si" d="M6 17l-4 -2v4zM6 23l-4 -2v4z"/>`];
  }
  const not = ["NOT", "NAND", "NOR", "XNOR"].includes(form), one = form === "NOT" || form === "BUF", ring = (x: number) => (not ? [`<circle class="s" cx="${x + 4}" cy="0" r="4"/>`] : []), from = (x: number) => (not ? x + 8 : x);
  if (of === "iec") return [one ? path("w", "M-30 0H-20") : two, path("w", `M${from(18)} 0H30`), path("s", "M-20 -26H18V26H-20Z"), ...ring(18), ...mark(10)];
  if (one) return [path("w", `M-30 0H-18M${from(16)} 0H30`), path("s", "M-18 -20V20L16 0Z"), ...ring(16), ...mark(6)];
  const and = form.endsWith("AND"), x = form[0] === "X" ? path("s", "M-25 -22Q-13 0 -25 22") : "";
  return [path("w", and ? "M-30 0V-12H-20M-20 12H-30" : "M-30 0V-12H-15M-15 12H-30"), path("w", `M${from(20)} 0H30`), path("s", and ? "M-20 -22H-2A22 22 0 0 1 -2 22H-20Z" : "M-20 -22Q-8 0 -20 22Q8 22 20 0Q8 -22 -20 -22Z"), ...(x ? [x] : []), ...ring(20), ...mark(6)];
}
/** What is written in a chip: it is not turned over with it. */
const inChip = (e: Placed["el"], of: Symbols): [number, number, string][] => {
  const { form, schmitt } = e.chip!;
  if (e.kind === "ID") return [];
  if (isThrough(e)) return [[0, 16, e.kind === "REG" ? "REG" : "°C"]];
  if (e.kind === "FF" || e.kind === "TMR") {
    const { ends, sides } = e.block!, all = sides.length > 1, main = ends[0] === 1 ? 4.5 : 44.5, other = 49 - main;
    return e.kind === "FF" ? [[-17, main, "D"], [17, 4.5, "Q"], ...(all ? [[17, 44.5, "Q"] as [number, number, string]] : [])] : [[-16, main, "TR"], [-16, other, "TH"], [12, 4.5, "OUT"], ...(all ? [[14, 44.5, "DIS"] as [number, number, string]] : [])];
  }
  if (e.kind === "SSR") return e.chip!.near ? [[0, 50, "0 V"]] : [];
  if (e.kind !== "GATE" || of !== "iec") return [];
  const what = form === "NOT" || form === "BUF" ? "1" : form.endsWith("AND") ? "&" : form[0] === "X" ? "=1" : "≥1";
  return [[-1, schmitt ? -11 : 5, what]];
};

/** A part: what is behind the currents, and what is over them. */
function drawBox(b: Box, m: Moment, of: Symbols): { back: string; front: string } {
  const { edge, dir, width, top, bottom } = b, x = (k: number) => n(edge + dir * k), far = x(width), r = 8, sweep = dir < 0 ? 1 : 0;
  const d = `M${far} ${top}H${x(r)}A${r} ${r} 0 0 ${sweep} ${x(0)} ${top + r}V${bottom - r}A${r} ${r} 0 0 ${sweep} ${x(r)} ${bottom}H${far}`;
  // the side away from the circuit fades out: the rest of the part is left out
  const fade = (id: string, cls: string) => `<linearGradient id="${esc(b.id)}-${id}" gradientUnits="userSpaceOnUse" x1="${far}" y1="0" x2="${x(width - 90)}" y2="0"><stop class="${cls}" offset="0" stop-opacity="0"/><stop class="${cls}" offset="1"/></linearGradient>`;
  const back = [fade("fill", "g0"), fade("line", "g1"), `<path d="${d}" fill="url(#${esc(b.id)}-fill)" stroke="url(#${esc(b.id)}-line)" stroke-width="1.5"/>`].join(""), inner: string[] = [], deep = b.inner ?? width;
  if (b.screen) { const { cols } = b.screen; inner.push(...["bg", "s"].map((cls) => `<rect class="${cls}" x="${n(b.screen!.x)}" y="${n(b.screen!.y)}" width="${2 * SCREEN.margin + cols * SCREEN.wide}" height="${2 * (SCREEN.margin + SCREEN.high)}" rx="3"/>`)); }
  for (const { pin, y } of b.pins) {
    const name = `${pin.part}.${pin.name}`, fet = m.off.has(name) ? " off" : "";
    if (pin.npn) inner.push(group(name, name, [
      path("w", `M${x(0)} ${y}H${x(50)}V${y + 26}M${x(50)} ${y + 58}V${y + 90}`), path("s" + fet, `M${x(50)} ${y + 26}L${x(66)} ${y + 36}M${x(66)} ${y + 48}L${x(50)} ${y + 58}M${x(66)} ${y + 26}V${y + 58}`),
      `<path class="si${fet}" d="M${x(53)} ${y + 56.1}L${x(57.8)} ${y + 48.4}L${x(62.1)} ${y + 55.2}Z"/>`, path(m.on.has(name) ? "a gate on" : "a gate", `M${x(66)} ${y + 42}H${x(deep - 16)}`), path("s" + fet, ground(edge + dir * 50, y + 90))]));
    else if (pin.kind === "open-drain") inner.push(group(name, name, [
      path("w", `M${x(0)} ${y}H${x(50)}V${y + 26}M${x(50)} ${y + 58}V${y + 90}`), path("s" + fet, `M${x(50)} ${y + 26}H${x(69)}M${x(50)} ${y + 58}H${x(69)}M${x(69)} ${y + 20}V${y + 64}M${x(77)} ${y + 24}V${y + 60}`),
      `<path class="si${fet}" d="M${x(53)} ${y + 58}L${x(62)} ${y + 53.5}V${y + 62.5}Z"/>`, path(m.on.has(name) ? "a gate on" : "a gate", `M${x(77)} ${y + 42}H${x(deep - 16)}`), path("s" + fet, ground(edge + dir * 50, y + 90))]));
    else if (pin.kind === "analog") { // a converter: its point is where the voltage comes in
      const p = [x(58 + b.inset), x(68 + b.inset), x(92 + b.inset)];
      inner.push(group(name, name, [path("w", `M${p[0]} ${y}H${x(0)}`), path("s", `M${p[0]} ${y}L${p[1]} ${y - 13}H${p[2]}V${y + 13}H${p[1]}Z`), path("a", `M${p[2]} ${y}H${x(deep - 34)}`), ...(pin.sets || (pin.reads && !pin.reads.from && (pin.name === "CONT" || pin.name === "CT")) ? [] : [text({ cls: "n", x: edge + dir * (78 + b.inset), y: y + 4.5, text: "AD", anchor: "middle" })])]));
    } else if (pin.through) { // it goes on to the other one inside: to the one beside it, or out of sight
      const mate = throughOf(b, pin), at = 58 + b.inset;
      if (pin.tap && mate) { // from an end to the tap there is a part of the resistor
        const c = (y + mate.y) / 2, h = 16, up = y < mate.y ? -h : h, col = mate.x;
        inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(col)}V${n(c + up)}M${x(col)} ${mate.y}V${n(c - up)}`), path("s", of === "iec" ? `M${x(col - 6)} ${n(c - h)}H${x(col + 6)}V${n(c + h)}H${x(col - 6)}Z` : `M${x(col)} ${n(c - h)}${[1, 3, 5, 7, 9, 11].map((k) => `L${x(col + (k % 4 === 1 ? 6 : -6))} ${n(c - h + (k * h) / 6)}`).join("")}L${x(col)} ${n(c + h)}`)]));
      } else if (pin.tap === "w" && b.pins.some((p) => p.pin.tap && throughOf(b, p.pin))) {
        const cols = b.pins.flatMap((p) => (p.pin.tap && throughOf(b, p.pin)) || []).map((o) => o.x), most = Math.max(...cols);
        inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(most)}`), ...(cols.length > 1 ? [`<circle class="dot" cx="${x(at)}" cy="${y}" r="2.6"/>`] : [])]));
      } else inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(mate ? at : deep - 34)}`), ...(mate && mate.y > y ? [path("w", `M${x(at)} ${y}V${mate.y}`)] : [])]));
    } else if (pin.gated) { // a switch, as it is on or off
      const shut = m.on.has(name);
      inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(54 + b.inset)}`), path("s", `M${x(54 + b.inset)} ${y}${shut ? `H${x(88 + b.inset)}` : `L${x(84 + b.inset)} ${y - 15}M${x(88 + b.inset)} ${y}`}H${x(deep - 34)}`), `<circle class="si" cx="${x(54 + b.inset)}" cy="${y}" r="2.4"/>`]));
    } else if (pin.kind !== "power") {
      const [tip, base] = pin.kind === "input" ? [84 + b.inset, 58 + b.inset] : [58 + b.inset, 84 + b.inset], loose = m.loose.has(name) ? " off" : "";
      inner.push(group(name, name, [path("w", `M${x(0)} ${y}H${x(58 + b.inset)}`), path("s" + loose, `M${x(base)} ${y - 15}V${y + 15}L${x(tip)} ${y}Z`), path("a", `M${x(84 + b.inset)} ${y}H${x(deep - 34)}`)]));
    }
  }
  return { back, front: group(b.id, b.part, [...inner, ...b.labels.map((t) => text(t.after && m.values.has(b.part) ? { ...t, after: { ...t.after, text: m.values.get(b.part)! } } : t))]) };
}
/** Where this pin is joined to another one inside, if that is in the same box with none but such between them: how high the other is, and how far in the line between them. Of a resistor with a tap, the other is that tap; a second end on the same side of it goes up or down further in. */
export const throughOf = (b: Box, pin: Pin): { y: number; x: number } | null => {
  const k = b.pins.findIndex((p) => p.pin === pin), at = 58 + b.inset;
  if (!pin.tap) { const mate = [b.pins[k - 1], b.pins[k + 1]].find((p) => p?.pin.through); return mate ? { y: mate.y, x: at } : null; }
  const w = b.pins.findIndex((p) => p.pin.tap === "w" && p.pin.part === pin.part), between = b.pins.slice(Math.min(k, w), Math.max(k, w) + 1);
  return w < 0 || w === k || between.some((p) => !p.pin.tap) ? null : { y: b.pins[w]!.y, x: at + (between.length > 2 ? 26 : 0) };
};
const ground = (x: number, y: number) => `M${n(x - 11)} ${y}H${n(x + 11)}M${n(x - 7)} ${y + 5}H${n(x + 7)}M${n(x - 3)} ${y + 10}H${n(x + 3)}`;

/** The drawing alone, without its frame. */
export function picture(doc: Doc, l: Layout, options: RenderOptions = {}, m: Moment = STILL): string {
  const of = symbolsOf(doc, options), L = wordsOf(doc);
  const byNet = Map.groupBy(l.wires, (w) => w.net), boxes = l.boxes.map((b) => drawBox(b, m, of)), faint = (ref: string) => (m.gone.has(ref) ? " gone" : "");
  const labels = (e: Placed) => {
    const v = m.values.get(e.el.ref);
    return e.labels.map((t) => text(v === undefined ? t : t.cls === "v" ? { ...t, text: v } : t.after?.cls === "v" ? { ...t, after: { ...t.after, text: v } } : t));
  };
  return [
    ...l.frames.map((f) => `<g class="frame${f.refs.every((r) => m.gone.has(r)) ? " gone" : ""}"><rect x="${n(f.x1)}" y="${n(f.y1)}" width="${n(f.x2 - f.x1)}" height="${n(f.y2 - f.y1)}" rx="6"/>${text(f.label)}</g>`),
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
      if (isChip(e.el)) return group(e.el.ref, e.el.ref, [`<g transform="translate(${n(e.x)} ${n(e.y)})${e.mirror ? " scale(-1 1)" : ""}">${chip(e.el, of).join("")}</g>`, ...inChip(e.el, of).map(([x, y, what]) => text({ cls: "n", x: e.x + (e.mirror && isWide(e.el) ? -x : x), y: e.y + y, text: what, anchor: "middle" })), ...labels(e)]);
      const drawn = group(e.el.ref, e.el.ref, [`<g transform="translate(${n(e.x)} ${n(e.y)})${turn}">${symbol(e.el, of, m, lies).join("")}</g>`, ...(isBox(e.el) || e.el.kind === "MOT" ? [text({ cls: isBox(e.el) ? "n" : "v", x: e.x, y: e.y + (isBox(e.el) ? 4.5 : 5), text: isBox(e.el) ? L("load") : "M", anchor: "middle" })] : []), ...labels(e)]);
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
  }), ...doc.pins.map((p) => `${p.part}.${p.name} (${p.kind}): ${p.net}`), ...doc.frames.map((f) => `${f.name}: ${f.refs.join(", ")}`)].join("; ");
}
export const frame = (doc: Doc, l: Layout, view: { x: number; y: number; w: number; h: number }, css: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${view.w}" height="${view.h}" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" role="img" lang="${doc.lang}">\n<title>${esc(doc.title || "Circuit")}</title>\n<desc>${esc(inWords(doc, l))}</desc>\n`
  + `${css && `<style>${css}</style>\n`}<rect class="bg" x="${view.x}" y="${view.y}" width="${view.w}" height="${view.h}"/>\n${inner}\n</svg>\n`;

export function render(doc: Doc, l: Layout, options: RenderOptions = {}): string {
  return frame(doc, l, l.bounds, styles(options.theme ?? doc.style.theme ?? "auto", doc.lang), picture(doc, l, options));
}
