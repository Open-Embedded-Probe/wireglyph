// The circuit alone, or its waves alone, to be put into a text of the reader's own: nothing of the time that is looked at.
import { layout } from "./layout.ts";
import type { Doc } from "./parse.ts";
import { esc, frame, picture, STILL, type RenderOptions } from "./render.ts";
import { styles, type Theme } from "./theme.ts";
import { showOf } from "./value.ts";

/** Where no style is asked for it is that for white paper, whatever the screen has. */
const onPaper = (theme: Theme | undefined): "light" | "dark" | "print" => (theme === "dark" || theme === "print" ? theme : "light"), WHITE = ".bg,.port{fill:#fff}";
/** With the values and without the parts as the reader has them now. */
export function clean(doc: Doc, options: RenderOptions = {}, values: ReadonlyMap<string, number> = new Map(), gone: ReadonlySet<string> = new Set()): { svg: string; w: number; h: number } {
  const l = layout(doc).layout!, theme = onPaper(options.theme);
  const shown = new Map(doc.elements.flatMap((e): [string, string][] => { const v = values.get(e.ref); return v === undefined || v === e.value ? [] : [[e.ref, showOf(e, v)]]; }));
  const css = styles(theme, doc.lang) + (theme === "light" ? WHITE : "") + (gone.size ? ".gone{opacity:.22}" : "");
  return { svg: frame(doc, l, l.bounds, css, picture(doc, l, options, { ...STILL, values: shown, gone })), w: l.bounds.w, h: l.bounds.h };
}
/** The waves as they are drawn in a `width`, with some room around them. */
export function cleanWaves(doc: Doc, { inner, height }: { inner: string; height: number }, width: number, wanted?: Theme): { svg: string; w: number; h: number } {
  const theme = onPaper(wanted), m = 12, w = width + 2 * m, h = height + 2 * m;
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${-m} ${-m} ${w} ${h}" role="img" lang="${doc.lang}">\n<title>${esc(doc.title || "Circuit")}</title>\n<style>${styles(theme, doc.lang, true)}${theme === "light" ? WHITE : ""}</style>\n<rect class="bg" x="${-m}" y="${-m}" width="${w}" height="${h}"/>\n${inner}\n</svg>\n`, w, h };
}
