// Random circuits this arrangement can hold; the same seed gives the same circuit.
function numbers(seed: number) { // mulberry32
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function circuit(seed: number, shifts: boolean): string {
  const r = numbers(seed), int = (n: number) => Math.floor(r() * n), of = <T,>(a: T[]) => a[int(a.length)]!;
  const nets = Array.from({ length: 1 + int(4) }, (_, i) => of(["A", "SDA", "LONG_NET_NAME", "信号"]) + i), lines = ["power VDD 3.3", "power VBUS 5"], refs: string[] = [];
  const add = (kinds: string[], a: string, b: string) => {
    const kind = of(kinds), ref = kind + (refs.length + 1);
    refs.push(ref);
    lines.push([ref, ...(r() < 0.5 ? [a, b] : [b, a]), of(["", { R: "4.7k", C: "100n", L: "10u" }[kind] ?? ""]), of(["", "", "assumed"]), of(["", "", '"配線の容量"', '"a longer note"'])].join(" "));
  };
  for (let i = 1; i < nets.length; i++) add(["R", "C", "L", "D", "LED", "SW"], nets[i - 1]!, nets[i]!);
  nets.forEach((n) => { for (let k = int(3); k > 0; k--) add(["R", "D", "SW", "LED"], of(["VDD", "VBUS"]), n); for (let k = int(3); k > 0; k--) add(["R", "C", "SW", "LED"], n, "GND"); });
  if (nets.length === 1 && !refs.length) add(["R"], nets[0]!, "GND");
  for (let k = int(2); k > 0; k--) add(["C"], "VDD", "GND");
  const q = r() < 0.3;
  if (q) {
    refs.push("Q0"); lines.push(`Q0 COIL ${nets.at(-1)} GND${of(["", " 100"])}`);
    for (let k = int(4); k > 0; k--) add(["L", "R", "D", "LED"], "VDD", "COIL");
    for (let k = int(3); k > 0; k--) { add(["R", "L"], "VBUS", "J" + k); if (r() < 0.4) { add(["LED"], "J" + k, "JJ" + k); add(["D"], "JJ" + k, "COIL"); } else add(["LED", "D", "SW"], "J" + k, "COIL"); }
    for (let k = int(3); k > 0; k--) add(["C", "R"], "COIL", "GND");
  }
  if (r() < 0.6) lines.push(`pin MCU.OUT ${nets[0]} ${of(["open-drain", "output"])} ${of(["", '"中の信号"'])}`);
  if (!q && r() < 0.6) lines.push(`pin SENSOR.IN ${nets.at(-1)} input`);
  if (shifts) lines.push("@layout", ...refs.map((x) => `${x} shift ${int(61) - 30},${int(21) - 10}`));
  return lines.join("\n");
}
