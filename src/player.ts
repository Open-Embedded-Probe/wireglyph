// The page that moves: its sliders, and drawing again what they change. Runs in the browser.
import { layout, textWidth } from "./layout.ts";
import { alertsOf, assumedOf, axisOf, bytesNote, joinedOf, momentOf, nice, readersOf, resultsOf, startOf, STRIP, stripOf, timeAt, timeText, wavesOf, windowOf, type Window } from "./moving.ts";
import { parse, slidOf, type Element as Part } from "./parse.ts";
import { frame, picture, type RenderOptions, symbolsOf, type Symbols } from "./render.ts";
import { toneOf, tuneAt, tunedOf } from "./response.ts";
import { pairOf } from "./xy.ts";
import { seenIn } from "./facts.ts";
import { putIn, sumParts } from "./learn.ts";
import type { Known } from "./knowledge.ts";
import { endOf, isSteady, simulate, sweep, type Run } from "./sim.ts";
import { isEven, scaleOf, showOf, showTurn, showValue } from "./value.ts";
import { clean, cleanWaves } from "./clean.ts";
import { choose, chosen } from "./choice.ts";
import { pageStyles, THEMES, type Theme } from "./theme.ts";
import { writtenIn } from "./written.ts";
import { addLanguages, langFor, langOf, LANGS, WORDS, wordsOf, type Lang, type Words } from "./words.ts";

const { source, options, words, facts, known } = JSON.parse(document.getElementById("data")!.textContent!) as { source: string; options: RenderOptions; words: Record<Lang, Words>; facts: Record<string, string>[]; known: Record<Lang, Record<string, Known>> };
addLanguages(words);
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
/** A text with its links: [words](page.html), or to a place on the web. */
const linked = (text: string): (Node | string)[] => text.split(/(\[[^\]]+\]\((?:[\w-]+\.html|https:\/\/[^\s)]+)\))/).filter(Boolean).map((s) => { const m = /^\[([^\]]+)\]\((.+)\)$/.exec(s); return m ? el("a", { href: m[2]! }, m[1]!) : s; });
const range = (max: number) => el("input", { type: "range", min: "0", max: String(max), step: "1" });

// sliders go through the values parts are sold in
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
const sch = document.getElementById("sch")!, wave = document.getElementById("wave")!, tone = document.getElementById("tone")!, views = document.getElementById("views")!, strip = document.getElementById("strip")!, controls = document.getElementById("controls")!;

/** What a reader has set: it stays when the language changes. */
type Kept = { sliders: string[]; toggles: boolean[]; t: number; seen: Window; along: number };
type Shown = { point: (e: PointerEvent) => void; tune: (e: PointerEvent) => void; part: (k: number) => void; pan: (e: PointerEvent) => void; draw: () => void };

function show(lang: Lang, kept?: Kept): Shown {
  const doc = parse(source, lang), l = layout(doc, true).layout!, end = endOf(doc), L = wordsOf(doc), steady = isSteady(doc);
  document.documentElement.lang = doc.lang;
  document.title = doc.title || "Circuit";
  document.querySelector("h1")!.textContent = doc.title;
  const sliders = doc.show.sliders.map((s) => {
    const e = slidOf(doc, s.refs[0]!), steps: number[] = [], first = e.value ?? s.from;
    const near = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(Math.abs(a), Math.abs(b));
    if (e.kind === "VR" || e.kind === "PV" || e.turn === "%") for (let v = Math.ceil(s.from); v <= s.to; v++) steps.push(v);
    else if (isEven(e)) { const step = nice(s.to - s.from, 60); for (let k = Math.ceil(s.from / step - 1e-6); k * step <= s.to + step * 1e-6; k++) steps.push(Number((k * step).toPrecision(6))); }
    else for (let d = Math.floor(Math.log10(s.from)) - 1; d <= Math.log10(s.to); d++) for (const m of E12) { const v = Number(`${m}e${d}`); if (v >= s.from * 0.9999 && v <= s.to * 1.0001) steps.push(v); }
    for (const v of [s.from, s.to, first, ...doc.learn.steps.flatMap((x) => x.sets.get(s.refs[0]!) ?? [])]) if (!steps.some((w) => near(w, v))) steps.push(v);
    steps.sort((a, b) => a - b);
    const start = steps.findIndex((v) => near(v, first)), input = range(steps.length - 1);
    input.value = String(start);
    return { e, refs: s.refs, steps, scale: scaleOf(e, steps[0]!, steps.at(-1)!), start, input, out: el("output"), value: () => steps[Number(input.value)]! };
  });
  const sayOf = (e: Part, v: number) => (e.kind === "VR" || e.kind === "PV" || e.wave || e.beta ? showTurn : showOf)(e, v);
  const toggles = doc.show.toggles.map((t) => ({ ref: t.ref, input: el("input", { type: "checkbox", checked: true }) }));
  const now = range(1000), nowOut = el("output"), when = el("p", { className: "when" }), alerts = el("div", { className: "alerts", role: "status" }), note = el("div", { className: "note" }), table = el("tbody");
  // The page opens with the whole of the time. What part of it is seen is chosen right over the waves: one that has a
  // name, or closer and further around the time that is looked at.
  let t = startOf(doc), seen: Window = windowOf(doc);
  const parts = [windowOf(doc), ...doc.show.zooms.map((_, k) => windowOf(doc, k))], least = end / 200;
  const looks = parts.map((w, k) => { const b = el("button", { type: "button" }, k ? doc.show.zooms[k - 1]!.name : L("all")); b.addEventListener("click", () => part(k - 1)); return b; });
  const part = (k: number) => {
    seen = parts[k + 1]!;
    const at = doc.show.at;
    if (t < seen.a || t > seen.b) t = at && at.t >= seen.a && at.t <= seen.b ? at.t : seen.a + (seen.b - seen.a) * 0.1;
    drawNow();
  };
  const by = ([["−", "zoomOut", 2], ["＋", "zoomIn", 0.5]] as const).map(([sign, word, k]) => {
    const b = el("button", { type: "button", className: "by", title: L(word) }, sign);
    b.setAttribute("aria-label", L(word));
    b.addEventListener("click", () => {
      // the time that is looked at stays where it is on the page
      const long = Math.min(end, Math.max(least, (seen.b - seen.a) * k)), a = Math.max(0, Math.min(end - long, t - ((t - seen.a) / (seen.b - seen.a)) * long));
      seen = { a, b: a + long };
      drawNow();
    });
    return b;
  });
  // Where nothing changes with time, what one slider does is drawn instead: the first, until another is chosen here. The
  // others change the curve and leave what it goes along as it is.
  let along = 0;
  const lines = sliders.map((s, k) => { const b = el("button", { type: "button" }, s.refs.join(", ")); b.addEventListener("click", () => { along = k; drawNow(); }); return b; });
  views.setAttribute("aria-label", L(steady ? "axis" : "look"));
  views.replaceChildren(...(!steady ? [...looks, ...by] : lines.length > 1 ? [el("span", {}, L("axis")), ...lines] : []));
  const shape = el("select", {}, new Option(L("iec"), "iec"), new Option(L("ansi"), "ansi"));
  const themes = el("select", {}, ...THEMES.map((k) => new Option(L(k), k)));
  // what was chosen on any page stands for this one too
  const restyle = () => {
    const { symbols, theme } = chosen();
    shape.value = symbols === "iec" || symbols === "ansi" ? symbols : symbolsOf(doc, options);
    themes.value = THEMES.find((k) => k === theme) ?? options.theme ?? doc.style.theme ?? "auto";
    document.getElementById("look")!.textContent = pageStyles(themes.value as Theme, doc.lang, doc.langs);
  };
  restyle();
  const tongue = el("select", { className: "tongue" }, ...langs.map((k) => new Option(WORDS[k]!.self, k, false, k === lang)));
  const reset = el("button", { type: "button" }, L("reset")), grid = el("div", { className: "ctl" });
  const line = (name: string, input: HTMLInputElement, out: HTMLElement) => { input.setAttribute("aria-label", name); grid.append(el("span", {}, name), input, out); };
  if (!steady) line(L("time"), now, nowOut);
  // room for the longest of its values from the start, or the sliders would change their length as they are moved
  for (const s of sliders) s.out.style.minWidth = `${(Math.max(...s.steps.map((v) => textWidth(sayOf(s.e, v), "v"))) / 15).toFixed(1)}em`;
  for (const s of sliders) line(s.refs.join(", ") + (s.e.note ? ` ${s.e.note}` : ""), s.input, s.out);
  controls.replaceChildren(when, grid, alerts, el("div", { className: "row" }, ...(doc.elements.some((e) => !["C", "L", "LOAD", "F", "MOT", "X", "FB", "CMC", "PV", "TL", "E", "G", "H", "CF"].includes(e.kind) && e.form !== "battery") ? [el("label", {}, L("symbol") + " ", shape)] : []), el("label", {}, L("style") + " ", themes), ...toggles.map((t) => el("label", {}, t.input, " " + L("fit", t.ref))), ...(sliders.length || toggles.length ? [reset] : []), ...(langs.length > 1 ? [el("label", {}, L("language") + " ", tongue)] : [])), el("table", {}, table), note);

  const ghost = el("p", { className: "ghosted" }, L(steady ? "curve" : "ghost"));
  const helps = doc.learn.needs.length + doc.learn.asides.length + doc.learn.steps.length + doc.learn.calcs.length > 0 && doc.show.notes.length > 0;
  if (helps) note.append(el("div", { className: "learn" }, el("h2", {}, L("overview")), ...doc.show.notes.map((s) => el("p", {}, ...linked(s)))));
  // the parts to look closer at, each with what there is to see in it
  if (helps && doc.show.zooms.some((z) => z.says)) note.firstElementChild!.append(el("h2", {}, L("closer")), el("p", { className: "small" }, L("closerHow", L("all"))), el("ul", {}, ...doc.show.zooms.flatMap((z, k) => {
    // what is seen in it is told with the button that shows it
    if (!z.says) return [];
    const b = el("button", { type: "button", className: "look" }, z.name);
    b.addEventListener("click", () => { part(k); views.scrollIntoView({ behavior: "smooth", block: "nearest" }); });
    return [el("li", {}, b, z.says)];
  })));
  note.append(...[...(helps ? [] : doc.show.notes), ...(readersOf(doc).length && (!steady || sliders.length) ? [L("band")] : []), bytesNote(doc), ...(sliders.length || toggles.length ? [ghost] : []), doc.show.response ? L("small") : "", joinedOf(doc, l), assumedOf(doc)].filter(Boolean).map((s) => (typeof s === "string" ? el("p", {}, s) : s)));

  // the circuit alone, and its waves alone, to copy as an image or to save
  const back = document.getElementById("index");
  if (back) back.textContent = `← ${L("index")}`;
  const called = decodeURIComponent(location.pathname.split("/").at(-1)!).replace(/\.html?$/, "") || "circuit";
  type Alone = { svg: string; w: number; h: number };
  const drawn = async ({ svg, w, h }: Alone): Promise<Blob> => {
    const image = new Image(), canvas = el("canvas", { width: Math.round(3 * w), height: Math.round(3 * h) });
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("no image"))), "image/png"));
  };
  const take = (id: string, word: "copyPicture" | "copyWaves", name: string, alone: () => Alone | null) => {
    const save = (blob: Blob, kind: string) => { const a = el("a", { href: URL.createObjectURL(blob), download: `${name}.${kind}` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000); };
    const copyIt = el("button", { type: "button" }, L(word)), saveIt = el("button", { type: "button" }, L("savePicture"));
    copyIt.addEventListener("click", async () => {
      const own = alone();
      if (!own) return;
      const image = drawn(own);
      // where a page may not put an image there, it is saved
      try { await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]); copyIt.textContent = L("copied"); setTimeout(() => { copyIt.textContent = L(word); }, 2000); } catch { save(await image, "png"); }
    });
    saveIt.addEventListener("click", () => { const own = alone(); if (own) save(new Blob([own.svg], { type: "image/svg+xml" }), "svg"); });
    document.getElementById(id)!.replaceChildren(copyIt, saveIt);
  };
  take("take", "copyPicture", called, () => clean(doc, { ...options, symbols: shape.value as Symbols, theme: themes.value as Theme }, values(), gone()));
  // never narrower than its words need, as it is on a telephone
  if (!steady || sliders.length) take("takeWave", "copyWaves", `${called}-graph`, () => { const W = Math.max(640, wave.clientWidth), drawnNow = [toneIn(W, true), pairIn(W, true)].reduce((all, below) => (all && below ? { inner: `${all.inner}\n<g transform="translate(0 ${all.height + 10})">${below.inner}</g>`, height: all.height + 10 + below.height } : all), wavesIn(W, true)); return drawnNow && cleanWaves(doc, drawnNow, W, themes.value as Theme); });

  // how the circuit is written, in the language it is read in; it stays open when that changes
  const box = document.getElementById("written");
  if (box) {
    const { circuit, rest, learn } = writtenIn(source, lang), copy = el("button", { type: "button" }, L("copy")), both = el("div", {}, el("p", {}, L("circuitText")), el("pre", {}, circuit), ...(rest ? [el("p", {}, L("restText")), el("pre", {}, rest)] : []), ...(learn ? [el("p", {}, L("learnText")), el("pre", {}, learn)] : []));
    copy.addEventListener("click", () => {
      const all = `${[circuit, rest, learn].filter(Boolean).join("\n\n")}\n`;
      // where a page may not do that itself, the text is at least chosen for the reader to copy
      (navigator.clipboard ? navigator.clipboard.writeText(all) : Promise.reject()).then(() => { copy.textContent = L("copied"); setTimeout(() => { copy.textContent = L("copy"); }, 2000); }, () => getSelection()!.selectAllChildren(both));
    });
    box.replaceChildren(el("summary", {}, L("written")), both, copy);
  }

  // what helps to understand it: why it is made this way and what to take care of, what to know first, what happens in turn, sums that go with the sliders, and what else is good to know
  const { needs, asides, steps: told, calcs } = doc.learn, sums = calcs.map(() => el("div", { className: "sum" }));
  const press = (step: (typeof told)[number]) => {
    for (const s of sliders) { const v = step.sets.get(s.refs[0]!); s.input.value = String(v === undefined ? s.start : s.steps.reduce((best, w, k) => (Math.abs(w - v) < Math.abs(s.steps[best]! - v) ? k : best), 0)); }
    for (const g of toggles) g.input.checked = !step.out.includes(g.ref);
    if (step.t !== null) { t = step.t; if (t < seen.a || t > seen.b || seen.b - seen.a >= end * (1 - 1e-9)) seen = parts.filter((w) => t >= w.a && t <= w.b).reduce((a, b) => (b.b - b.a < a.b - a.a ? b : a)); }
    change();
    sch.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const goes = (step: (typeof told)[number]): string => [...(step.t === null ? [] : [showValue(step.t, "s")]), ...sliders.filter((s) => step.sets.has(s.refs[0]!)).map((s) => `${s.refs.join(", ")} = ${sayOf(s.e, step.sets.get(s.refs[0]!)!)}`), ...step.out.map((ref) => `${ref} ✕`)].join(", ");
  const boxes = (kind: (typeof asides)[number]["kind"]) => { const own = asides.filter((a) => a.kind === kind); return own.length ? [el("h2", {}, L(kind)), ...own.map((a) => el("aside", { className: kind }, el("h3", {}, a.title), el("p", {}, ...linked(a.text))))] : []; };
  document.getElementById("learn")!.replaceChildren(
    ...boxes("why"), ...boxes("care"),
    ...(needs.length ? [el("h2", {}, L("before")), ...needs.flatMap((n) => { const it = "title" in n ? n : known[lang]?.[n.key]; return it ? [el("details", {}, el("summary", {}, it.title), el("p", {}, it.text), ...("sum" in it && it.sum ? [el("p", { className: "sum" }, it.sum)] : []))] : []; })] : []),
    ...(told.length ? [el("h2", {}, L("happens")), el("p", { className: "small" }, L(told.some((s) => goes(s)) ? "happensHow" : "asFirst")), el("ol", {}, ...told.map((s, k) => { const how = goes(s), b = el("button", { type: "button" }, how); b.addEventListener("click", () => press(s)); return el("li", {}, ...(how ? [b] : []), putIn(s.text, facts[k] ?? {})); }))] : []),
    ...(calcs.length ? [el("h2", {}, L("working")), ...(sliders.length ? [el("p", { className: "small" }, L("workingHow"))] : []), el("ol", {}, ...calcs.map((c, k) => el("li", {}, c.text, sums[k]!)))] : []),
    ...boxes("more"));
  const values = () => new Map(sliders.flatMap((s) => s.refs.map((ref) => [ref, s.value()] as const))), gone = () => new Set(toggles.filter((t) => !t.input.checked).map((t) => t.ref));
  let run: Run, first: Run;
  const curves = new Map<string, Run>(), started = new Map(sliders.flatMap((s) => s.refs.map((ref) => [ref, s.steps[s.start]!] as const)));
  const curve = (with_: Map<string, number>, out: Set<string>): Run => {
    const { refs, steps } = sliders[along]!, key = JSON.stringify([along, [...with_].filter(([r]) => !refs.includes(r)), [...out]]);
    if (!curves.has(key)) { if (curves.size > 20) curves.clear(); curves.set(key, sweep(doc, refs, steps[0]!, steps.at(-1)!, with_, out)); }
    return curves.get(key)!;
  };
  /** The waves, or what a slider does; `alone`: without what there is at the time that is looked at. Null where somewhere along it there is no answer. */
  function wavesIn(W: number, alone = false): { inner: string; height: number } | null {
    if (!steady) return wavesOf(doc, l, run, first, alone ? null : t, seen, W, !alone && seen.b - seen.a >= end * (1 - 1e-9));
    const s = sliders[along];
    if (!s) return null;
    try { return wavesOf(doc, l, curve(values(), gone()), curve(started, new Set()), alone ? null : s.scale.of(s.value()), { a: 0, b: s.scale.long }, W, false, axisOf(doc, along, W)); } catch { return null; }
  }
  /** How what is small comes through at each frequency, where that is asked for. */
  const toneIn = (W: number, alone = false) => (run.response ? toneOf(doc, run.response, first.response ?? run.response, alone ? null : tunedOf(doc, values()), W) : null);

  /** One voltage or current over another, where that is asked for. */
  const pairIn = (W: number, alone = false) => (doc.show.xy ? pairOf(doc, run, first, alone ? null : t, W) : null);

  function drawNow(): void {
    if (steady) t = 0.5;
    const v = seen, whole = v.b - v.a >= end * (1 - 1e-9), W = Math.max(300, wave.clientWidth);
    if (!steady) t = Math.max(v.a, Math.min(t, end * (1 - 1e-9), v.b - (v.b - v.a) * 1e-6));
    now.value = String(Math.round((1000 * (t - v.a)) / (v.b - v.a)));
    looks.forEach((b, k) => b.setAttribute("aria-pressed", String(k ? Math.abs(parts[k]!.a - v.a) + Math.abs(parts[k]!.b - v.b) < end * 1e-9 : whole)));
    by[0]!.disabled = whole;
    by[1]!.disabled = v.b - v.a <= least * 1.001;
    nowOut.value = timeText(doc, t);
    when.textContent = L("when", timeText(doc, t));
    sch.innerHTML = frame(doc, l, l.bounds, "", picture(doc, l, { ...options, symbols: shape.value as Symbols }, momentOf(doc, l, run, t, values(), gone())));
    // never larger than it was made, and never so small that its words cannot be read
    Object.assign(sch.querySelector("svg")!.style, { maxWidth: `${l.bounds.w}px`, minWidth: `${Math.min(0.69 * l.bounds.w, 560)}px` });
    if (steady) { lines.forEach((b, k) => b.setAttribute("aria-pressed", String(k === along))); }
    const waves = wavesIn(W);
    strip.innerHTML = whole || steady ? "" : `<svg width="${W}" height="${STRIP}" viewBox="0 0 ${W} ${STRIP}" role="img" aria-label="${L("all")}">${stripOf(doc, run, t, v, W)}</svg>`;
    wave.innerHTML = waves ? `<svg width="${W}" height="${waves.height}" viewBox="0 0 ${W} ${waves.height}" role="img">${waves.inner}</svg>` : "";
    tone.innerHTML = [["tone", toneIn(W)] as const, ["xy", pairIn(W)] as const].map(([cls, own]) => (own ? `<svg class="${cls}" width="${W}" height="${own.height}" viewBox="0 0 ${W} ${own.height}" role="img">${own.inner}</svg>` : "")).join("");
  }
  function change(): void {
    for (const s of sliders) s.out.value = sayOf(s.e, s.value());
    const same = sliders.every((s) => Number(s.input.value) === s.start) && !gone().size;
    try { run = same && first ? first : simulate(doc, values(), gone()); } catch (e) { wave.textContent = L("failed") + (e as Error).message; table.replaceChildren(); return; }
    first ??= run;
    ghost.classList.toggle("none", run === first); // not told on paper where there is no such line
    table.replaceChildren(...resultsOf(doc, run).map((r) => el("tr", {}, ...r.map((s) => el("td", {}, s.replace(/(\d) (?=[pnµmkMG]?[VAWsΩ](?![a-z]))/g, "$1\u00a0"))))));
    // told only when it changes, for it is read aloud
    const told = alertsOf(doc, run);
    if (told.join() !== [...alerts.children].map((p) => p.textContent).join()) alerts.replaceChildren(...told.map((s) => el("p", {}, s)));
    const now = { doc, values: values(), seen: seenIn(doc, run, startOf(doc)) };
    calcs.forEach((c, k) => { try { sums[k]!.replaceChildren(...sumParts(c, now).flatMap((s) => [el("span", {}, s), " "])); } catch { sums[k]!.textContent = ""; } });
    drawNow();
  }
  if (kept) {
    sliders.forEach((s, k) => { s.input.value = kept.sliders[k]!; });
    toggles.forEach((t, k) => { t.input.checked = kept.toggles[k]!; });
    t = kept.t; seen = kept.seen; along = kept.along;
    first = simulate(doc);
  }
  now.addEventListener("input", () => { t = seen.a + ((seen.b - seen.a) * Number(now.value)) / 1000; drawNow(); });
  shape.addEventListener("input", () => { choose({ symbols: shape.value }); drawNow(); });
  themes.addEventListener("input", () => { choose({ theme: themes.value }); restyle(); });
  for (const s of [...sliders, ...toggles]) s.input.addEventListener("input", change);
  reset.addEventListener("click", () => { for (const s of sliders) s.input.value = String(s.start); for (const t of toggles) t.input.checked = true; change(); });
  const state = (): Kept => ({ sliders: sliders.map((s) => s.input.value), toggles: toggles.map((t) => t.input.checked), t, seen, along });
  tongue.addEventListener("input", () => {
    choose({ lang: tongue.value });
    // a language in the address would come back with the page
    const to = new URL(location.href);
    if (to.searchParams.has("lang")) { to.searchParams.delete("lang"); try { history.replaceState(null, "", to); } catch { /* a page opened as a file */ } }
    shown = show(tongue.value as Lang, state()); controls.querySelector<HTMLElement>(".tongue")!.focus();
  });
  change();
  const at = (e: PointerEvent, box: HTMLElement, w: Window) => timeAt(e.clientX - box.getBoundingClientRect().left, box.clientWidth, w);
  return {
    point: (e) => {
      if (!steady) { t = at(e, wave, seen); drawNow(); return; }
      const s = sliders[along];
      if (!s || (e.type === "pointermove" && !e.buttons)) return; // a value changes where it is pressed or dragged, not under a passing pointer
      const want = at(e, wave, { a: 0, b: s.scale.long });
      s.input.value = String(s.steps.reduce((best, v, k) => (Math.abs(s.scale.of(v) - want) < Math.abs(s.scale.of(s.steps[best]!) - want) ? k : best), 0));
      change();
    }, part, draw: drawNow,
    // the frequency goes where it is pressed or dragged, if there is a slider for it
    tune: (e) => {
      const s = sliders.find((s) => s.e.turn === "Hz" && s.refs.includes(doc.show.response?.of ?? ""));
      if (!s || !run.response || (e.target as Element).closest(".xy") || (e.type === "pointermove" && !e.buttons)) return;
      const want = Math.log(tuneAt(e.clientX - tone.getBoundingClientRect().left, tone.clientWidth, run.response));
      s.input.value = String(s.steps.reduce((best, v, k) => (Math.abs(Math.log(v) - want) < Math.abs(Math.log(s.steps[best]!) - want) ? k : best), 0));
      change();
    },
    pan: (e) => { const long = seen.b - seen.a, a = Math.max(0, Math.min(end - long, at(e, strip, windowOf(doc)) - long / 2)); t += a - seen.a; seen = { a, b: a + long }; drawNow(); },
  };
}

const written = parse(source), langs = LANGS.filter((k) => written.langs.includes(k) || k === options.lang);
// the language in the address, the one chosen on any page, the one asked for when the page was made, or else what suits the reader
const asked = langOf(new URLSearchParams(location.search).get("lang") ?? "");
const wanted = [asked, chosen().lang].map((t) => langs.find((k) => k === t)).find(Boolean) ?? options.lang ?? langFor(navigator.languages, langs, written.lang);
let shown = show(wanted);
tone.addEventListener("pointerdown", (e) => shown.tune(e));
tone.addEventListener("pointermove", (e) => shown.tune(e));
wave.addEventListener("pointermove", (e) => shown.point(e));
wave.addEventListener("pointerdown", (e) => { const tab = (e.target as Element).closest<SVGElement>(".name"); if (tab) shown.part(Number(tab.dataset.part)); else shown.point(e); });
// the whole in little: the part that is seen goes where it is pressed or dragged
strip.addEventListener("pointerdown", (e) => { strip.setPointerCapture(e.pointerId); shown.pan(e); });
strip.addEventListener("pointermove", (e) => { if (e.buttons) shown.pan(e); });
// come back to, a page may have been left before something else was chosen on another
let left = "";
addEventListener("pagehide", () => { left = JSON.stringify(chosen()); });
addEventListener("pageshow", (e) => { if (e.persisted && JSON.stringify(chosen()) !== left) location.reload(); });
let width = wave.clientWidth;
new ResizeObserver(() => { if (wave.clientWidth !== width) { width = wave.clientWidth; shown.draw(); } }).observe(wave);
