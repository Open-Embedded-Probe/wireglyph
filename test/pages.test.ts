import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { choose, chosen } from "../src/choice.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";
import "../src/languages.ts";
import { writtenIn } from "../src/written.ts";

test("how an example is written is shown in the language it is read in, and says the same", () => {
  for (const f of readdirSync("examples").filter((f) => f.endsWith(".glyph"))) for (const lang of ["ja", "en"] as const) {
    const source = readFileSync(`examples/${f}`, "utf8"), { circuit, rest } = writtenIn(source, lang), a = parse(`${circuit}\n\n${rest}\n`), b = parse(source, lang);
    assert.ok(!/^\s*@/m.test(circuit) && !/@text/.test(rest), f);
    if (lang === "en") assert.doesNotMatch(circuit + rest, /[\u3040-\u30ff]/, f);
    const said = (d: typeof a) => [d.diagnostics.length, d.title, d.lang, d.elements.map((e) => ({ ...e, line: 0 })), d.pins.map((p) => ({ ...p, line: 0 })), [...d.power], d.drives.map((p) => [p.target, p.on]), d.show.notes, d.show.zooms.map((z) => z.name), d.show.measures.map((m) => m.caption), d.style.symbols];
    assert.deepEqual(said(a), said(b), `${f} ${lang}`);
  }
  assert.deepEqual(writtenIn("R1 A B 1k # one\n", "fr"), { circuit: "R1 A B 1k # one", rest: "" });
});

test("a page shows how it is written only where that is asked for", () => {
  const text = "R1 A GND 1k\npower A 5";
  assert.match(page(text, { source: true }).svg!, /<details id="written">/);
  assert.doesNotMatch(page(text).svg!, /<details id="written">/);
});

test("what a reader chooses is kept in the browser, where that keeps anything", () => {
  const kept = new Map<string, string>(), own = Object.getOwnPropertyDescriptor(globalThis, "localStorage"), put = (value: unknown) => Object.defineProperty(globalThis, "localStorage", { configurable: true, value });
  try {
    put({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    assert.deepEqual(chosen(), {});
    choose({ theme: "dark" }); choose({ symbols: "ansi" }); choose({ theme: "print" });
    assert.deepEqual(chosen(), { theme: "print", symbols: "ansi" });
    kept.set("wireglyph", "{x"); assert.deepEqual(chosen(), {});
    put({ getItem: () => { throw new Error("not allowed"); }, setItem: () => { throw new Error("not allowed"); } });
    choose({ theme: "dark" }); assert.deepEqual(chosen(), {});
  } finally { if (own) Object.defineProperty(globalThis, "localStorage", own); else Reflect.deleteProperty(globalThis, "localStorage"); }
});
