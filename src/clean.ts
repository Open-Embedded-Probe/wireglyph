// The circuit alone, to be put into a text of the reader's own: no currents, no voltages, nothing of the time that is shown.
import { layout } from "./layout.ts";
import type { Doc } from "./parse.ts";
import { frame, picture, STILL, type RenderOptions } from "./render.ts";
import { styles } from "./theme.ts";
import { showOf } from "./value.ts";

/** With the values and without the parts as the reader has them now. Where no style is asked for it is that for white paper, whatever the screen has. */
export function clean(doc: Doc, options: RenderOptions = {}, values: ReadonlyMap<string, number> = new Map(), gone: ReadonlySet<string> = new Set()): { svg: string; w: number; h: number } {
  const l = layout(doc).layout!, theme = options.theme === "dark" || options.theme === "print" ? options.theme : "light";
  const shown = new Map(doc.elements.flatMap((e): [string, string][] => { const v = values.get(e.ref); return v === undefined || v === e.value ? [] : [[e.ref, showOf(e, v)]]; }));
  const css = styles(theme, doc.lang) + (theme === "light" ? ".bg,.port{fill:#fff}" : "") + (gone.size ? ".gone{opacity:.22}" : "");
  return { svg: frame(doc, l, l.bounds, css, picture(doc, l, options, { ...STILL, values: shown, gone })), w: l.bounds.w, h: l.bounds.h };
}
