import type { Element, Part, Wave } from "./parse.ts";

// Values as people write them: 4.7k, 4k7, 100n, 100nF, 3.3V. Unlike SPICE, M is mega and m is milli.
const SCALE: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, "μ": 1e-6, m: 1e-3, "": 1, k: 1e3, K: 1e3, M: 1e6, Meg: 1e6, G: 1e9 };
const SHOW: [number, string][] = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"]];

/** The number in SI units, or null when the text is not a value in this unit. */
export function parseValue(text: string, unit: string): number | null {
  if (unit === "°C") return /^-?\d+(\.\d+)?°?C$/.test(text) ? parseFloat(text) : null;
  if (unit === "°") return /^-?\d+(\.\d+)?(?:°|deg)$/.test(text) ? parseFloat(text) : null;
  const units = unit === "Ω" ? "Ω|Ω|ohm|R" : unit;
  const m = new RegExp(`^(\\d+(?:\\.\\d+)?|\\.\\d+)(Meg|[pnuµμmkKMG]?)(\\d*)(?:${units})?$`).exec(text);
  if (!m) return null;
  const [, num = "", prefix = "", rest = ""] = m;
  if (rest && (!prefix || num.includes("."))) return null; // 4k7 only
  return Number(`${Number(num)}${rest ? "." + rest : ""}`) * SCALE[prefix]!;
}

/** An element's value as it stands beside it. */
export function showOf(e: Valued, value: number): string {
  const { kind, ohms, amps, volts } = e, own = showTurn(e, value);
  if (kind === "VR") return `${showValue(ohms!, "Ω")}${e.taper ? ` (${e.taper})` : ""} ${own}`;
  if (e.from) return `${kind === "E" || kind === "CF" ? "×" : ""}${own} ${kind === "E" || kind === "CF" ? "" : "× "}${e.from.ref ? `I(${e.from.ref})` : `V(${e.from.nets.filter((n, k) => !k || n !== "GND").join(", ")})`}`;
  if (kind === "TL") return `${showValue(ohms!, "Ω")} ${own}`;
  if (kind === "PV") return `${showValue(volts!, "V")} ${showValue(amps!, "A")}${value === 100 ? "" : ` (${own})`}`;
  if (kind === "J") return `Vp ${e.p ? "" : "-"}${own}${amps === null ? "" : ` (${showValue(amps, "A")})`}`;
  if (kind === "T") return own + (e.chip!.coil ? ` ${showValue(e.chip!.coil, "H")}` : "");
  if (kind === "MOT") return `${showValue(volts!, "V")} ${own} (${showValue(amps!, "A")})`;
  if (kind === "Q") return `hFE ${own}`;
  if (kind === "NTC" || kind === "LDR") return `${showValue(Number(ohmsAt(e, value).toPrecision(3)), "Ω")} (${own})`;
  if (kind === "TS") return `${e.chip!.form} ${showValue(warmVolts(e, value), "V")} (${own})`;
  if (kind === "PT" || kind === "PD") return `${showValue(Number(litAmps(e, value).toPrecision(3)), "A")} (${own})`;
  if (kind === "REG" && e.chip!.form !== "REG") return `${e.chip!.form} ${own}`;
  if (e.form === "igbt") return `Vth ${own}${volts === null ? "" : `, ${showValue(volts, "V")} (${showValue(amps!, "A")})`}`;
  if (kind === "FB") return `${own} (100 MHz)`;
  if (kind === "OP") return `${e.chip!.name ? `${e.chip!.name} ` : ""}×${own}${e.chip!.high === null ? "" : ` (${showRails(e.chip!.low, e.chip!.high)})`}`;
  if (e.wave) { const w = waveAt(e, value), unit = UNIT[kind]!; const share = w.duty === undefined || (w.duty === 0.5 && !e.turn) ? "" : ` ${Math.round(w.duty * 100)} %`;
    return `${w.middle && w.shape ? `${showValue(w.middle - w.top, unit)}–${showValue(w.middle + w.top, unit)}` : `${w.middle ? `${showValue(w.middle, unit)} ` : ""}±${showValue(w.top, unit)}`} ${showValue(w.hz, "Hz")}${share}${w.ahead ? ` ${w.ahead < 0 ? "−" : "+"}${Math.abs(w.ahead)}°` : ""}`;
  }
  return e.form === "tvs" ? `Vbr ${own}` : e.form === "diac" ? `Vbo ${own}` : e.form === "vdr" ? `V1mA ${own}` : (({ M: "Vth ", LED: "Vf ", D: "Vz ", PC: "CTR ", SSR: "Ift ", TH: "Igt ", REF: "Vref " } as Record<string, string>)[kind] ?? "") + own + (ohms === null ? "" : ` ${showValue(ohms, "Ω")}`) + (amps === null ? "" : ` (${showValue(amps, "A")})`) + (volts === null ? "" : ` (${showValue(volts, "V")})`);
}
export const UNIT: Record<string, string | undefined> = { R: "Ω", C: "F", L: "H", LED: "V", D: "V", Q: "", M: "V", LOAD: "A", VR: "%", REG: "V", PC: "%", SSR: "A", V: "V", I: "A", NTC: "°C", LDR: "lx", F: "A", J: "V", T: "", MOT: "A", X: "Hz", TH: "A", REF: "V", PT: "lx", PD: "lx", OP: "", FB: "Ω", TS: "°C", CMC: "H", PV: "%", E: "", G: "S", H: "Ω", CF: "", TL: "s", PTC: "A" };
type Valued = Pick<Element, "kind" | "form" | "value" | "ohms" | "amps" | "volts" | "wave" | "turn" | "beta" | "p" | "chip" | "from"> & Partial<Pick<Element, "taper">>;
/** What stands beside the name of a part: what it is, its supply, and how warm it is. */
/** What the value on the line of a part is in, where it measures something. */
export const unitOfPart = (p: { lit?: true; far?: true; tilt?: true } | undefined): "lx" | "cm" | "°" | "°C" => (p?.lit ? "lx" : p?.far ? "cm" : p?.tilt ? "°" : "°C");
export const aboutPart = (p: Part | undefined, warm = p?.warm): string => [p?.type ?? "", p?.volts ? showValue(p.volts, "V") : "", warm === undefined ? "" : showValue(warm, unitOfPart(p)), p?.sees ? `← ${p.sees}` : "", p?.damp === undefined ? "" : `${p.damp} %RH`, p?.press === undefined ? "" : `${p.press} hPa`].filter(Boolean).join(" ");
/** What a slider changes of it. */
export const showTurn = (e: Valued, value: number): string => (e.kind === "VR" || e.kind === "PV" || e.turn === "%" ? `${Math.round(value)} %` : e.kind === "T" ? (value < 0.99999 ? `1:${Number((1 / value).toPrecision(3))}` : `${Number(value.toPrecision(3))}:1`) : (e.wave && !e.turn ? "±" : "") + showValue(value, e.turn ?? UNIT[e.kind]!));
/** How a part that is a diode either way comes to carry a current: how much at its voltage, and how many volts more make it e times that. A varistor goes about as that one of 14 mm for its voltage: 1.7 times it at 50 A. */
export const softOf = (e: Pick<Element, "form">, value: number): { amps: number; volts: number } => (e.form === "vdr" ? { amps: 1e-3, volts: 0.063 * value } : { amps: 5e-3, volts: 0.1 });
/** A sine wave as it is with this value in the place of what a slider changes of it. */
export const waveAt = (e: Valued, value: number): Wave => (e.turn === "Hz" ? { ...e.wave!, hz: value } : e.turn === "%" ? { ...e.wave!, duty: value / 100 } : { ...e.wave!, top: value });
/** What a wave gives `now`. It is in its middle at first and goes up, unless it is ahead; a square one is at its foot at first, and then goes by a time between two of its edges, `mid`. */
export function waveOf(w: Wave, now: number, mid: number): number {
  const share = (t: number) => t - Math.floor(t);
  if (w.shape === "square") { const at = share(mid * w.hz); return w.middle + (at > 0 && at < w.duty! ? w.top : -w.top); }
  return w.middle + w.top * (w.shape === "triangle" ? 1 - 4 * Math.abs(share(now * w.hz + 0.25) - 0.5) : Math.sin(2 * Math.PI * w.hz * now + ((w.ahead ?? 0) * Math.PI) / 180));
}
/** Where a wave has an edge or a corner before the `end`. */
export function cornersOf(w: Wave, end: number): number[] {
  const at = w.shape === "square" ? [0, w.duty!] : w.shape === "triangle" ? [0.25, 0.75] : [];
  return at.length ? Array.from({ length: Math.ceil(end * w.hz) }, (_, k) => at.map((s) => (k + s) / w.hz)).flat().filter((t) => t > 0 && t < end) : [];
}
/** The resistance of a thermistor at this temperature in °C, or of a light sensor at so many lux. */
export const ohmsAt = (e: Valued, value: number): number => e.ohms! * (e.kind === "NTC" ? Math.exp(e.beta! * (1 / (value + 273.15) - 1 / 298.15)) : power(value / LUX, -GAMMA));
/** The light its resistance is given at, and how steeply that goes with it. */
export const LUX = 10, GAMMA = 0.7;
/** The light the current of a phototransistor or a photodiode is given at; and what it gives at so much. */
export const LIT = 100;
export const litAmps = (e: Valued, value: number): number => (e.amps! * value) / LIT;

/** Regulators by their names: how much higher their input has to be, over that so much for each ampere, the most they let through, and what they use themselves. One that is set by two resistors holds its output so many volts over its ADJ, out of which what it uses itself comes, and lets through no less than so much. */
export type Regulated = { drop: number; ohms: number; most: number; own: number; adj?: { volts: number; least: number } };
export const REGULATORS: Record<string, Regulated> = {
  LM1117: { drop: 1.09, ohms: 0.14, most: 1.2, own: 5e-3 }, LM7800: { drop: 1.4, ohms: 0.45, most: 2.4, own: 5e-3 }, NJU7223: { drop: 0, ohms: 1.33, most: 0.7, own: 30e-6 },
  LP2950: { drop: 0.05, ohms: 3.3, most: 0.16, own: 75e-6 }, MCP1703: { drop: 0, ohms: 2.1, most: 0.4, own: 2e-6 },
  LM317: { drop: 1.55, ohms: 0.45, most: 2.2, own: 50e-6, adj: { volts: 1.25, least: 3.5e-3 } }, "LM1117-ADJ": { drop: 1.09, ohms: 0.14, most: 1.2, own: 60e-6, adj: { volts: 1.25, least: 1.7e-3 } },
};
/** Which of them a name is; and the voltage that is in it, as in 7805. */
export const regulatorOf = (name: string | undefined): Regulated | undefined => (/^(?:LM|AMS|AZ|LD|NCP)1117\w*-?ADJ/.test(name ?? "") ? REGULATORS["LM1117-ADJ"] : /^(?:LM|NJM)317(?!L|M)/.test(name ?? "") ? REGULATORS.LM317 : /^[LN]\w+317/.test(name ?? "") ? undefined : /^(?:LM|AMS|AZ|LD|NCP)1117/.test(name ?? "") ? REGULATORS.LM1117 : /^[A-Z]*78\d\d/.test(name ?? "") ? REGULATORS.LM7800 : Object.entries(REGULATORS).find(([n]) => name?.startsWith(n))?.[1]);
/** `x` to the power of `y`, the same to the last digit wherever it runs: the operator for it does not give the same in each version of V8, but for powers of two. */
export function power(x: number, y: number): number {
  if (!Number.isInteger(y)) return x > 0 ? Math.exp(y * Math.log(x)) : y > 0 ? 0 : Infinity;
  let all = 1;
  for (let n = Math.abs(y), by = x; n; n = Math.floor(n / 2), by *= by) if (n % 2) all *= by;
  return y < 0 ? 1 / all : all;
}
/** How much of a potentiometer lies between its wiper and the end named last, from 0 to 1, when it is turned so far. An audio taper (A) has 15 % of it half way; a C is the same from the other end. */
export const wiperAt = (taper: "A" | "B" | "C" | undefined, turned: number): number => (taper === "C" ? 1 - wiperAt("A", 1 - turned) : taper === "A" ? (power(TAPER, turned) - 1) / (TAPER - 1) : turned);
const TAPER = (0.85 / 0.15) * (0.85 / 0.15);
/** What such a one lets through from its input to its output, and how that goes with each: what is needed to hold its output, no more than its input allows, and no more than it can. */
export function regulated(volts: number, { drop, ohms, most }: Regulated, stiff: number, vi: number, vo: number): [number, number, number] {
  const over = (x: number, by: number): [number, number] => (x > 40 * by ? [x, 1] : [by * Math.log1p(Math.exp(x / by)) + 1e-300, 1 / (1 + Math.exp(-x / by))]);
  const [a, da] = over(volts - vo, 1e-5), [b, db] = over(vi - drop - vo, 1e-3), x = [a / stiff, b / ohms, most], m = Math.min(...x), i = m * power(x.reduce((s, v) => s + power(m / v, 8), 0), -0.125), by = x.map((v) => power(i / v, 9));
  return [i, (by[1]! * db) / ohms, (-by[0]! * da) / stiff - (by[1]! * db) / ohms];
}
/** Diodes that are a switch in truth: their resistance, the most they let through, and what is left of that with their output under so many volts. */
export const IDEALS: Record<string, { ohms: number; most: number; short: number; under: number }> = { CH213: { ohms: 0.16, most: 1.3, short: 0.25, under: 0.95 } };
/** Transistors with two resistors inside: the one before the base, and the one from there to the emitter. The letters for the case may follow the name. */
export const DIGITAL: Record<string, { ohms: [number, number]; p: boolean }> = Object.fromEntries(([["123E", 2.2e3, 2.2e3], ["143E", 4.7e3, 4.7e3], ["114E", 10e3, 10e3], ["124E", 22e3, 22e3], ["144E", 47e3, 47e3], ["123J", 2.2e3, 47e3], ["143Z", 4.7e3, 47e3], ["114Y", 10e3, 47e3]] as [string, number, number][]).flatMap(([n, a, b]) => [["DTC" + n, { ohms: [a, b], p: false }], ["DTA" + n, { ohms: [a, b], p: true }]]));
/** The most one lets through at this voltage of its output, and how that goes with it. */
export const idealMost = (e: Valued, vo: number): [number, number] => { const { most, short, under } = IDEALS[e.chip!.form]!, up = 1 / (1 + Math.exp(-(vo - under) / 0.03)); return [short + (most - short) * up, ((most - short) * up * (1 - up)) / 0.03]; };
/** Sensors that give a voltage for the temperature: that at 0 °C, and how much more for each °C. */
/** Amplifiers for the voltage across a small resistor, by the letters at the end of their names: by how many times, and up to what frequency. */
type Amp = { gain: number; band: number; /** For a speaker: its output rests at half its supply, comes so close to either end, has this resistance, and it needs from this to that. */ loud?: { short: number; ohms: number; least: number; most: number } };
const AMPS: Record<string, Amp> = { LM386: { gain: 20, band: 300e3, loud: { short: 0.8, ohms: 0.5, least: 4, most: 12 } }, INA180A1: { gain: 20, band: 350e3 }, INA180A2: { gain: 50, band: 210e3 }, INA180A3: { gain: 100, band: 150e3 }, INA180A4: { gain: 200, band: 105e3 } };
export const ampOf = (name: string): Amp | undefined => AMPS[Object.keys(AMPS).find((n) => name.startsWith(n)) ?? ""];
export const SENSORS: Record<string, { at0: number; per: number }> = { MCP9700: { at0: 0.5, per: 0.01 }, MCP9701: { at0: 0.4, per: 0.0195 }, LM35: { at0: 0, per: 0.01 }, LM61: { at0: 0.6, per: 0.01 }, TMP36: { at0: 0.5, per: 0.01 } };
export const warmVolts = (e: Valued, value: number): number => { const { at0, per } = SENSORS[e.chip!.form]!; return Math.max(0, Number((at0 + per * value).toPrecision(9))); };

/** How the values of a slider lie side by side: `of` a value to its place, and back from there. By how many times `from` they are, as a power of ten; what goes evenly, or from nothing, as it is. */
export const isEven = (e: Valued): boolean => e.kind === "VR" || e.kind === "PV" || e.kind === "NTC" || e.kind === "TS" || e.turn === "%" || e.turn === "s" || e.turn === "°C" || e.turn === "cm" || e.turn === "°" || ((e.kind === "V" || e.kind === "I") && e.turn !== "Hz");
export const scaleOf = (e: Valued, from: number, to: number): { long: number; of: (value: number) => number; at: (place: number) => number } =>
  isEven(e) ? { long: to - from, of: (v) => v - from, at: (x) => from + x } : { long: Math.log10(to / from), of: (v) => Math.log10(v / from), at: (x) => from * power(10, x) };

/** What the output of a chip goes between. */
export const showRails = (low: number, high: number): string => (low === 0 ? showValue(high, "V") : low === -high ? `±${showValue(high, "V")}` : `${showValue(low, "V")}–${showValue(high, "V")}`);
/** What a part can stand, in the order voltage, current, heat. */
export const showLimits = (max: { A?: number; V?: number; W?: number; high?: number; low?: number }): string =>
  [...(["V", "A", "W"] as const).flatMap((u) => (max[u] === undefined ? [] : [showValue(max[u], u)])), ...([["High", max.high], ["Low", max.low]] as const).flatMap(([s, v]) => (v === undefined ? [] : [`${s} ${showValue(v, "A")}`]))].join(", ");

export function showValue(value: number, unit: string): string {
  if (unit === "°") return `${Number(value.toPrecision(3))}°`;
  if (value === 0) return `0 ${unit}`.trim();
  if (value < 0) return "-" + showValue(-value, unit);
  if (unit === "°C" || unit === "lx" || unit === "cm") return `${Number(value.toPrecision(3))} ${unit}`;
  if (unit === "F" && value >= 0.9999e-3 && value < 0.0999) return `${Number((value * 1e6).toPrecision(4))} µF`; // as it stands on them
  const [scale, prefix] = SHOW.find(([s]) => value >= s * 0.9999999) ?? SHOW.at(-1)!;
  return `${Number((value / scale).toPrecision(4))} ${prefix}${unit}`.trim();
}
