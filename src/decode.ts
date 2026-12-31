// What goes over the wires of a bus, read from the voltages that were worked out: what a part answers is in it too.
import { CALLS, NEC } from "./bus.js";
import { logicOf } from "./logic.js";
import { reads } from "./measure.ts";
import { GND, type Doc } from "./parse.ts";
import type { Run } from "./sim.ts";

/** A byte on a line, from when to when; how it is told, with more or with less in it. */
export type Byte = { from: number; to: number; told: string[] };
const hex = (v: number, n = 2) => "0x" + v.toString(16).toUpperCase().padStart(n, "0");
const netOf = (doc: Doc, id: string) => doc.pins.find((p) => `${p.part}.${p.name}` === id)?.net ?? id;
/** What an SPI part answers on, by the pins of the one that asks. */
const answersOn = (doc: Doc, sck: string) => doc.pins.filter((p) => p.part === sck.split(".")[0] && p.kind === "input" && [p.name, p.net].some((n) => /MISO|DOUT|SDO|SO$/.test(n))).map((p) => p.net);
/** The lines that bring LEDs their colours. */
const lampsOf = (doc: Doc): string[] => doc.pins.filter((p) => p.name === "DIN" && logicOf(doc.parts.get(p.part)?.type)?.lamp).map((p) => p.net);
/** The lines on which a receiver for infrared light tells what it finds. */
const eyesOf = (doc: Doc): string[] => doc.pins.filter((p) => p.name === "OUT" && logicOf(doc.parts.get(p.part)?.type)?.eye).map((p) => p.net);
/** Whether bytes are told over one of the waves of this circuit. */
export const tellsBytes = (doc: Doc): boolean => { const asked = doc.show.waves.map((w) => w.name).filter((n) => !n.includes(".")); return doc.sends.some(({ bus, pins }) => { if (bus === "lcd") return false; const nets = [netOf(doc, pins[bus === "uart" || bus === "ws2812" || bus === "1wire" || bus === "dht" || bus === "nec" ? 0 : bus === "i2s" ? 2 : 1]!), ...(bus === "spi" ? answersOn(doc, pins[0]!) : []), ...(bus === "ws2812" ? lampsOf(doc) : []), ...(bus === "nec" ? eyesOf(doc) : [])]; return !asked.length || nets.some((n) => asked.includes(n)); }); };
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
    if (!nets.every((n) => n === "-" || seen(n))) continue;
    if (bus === "ws2812") { // on this line, and on all that come to such an LED, as behind a buffer or from the one before
      for (const net of new Set([nets[0]!, ...lampsOf(doc)])) {
        if (!seen(net) || done.has(net)) continue;
        done.add(net);
        const e = edges(net).filter((x) => !x.first), out: Byte[] = [];
        let own: { t: number; v: number }[] = [];
        e.forEach((x, k) => {
          const last = e[k - 1];
          if (x.high && last && x.t - last.t >= 50e-6) own = [];
          if (x.high || !last) return;
          own.push({ t: last.t, v: Number(x.t - last.t > 0.6e-6) });
          if (own.length === 24) { const v = own.reduce((s, b) => (s << 1) | b.v, 0); out.push({ from: own[0]!.t, to: x.t + 0.4e-6, told: [...[hex(((v >> 8) & 255) << 16 | (v >> 16) << 8 | (v & 255), 6)].flatMap((s) => [s, s.slice(2)])] }); own = []; }
        });
        add(net, out);
      }
    } else if (bus === "1wire") { // each bit is what the line is a while after its Low began
      const e = edges(nets[0]!);
      add(nets[0]!, bytes.map((_, k): Byte => { const from = at + CALLS.all + 8 * k * CALLS.bit; return { from, to: from + 8 * CALLS.bit, told: [hex(Array.from({ length: 8 }, (_, j) => Number(levelAt(e, from + j * CALLS.bit + 14e-6)) << j).reduce((a, b) => a + b))] }; }));
    } else if (bus === "lcd") { // what it is told stands on it
    } else if (bus === "nec") { // how long it is from one Low to the next
      for (const net of eyesOf(doc)) {
        const falls = seen(net) ? edges(net).filter((x) => !x.high && !x.first && x.t > at && x.t < at + 0.12).map((x) => x.t).slice(1) : [];
        add(net, Array.from({ length: Math.min(4, Math.floor((falls.length - 1) / 8)) }, (_, k): Byte => { const own = falls.slice(8 * k, 8 * k + 9); return { from: own[0]!, to: own[8]!, told: [hex(own.slice(1).reduce((v, t, j) => v + (Number(t - own[j]! > (NEC.zero + NEC.one) / 2) << j), 0))] }; }));
      }
    } else if (bus === "dht") { // how long each High is tells what it is; the first is only a beginning
      const e = edges(nets[0]!).filter((x) => x.t > at + T + 60e-6), highs = e.flatMap((x, k) => (x.high && e[k + 1] ? [[x.t, e[k + 1]!.t] as const] : [])).slice(1, 41);
      add(nets[0]!, Array.from({ length: Math.floor(highs.length / 8) }, (_, k): Byte => { const own = highs.slice(8 * k, 8 * k + 8); return { from: own[0]![0] - 50e-6, to: own[7]![1], told: [hex(own.reduce((v, [a, b]) => 2 * v + Number(b - a > 48e-6), 0))] }; }));
    } else if (bus === "uart") {
      const e = edges(nets[0]!);
      add(nets[0]!, bytes.map((_, k): Byte => {
        const from = at + 10 * k * T, v = Array.from({ length: 8 }, (_, j) => Number(levelAt(e, from + (j + 1.5) * T)) << j).reduce((a, b) => a + b);
        return { from, to: from + 10 * T, told: [...(v > 0x20 && v < 0x7f ? [`"${String.fromCharCode(v)}" ${hex(v)}`] : []), hex(v)] };
      }));
    } else if (bus === "i2s") { // the first bit is there a clock after LRCK changed
      const [bck, lrck, din] = nets as [string, string, string], t = T / 32, [side, e] = [edges(lrck), edges(din)], ups = edges(bck).filter((x) => x.high && !x.first && x.t > at && x.t < at + (16 * bytes.length + 1) * t).map((x) => x.t);
      add(din, Array.from({ length: Math.floor((ups.length - 1) / 16) }, (_, k): Byte => { const own = ups.slice(16 * k + 1, 16 * k + 17), v = own.reduce((s, u) => 2 * s + Number(levelAt(e, u)), 0), told = String(v > 32767 ? v - 65536 : v).replace("-", "−"); return { from: own[0]! - t / 2, to: own[15]! + t / 2, told: [`${levelAt(side, ups[16 * k]!) ? "R" : "L"} ${told}`, told] }; }));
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
