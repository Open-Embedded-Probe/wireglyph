// The page that moves: its sliders, and drawing again what they change. Runs in the browser.
import { layout } from "./layout.ts";
import { assumedOf, momentOf, resultsOf, startOf, timeAt, timeText, wavesOf, windowOf, wordsOf } from "./moving.ts";
import { parse } from "./parse.ts";
import { frame, picture, type RenderOptions } from "./render.ts";
import { endOf, simulate, type Run } from "./sim.ts";
import { showOf } from "./value.ts";

const { source, options } = JSON.parse(document.getElementById("data")!.textContent!) as { source: string; options: RenderOptions };
const doc = parse(source), l = layout(doc, true).layout!, end = endOf(doc), L = wordsOf(doc);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const range = (max: number) => el("input", { type: "range", min: "0", max: String(max), step: "1" });

// sliders go through the values parts are sold in
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const sliders = doc.show.sliders.map((s) => {
  const e = doc.elements.find((x) => x.ref === s.refs[0])!, steps: number[] = [], first = e.value ?? s.from;
  for (let d = Math.floor(Math.log10(s.from)) - 1; d <= Math.log10(s.to); d++) for (const m of E12) { const v = Number(`${m}e${d}`); if (v >= s.from * 0.9999 && v <= s.to * 1.0001) steps.push(v); }
  for (const v of [s.from, s.to, first]) if (!steps.some((w) => Math.abs(w / v - 1) < 1e-6)) steps.push(v);
  steps.sort((a, b) => a - b);
  const start = steps.findIndex((v) => Math.abs(v / first - 1) < 1e-6), input = range(steps.length - 1);
  input.value = String(start);
  return { e, refs: s.refs, steps, start, input, out: el("output"), value: () => steps[Number(input.value)]! };
});
const toggles = doc.show.toggles.map((t) => ({ ref: t.ref, input: el("input", { type: "checkbox", checked: true }) }));
const now = range(1000), nowOut = el("output"), when = el("p", { className: "when" }), note = el("div", { className: "note" }), table = el("tbody");
const zoom = el("select", {}, new Option(L.all, ""), ...doc.show.zooms.map((z) => new Option(z.name, z.name)));
const shape = el("select", {}, new Option(L.zigzag, "zigzag"), new Option(L.box, "box"));
shape.value = options.resistor ?? doc.style.resistor ?? "zigzag";
const reset = el("button", { type: "button" }, L.reset), grid = el("div", { className: "ctl" });
const line = (name: string, input: HTMLInputElement, out: HTMLElement) => { input.setAttribute("aria-label", name); grid.append(el("span", {}, name), input, out); };
line(L.time, now, nowOut);
for (const s of sliders) line(s.refs.join(", ") + (s.e.note ? ` ${s.e.note}` : ""), s.input, s.out);
document.getElementById("controls")!.append(when, grid, el("div", { className: "row" }, ...(doc.show.zooms.length ? [el("label", {}, L.look + " ", zoom)] : []), ...(doc.elements.some((e) => e.kind === "R") ? [el("label", {}, L.symbol + " ", shape)] : []), ...toggles.map((t) => el("label", {}, t.input, " " + L.fit(t.ref))), ...(sliders.length || toggles.length ? [reset] : [])), el("table", {}, table), note);

const ghost = el("p", { className: "ghosted" }, L.ghost);
note.append(...[...doc.show.notes, ...(doc.pins.some((p) => p.kind === "input") ? [L.band] : []), ...(sliders.length || toggles.length ? [ghost] : []), assumedOf(doc)].filter(Boolean).map((s) => (typeof s === "string" ? el("p", {}, s) : s)));

const sch = document.getElementById("sch")!, wave = document.getElementById("wave")!;
const values = () => new Map(sliders.flatMap((s) => s.refs.map((ref) => [ref, s.value()] as const))), gone = () => new Set(toggles.filter((t) => !t.input.checked).map((t) => t.ref));
let run: Run, first: Run;

function drawNow(): void {
  const view = windowOf(doc, zoom.value), t = Math.min(end * (1 - 1e-9), view.a + ((view.b - view.a) * Number(now.value)) / 1000), W = Math.max(300, wave.clientWidth);
  nowOut.value = timeText(doc, t);
  when.textContent = L.when(timeText(doc, t));
  sch.innerHTML = frame(doc, l, l.bounds, "", picture(doc, l, { ...options, resistor: shape.value as "box" }, momentOf(doc, l, run, t, values(), gone())));
  // never larger than it was made, and never so small that its words cannot be read
  Object.assign(sch.querySelector("svg")!.style, { maxWidth: `${l.bounds.w}px`, minWidth: `${Math.min(l.bounds.w, 560)}px` });
  const { inner, height } = wavesOf(doc, run, first, t, view, W);
  wave.innerHTML = `<svg width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img">${inner}</svg>`;
}
function change(): void {
  for (const s of sliders) s.out.value = showOf(s.e.kind, s.value(), s.e.ohms);
  const same = sliders.every((s) => Number(s.input.value) === s.start) && !gone().size;
  try { run = same && first ? first : simulate(doc, values(), gone()); } catch (e) { wave.textContent = L.failed + (e as Error).message; table.replaceChildren(); return; }
  first ??= run;
  ghost.classList.toggle("none", run === first); // not told on paper where there is no such line
  table.replaceChildren(...resultsOf(doc, run).map((r) => el("tr", {}, ...r.map((s) => el("td", {}, s)))));
  drawNow();
}
function go(t: number): void { const { a, b } = windowOf(doc, zoom.value); now.value = String(Math.max(0, Math.min(1000, (1000 * (t - a)) / (b - a)))); }
zoom.value = doc.show.at?.zoom ?? "";
go(startOf(doc));
now.addEventListener("input", drawNow);
zoom.addEventListener("input", drawNow);
shape.addEventListener("input", drawNow);
for (const s of [...sliders, ...toggles]) s.input.addEventListener("input", change);
reset.addEventListener("click", () => { for (const s of sliders) s.input.value = String(s.start); for (const t of toggles) t.input.checked = true; change(); });
const point = (e: PointerEvent) => { go(timeAt(e.clientX - wave.getBoundingClientRect().left, wave.clientWidth, windowOf(doc, zoom.value))); drawNow(); };
wave.addEventListener("pointermove", point);
wave.addEventListener("pointerdown", point);
let width = wave.clientWidth;
new ResizeObserver(() => { if (wave.clientWidth !== width) { width = wave.clientWidth; drawNow(); } }).observe(wave);
change();
