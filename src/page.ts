import { readFileSync } from "node:fs";
import { layout } from "./layout.ts";
import { parse, type Diagnostic } from "./parse.ts";
import { esc, render, type RenderOptions } from "./render.ts";
import { floating, simulate } from "./sim.ts";

const CSS = `:root{color-scheme:light dark;--bg:#fbfbfc;--ink:#1d222b;--wire:#0f766e;--mute:#6a7280;--box:#f1f4f6;--line:#dce0e6;--cur:#b45309;--gate:#4f46e5}
@media (prefers-color-scheme:dark){:root{--bg:#12161f;--ink:#e4e8ef;--wire:#5eead4;--mute:#93a0b3;--box:#1b212d;--line:#2c3442;--cur:#fbbf24;--gate:#a5b4fc}}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 system-ui,-apple-system,'Segoe UI','Noto Sans JP','Yu Gothic UI',Meiryo,sans-serif}
main{max-width:760px;margin:0 auto;padding:12px}h1{font-size:18px;margin:0 0 4px}
#sch{overflow-x:auto}#sch svg{display:block;width:100%;height:auto;margin:0 auto}#wave svg{display:block;touch-action:pan-y;cursor:crosshair}
.flow{fill:none;stroke:var(--cur);stroke-width:4.5;stroke-linecap:round;stroke-linejoin:round;opacity:.55}.head,.amp,.nowdot{fill:var(--cur)}.amp,.state,.lane{font-size:13px;font-weight:650}.state{fill:var(--gate)}
.gate{stroke:var(--gate)}.gate.on{stroke-width:3.4}.off{opacity:.38}
#wave text{font-size:13px}#wave .tick{font-size:12px;fill:var(--mute)}.grid{stroke:var(--line);fill:none}.band{fill:var(--mute);opacity:.13}
.trace{fill:none;stroke:var(--wire);stroke-width:2.4;stroke-linejoin:round}.ghost{fill:none;stroke:var(--mute);stroke-width:1.4;stroke-dasharray:5 4}.dig{fill:none;stroke:var(--gate);stroke-width:2.2;stroke-linejoin:round}.now{stroke:var(--cur);stroke-width:1.4}
.ctl{display:grid;grid-template-columns:minmax(4em,max-content) 1fr 5.5em;gap:6px 12px;align-items:center;margin:10px 0}.ctl output{text-align:right;font-weight:650;font-variant-numeric:tabular-nums}input[type=range]{width:100%;accent-color:var(--wire)}
.row{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center}select,button{font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:2px 10px}
table{border-collapse:collapse;width:100%;margin:12px 0;font-variant-numeric:tabular-nums}td{border-top:1px solid var(--line);padding:5px 8px 5px 0}td:last-child{font-weight:650}
.note{color:var(--mute);font-size:13px}.note p{margin:4px 0}`;

/** A page that stands alone: the circuit, its waves over time and its sliders. */
export function page(source: string, options: RenderOptions = {}): { svg: string | null; diagnostics: Diagnostic[] } {
  const doc = parse(source), stop = (message: string) => ({ svg: null, diagnostics: [...doc.diagnostics, { line: 0, severity: "error" as const, message }] });
  if (doc.diagnostics.some((d) => d.severity === "error")) return { svg: null, diagnostics: doc.diagnostics };
  const { layout: l, diagnostics } = layout(doc, true);
  if (!l) return { svg: null, diagnostics: [...doc.diagnostics, ...diagnostics] };
  try { simulate(doc); } catch (e) { return stop((e as Error).message); }
  for (const net of floating(doc)) diagnostics.push({ line: 0, severity: "warning", message: `nothing holds ${net} while the switches and open drains are off: its voltage then is not to be relied on` });
  const script = readFileSync(new URL("../player.js", import.meta.url), "utf8");
  const data = JSON.stringify({ source, options }).replaceAll("<", "\\u003c");
  const html = `<!DOCTYPE html>
<html lang="${doc.style.lang ?? "en"}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title || "Circuit")}</title>
<style>${CSS}</style></head><body><main>
${doc.title ? `<h1>${esc(doc.title)}</h1>\n` : ""}<div id="sch">${render(doc, l, options)}</div>
<div id="wave"></div><div id="controls"></div>
</main><script type="application/json" id="data">${data}</script>
<script>${script.replaceAll("</script", "<\\/script")}</script></body></html>
`;
  return { svg: html, diagnostics: [...doc.diagnostics, ...diagnostics] };
}
