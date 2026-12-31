import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { factsOf, seenIn } from "../src/facts.ts";
import { KNOWLEDGE, knownIn } from "../src/knowledge.ts";
import { askedIn, putIn, readSum, showIn, sumParts, work } from "../src/learn.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";
import { endOf, isSteady, simulate } from "../src/sim.ts";
import "../src/languages.ts";
import { writtenIn } from "../src/written.ts";

const RC = "power VDD 3.3\npart MCU 3.3V\nR1 VDD OUT 1k\nR2 OUT GND 2k\nC1 OUT GND 100n\nLED1 VDD K 2V 20mA\nR3 K GND 330\nM1 X PWM GND 1.5V 50m\nR4 VDD X 1k\npin MCU.PWM PWM output\nVR1 VDD GND W 10k 30%\nNTC1 OUT GND 10k 25C\n@drive\ntime 10m\nMCU.PWM on 1m..1.25m every 1m times 8\n@show\nslider R1 100..10k\nslider MCU.PWM 5%..95%\nslider NTC1 0C..60C\ntoggle C1\n";
const sum = (s: string, more = "", values = new Map<string, number>()) => {
  const doc = parse(RC + (more && `@learn\n${more}\n`)), read = readSum(doc, s, doc.learn.calcs), run = simulate(doc);
  if (typeof read === "string") return read;
  const known = { doc, values, seen: seenIn(doc, run, 0) };
  return [work(read.of, known), sumParts({ name: "", text: "", line: 0, ...read }, known).join(" ")] as const;
};

test("a sum is worked out and shown in letters, with its values, and with what comes out", () => {
  for (const [s, value, shown] of [
    ["R1 * C1 s", 1e-4, "R1 × C1 = 1 kΩ × 100 nF = 100 µs"],
    ["(VDD - LED1) / R3 A", 1.3 / 330, "(VDD − Vf(LED1)) ÷ R3 = (3.3 V − 2 V) ÷ 330 Ω = 3.94 mA"],
    ["VDD * R2 / (R1 + R2) V", 2.2, "VDD × R2 ÷ (R1 + R2) = 3.3 V × 2 kΩ ÷ (1 kΩ + 2 kΩ) = 2.2 V"],
    ["par(R1, R2) Ω", 2000 / 3, "(R1 ∥ R2) = (1 kΩ ∥ 2 kΩ) = 667 Ω"],
    ["1 / (2 * pi * R1 * C1) Hz", 1591.549, "1 ÷ (2 × π × R1 × C1) = 1 ÷ (2 × π × 1 kΩ × 100 nF) = 1.59 kHz"],
    ["R1 - (R2 - R3) Ω", -670, "R1 − (R2 − R3) = 1 kΩ − (2 kΩ − 330 Ω) = −670 Ω"],
    ["VDD^2 / R1 W", 0.01089, "VDD² ÷ R1 = (3.3 V)² ÷ 1 kΩ = 10.9 mW"],
    ["2^12 * 4.096V V", 16777.216, "2^12 × 4.096 V = 16.8 kV"], ["2^12", 4096, "2^12 = 4096"], ["(200mA)^2 * 2Ω W", 0.08, "(200 mA)² × 2 Ω = 80 mW"], ["0.65V + 100uV V", 0.6501, "0.65 V + 100 µV = 650 mV"], ["25° + 1 °", 26, "25° + 1 = 26°"], ["-2^2", -4, "−2² = −4"], ["2^3^2", 512, "2^(3²) = 512"], ["8 / 2 / 2", 2, "8 ÷ 2 ÷ 2 = 2"], ["8 / (2 / 2)", 8, "8 ÷ (2 ÷ 2) = 8"],
    ["MCU * MCU.PWM V", 0.825, "V(MCU) × D(MCU.PWM) = 3.3 V × 25 % = 825 mV"], ["MCU.PWM.on s", 2.5e-4, "Ton(MCU.PWM) = 250 µs"], ["MCU.PWM %", 0.25, "D(MCU.PWM) = 25 %"],
    ["M1.ohms + 50mΩ Ω", 0.1, "R(M1) + 50 mΩ = 50 mΩ + 50 mΩ = 100 mΩ"], ["VR1 * VR1.ohms Ω", 3000, "VR1 × R(VR1) = 30 % × 10 kΩ = 3 kΩ"], ["VR1.share %", 0.3, "k(VR1) = 30 %"], ["NTC1", 10000, "NTC1 = 10 kΩ"],
    ["20 * log10(sqrt(2)) dB", 3.0103, "20 × log10(√(2)) = 3.01 dB"], ["atan(1) °", 45, "atan(1) = 45°"], ["floor(3.9) + round(0.5) + min(1,2) + max(1,2) + abs(-1) + exp(0) + ln(1)", 9, null],
    ["V(OUT)@5m V", null, "V(OUT)@5 ms = 2.06 V"], ["I(R3)@5m", null, null],
  ] as const) {
    const got = sum(s);
    assert.ok(typeof got !== "string", `${s}: ${String(got)}`);
    if (value !== null) assert.ok(Math.abs(got[0] - value) <= 1e-5 * Math.abs(value) + 1e-12, `${s}: ${got[0]}`);
    if (shown !== null) assert.equal(got[1], shown);
  }
  assert.deepEqual(sum("5 * τ s", 'calc τ = R1 * C1 s "x"')[1], "5 × τ = 5 × 100 µs = 500 µs");
  assert.deepEqual(sum("R1 * C1 s", "", new Map([["R1", 2000]]))[1], "R1 × C1 = 2 kΩ × 100 nF = 200 µs");
});

test("a sum that cannot be read tells why", () => {
  for (const [s, why] of [["R9 * 2", /no value R9/], ["R1 +", /missing/], ["(R1", /not closed/], ["R1 R2", /not understood/], ["V(NO)@1m", /no such net/], ["I(R9)@1m", /no such part/], ["V(OUT)@x", /not understood/], ["sqrt(1, 2)", /has 1 value/], ["par(1)", /has 2 values/]] as const) assert.match(String(sum(s)), why, s);
  const told = (more: string) => parse(`${RC}@learn\n${more}\n`).diagnostics.map((d) => `${d.severity} ${d.message}`).join();
  for (const [line, why] of [['calc V(OUT) "x"', /needs its time/], ['calc R1 = 2 "x"', /something else/], ['calc V = 2 "x"', /something else/], ['step 11m "x"', /no time in this/], ['step R3=1k "x"', /no slider for R3/], ['step R1=1M "x"', /not on its slider/], ['step R1=off "x"', /not on its slider/], ["step 1m x", /a line here is/], ["need", /a line here is/]] as const) assert.match(told(line), why, line);
  assert.equal(told('need ohm\nneed "a" "b"\nstep 1m R1=2k MCU.PWM=50% NTC1=40C C1=off "x"\ncalc 2 * R1 Ω "y"'), "");
  assert.match(parse(`${RC}slider R1 R2 1k..5k\n`).diagnostics.map((d) => d.message).join(), /^R1 has a slider already: only the last one moves it$/);
  assert.match(page(`${RC}@learn\nneed nothing\nstep 1m "{V(NO)}"\n`).diagnostics.map((d) => d.message).join(), /V\(NO\).*there is no nothing/);
});

test("a step can go to either end of a slider, below zero too", () => {
  const { diagnostics, learn } = parse("V1 A GND 5V\nR1 A GND 1k\n@show\nslider V1 -5V..5V\n@learn\nstep V1=-5V \"a\"\nstep V1=5V \"b\"\nstep V1=-6V \"c\"\n");
  assert.deepEqual(learn.steps.map((s) => s.sets.get("V1")), [-5, 5, undefined]); assert.equal(diagnostics.length, 1);
  const both = parse("R1 A B 1k\nR2 B GND 1k\nV1 A GND 5V\n@show\nslider R1 R2 1k..5k\n@learn\nstep R1=2k R2=2k \"a\"\nstep R1=2k R2=3k \"b\"\n");
  assert.deepEqual(both.diagnostics.map((d) => d.message), ["R1 and R2 share one slider: they cannot differ: passed over"]);
});

test("the figures in a step are those of the circuit at that time and with those values", () => {
  const doc = parse(`${RC}@learn\nstep 9m "a {V(OUT)} b {V(VDD,OUT)} c {I(R1)} d {P(R1)}"\nstep 9m R1=2k "{V(OUT)} {V(K)@1m} {τ}"\nstep 9m "{V(PWM)}"\ncalc τ = R1 * C1 s "x"\n`), { facts, wrong } = factsOf(doc, [doc.learn.steps]);
  assert.deepEqual(wrong, []);
  const run = simulate(doc), out = run.v.get("OUT")!.at(-1)!;
  assert.equal(putIn(doc.learn.steps[0]!.text, facts[0]!), `a ${showIn(out, "V")} b ${showIn(3.3 - out, "V")} c ${showIn((3.3 - out) / 1e3, "A")} d ${showIn((3.3 - out) ** 2 / 1e3, "W")}`);
  assert.match(facts[1]!["V(OUT)"]!, /^1\.\d+ V$/); assert.equal(facts[1]!["τ"], "200 µs");
  assert.equal(facts[2]!["V(PWM)"], "0 V"); // next to nothing beside its High
});

test("what is told is translated in its order, and stands apart from how the circuit is written", () => {
  const text = `title 題\n${RC}@learn\nneed ohm\nneed "甲" "乙"\nstep 1m "一"\ncalc R1 "式"\n@style\nlang ja\n@text en\ntitle T\nneed "A" "B"\nstep "one"\ncalc "sum"\n`, en = parse(text, "en");
  assert.deepEqual([parse(text).diagnostics, en.diagnostics], [[], []]);
  assert.deepEqual([en.learn.needs[1], en.learn.steps[0]!.text, en.learn.calcs[0]!.text].map((x) => (typeof x === "string" ? x : "title" in x! && [x.title, x.text])), [["A", "B"], "one", "sum"]);
  assert.match(parse(text.replace('step "one"\n', "")).diagnostics[0]!.message, /nothing for step 1/);
  const { rest, learn } = writtenIn(text, "en");
  assert.doesNotMatch(rest, /@learn/); assert.equal(learn, '@learn\nneed ohm\nneed "A" "B"\nstep 1m "one"\ncalc R1 "sum"');
  const html = page(text).svg!;
  assert.match(html, /<div id="learn"/); assert.ok(html.includes(KNOWLEDGE.ja!.ohm!.title)); assert.ok(html.includes(KNOWLEDGE.en!.ohm!.title)); assert.ok(!html.includes(KNOWLEDGE.ja!.spi!.title));
});

test("why it is so and what to take care of stand in boxes of their own, translated in their order", () => {
  const text = `title 題\n${RC}@learn\ncare "注意" "甲"\nwhy "理由" "乙"\ncare "二つ目" "丙"\nmore "ほか" "丁"\n@style\nlang ja\n@text en\ntitle T\nwhy "Reason" "B"\ncare "First" "A"\ncare "Second" "C"\nmore "Else" "D"\n`, en = parse(text, "en");
  assert.deepEqual([parse(text).diagnostics, en.diagnostics], [[], []]);
  assert.deepEqual(en.learn.asides.map((a) => [a.kind, a.title, a.text]), [["care", "First", "A"], ["why", "Reason", "B"], ["care", "Second", "C"], ["more", "Else", "D"]]);
  assert.equal(writtenIn(text, "en").learn, '@learn\ncare "First" "A"\nwhy "Reason" "B"\ncare "Second" "C"\nmore "Else" "D"');
  const told = (t: string) => parse(t).diagnostics.map((d) => d.message).join();
  assert.match(told(text.replace('care "Second" "C"\n', "")), /nothing for care 2/); assert.match(told(`${text}why "More" "D"\n`), /more why lines/); assert.match(told(`${RC}@learn\nwhy "no text"\n`), /passed over/);
});

test("what there is to know is there in Japanese and English, and is made use of", () => {
  const used = new Set(readdirSync("examples").filter((f) => f.endsWith(".glyph")).flatMap((f) => parse(readFileSync(`examples/${f}`, "utf8")).learn.needs.flatMap((n) => ("key" in n ? [n.key] : []))));
  assert.deepEqual(Object.keys(KNOWLEDGE.ja!), Object.keys(KNOWLEDGE.en!));
  for (const [k, it] of Object.entries(KNOWLEDGE.ja!)) { assert.ok(it.title && it.text && KNOWLEDGE.en![k]!.title && KNOWLEDGE.en![k]!.text, k); assert.equal(it.sum, KNOWLEDGE.en![k]!.sum, k); assert.doesNotMatch(JSON.stringify(KNOWLEDGE.en![k]), /[\u3040-\u30ff\u4e00-\u9fff]/, k); }
  assert.deepEqual(knownIn("fr", ["ohm"]), { ohm: KNOWLEDGE.en!.ohm });
  assert.deepEqual(Object.keys(KNOWLEDGE.en!).filter((k) => !used.has(k)), []);
});

test("every example tells what to know, what happens and how to work it out, in both languages", () => {
  for (const f of readdirSync("examples").filter((f) => f.endsWith(".glyph"))) {
    const text = readFileSync(`examples/${f}`, "utf8"), ja = parse(text, "ja"), en = parse(text, "en"), { needs, steps, calcs } = ja.learn;
    assert.deepEqual([...ja.diagnostics, ...en.diagnostics], [], f);
    assert.ok(needs.length >= 2 && steps.length >= 3 && calcs.length >= 1, `${f}: ${needs.length} ${steps.length} ${calcs.length}`);
    // why it is made this way, what to take care of and what else is good to know: on every example
    const told = (kind: string) => ja.learn.asides.filter((a) => a.kind === kind).length;
    assert.ok(told("why") >= 1 && told("care") >= 2 && told("more") >= 1, `${f}: ${told("why")} why, ${told("care")} care, ${told("more")} more`);
    for (const a of en.learn.asides) assert.doesNotMatch(a.title + a.text, /[\u3040-\u30ff\u4e00-\u9fff]/, f);
    for (const n of needs) assert.ok(!("key" in n) || KNOWLEDGE.ja![n.key], `${f}: ${"key" in n ? n.key : ""}`);
    steps.forEach((s, k) => { assert.deepEqual(new Set(askedIn(s.text)), new Set(askedIn(en.learn.steps[k]!.text)), `${f}: step ${k + 1}`); assert.ok(isSteady(ja) ? s.t === null : s.t !== null && s.t <= endOf(ja), `${f}: step ${k + 1}`); });
    for (const s of [...en.learn.steps, ...en.learn.calcs]) assert.doesNotMatch(s.text, /[\u3040-\u30ff\u4e00-\u9fff]/, f);
  }
});

test("every part of the time to look at closer tells what there is to see, and a link carries the title of where it leads", () => {
  const files = readdirSync("examples").filter((f) => f.endsWith(".glyph")), titles = new Map(files.map((f) => { const text = readFileSync(`examples/${f}`, "utf8"); return [f.replace(".glyph", ".html"), { ja: parse(text, "ja").title, en: parse(text, "en").title }]; }));
  for (const f of files) for (const lang of ["ja", "en"] as const) {
    const d = parse(readFileSync(`examples/${f}`, "utf8"), lang);
    for (const z of d.show.zooms) { assert.ok(z.says, `${f} ${lang}: ${z.name}`); if (lang === "en") assert.doesNotMatch(z.says!, /[\u3040-\u30ff\u4e00-\u9fff]/, f); }
    for (const text of [...d.show.notes, ...d.learn.asides.map((a) => a.text)]) for (const [, words, to] of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) if (!to!.startsWith("https://")) assert.equal(words, titles.get(to!)?.[lang], `${f}: ${to}`);
    // links are not made anywhere else
    for (const text of [...d.show.zooms.map((z) => z.says ?? ""), ...d.learn.steps.map((s) => s.text), ...d.learn.calcs.map((c) => c.text)]) assert.doesNotMatch(text, /\]\(/, f);
  }
});
