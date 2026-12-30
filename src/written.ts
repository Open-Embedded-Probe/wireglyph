import { parse } from "./parse.ts";
import type { Lang } from "./words.ts";

/** The text a circuit is written in, as an example of how to write it: what is drawn, and from the first `@` on what moves and
 *  how it looks. In a language it has an `@text` for, that language's words stand in place of its own; the `@text` parts are left out. */
export function writtenIn(source: string, lang: Lang): { circuit: string; rest: string } {
  const own = parse(source), put = parse(source, lang), words = new Map<string, string>();
  const pair = (a: (string | undefined)[], b: (string | undefined)[]) => a.forEach((s, k) => { if (s && b[k]) words.set(s, b[k]); });
  if (own.langs.includes(lang)) for (const of of [(d: typeof own) => [d.title], (d: typeof own) => d.frames.map((f) => f.name), (d: typeof own) => d.elements.map((e) => e.note), (d: typeof own) => d.pins.map((p) => p.note), (d: typeof own) => d.show.zooms.map((z) => z.name), (d: typeof own) => d.show.notes, (d: typeof own) => d.show.measures.map((m) => m.caption)]) pair(of(own), of(put));
  const lines: string[] = [];
  let part = "";
  for (const line of source.split(/\r?\n/)) {
    part = /^\s*@(\w+)/.exec(line)?.[1] ?? part;
    if (part === "text") continue;
    lines.push(/^\s*title\s/.test(line) && !part ? line.replace(/(title\s+)(.*?)(\s*)$/, (_, a: string, s: string, b: string) => a + (words.get(s) ?? s) + b)
      : part === "style" ? line.replace(/^(\s*lang\s+)\S+/, (_, a: string) => a + (words.size ? lang : own.lang))
      : line.replace(/"([^"]*)"/g, (_, s: string) => `"${words.get(s) ?? s}"`));
  }
  const at = lines.findIndex((l) => /^\s*@/.test(l)), tidy = (some: string[]) => some.join("\n").trim();
  return at < 0 ? { circuit: tidy(lines), rest: "" } : { circuit: tidy(lines.slice(0, at)), rest: tidy(lines.slice(at)) };
}
