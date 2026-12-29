import assert from "node:assert/strict";
import { test } from "node:test";
import { valueAt } from "../src/measure.ts";
import { parse } from "../src/parse.ts";
import { simulate } from "../src/sim.ts";

test("diodes and LEDs straight from a supply to a transistor, with nothing to hold the current back: worked out all the same", () => {
  for (const n of [1, 2, 3]) for (const volts of [3.3, 5, 12, 24]) for (const kind of ["D", "LED"]) for (const last of [`Q1 N${n} B GND 100`, `M1 N${n} B GND`]) {
    const chain = Array.from({ length: n }, (_, k) => `${kind}${k + 1} ${k ? `N${k}` : "VCC"} N${k + 1}${kind === "LED" ? " 1.8V" : ""}`);
    const text = `power VCC ${volts}\n${chain.join("\n")}\n${last}\npin M.O B output\n@drive\ntime 10m\nM.O on 2m..4m`, run = simulate(parse(text));
    const i = (t: number) => valueAt(run, run.i.get(`${kind}1`)!, t);
    assert.ok(Math.abs(i(1e-3)) < 1e-4, `${text}: ${i(1e-3)} A while it is off`);
    if (volts > 2 * n) assert.ok(i(3e-3) > 1e-3, `${text}: ${i(3e-3)} A while it is on`);
  }
});
