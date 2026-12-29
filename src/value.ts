// Values as people write them: 4.7k, 4k7, 100n, 100nF, 3.3V. Unlike SPICE, M is mega and m is milli.
const SCALE: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, "µ": 1e-6, "μ": 1e-6, m: 1e-3, "": 1, k: 1e3, K: 1e3, M: 1e6, Meg: 1e6, G: 1e9 };
const SHOW: [number, string][] = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"]];

/** The number in SI units, or null when the text is not a value in this unit. */
export function parseValue(text: string, unit: string): number | null {
  const units = unit === "Ω" ? "Ω|Ω|ohm|R" : unit;
  const m = new RegExp(`^(\\d+(?:\\.\\d+)?|\\.\\d+)(Meg|[pnuµμmkKMG]?)(\\d*)(?:${units})?$`).exec(text);
  if (!m) return null;
  const [, num = "", prefix = "", rest = ""] = m;
  if (rest && (!prefix || num.includes("."))) return null; // 4k7 only
  return Number(`${Number(num)}${rest ? "." + rest : ""}`) * SCALE[prefix]!;
}

/** An element's value as it stands beside it. */
export function showOf(kind: string, value: number, ohms: number | null = null, amps: number | null = null, volts: number | null = null): string {
  if (kind === "Q") return `hFE ${showValue(value, "")}`;
  return ({ M: "Vth ", LED: "Vf " }[kind] ?? "") + showValue(value, UNIT[kind]!) + (ohms === null ? "" : ` ${showValue(ohms, "Ω")}`) + (amps === null ? "" : ` (${showValue(amps, "A")})`) + (volts === null ? "" : ` (${showValue(volts, "V")})`);
}
export const UNIT: Record<string, string | undefined> = { R: "Ω", C: "F", L: "H", LED: "V", Q: "", M: "V", LOAD: "A" };

/** What a part can stand, in the order voltage, current, heat. */
export const showLimits = (max: { A?: number; V?: number; W?: number; high?: number; low?: number }): string =>
  [...(["V", "A", "W"] as const).flatMap((u) => (max[u] === undefined ? [] : [showValue(max[u], u)])), ...([["High", max.high], ["Low", max.low]] as const).flatMap(([s, v]) => (v === undefined ? [] : [`${s} ${showValue(v, "A")}`]))].join(", ");

export function showValue(value: number, unit: string): string {
  if (value === 0) return `0 ${unit}`.trim();
  if (value < 0) return "-" + showValue(-value, unit);
  const [scale, prefix] = SHOW.find(([s]) => value >= s * 0.9999999) ?? SHOW.at(-1)!;
  return `${Number((value / scale).toPrecision(4))} ${prefix}${unit}`.trim();
}
