import type { Lang } from "./words.ts";

export type Theme = "auto" | "light" | "dark" | "print";
export const THEMES: readonly Theme[] = ["auto", "light", "dark", "print"];
type Palette = { bg: string; ink: string; wire: string; mute: string; box: string; line: string; cur: string; gate: string; bad: string };

const LIGHT: Palette = { bg: "#fbfbfc", ink: "#1d222b", wire: "#0f766e", mute: "#6a7280", box: "#f1f4f6", line: "#dce0e6", cur: "#b45309", gate: "#4f46e5", bad: "#c81e1e" };
const DARK: Palette = { bg: "#12161f", ink: "#e4e8ef", wire: "#5eead4", mute: "#93a0b3", box: "#1b212d", line: "#2c3442", cur: "#fbbf24", gate: "#a5b4fc", bad: "#f87171" };
const PRINT: Palette = { bg: "#ffffff", ink: "#000000", wire: "#000000", mute: "#444444", box: "#f4f4f4", line: "#cccccc", cur: "#000000", gate: "#000000", bad: "#000000" };

// the same character is drawn differently in Japanese, Chinese and Korean: each needs a font of its own
// in some fonts for a screen a bold Ω is quite another sign: on a page the Greek letters come from a font known to have them right
const GREEK = `@font-face{font-family:Greek;src:local("Arial"),local("Helvetica Neue"),local("Segoe UI"),local("Roboto"),local("Noto Sans"),local("Liberation Sans"),local("DejaVu Sans");unicode-range:U+B5,U+370-3FF,U+2126}@font-face{font-family:Greek;font-weight:600 900;src:local("Arial Bold"),local("Arial-BoldMT"),local("Helvetica Neue Bold"),local("Segoe UI Bold"),local("Roboto Bold"),local("Noto Sans Bold"),local("Liberation Sans Bold"),local("DejaVu Sans Bold");unicode-range:U+B5,U+370-3FF,U+2126}`;
const fontOf = (lang: Lang, page = false) => `${page ? "Greek," : ""}system-ui,-apple-system,'Segoe UI',${{ "zh-Hans": "'PingFang SC','Microsoft YaHei','Noto Sans SC','Noto Sans CJK SC'", "zh-Hant": "'PingFang TC','Microsoft JhengHei','Noto Sans TC','Noto Sans CJK TC'", ko: "'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR','Noto Sans CJK KR'" }[lang as string] ?? "'Noto Sans JP','Yu Gothic UI',Meiryo"},sans-serif`;
const shape = (lang: Lang) => `text{font-family:${fontOf(lang)};font-size:15px}`
  + ".w,.s,.a,.env{fill:none;stroke-linecap:round;stroke-linejoin:round}.w,.a{stroke-width:1.75}.env{stroke-width:1.2}.s{stroke-width:2.1}.as{stroke-dasharray:4 4}"
  + ".id{font-weight:650}.net{font-weight:650;font-size:14px}.n{font-size:12.5px}.pin{font-size:13px}.frame rect{stroke-width:1.4;stroke-dasharray:6 4}.frame text{font-weight:650}";
const MOVING = ".flow,.grid,.trace,.ghost,.dig,.now{fill:none;stroke-linejoin:round}.flow{stroke-width:4.5;stroke-linecap:round;opacity:.55}.amp,.state,.lane{font-size:13px;font-weight:650}.gate.on{stroke-width:3.4}.burst{fill-opacity:.3;stroke-width:2;stroke-linejoin:round}.warn{font-weight:650}.off{opacity:.38}.gone{opacity:.22}"
  + ".tick{font-size:12px}.said{paint-order:stroke;stroke-width:4;stroke-linejoin:round}.band{opacity:.13}.trace{stroke-width:2.4}.two{stroke-dasharray:9 4}.three{stroke-dasharray:2 3.5}.four{stroke-dasharray:11 3 2 3}.key{font-size:13px;font-weight:600}.ghost{stroke-width:1.4;stroke-dasharray:5 4}.dig{stroke-width:2.2}.lamp{stroke-width:1.5}.span{opacity:.1}.tab{opacity:.18}.named{font-size:12.5px;font-weight:650}.whole,.seen{fill-opacity:.16;stroke-width:1.2}.whole{fill:none}.now{stroke-width:1.4}";
const shapeIn = (c: Palette) => `.bg{fill:${c.bg}}.w{stroke:${c.wire}}.dot,.net{fill:${c.wire}}.port{fill:${c.bg};stroke:${c.wire};stroke-width:1.75}.s{stroke:${c.ink}}.si,.id{fill:${c.ink}}`
  + `.a,.env,.frame rect{stroke:${c.mute}}.frame rect{fill:${c.box}}.frame .pin{fill:${c.ink}}.load{fill:${c.box}}.v,.n,.pin{fill:${c.mute}}.g0{stop-color:${c.box}}.g1{stop-color:${c.mute}}`;
const movingIn = (c: Palette) => `.flow,.now{stroke:${c.cur}}.head,.amp,.nowdot{fill:${c.cur}}.bad,.warn{fill:${c.bad}}.burst{fill:${c.bad};stroke:${c.bad}}.said{stroke:${c.bg}}.gate,.dig,.lamp{stroke:${c.gate}}.state,.lane.g{fill:${c.gate}}.lane.t{fill:${c.wire}}.trace{stroke:${c.wire}}.two,.four{stroke:${c.gate}}.three{stroke:${c.ink}}.key{fill:${c.ink}}.span,.tab,.named,.seen{fill:${c.wire}}.seen{stroke:${c.wire}}.whole{stroke:${c.line}}.ghost{stroke:${c.mute}}.grid{stroke:${c.line}}.band,.tick{fill:${c.mute}}`;
// On paper nothing is told by colour: what a wire is, by a thinner line than a symbol's; a net's name, by its slant;
// where a current goes, by a broad grey line under the wire and its arrows
const PAPER = ".w{stroke-width:1.3}.s{stroke-width:2.2}.net{font-style:italic}";
const PAPER_MOVING = ".burst{fill-opacity:.12}.flow{stroke:#bdbdbd;stroke-width:9;opacity:1}.now{stroke-dasharray:2 3}.trace{stroke-width:2}.dig{stroke-width:1.6}.lamp{filter:grayscale(1)}";

const inks = (c: Palette, moving: boolean) => shapeIn(c) + (moving ? movingIn(c) : "") + (c === PRINT ? PAPER + (moving ? PAPER_MOVING : "") : "");
/** The styles of a picture; `moving` adds those of currents and waves. */
export function styles(theme: Theme, lang: Lang, moving = false): string {
  const first = theme === "dark" ? DARK : theme === "print" ? PRINT : LIGHT;
  return shape(lang) + (moving ? MOVING : "") + inks(first, moving) + (theme === "auto" ? `@media (prefers-color-scheme:dark){${inks(DARK, moving)}}` : "");
}
/** The same for a page, which prints as the print theme does whatever it is on the screen. */
export function pageStyles(theme: Theme, own: Lang, langs: readonly Lang[]): string {
  const vars = (c: Palette) => `:root{${Object.entries(c).map(([k, v]) => `--${k}:${v}`).join(";")}}`;
  const first = theme === "dark" ? DARK : theme === "print" ? PRINT : LIGHT;
  return `${GREEK}:root{color-scheme:${theme === "auto" ? "light dark" : theme === "dark" ? "dark" : "light"}}${vars(first)}${theme === "auto" ? `@media (prefers-color-scheme:dark){${vars(DARK)}}` : ""}${styles(theme, own, true)}${[own, ...langs.filter((k) => fontOf(k) !== fontOf(own))].map((k) => `:lang(${k}),:lang(${k}) text{font-family:${fontOf(k, true)}}`).join("")}@media print{:root{color-scheme:light}${vars(PRINT)}${inks(PRINT, true)}}`;
}
