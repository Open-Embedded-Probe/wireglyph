// What goes over the wires of a bus, read from the voltages that were worked out: what a part answers is in it too.
import { reads } from "./measure.ts";
import { GND, type Doc } from "./parse.ts";
import type { Run } from "./sim.ts";

/** A byte on a line, from when to when; how it is told, with more or with less in it. */
export type Byte = { from: number; to: number; told: string[] };
const hex = (v: number, n = 2) => "0x" + v.toString(16).toUpperCase().padStart(n, "0");
const netOf = (doc: Doc, id: string) => doc.pins.find((p) => `${p.part}.${p.name}` === id)?.net ?? id;
/** What an SPI part answers on, by the pins of the one that asks. */
const answersOn = (doc: Doc, sck: string) => doc.pins.filter((p) => p.part === sck.split(".")[0] && p.kind === "input" && [p.name, p.net].some((n) => /MISO|DOUT|SDO|SO$/.test(n))).map((p) => p.net);
/** Whether bytes are told over one of the waves of this circuit. */
export const tellsBytes = (doc: Doc): boolean => { const asked = doc.show.waves.map((w) => w.name).filter((n) => !n.includes(".")); return doc.sends.some(({ bus, pins }) => { const nets = [netOf(doc, pins[bus === "uart" ? 0 : 1]!), ...(bus === "spi" ? answersOn(doc, pins[0]!) : [])]; return !asked.length || nets.some((n) => asked.includes(n)); }); };
const known = new WeakMap<Run, Map<string, Byte[]>>();

/** The bytes on each net that a line of @drive sends some over, and on that they come back over. */
export function bytesOf(doc: Doc, run: Run): Map<string, Byte[]> {
  const had = known.get(run);
  if (had) return had;
  const all = new Map<string, Byte[]>();
  const add = (net: string, bytes: Byte[]) => { if (bytes.length) all.set(net, [...(all.get(net) ?? []), ...bytes].sort((a, b) => a.from - b.from)); };
  const edges = (net: string) => reads(run, net).map(([t, high], k) => ({ t, high, first: !k })), levelAt = (e: ReturnType<typeof edges>, t: number) => e.findLast((x) => x.t <= t)?.high ?? true;
  const seen = (net: string) => net !== GND && run.v.has(net), done = new Set<string>();
  for (const { bus, pins, at, rate, bytes } of doc.sends) {
    const nets = pins.map((p) => netOf(doc, p)), T = 1 / rate;
    if (!nets.every(seen)) continue;
    if (bus === "uart") {
      const e = edges(nets[0]!);
      add(nets[0]!, bytes.map((_, k): Byte => {
        const from = at + 10 * k * T, v = Array.from({ length: 8 }, (_, j) => Number(levelAt(e, from + (j + 1.5) * T)) << j).reduce((a, b) => a + b);
        return { from, to: from + 10 * T, told: [...(v > 0x20 && v < 0x7f ? [`"${String.fromCharCode(v)}" ${hex(v)}`] : []), hex(v)] };
      }));
    } else if (bus === "spi") { // the data counts as the clock goes up; what comes back does so at the same time
      const [sck, mosi] = nets as [string, string], end = at + (8 * bytes.length + 1) * T, ups = edges(sck).filter((x) => x.high && !x.first && x.t > at && x.t < end).map((x) => x.t);
      for (const net of new Set([mosi, ...answersOn(doc, pins[0]!)])) {
        if (!seen(net)) continue;
        const e = edges(net);
        add(net, Array.from({ length: Math.floor(ups.length / 8) }, (_, k): Byte => { const own = ups.slice(8 * k, 8 * k + 8); return { from: own[0]! - T / 2, to: own[7]! + T / 2, told: [hex(own.reduce((s, t) => 2 * s + Number(levelAt(e, t)), 0))] }; }));
      }
    } else { // all of what goes over these two at once: whoever begins, and however often
      const [scl, sda] = nets as [string, string];
      if (done.has(`${scl} ${sda}`)) continue;
      done.add(`${scl} ${sda}`);
      const clock = edges(scl), data = edges(sda), both = [...clock.map((x) => ({ ...x, scl: true })), ...data.map((x) => ({ ...x, scl: false }))].filter((x) => !x.first).sort((a, b) => a.t - b.t), out: Byte[] = [];
      let on = false, address = false, bits: { t: number; high: boolean }[] = [];
      for (const x of both) {
        if (!x.scl) { if (levelAt(clock, x.t)) { on = !x.high; address = on; bits = []; } continue; } // it starts, or stops
        if (!x.high || !on) continue;
        bits.push({ t: x.t, high: levelAt(data, x.t) });
        if (bits.length < 9) continue;
        const v = bits.slice(0, 8).reduce((s, b) => 2 * s + Number(b.high), 0), none = bits[8]!.high ? " ×" : "", text = address ? `${hex(v >> 1)} ${v & 1 ? "R" : "W"}` : hex(v);
        out.push({ from: bits[0]!.t - T / 2, to: bits[8]!.t + T / 2, told: [text + none, text] });
        address = false; bits = [];
      }
      add(sda, out);
    }
  }
  known.set(run, all);
  return all;
}
