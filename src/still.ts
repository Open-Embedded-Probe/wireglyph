import { layout, textWidth } from "./layout.ts";
import { assumedOf, momentOf, resultsOf, startOf, timeText, wavesOf, windowOf } from "./moving.ts";
import { parse, type Diagnostic } from "./parse.ts";
import { esc, frame, picture, type RenderOptions } from "./render.ts";
import { endOf, floating, simulate } from "./sim.ts";
import { styles } from "./theme.ts";
import { WORDS } from "./words.ts";

/** Lines no wider than a width; words of a script without spaces break anywhere. */
export function wrap(s: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const piece of s.match(/(?:[\u2e80-\uffef]|[^\s\u2e80-\uffef]+)[、。）」]*\s*|\s+/gu) ?? []) {
    if (line && textWidth(line + piece.trimEnd(), "n") > width) { out.push(line.trimEnd()); line = ""; }
    line += piece;
  }
  return line.trim() ? [...out, line.trimEnd()] : out;
}
/** One picture of a circuit that moves, for paper: the circuit at one time, the waves, and what was measured. */
export function still(source: string, options: RenderOptions = {}): { svg: string | null; diagnostics: Diagnostic[] } {
  const doc = parse(source, options.lang);
  if (doc.diagnostics.some((d) => d.severity === "error")) return { svg: null, diagnostics: doc.diagnostics };
  const { layout: l, diagnostics: more } = layout(doc, true), diagnostics = [...doc.diagnostics, ...more];
  if (!l) return { svg: null, diagnostics };
  let run;
  try { run = simulate(doc); } catch (e) { return { svg: null, diagnostics: [...diagnostics, { line: 0, severity: "error", message: (e as Error).message }] }; }
  for (const net of floating(doc)) diagnostics.push({ line: 0, severity: "warning", message: `nothing holds ${net} while the switches and open drains are off: its voltage then is not to be relied on` });
  const L = WORDS[doc.lang], t = Math.min(startOf(doc), endOf(doc) * (1 - 1e-9)), W = Math.max(640, l.bounds.w), m = 24, out: string[] = [];
  out.push(`<g transform="translate(${(W - l.bounds.w) / 2 - l.bounds.x} ${-l.bounds.y})">\n${picture(doc, l, options, momentOf(doc, l, run, t))}\n</g>`);
  let y = l.bounds.h + 4;
  const say = (s: string) => { for (const line of wrap(s, W - 2 * m)) { out.push(`<text class="n" x="${m}" y="${y}">${esc(line)}</text>`); y += 19; } };
  say(L.when(timeText(doc, t)));
  const waves = wavesOf(doc, run, run, t, windowOf(doc, doc.show.at?.zoom), W - 12);
  out.push(`<g transform="translate(0 ${y})">\n${waves.inner}\n</g>`);
  y += waves.height + 22;
  for (const [what, much, holds] of resultsOf(doc, run)) {
    const lines = wrap(what, W * 0.55 - m);
    out.push(`<path class="grid" d="M${m} ${y - 18}H${W - m}"/><text class="v" x="${W * 0.6}" y="${y}">${esc(much)}</text><text class="id" x="${W * 0.76}" y="${y}">${esc(holds)}</text>`);
    for (const line of lines) { out.push(`<text class="n" x="${m}" y="${y}">${esc(line)}</text>`); y += 19; }
    y += 8;
  }
  if (doc.pins.some((p) => p.kind === "input")) say(L.band);
  say(assumedOf(doc));
  return { svg: frame(doc, l, { x: 0, y: 0, w: W, h: y }, styles(options.theme ?? doc.style.theme ?? "auto", true), out.join("\n")), diagnostics };
}
