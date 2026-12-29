// The moving page: the circuit at one time, and the waves over all of it. Runs in the browser.
import { layout, type Placed } from "./layout.ts";
import { holds, measure, reads, valueAt } from "./measure.ts";
import { GND, parse, type Measure } from "./parse.ts";
import { esc, render, text, type RenderOptions } from "./render.ts";
import { endOf, isOn, MODEL, pinId, simulate, vddOf, type Run } from "./sim.ts";
import { showOf, showValue } from "./value.ts";

const { source, options } = JSON.parse(document.getElementById("data")!.textContent!) as { source: string; options: RenderOptions };
const doc = parse(source), l = layout(doc, true).layout!, ja = doc.style.lang === "ja", end = endOf(doc);
const L = ja ? {
  time: "時刻", all: "全体", look: "見る所", symbol: "抵抗の記号", zigzag: "ギザギザ", box: "長方形", reset: "値を戻す", on: "オン", off: "オフ", partly: "半分オン", over: "耐圧超え", fit: (n: string) => `${n} を付ける`, pull: "オン → 引く", free: "オフ → 離す", closed: "閉", open: "開",
  volts: (n: string) => `${n} の電圧`, amps: (n: string) => `${n} の電流`, read: (n: string) => `${n} の読み`, contact: (n: string) => `${n} の接点`, inside: (p: string, n: string) => `${p} の${/^[ -~]/.test(n) ? " " : ""}${n}`, signal: "中の信号", none: "ほぼ 0", never: "この間には起こらない",
  rise: (n: string) => `${n} の立ち上がり（30→70 %）`, low: (n: string) => `${n} のいちばん低い電圧`, high: (n: string) => `${n} のいちばん高い電圧`, falls: (n: string) => `${n} が Low と読まれた回数`, settle: (a: string, b: string) => `${a} を離してから、${b} の読みが落ち着くまで`, current: (n: string) => `${n} の電流の最大`, times: "回",
  ok: { max: (v: string) => `○ ${v} 以内`, min: (v: string) => `○ ${v} 以上`, is: (v: string) => `○ ${v}` }, bad: { max: (v: string) => `× ${v} を超える`, min: (v: string) => `× ${v} に届かない`, is: (v: string) => `× ${v}ではない` },
  ghost: "細い破線は、はじめの値での波形です。", band: "灰色の帯（電源の 30〜70 %）は、High とも Low とも決まらない範囲です。入力の読みは、この中では前のまま変わりません。", assume: "仮定: ", ohms: (n: string, v: string) => `${n} の出力は ${v}`, sw: "閉じたスイッチは 1 Ω", input: "入力に流れる電流は 0", led: "LED は 10 mA で決まった電圧になる", q: `トランジスターは hFE の倍率で電流を流し、${MODEL.breaks} V を超えると耐えられない`, bounce: "接点のはね返り方は 1 つの例", join: "。", stop: "。", failed: "計算できません: ",
} : {
  time: "Time", all: "All", look: "View", symbol: "Resistors", zigzag: "Zigzag", box: "Box", reset: "Reset values", on: "on", off: "off", partly: "partly on", over: "gives way", fit: (n: string) => `${n} fitted`, pull: "on: pulls", free: "off: lets go", closed: "closed", open: "open",
  volts: (n: string) => `${n}, voltage`, amps: (n: string) => `${n}, current`, read: (n: string) => `${n} reads`, contact: (n: string) => `${n}, contact`, inside: (p: string, n: string) => `${p}, ${n}`, signal: "signal inside", none: "about 0", never: "not in this time",
  rise: (n: string) => `${n}, rise time (30→70 %)`, low: (n: string) => `${n}, lowest voltage`, high: (n: string) => `${n}, highest voltage`, falls: (n: string) => `Times ${n} was read going Low`, settle: (a: string, b: string) => `From letting go of ${a} until ${b} reads steady`, current: (n: string) => `${n}, highest current`, times: "",
  ok: { max: (v: string) => `○ within ${v}`, min: (v: string) => `○ at least ${v}`, is: (v: string) => `○ ${v}` }, bad: { max: (v: string) => `× over ${v}`, min: (v: string) => `× under ${v}`, is: (v: string) => `× not ${v}` },
  ghost: "The thin dashed line is the wave at the first values.", band: "In the grey band (30 to 70 % of the supply) a level is neither High nor Low; an input keeps its reading there.", assume: "Assumed: ", ohms: (n: string, v: string) => `${n} drives with ${v}`, sw: "a closed switch is 1 Ω", input: "inputs draw no current", led: "an LED has its set voltage at 10 mA", q: `the transistor carries hFE times its base current and gives way over ${MODEL.breaks} V`, bounce: "the bouncing is one example", join: "; ", stop: ".", failed: "Cannot be worked out: ",
};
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
const now = range(1000), nowOut = el("output"), note = el("div", { className: "note" }), table = el("tbody");
const zoom = el("select", {}, new Option(L.all, "-1"), ...doc.show.zooms.map((z, k) => new Option(z.name, String(k))));
const shape = el("select", {}, new Option(L.zigzag, "zigzag"), new Option(L.box, "box"));
shape.value = options.resistor ?? doc.style.resistor ?? "zigzag";
const reset = el("button", { type: "button" }, L.reset), grid = el("div", { className: "ctl" });
const line = (name: string, input: HTMLInputElement, out: HTMLElement) => { input.setAttribute("aria-label", name); grid.append(el("span", {}, name), input, out); };
line(L.time, now, nowOut);
for (const s of sliders) line(s.refs.join(", ") + (s.e.note ? ` ${s.e.note}` : ""), s.input, s.out);
document.getElementById("controls")!.append(grid, el("div", { className: "row" }, ...(doc.show.zooms.length ? [el("label", {}, L.look + " ", zoom)] : []), ...(doc.elements.some((e) => e.kind === "R") ? [el("label", {}, L.symbol + " ", shape)] : []), ...toggles.map((t) => el("label", {}, t.input, " " + L.fit(t.ref))), ...(sliders.length || toggles.length ? [reset] : [])), el("table", {}, table), note);

const said: string[] = [...doc.show.notes, ...(doc.pins.some((p) => p.kind === "input") ? [L.band] : []), ...(sliders.length || toggles.length ? [L.ghost] : [])];
const taken = [...doc.pins.filter((p) => p.kind !== "input").map((p) => L.ohms(pinId(p), showValue(p.ohms ?? MODEL.pinOhms, "Ω") + (p.kind === "output" ? `, High ${showValue(p.volts ?? vddOf(doc), "V")}` : ""))), ...(doc.elements.some((e) => e.kind === "SW") ? [L.sw] : []), ...(doc.pins.some((p) => p.kind === "input") ? [L.input] : []), ...(doc.elements.some((e) => e.kind === "LED") ? [L.led] : []), ...(doc.elements.some((e) => e.kind === "Q") ? [L.q] : []), ...(doc.drives.some((d) => d.bounce) ? [L.bounce] : [])];
if (taken.length) said.push(L.assume + taken.join(L.join) + L.stop);
note.append(...said.map((s) => el("p", {}, s)));

// ---- the circuit
const sch = document.getElementById("sch")!, svg = () => sch.querySelector("svg")!;
const part = (id: string) => [...svg().querySelectorAll("g[id]")].find((g) => g.id === id);
function drawCircuit(): void {
  sch.innerHTML = render(doc, l, { ...options, resistor: shape.value as "box" });
  // never larger than it was made, and never so small that its words cannot be read
  Object.assign(svg().style, { maxWidth: `${l.bounds.w}px`, minWidth: `${Math.min(l.bounds.w, 560)}px` });
  svg().querySelector('g[id^="net-"]')?.insertAdjacentHTML("beforebegin", '<g class="flows"></g>');
  svg().insertAdjacentHTML("beforeend", '<g class="live"></g>');
}
const head = (x: number, y: number, dx: number, dy: number) => { const p = (a: number, b: number) => `${x + dx * a - dy * b} ${y + dy * a + dx * b}`; return `<path class="head" d="M${p(-4, -7)}L${p(-4, 7)}L${p(7, 0)}Z"/>`; };
const flow = (d: string) => `<path class="flow" d="${d}"/>`;

function showMoment(run: Run, t: number, unit: { by: number; name: string }): void {
  const amps = (id: string) => valueAt(run, run.i.get(id)!, t), flows = (i: number, id: string) => Math.abs(i) > quiet(id);
  const paths: string[] = [], live: string[] = [], along = new Map<string, [number, number][]>(), faint = new Map<string, number>();
  const into = (net: string, x: number, i: number, id: string) => {
    if (!l.rails.has(net)) return;
    along.set(net, [...(along.get(net) ?? []), [x, i]]);
    faint.set(net, Math.min(faint.get(net) ?? Infinity, quiet(id)));
  };
  for (const p of l.elements) {
    if (p.el.kind === "Q") {
      const c = amps(p.el.ref), b = amps(p.el.ref + "/B"), at = (net: string) => valueAt(run, run.v.get(net)!, t), on = flows(c, p.el.ref);
      into(p.el.nets[0], p.x, -c, p.el.ref); into(p.el.nets[1], p.x - 30, -b, p.el.ref + "/B");
      if (flows(b, p.el.ref + "/B")) paths.push(flow(`M${p.x - 30} ${p.y}H${p.x - 12}`));
      if (on) paths.push(flow(`M${p.x} ${p.span[0]}V${p.y - 18}L${p.x - 12} ${p.y - 7}V${p.y + 7}L${p.x} ${p.y + 18}V${p.span[1]}`), head(p.x, p.arrow, 0, Math.sign(c)));
      live.push(text({ ...p.state!, text: !on ? L.off : !flows(b, p.el.ref + "/B") ? L.over : at(p.el.nets[0]) < 0.5 ? L.on : L.partly }));
      part(p.el.ref)?.querySelectorAll(".npn").forEach((e) => e.classList.toggle("off", !on));
      continue;
    }
    const i = amps(p.el.ref), down = p.flip ? -i : i; // from its upper or left end to the other
    into(p.el.nets[0], p.x + (p.vertical ? 0 : p.flip ? 30 : -30), -i, p.el.ref); into(p.el.nets[1], p.x + (p.vertical ? 0 : p.flip ? -30 : 30), i, p.el.ref);
    if (flows(i, p.el.ref)) {
      if (!p.vertical) paths.push(flow(`M${p.x - 30} ${p.y}H${p.x + 30}`), head(p.x + (down > 0 ? 40 : -40), p.y, Math.sign(down), 0));
      else paths.push(flow(`M${p.x} ${p.span[0]}V${p.span[1]}`), head(p.x, p.arrow, 0, Math.sign(down)));
    }
    if (p.amp && !gone().has(p.el.ref)) live.push(text({ ...p.amp, text: flows(i, p.el.ref) ? `${(Math.abs(i) * unit.by).toFixed(Math.abs(i) * unit.by < 10 ? 2 : 1)} ${unit.name}` : `${L.none} ${unit.name}` }));
    if (p.state) {
      const on = isOn(run.drives.get(p.el.ref), t);
      live.push(text({ ...p.state, text: on ? L.closed : L.open }));
      part(p.el.ref)?.querySelector(".plunger")?.setAttribute("transform", on ? "translate(10)" : "");
    }
  }
  for (const [b, at] of l.boxes.flatMap((box) => box.pins.map((p) => [{ ...box, ...p }, p.y] as const))) {
    const x = (k: number) => b.edge + b.dir * k, id = pinId(b.pin);
    if (b.pin.kind === "input") { live.push(text({ ...b.states[0]!, text: reads(run, b.pin.net).findLast((e) => e[0] <= t)![1] ? "High" : "Low" })); continue; }
    const i = amps(id), on = isOn(run.drives.get(id), t), g = part(id);
    into(b.pin.net, b.edge, i, id);
    g?.querySelector(".gate")?.classList.toggle("on", on);
    g?.querySelectorAll(".fet").forEach((e) => e.classList.toggle("off", !on));
    live.push(text({ ...b.states[0]!, text: on ? "High" : "Low" }), ...(b.states[1] ? [text({ ...b.states[1], text: on ? L.on : L.off })] : []));
    if (!flows(i, id)) continue;
    if (b.pin.kind === "output") paths.push(flow(`M${x(0)} ${at}H${x(58)}`), head(x(30), at, -b.dir * Math.sign(i), 0));
    else paths.push(flow(`M${x(0)} ${at}H${x(50)}V${at + 26}H${x(69)}V${at + 58}H${x(50)}V${at + 90}`), head(x(50), at + 76, 0, -Math.sign(i)));
  }
  for (const [net, all] of along) {
    const port = l.ports.find((p) => p.net === net);
    if (port && run.drives.has(net)) all.push([port.x, -all.reduce((s, p) => s + p[1], 0)]);
    all.sort((a, b) => a[0] - b[0]);
    let sum = 0;
    all.forEach(([x, i], k) => { sum += i; const to = all[k + 1]?.[0]; if (to !== undefined && to > x && Math.abs(sum) > faint.get(net)!) paths.push(flow(`M${x} ${l.rails.get(net)}H${to}`)); });
  }
  svg().querySelector(".flows")!.innerHTML = paths.join("");
  svg().querySelector(".live")!.innerHTML = live.join("");
}

// ---- the waves
const wave = document.getElementById("wave")!, X0 = 54;
const window_ = () => { const z = doc.show.zooms[Number(zoom.value)]; return z ? { a: z.from, b: Math.min(z.to, end) } : { a: 0, b: end }; };
const timeUnit = end < 2e-6 ? { by: 1e9, name: "ns" } : end < 2e-3 ? { by: 1e6, name: "µs" } : end < 2 ? { by: 1e3, name: "ms" } : { by: 1, name: "s" };
const tidy = (v: number) => String(Number(v.toPrecision(6)));
const nice = (span: number, most: number) => { const raw = span / most, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw * 0.9999)!; };
const names = doc.show.waves.length ? doc.show.waves.map((w) => w.name) : [...new Set(doc.elements.flatMap((e) => e.nets).filter((n) => n !== GND && !doc.power.has(n) && !n.startsWith("_")))];

function drawWaves(run: Run, first: Run, same: boolean, t: number): void {
  const W = Math.max(300, wave.clientWidth), X1 = W - 12, { a, b } = window_(), X = (s: number) => X0 + ((X1 - X0) * (s - a)) / (b - a), out: string[] = [], dots: string[] = [];
  const nowX = X(t), tall = names.length < 2 ? 160 : names.length < 3 ? 120 : 90;
  let y = 6;
  const tick = (x: number, ty: number, s: string, anchor = "end") => `<text class="tick" x="${x}" y="${ty}" text-anchor="${anchor}">${esc(s)}</text>`;
  const title = (s: string, colour: string) => { y += 12; out.push(`<text class="lane" style="fill:var(--${colour})" x="${X0}" y="${y}">${esc(s)}</text>`); y += 12; };
  const digital = (name: string, ev: [number, boolean][], hi: string, lo: string, words?: [string, string]) => {
    title(name, "gate");
    const h = y + 2, w = y + 30, seen: [number, boolean][] = [[a, isOn(ev, a)], ...ev.filter((e) => e[0] > a && e[0] < b)];
    out.push(tick(X0 - 6, h + 4, hi), tick(X0 - 6, w + 4, lo), `<path class="dig" d="M${X0} ${seen[0]![1] ? h : w}${seen.slice(1).map((e) => `H${X(e[0]).toFixed(2)}V${e[1] ? h : w}`).join("")}H${X1}"/>`);
    if (words) seen.forEach((e, k) => { const p = X(e[0]), q = X(seen[k + 1]?.[0] ?? b), s = words[e[1] ? 0 : 1]; if (q - p > s.length * (ja ? 12 : 7) + 8) out.push(tick((p + q) / 2, (h + w) / 2 + 4, s, "middle")); });
    dots.push(`<circle class="nowdot" cx="${nowX}" cy="${isOn(ev, t) ? h : w}" r="4.5"/>`);
    y = w + 14;
  };
  for (const d of doc.drives) {
    const pin = doc.pins.find((p) => pinId(p) === d.target), ev = run.drives.get(d.target)!;
    if (pin) digital(L.inside(pin.part, pin.note || (pin.kind === "output" ? pin.name : L.signal)), ev, "High", "Low", pin.kind === "open-drain" ? [L.pull, L.free] : undefined);
    else if (doc.ports.has(d.target)) digital(d.target, ev, "High", "Low");
    else digital(L.contact(d.target), ev, L.closed, L.open);
  }
  for (const name of names) {
    const volts = run.v.has(name), ys = (r: Run) => (volts ? r.v : r.i).get(name)!, wanted = [...ys(run), ...(same ? [] : ys(first))];
    let lo = Math.min(0, ...minmax(wanted)), hi = Math.max(volts ? run.vdd : 1e-9, ...minmax(wanted));
    if (lo > -0.02 * (volts ? run.vdd : hi)) lo = 0;
    if (volts && hi < 1.02 * run.vdd) hi = run.vdd;
    title(volts ? L.volts(name) : L.amps(name), "wire");
    const top = y + 6, low = top + tall - 20, Y = (v: number) => low - ((low - top) * (v - lo)) / (hi - lo), at = valueAt(run, ys(run), t);
    const mark = (v: number, s: string) => out.push(`<path class="grid" d="M${X0} ${Y(v)}H${X1}"/>`, tick(X0 - 6, Y(v) + 4, s));
    if (volts && doc.pins.some((p) => p.kind === "input" && p.net === name)) {
      out.push(`<rect class="band" x="${X0}" y="${Y(MODEL.high * run.vdd)}" width="${X1 - X0}" height="${Y(MODEL.low * run.vdd) - Y(MODEL.high * run.vdd)}"/>`);
      if (hi - lo < 1.5 * run.vdd) { mark(MODEL.low * run.vdd, "30 %"); mark(MODEL.high * run.vdd, "70 %"); }
    }
    mark(0, volts ? "0 V" : "0"); mark(hi, volts ? showValue(Number(hi.toPrecision(3)), "V") : showValue(Number(hi.toPrecision(2)), "A"));
    if (lo < 0) mark(lo, showValue(Number(lo.toPrecision(3)), volts ? "V" : "A"));
    const trace = (r: Run) => { const v = ys(r), p = [`${X0} ${Y(valueAt(r, v, a)).toFixed(2)}`]; r.t.forEach((s, k) => { if (s > a && s < b) p.push(`${X(s).toFixed(2)} ${Y(v[k]!).toFixed(2)}`); }); p.push(`${X1} ${Y(valueAt(r, v, b)).toFixed(2)}`); return "M" + p.join("L"); };
    if (!same) out.push(`<path class="ghost" d="${trace(first)}"/>`);
    out.push(`<path class="trace" d="${trace(run)}"/>`);
    const right = nowX > X1 - 80, said = volts ? `${at.toFixed(2)} V` : showValue(Number(at.toPrecision(3)), "A");
    dots.push(`<circle class="nowdot" cx="${nowX}" cy="${Y(at)}" r="4.5"/>`, `<text class="amp" x="${nowX + (right ? -9 : 9)}" y="${Y(at) < (top + low) / 2 ? Y(at) + 20 : Y(at) - 10}" text-anchor="${right ? "end" : "start"}">${said}</text>`);
    y = low + 14;
  }
  for (const p of doc.pins) if (p.kind === "input") digital(L.read(pinId(p)), reads(run, p.net), "High", "Low");
  const step = nice((b - a) * timeUnit.by, Math.floor((X1 - X0) / 80)) / timeUnit.by, ticks: string[] = [];
  for (let k = Math.ceil(a / step - 1e-6); k * step <= b * 1.000001; k++) { const x = X(k * step), last = (k + 1) * step > b * 1.000001; ticks.push(`<path class="grid" d="M${x} 22V${y - 6}"/>`, tick(last ? Math.min(x + 14, W) : x, y + 10, tidy(k * step * timeUnit.by) + (last ? " " + timeUnit.name : ""), last && x > X1 - 30 ? "end" : "middle")); }
  wave.innerHTML = `<svg width="${W}" height="${y + 16}" viewBox="0 0 ${W} ${y + 16}" role="img" aria-label="${esc(names.join(", "))}">${ticks.join("")}${out.join("")}<path class="now" d="M${nowX} 22V${y - 6}"/>${dots.join("")}</svg>`;
}
function minmax(v: number[]): [number, number] { let a = Infinity, b = -Infinity; for (const x of v) { if (x < a) a = x; if (x > b) b = x; } return [a, b]; }

// ---- all of it
const valuesNow = () => new Map(sliders.flatMap((s) => s.refs.map((ref) => [ref, s.value()] as const)));
const gone = () => new Set(toggles.filter((t) => !t.input.checked).map((t) => t.ref));
// a current is drawn from 2 % of the most there is: of its own, or of the others where it comes in spikes
let run: Run, first: Run, most = 0;
const peaks = new Map<string, number>(), quiet = (id: string) => Math.max((peaks.get(id) ?? most) * 0.02, most * 1e-4, 1e-9);
let unit = { by: 1e3, name: "mA" };
const moment = () => { const { a, b } = window_(); return Math.min(end * (1 - 1e-9), a + ((b - a) * Number(now.value)) / 1000); };
const quantity = (m: Measure, v: number) => m.what === "falls" ? `${v}${ja ? " " : ""}${L.times}` : showValue(Number(v.toPrecision(3)), { rise: "s", settle: "s", low: "V", high: "V", current: "A" }[m.what]);

function drawNow(): void {
  const t = moment();
  nowOut.value = `${(t * timeUnit.by).toFixed(2)} ${timeUnit.name}`;
  showMoment(run, t, unit);
  drawWaves(run, first, sliders.every((s) => Number(s.input.value) === s.start) && !gone().size, t);
}
function change(): void {
  for (const s of sliders) {
    s.out.value = showOf(s.e.kind, s.value(), s.e.ohms);
    for (const ref of s.refs) { const v = part(ref)?.querySelector(".v"); if (v) v.textContent = showOf(s.e.kind, s.value(), doc.elements.find((e) => e.ref === ref)!.ohms); }
  }
  const without = gone();
  for (const t of toggles) for (const e of [part(t.ref), ...svg().querySelectorAll("[data-for]")]) if (e && (e.id === t.ref || (e as SVGElement).dataset.for === t.ref)) (e as SVGElement).style.opacity = without.has(t.ref) ? ".22" : "";
  try { run = simulate(doc, valuesNow(), without); } catch (e) { wave.textContent = L.failed + (e as Error).message; table.replaceChildren(); svg().querySelector(".flows")!.innerHTML = svg().querySelector(".live")!.innerHTML = ""; return; }
  first ??= run;
  most = 0;
  for (const e of doc.elements) if (e.kind !== "C" && e.kind !== "SW") for (const id of e.kind === "Q" ? [e.ref, `${e.ref}/B`] : [e.ref]) { const m = Math.max(...minmax(run.i.get(id)!).map(Math.abs)); peaks.set(id, m); most = Math.max(most, m); }
  unit = most >= 1e-4 ? { by: 1e3, name: "mA" } : { by: 1e6, name: "µA" };
  table.replaceChildren(...doc.show.measures.map((q) => {
    const got = measure(doc, run, q), ok = holds(q, got), limit = q.limit && quantity(q, q.limit.value);
    const caption = q.caption || (q.what === "settle" ? L.settle(q.from!, q.of) : L[q.what](q.of));
    return el("tr", {}, el("td", {}, caption), el("td", {}, got === null ? L.never : quantity(q, got)), el("td", {}, ok === null ? "" : (ok ? L.ok : L.bad)[q.limit!.kind](limit!)));
  }));
  drawNow();
}
drawCircuit();
const lead = doc.drives[0]!, open = doc.pins.find((p) => pinId(p) === lead.target)?.kind === "open-drain";
now.value = String(Math.round((1000 * (open ? lead.on[0]![1] + end * 0.015 : (lead.on[0]![0] + lead.on[0]![1]) / 2)) / end));
now.addEventListener("input", drawNow);
zoom.addEventListener("input", drawNow);
for (const s of [...sliders, ...toggles]) s.input.addEventListener("input", change);
shape.addEventListener("input", () => { drawCircuit(); change(); });
reset.addEventListener("click", () => { for (const s of sliders) s.input.value = String(s.start); for (const t of toggles) t.input.checked = true; change(); });
const point = (e: PointerEvent) => { const x = e.clientX - wave.getBoundingClientRect().left, w = wave.clientWidth; now.value = String(Math.max(0, Math.min(1000, ((x - X0) / (w - 12 - X0)) * 1000))); drawNow(); };
wave.addEventListener("pointermove", point);
wave.addEventListener("pointerdown", point);
let width = wave.clientWidth;
new ResizeObserver(() => { if (wave.clientWidth !== width) { width = wave.clientWidth; drawNow(); } }).observe(wave);
change();
