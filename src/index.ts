import { layout } from "./layout.ts";
import { parse, type Diagnostic } from "./parse.ts";
import { render, type RenderOptions } from "./render.ts";
import "./languages.ts";

export { layout, parse, render };
export type { Diagnostic, RenderOptions };

/** The text to a picture. `svg` is null when the circuit cannot be drawn; `diagnostics` says why. */
export function draw(source: string, options?: RenderOptions): { svg: string | null; diagnostics: Diagnostic[] } {
  const doc = parse(source, options?.lang);
  if (doc.diagnostics.some((d) => d.severity === "error")) return { svg: null, diagnostics: doc.diagnostics };
  const { layout: l, diagnostics } = layout(doc);
  return { svg: l && render(doc, l, options), diagnostics: [...doc.diagnostics, ...diagnostics] };
}
