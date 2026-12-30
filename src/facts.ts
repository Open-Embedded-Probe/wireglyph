// What the circuit does at each step that is told of it, worked out when the page is made: so no figure in a text can be wrong.
import { askedIn, readSum, showIn, work, type Known, type Step } from "./learn.ts";
import { valueAt } from "./measure.ts";
import { endsOf, GND, type Doc } from "./parse.ts";
import { startOf } from "./moving.ts";
import { simulate, type Run } from "./sim.ts";

/** How a circuit is looked at in a sum. What is a thousandth of the most there ever is counts as nothing, as does what only comes of how it is worked out, and a current has no sign. */
export function seenIn(doc: Doc, run: Run, at: number): Known["seen"] {
  const series = (net: string): number[] => (net === GND ? [0] : run.v.get(net)!), value = (y: number[], t: number) => (y.length === 1 ? y[0]! : valueAt(run, y, t));
  const least = (y: number[]) => y.reduce((a, b) => Math.max(a, Math.abs(b)), 0) / 1000, clear = (v: number, most: number) => (Math.abs(v) <= Math.max(most, 1e-12) ? 0 : v);
  const volts = (of: string[], t: number) => { const [a, b] = of.map(series), v = value(a!, t) - (b ? value(b, t) : 0); return clear(v, b ? Math.max(least(a!), least(b)) / 10 : least(a!)); };
  const amps = (id: string, t: number) => { const y = run.i.get(id); if (!y) throw new Error(`the current of ${id} is not known`); return clear(Math.abs(value(y, t)), least(y)); };
  return (what, of, when) => {
    const t = when ?? at;
    if (what === "V") return volts(of, t);
    if (what === "I") return amps(of[0]!, t);
    const e = doc.elements.find((e) => e.ref === of[0]);
    if (!e) throw new Error(`there is no heat known in ${of[0]}`);
    return Math.abs(volts(endsOf(e).slice(0, 2), t)) * amps(e.ref, t);
  };
}
/** What stands in braces in the steps, for each step. `texts`: the steps in every language; `run`: the circuit with the values it starts with, if that is known. What cannot be told is in `wrong`. */
export function factsOf(doc: Doc, texts: Step[][], run?: Run): { facts: Record<string, string>[]; wrong: { line: number; message: string }[] } {
  const wrong: { line: number; message: string }[] = [], runs = new Map<string, Run>(run ? [["[[],[]]", run]] : []);
  const facts = doc.learn.steps.map((step, k) => {
    const out: Record<string, string> = {}, key = JSON.stringify([[...step.sets], step.out]);
    for (const asked of new Set(texts.flatMap((all) => askedIn(all[k]?.text ?? "")))) {
      const sum = readSum(doc, asked, doc.learn.calcs);
      if (typeof sum === "string") { wrong.push({ line: step.line, message: `{${asked}}: ${sum}` }); continue; }
      try {
        if (!runs.has(key)) runs.set(key, simulate(doc, step.sets, new Set(step.out)));
        out[asked] = showIn(work(sum.of, { doc, values: step.sets, seen: seenIn(doc, runs.get(key)!, step.t ?? startOf(doc)) }), sum.unit);
      } catch (e) { wrong.push({ line: step.line, message: `{${asked}}: ${(e as Error).message}` }); }
    }
    return out;
  });
  return { facts, wrong };
}
