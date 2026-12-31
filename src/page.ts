import { readFileSync } from "node:fs";
import { layout } from "./layout.ts";
import { parse, type Diagnostic } from "./parse.ts";
import { esc, frame, picture, type RenderOptions } from "./render.ts";
import { doubts, simulate, type Run } from "./sim.ts";
import { pageStyles } from "./theme.ts";
import { WORDS, wordsOf } from "./words.ts";
import { factsOf } from "./facts.ts";
import { knownIn } from "./knowledge.ts";
import "./languages.ts";

// figures of one width (tabular-nums) are not asked for: together with bold, a font of Windows then shows an Ω as another letter
const CSS = `body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 system-ui,-apple-system,'Segoe UI','Noto Sans JP','Yu Gothic UI',Meiryo,sans-serif}
main{max-width:760px;margin:0 auto;padding:12px}h1{font-size:18px;margin:0 0 4px}h1:empty{display:none}
#sch{overflow-x:auto}#sch svg{display:block;width:100%;height:auto;margin:0 auto}#wave svg,#tone svg,#strip svg{display:block;max-width:100%;height:auto;touch-action:pan-y;cursor:crosshair}#strip svg{touch-action:none;cursor:ew-resize}#strip:empty{display:none}#wave .name{cursor:zoom-in}#wave .name:hover .tab{opacity:.35}
.ctl{display:grid;grid-template-columns:minmax(4em,max-content) 1fr minmax(7.5em,max-content);gap:6px 12px;align-items:center;margin:10px 0}.ctl output{text-align:right;white-space:nowrap}input[type=range]{width:100%;accent-color:var(--wire)}
#views{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 2px}#views:empty{display:none}#views span{align-self:center;margin-right:4px}#views button{padding:4px 14px;border-radius:999px;border-color:var(--mute)}#views .by{padding:4px 12px;font-weight:650}#views .by:first-of-type{margin-left:auto}#views button:disabled{opacity:.4}#views button[aria-pressed=true]{background:var(--wire);border-color:var(--wire);color:var(--bg);font-weight:650}
#index{display:inline-block;margin:0 0 6px;color:var(--wire);font-size:14px}.take{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end;margin:8px 0}.take button{font-size:13px}
.row{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center}select,button{font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:2px 10px}
table{border-collapse:collapse;width:100%;margin:12px 0}td{border-top:1px solid var(--line);padding:5px 8px 5px 0}td:last-child{font-weight:650}
.alerts p{margin:6px 0;padding:6px 12px;border-left:4px solid var(--bad);color:var(--bad);font-weight:650}
#written{margin:10px 0}#written summary{cursor:pointer;width:max-content;max-width:100%;box-sizing:border-box;padding:4px 14px;border:1px solid var(--mute);border-radius:6px;background:var(--box)}#written pre{margin:2px 0 10px;padding:8px 12px;overflow-x:auto;background:var(--box);border:1px solid var(--line);border-radius:6px;font:13px/1.55 ui-monospace,SFMono-Regular,Consolas,'Noto Sans Mono CJK JP','BIZ UDGothic',monospace}#written p{margin:10px 0 0;color:var(--mute);font-size:13px}
.learn h2{font-size:16px;margin:22px 0 6px}.learn aside{margin:8px 0;padding:8px 14px;border-left:4px solid var(--wire);border-radius:0 6px 6px 0;background:var(--box);break-inside:avoid}.learn aside.care{border-color:var(--cur)}.learn aside.more{border-left-style:double;border-left-width:6px;border-color:var(--mute)}.learn aside h3{font-size:15px;margin:0 0 2px}.learn aside p{margin:0}.learn details{border-top:1px solid var(--line);padding:5px 0}.learn details:last-of-type{border-bottom:1px solid var(--line)}.learn summary{cursor:pointer;font-weight:650}.learn details p{margin:4px 0 6px 1.1em}.learn .sum{font-size:14px;overflow-wrap:anywhere}.learn .sum span{display:inline-block}.note .learn{color:var(--ink);font-size:15px;margin-bottom:10px}.learn p.sum{color:var(--wire);font-weight:650}.learn ol{margin:6px 0;padding-left:1.7em}.learn ul{margin:6px 0;padding-left:1.2em}.learn a{color:var(--wire)}.learn li{margin:8px 0}.learn li button{margin-right:8px;font-size:13px;color:var(--wire);border-color:var(--wire)}.learn .small{color:var(--mute);font-size:13px;margin:4px 0}
.note{color:var(--mute);font-size:13px}.note p,.when{margin:4px 0}.when{display:none;font-size:13px}
@media print{main{max-width:none;padding:0}.ctl,.row,#views,#written,.take,#index,.learn li button:not(.look){display:none}.learn li button.look{border:0;padding:0;font-weight:650}.when{display:block}.ghosted.none{display:none}#sch{overflow:visible}#sch svg{min-width:0!important}svg,table{break-inside:avoid}}`;

/** A page that stands alone: the circuit, its waves over time and its sliders. */
export function page(source: string, options: RenderOptions = {}): { svg: string | null; diagnostics: Diagnostic[] } {
  const doc = parse(source, options.lang), stop = (message: string) => ({ svg: null, diagnostics: [...doc.diagnostics, { line: 0, severity: "error" as const, message }] });
  if (doc.diagnostics.some((d) => d.severity === "error")) return { svg: null, diagnostics: doc.diagnostics };
  const { layout: l, diagnostics } = layout(doc, true);
  if (!l) return { svg: null, diagnostics: [...doc.diagnostics, ...diagnostics] };
  let run: Run;
  try { run = simulate(doc); } catch (e) { return stop((e as Error).message); }
  diagnostics.push(...doubts(doc));
  const langs = [...new Set([...doc.langs, doc.lang])], { facts, wrong } = factsOf(doc, langs.map((k) => parse(source, k).learn.steps), run), keys = doc.learn.needs.flatMap((n) => ("key" in n ? [n.key] : [])), first = knownIn(doc.lang, keys);
  diagnostics.push(...wrong.map((w) => ({ ...w, severity: "warning" as const })), ...doc.learn.needs.flatMap((n) => ("key" in n && !first[n.key] ? [{ line: n.line, severity: "warning" as const, message: `there is no ${n.key} in learn/*.json: passed over` }] : [])));
  const script = readFileSync(new URL("../player.js", import.meta.url), "utf8");
  const data = JSON.stringify({ source, options, words: Object.fromEntries(langs.map((k) => [k, WORDS[k]])), facts, known: Object.fromEntries(keys.length ? langs.map((k) => [k, knownIn(k, keys)]) : []) }).replaceAll("<", "\\u003c");
  const html = `<!DOCTYPE html>
<html lang="${doc.lang}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title || "Circuit")}</title>
<style id="look">${pageStyles(options.theme ?? doc.style.theme ?? "auto", doc.lang, doc.langs)}</style><style>${CSS}</style></head><body><main>
${options.index ? `<a id="index" href="${esc(options.index)}">← ${esc(wordsOf(doc)("index"))}</a>\n` : ""}<h1>${esc(doc.title)}</h1>
<div id="sch">${frame(doc, l, l.bounds, "", picture(doc, l, options))}</div>
<div id="take" class="take"></div>${options.source ? '\n<details id="written"></details>' : ""}
<div id="views" role="group"></div><div id="strip"></div><div id="wave"></div><div id="tone"></div><div id="takeWave" class="take"></div><div id="controls"></div><div id="learn" class="learn"></div>
</main><script type="application/json" id="data">${data}</script>
<script>${script.replaceAll("</script", "<\\/script")}</script></body></html>
`;
  return { svg: html, diagnostics: [...doc.diagnostics, ...diagnostics] };
}
