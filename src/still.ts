import { layout, textWidth } from "./layout.ts";
import { alertsOf, assumedOf, axisOf, bytesNote, joinedOf, momentOf, readersOf, resultsOf, startOf, STRIP, stripOf, timeText, wavesOf, windowOf } from "./moving.ts";
import { parse, type Diagnostic } from "./parse.ts";
import { esc, frame, picture, type RenderOptions } from "./render.ts";
import { doubts, endOf, isSteady, simulate, sweep } from "./sim.ts";
import { toneOf, tunedOf } from "./response.ts";
import { pairOf } from "./xy.ts";
import { styles } from "./theme.ts";
import { scaleOf } from "./value.ts";
import { wordsOf } from "./words.ts";
import "./languages.ts";

/** Lines no wider than a width; words of a script without spaces break anywhere. */
export function wrap(s: string, width: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const piece of s.match(/(?:[\u2e80-\uffef]|[^\s\u2e80-\uffef]+)[、。）」，；：]*\s*|\s+/gu) ?? []) {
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
  diagnostics.push(...doubts(doc));
  const L = wordsOf(doc), steady = isSteady(doc), t = steady ? 0.5 : Math.min(startOf(doc), endOf(doc) * (1 - 1e-9)), W = Math.max(640, l.bounds.w), m = 24, out: string[] = [];
  out.push(`<g transform="translate(${(W - l.bounds.w) / 2 - l.bounds.x} ${-l.bounds.y})">\n${picture(doc, l, options, momentOf(doc, l, run, t))}\n</g>`);
  let y = l.bounds.h + 4;
  const say = (s: string, cls = "n") => { for (const line of wrap(s, W - 2 * m)) { out.push(`<text class="${cls}" x="${m}" y="${y}">${esc(line)}</text>`); y += 19; } };
  if (steady) {
    const s = doc.show.sliders[0];
    if (s) { // what its first slider does
      const all = sweep(doc, s.refs, s.from, s.to), e = doc.elements.find((e) => e.ref === s.refs[0])!, curves = wavesOf(doc, l, all, all, scaleOf(e, s.from, s.to).of(e.value ?? s.from), { a: 0, b: all.end }, W - 12, false, axisOf(doc, 0, W - 12));
      out.push(`<g transform="translate(0 ${y - 6})">\n${curves.inner}\n</g>`);
      y += curves.height + 22;
    } else y += 14;
  } else {
    say(L("when", timeText(doc, t)));
    const seen = windowOf(doc, doc.show.at?.zoom);
    if (seen.a > 0 || seen.b < endOf(doc)) { out.push(`<g transform="translate(0 ${y - 6})">${stripOf(doc, run, t, seen, W - 12)}</g>`); y += STRIP; }
    const waves = wavesOf(doc, l, run, run, t, seen, W - 12);
    out.push(`<g transform="translate(0 ${y})">\n${waves.inner}\n</g>`);
    y += waves.height + 22;
    if (run.response) {
      const tone = toneOf(doc, run.response, run.response, tunedOf(doc), W - 12);
      out.push(`<g transform="translate(0 ${y - 14})">\n${tone.inner}\n</g>`);
      y += tone.height + 14;
    }
    if (doc.show.xy) {
      const pair = pairOf(doc, run, run, t, W - 12);
      out.push(`<g transform="translate(0 ${y - 14})">\n${pair.inner}\n</g>`);
      y += pair.height + 10;
    }
  }
  // two columns at the right, as far left as their words need
  const results = resultsOf(doc, run), widest = (k: 1 | 2, cls: "v" | "id") => Math.max(0, ...results.map((r) => textWidth(r[k], cls)));
  const third = Math.min(W * 0.76, W - m - widest(2, "id")), second = Math.min(W * 0.6, third - 16 - widest(1, "v"));
  for (const [what, much, holds] of results) {
    const lines = wrap(what, second - 16 - m);
    out.push(`<path class="grid" d="M${m} ${y - 18}H${W - m}"/><text class="v" x="${second}" y="${y}">${esc(much)}</text><text class="id" x="${third}" y="${y}">${esc(holds)}</text>`);
    for (const line of lines) { out.push(`<text class="n" x="${m}" y="${y}">${esc(line)}</text>`); y += 19; }
    y += 8;
  }
  for (const s of alertsOf(doc, run)) say(s, "n warn");
  if (readersOf(doc).length) say(L("band"));
  if (bytesNote(doc)) say(bytesNote(doc));
  if (run.response) say(L("small"));
  if (l.aka.size) say(joinedOf(doc, l));
  say(assumedOf(doc));
  const theme = options.theme ?? doc.style.theme ?? "auto";
  // the colour of an LED is grey on paper, as light as it is
  const inner = theme === "print" ? out.join("\n").replace(/fill:rgb\((\d+) (\d+) (\d+)\)/g, (_, r, g, b) => { const v = Math.round(0.299 * r + 0.587 * g + 0.114 * b).toString(16).padStart(2, "0"); return `fill:#${v}${v}${v}`; }) : out.join("\n");
  return { svg: frame(doc, l, { x: 0, y: 0, w: W, h: y }, styles(theme, doc.lang, true), inner), diagnostics };
}
