import { parse } from "./parse.ts";
import type { Lang } from "./words.ts";

/** The text a circuit is written in, as an example of how to write it: what is drawn, and from the first `@` on what moves and
 *  how it looks. In a language it has an `@text` for, that language's words stand in place of its own; the `@text` parts are left out, and what helps to understand it (`@learn`) stands apart. */
export function writtenIn(source: string, lang: Lang): { circuit: string; rest: string; learn: string } {
  const own = parse(source), put = parse(source, lang), words = new Map<string, string>(), learnt = new Map<string, string>(); // the same words may be put in another way there
  const pair = (to: Map<string, string>, of: (d: typeof own) => (string | undefined)[]) => { const b = of(put); of(own).forEach((s, k) => { if (s && b[k]) to.set(s, b[k]); }); };
  if (own.langs.includes(lang)) {
    pair(words, (d) => [d.title, ...d.frames.map((f) => f.name), ...d.elements.map((e) => e.note), ...d.pins.map((p) => p.note), ...d.show.zooms.flatMap((z) => [z.name, z.says]), ...d.show.notes, ...d.show.measures.map((m) => m.caption)]);
    pair(learnt, (d) => [...d.learn.needs.flatMap((n) => ("title" in n ? [n.title, n.text] : [])), ...d.learn.asides.flatMap((a) => [a.title, a.text]), ...d.learn.steps.map((s) => s.text), ...d.learn.calcs.map((c) => c.text)]);
  }
  const lines: string[] = [], told: string[] = [];
  let part = "";
  for (const line of source.split(/\r?\n/)) {
    part = /^\s*@(\w+)/.exec(line)?.[1] ?? part;
    if (part === "text") continue;
    (part === "learn" ? told : lines).push(/^\s*title\s/.test(line) && !part ? line.replace(/(title\s+)(.*?)(\s*)$/, (_, a: string, s: string, b: string) => a + (words.get(s) ?? s) + b)
      : part === "style" ? line.replace(/^(\s*lang\s+)\S+/, (_, a: string) => a + (words.size ? lang : own.lang))
      : line.replace(/"([^"]*)"/g, (_, s: string) => `"${(part === "learn" ? learnt : words).get(s) ?? s}"`));
  }
  const at = lines.findIndex((l) => /^\s*@/.test(l)), tidy = (some: string[]) => some.join("\n").trim();
  return at < 0 ? { circuit: tidy(lines), rest: "", learn: tidy(told) } : { circuit: tidy(lines.slice(0, at)), rest: tidy(lines.slice(at)), learn: tidy(told) };
}
