// The page that moves: its sliders, and drawing again what they change. Runs in the browser.
import { layout } from "./layout.ts";
import { alertsOf, assumedOf, momentOf, readersOf, resultsOf, startOf, timeAt, timeText, wavesOf, windowOf } from "./moving.ts";
import { parse } from "./parse.ts";
import { frame, picture, type RenderOptions, type Symbols } from "./render.ts";
import { endOf, simulate, type Run } from "./sim.ts";
import { showOf } from "./value.ts";
import { addLanguages, langFor, langOf, LANGS, WORDS, wordsOf, type Lang, type Words } from "./words.ts";

const { source, options, words } = JSON.parse(document.getElementById("data")!.textContent!) as { source: string; options: RenderOptions; words: Record<Lang, Words> };
addLanguages(words);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const range = (max: number) => el("input", { type: "range", min: "0", max: String(max), step: "1" });

// sliders go through the values parts are sold in
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const sch = document.getElementById("sch")!, wave = document.getElementById("wave")!, views = document.getElementById("views")!, controls = document.getElementById("controls")!;

/** What a reader has set: it stays when the language changes. */
type Kept = { sliders: string[]; toggles: boolean[]; now: string; zoom: string; shape: string };
type Shown = { point: (e: PointerEvent) => void; draw: () => void };

function show(lang: Lang, kept?: Kept): Shown {
  const doc = parse(source, lang), l = layout(doc, true).layout!, end = endOf(doc), L = wordsOf(doc);
  document.documentElement.lang = doc.lang;
  document.title = doc.title || "Circuit";
  document.querySelector("h1")!.textContent = doc.title;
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
  const now = range(1000), nowOut = el("output"), when = el("p", { className: "when" }), alerts = el("div", { className: "alerts", role: "status" }), note = el("div", { className: "note" }), table = el("tbody");
  // which part of the time is seen: buttons right over the waves, for they are what changes
  let zoom = "";
  const looks = doc.show.zooms.length ? [["", L("all")], ...doc.show.zooms.map((z, k) => [String(k), z.name])].map(([k, name]) => { const b = el("button", { type: "button", value: k! }, name!); b.addEventListener("click", () => { look(k!); drawNow(); }); return b; }) : [];
  const look = (k: string) => { zoom = k; for (const b of looks) b.setAttribute("aria-pressed", String(b.value === k)); };
  views.setAttribute("aria-label", L("look"));
  views.replaceChildren(...looks);
  const shape = el("select", {}, new Option(L("ansi"), "ansi"), new Option(L("iec"), "iec"));
  shape.value = options.symbols ?? doc.style.symbols ?? "ansi";
  const tongue = el("select", { className: "tongue" }, ...langs.map((k) => new Option(WORDS[k]!.self, k, false, k === lang)));
  const reset = el("button", { type: "button" }, L("reset")), grid = el("div", { className: "ctl" });
  const line = (name: string, input: HTMLInputElement, out: HTMLElement) => { input.setAttribute("aria-label", name); grid.append(el("span", {}, name), input, out); };
  line(L("time"), now, nowOut);
  for (const s of sliders) line(s.refs.join(", ") + (s.e.note ? ` ${s.e.note}` : ""), s.input, s.out);
  controls.replaceChildren(when, grid, alerts, el("div", { className: "row" }, ...(doc.elements.some((e) => e.kind !== "C" && e.kind !== "L") ? [el("label", {}, L("symbol") + " ", shape)] : []), ...toggles.map((t) => el("label", {}, t.input, " " + L("fit", t.ref))), ...(sliders.length || toggles.length ? [reset] : []), ...(langs.length > 1 ? [el("label", {}, L("language") + " ", tongue)] : [])), el("table", {}, table), note);

  const ghost = el("p", { className: "ghosted" }, L("ghost"));
  note.append(...[...doc.show.notes, ...(readersOf(doc).length ? [L("band")] : []), ...(sliders.length || toggles.length ? [ghost] : []), assumedOf(doc)].filter(Boolean).map((s) => (typeof s === "string" ? el("p", {}, s) : s)));

  const values = () => new Map(sliders.flatMap((s) => s.refs.map((ref) => [ref, s.value()] as const))), gone = () => new Set(toggles.filter((t) => !t.input.checked).map((t) => t.ref));
  const view = () => windowOf(doc, zoom ? Number(zoom) : undefined);
  let run: Run, first: Run;

  function drawNow(): void {
    const v = view(), t = Math.min(end * (1 - 1e-9), v.b - (v.b - v.a) * 1e-6, v.a + ((v.b - v.a) * Number(now.value)) / 1000), W = Math.max(300, wave.clientWidth);
    nowOut.value = timeText(doc, t);
    when.textContent = L("when", timeText(doc, t));
    sch.innerHTML = frame(doc, l, l.bounds, "", picture(doc, l, { ...options, symbols: shape.value as Symbols }, momentOf(doc, l, run, t, values(), gone())));
    // never larger than it was made, and never so small that its words cannot be read
    Object.assign(sch.querySelector("svg")!.style, { maxWidth: `${l.bounds.w}px`, minWidth: `${Math.min(l.bounds.w, 560)}px` });
    const { inner, height } = wavesOf(doc, l, run, first, t, v, W);
    wave.innerHTML = `<svg width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img">${inner}</svg>`;
  }
  function change(): void {
    for (const s of sliders) s.out.value = showOf(s.e.kind, s.value(), s.e.ohms);
    const same = sliders.every((s) => Number(s.input.value) === s.start) && !gone().size;
    try { run = same && first ? first : simulate(doc, values(), gone()); } catch (e) { wave.textContent = L("failed") + (e as Error).message; table.replaceChildren(); return; }
    first ??= run;
    ghost.classList.toggle("none", run === first); // not told on paper where there is no such line
    table.replaceChildren(...resultsOf(doc, run).map((r) => el("tr", {}, ...r.map((s) => el("td", {}, s)))));
    // told only when it changes, for it is read aloud
    const told = alertsOf(doc, run);
    if (told.join() !== [...alerts.children].map((p) => p.textContent).join()) alerts.replaceChildren(...told.map((s) => el("p", {}, s)));
    drawNow();
  }
  function go(t: number): void { const { a, b } = view(); now.value = String(Math.max(0, Math.min(1000, (1000 * (t - a)) / (b - a)))); }
  if (kept) {
    sliders.forEach((s, k) => { s.input.value = kept.sliders[k]!; });
    toggles.forEach((t, k) => { t.input.checked = kept.toggles[k]!; });
    now.value = kept.now; look(kept.zoom); shape.value = kept.shape;
    first = simulate(doc);
  } else {
    look(String(doc.show.at?.zoom ?? ""));
    go(startOf(doc));
  }
  now.addEventListener("input", drawNow);
  shape.addEventListener("input", drawNow);
  for (const s of [...sliders, ...toggles]) s.input.addEventListener("input", change);
  reset.addEventListener("click", () => { for (const s of sliders) s.input.value = String(s.start); for (const t of toggles) t.input.checked = true; change(); });
  const state = (): Kept => ({ sliders: sliders.map((s) => s.input.value), toggles: toggles.map((t) => t.input.checked), now: now.value, zoom, shape: shape.value });
  tongue.addEventListener("input", () => { shown = show(tongue.value as Lang, state()); controls.querySelector<HTMLElement>(".tongue")!.focus(); });
  change();
  return { point: (e) => { go(timeAt(e.clientX - wave.getBoundingClientRect().left, wave.clientWidth, view())); drawNow(); }, draw: drawNow };
}

const written = parse(source), langs = LANGS.filter((k) => written.langs.includes(k) || k === options.lang);
// the language asked for when the page was made, or else what suits the reader
const asked = langOf(new URLSearchParams(location.search).get("lang") ?? ""); // as from a page of examples
const wanted = options.lang ?? langs.find((k) => k === asked) ?? langFor(navigator.languages, langs, written.lang);
let shown = show(wanted);
wave.addEventListener("pointermove", (e) => shown.point(e));
wave.addEventListener("pointerdown", (e) => shown.point(e));
let width = wave.clientWidth;
new ResizeObserver(() => { if (wave.clientWidth !== width) { width = wave.clientWidth; shown.draw(); } }).observe(wave);
