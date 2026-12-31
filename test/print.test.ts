import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { draw } from "../src/index.ts";
import { layout, textWidth } from "../src/layout.ts";
import { page } from "../src/page.ts";
import { parse } from "../src/parse.ts";
import { momentOf, placeFor } from "../src/moving.ts";
import { isLively, simulate } from "../src/sim.ts";
import { still, wrap } from "../src/still.ts";

const examples = readdirSync("examples").filter((f) => f.endsWith(".glyph")).map((f) => ({ f, text: readFileSync(`examples/${f}`, "utf8") }));
const moving = examples.filter(({ text }) => isLively(parse(text)));
const printed = (text: string) => (isLively(parse(text)) ? still : draw)(text, { theme: "print" });

test("print versions are drawn without a word, and as they are kept", () => {
  assert.ok(moving.length >= 5);
  for (const { f, text } of examples) {
    const { svg, diagnostics } = printed(text);
    assert.deepEqual(diagnostics, [], f);
    assert.equal(svg, readFileSync(`examples/${f.replace(".glyph", ".print.svg")}`, "utf8"), `${f}: npm run examples`);
  }
});

test("on paper everything is grey, and words are dark", () => {
  for (const { f, text } of examples) {
    const svg = printed(text).svg!.replace(/>#[0-9A-F]{6}</g, "><"), css = /<style>(.*)<\/style>/.exec(svg)![1]!;
    assert.doesNotMatch(svg, /var\(|prefers-color-scheme|rgb|hsl/, f);
    for (const [, r, g, b] of svg.matchAll(/#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})\b/gi)) assert.ok(r === g && g === b, `${f}: #${r}${g}${b}`);
    assert.match(css, /\.bg\{fill:#ffffff\}/);
    // what each class of words ends up filled with: the last rule that names it
    for (const [, classes] of svg.matchAll(/<(?:text|tspan)[^>]* class="([^"]+)"/g)) {
      const fills = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, s]) => s!.split(",").some((one) => { const need = one.trim().split(".").filter(Boolean); return one.startsWith(".") && need.every((c) => classes!.split(" ").includes(c)); })).flatMap(([, , d]) => /(?:^|;)fill:#([0-9a-f]{2})/.exec(d!)?.[1] ?? []);
      assert.ok(fills.length && parseInt(fills.at(-1)!, 16) <= 0x55, `${f}: ${classes} ${fills}`);
    }
  }
});

test("arrows lie over the lines of the currents", () => {
  for (const { f, text } of moving) {
    if (["wire-only", "led-light", "uart", "usb-slow", "temperature", "ws2812", "servo-i2c", "eeprom", "usb-switch", "air", "flash", "lcd", "lcd-i2c", "servo", "thermocouple", "adder", "cmos-inverter", "cmos-nand", "d-latch", "johnson", "shift-chain", "spi-modes", "fault-gnd", "pin-fight", "oled"].includes(f.slice(0, -6))) continue; // a current only for some ns after each edge, or none at all
    // the button starts open, and the changeover switch on its way, with no current anywhere: at another moment
    const svg = still(text.replace("at 4.8m", "at 7.5m").replace("at 9.3m", "at 9.1m"), { theme: "print" }).svg!;
    assert.ok(svg.includes('class="head"') && svg.lastIndexOf('class="flow"') < svg.indexOf('class="head"'), f);
  }
});

test("the time of a still picture is the one asked for; a wrong one is told", () => {
  const text = 'power VDD 3.3\nR1 VDD A 1k\nC1 A GND 1u\nSW1 A GND\n@drive\ntime 10m\nSW1 on 2m..4m\n@show\nwave A\nzoom 3m..6m "Z"\n';
  assert.match(still(text + "at 5m").svg!, /5\.00 ms/);
  assert.match(still(text + 'at 4.5m "Z"').svg!, /4\.50 ms/);
  for (const wrong of ["at 50m", 'at 5m "Y"', 'at 1m "Z"']) {
    const { svg, diagnostics } = still(text + wrong);
    assert.ok(svg, wrong);
    assert.deepEqual(diagnostics.map((d) => [d.severity, d.line]), [["warning", 11]], wrong);
  }
});

test("a still picture of what cannot be worked out is told, not thrown", () => {
  const { svg, diagnostics } = still("power V 5\nR1 V A 1k\nR2 A GND");
  assert.equal(svg, null);
  assert.equal(diagnostics.at(-1)!.severity, "error");
});

test("a page prints in the print colours whatever it has on the screen", () => {
  for (const theme of ["auto", "light", "dark", "print"] as const) {
    const html = page(moving[0]!.text, { theme }).svg!, css = html.slice(0, html.indexOf("</style>")), at = css.indexOf("@media print");
    assert.ok(at > css.lastIndexOf("prefers-color-scheme"), theme);
    assert.match(css.slice(at), /--bg:#ffffff/);
    assert.equal(css.includes("prefers-color-scheme"), theme === "auto", theme);
  }
});

test("lines are broken to a width, and nothing is lost", () => {
  for (const s of ["仮定: 閉じたスイッチは 1 Ω。入力に流れる電流は 0。接点のはね返り方は 1 つの例。", "Assumed: a closed switch is 1 ohm. No current flows into inputs."]) {
    const lines = wrap(s, 150);
    assert.ok(lines.length > 1 && lines.every((l) => textWidth(l, "n") <= 150));
    assert.equal(lines.join("").replace(/\s/g, ""), s.replace(/\s/g, ""));
    assert.ok(lines.every((l) => !/^[、。]/.test(l)));
  }
});

test("a value is said where it does not cover its wave", () => {
  const room = { left: 54, right: 600, top: 100, low: 240 };
  assert.deepEqual(placeFor([[54, 200], [600, 200]], 300, 200, 50, room), { side: 1, base: 190 });
  // rising through the point, then falling: what is to the right and above would be on the wave
  assert.deepEqual(placeFor([[54, 230], [280, 230], [300, 200], [320, 175], [320, 230], [600, 230]], 300, 200, 50, room), { side: -1, base: 190 });
  assert.equal(placeFor([[54, 200], [600, 200]], 590, 200, 50, room).side, -1);
});

test("the current of a pin is drawn where that of the part wired to it is", () => {
  const doc = parse(readFileSync("examples/relay.glyph", "utf8")), l = layout(doc, true).layout!;
  for (const ohms of [1000, 2200, 10000]) {
    const values = new Map([["R1", ohms]]), m = momentOf(doc, l, simulate(doc, values), 15e-3, values);
    // R1, the pin, the coil and the transistor: an arrow each
    assert.ok(m.flows.filter((p) => p.includes('class="head"')).length >= 4, `${ohms}`);
  }
});
