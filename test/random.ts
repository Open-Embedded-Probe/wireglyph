// Random circuits this arrangement can hold; the same seed gives the same circuit.
function numbers(seed: number) { // mulberry32
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function circuit(seed: number, shifts: boolean): string {
  const r = numbers(seed), int = (n: number) => Math.floor(r() * n), of = <T,>(a: T[]) => a[int(a.length)]!;
  const lines = ["power VDD 3.3", "power VBUS 5"], refs: string[] = [], pins: string[] = [];
  const add = (kinds: string[], a: string, b: string) => {
    const kind = of(kinds), ref = kind + (refs.length + 1);
    refs.push(ref);
    lines.push([ref, ...(r() < 0.5 ? [a, b] : [b, a]), of([kind === "LOAD" ? "5V 100mA" : "", { R: "4.7k", C: "100n", L: "10u", LED: "2V 20mA", LOAD: "10mA 3.3V" }[kind] ?? ""]), of(["", "", "assumed", "max 30mA 250mW"]), of(["", "", '"配線の容量"', '"a longer note"'])].join(" "));
  };
  const pin = (part: string, net: string, kinds: string[]) => pins.push(`pin ${part}.P${pins.length} ${net} ${of(kinds)} ${of(["", "", '"中の信号"'])}`);
  for (let row = 1 + int(seed % 3 === 0 ? 5 : 1); row > 0; row--) {
    const nets = Array.from({ length: 1 + int(4) }, (_, i) => `${of(["A", "SDA", "LONG_NET_NAME", "信号"])}${row}_${i}`), before = refs.length;
    for (let i = 1; i < nets.length; i++) if (r() < 0.12) { // a MOSFET that lies between two lines
      const ref = "M" + (100 + refs.length), [a, b] = r() < 0.5 ? [i, i - 1] : [i - 1, i];
      refs.push(ref); lines.push([ref, nets[a], of(["VDD", "VBUS"]), nets[b], of(["", "1.5V", "1.5V 50m"]), of(["", "", "pmos"]), of(["", "", '"a longer note"'])].join(" "));
    } else add(["R", "C", "L", "D", "LED", "SW", "LOAD"], nets[i - 1]!, nets[i]!);
    for (let i = 1; i < nets.length; i++) while (r() < 0.15) add(["R", "C", "L", "D", "LED", "SW", "LOAD"], nets[i - 1]!, nets[i]!); // beside it
    const bare = r() < 0.3; // a wire from one part to another
    if (!bare) nets.forEach((n) => { for (let k = int(3); k > 0; k--) add(["R", "D", "SW", "LED"], of(["VDD", "VBUS"]), n); for (let k = int(3); k > 0; k--) add(["R", "C", "SW", "LED", "LOAD"], n, "GND"); });
    if (refs.length === before) add(["R"], nets[0]!, "GND");
    const q = r() < 0.3, coil = "COIL" + row;
    if (q) {
      const high = r() < 0.4, [top, low] = high ? ["GND", "VBUS"] : ["VBUS", "GND"], name = of(["Q", "M"]) + row; // on a supply, all is the other way up
      refs.push(name); lines.push(`${name} ${coil} ${nets.at(-1)} ${high ? "VDD" : "GND"}${name[0] === "Q" ? of(["", " 100"]) + (high ? " pnp" : "") : of(["", " 1.5V", " 1.5V 50m"]) + (high ? " pmos" : "")}${of(["", "", ' "a longer note"'])}`);
      for (let k = int(4); k > 0; k--) add(["L", "R", "D", "LED", "LOAD"], high ? "GND" : "VDD", coil);
      for (let k = int(3); k > 0; k--) { const j = `J${row}_${k}`; add(["R", "L"], top, j); if (r() < 0.4) { add(["LED"], j, "J" + j); add(["D"], "J" + j, coil); } else add(["LED", "D", "SW"], j, coil); }
      for (let k = int(3); k > 0; k--) add(["C", "R"], coil, low);
      const out = int(4);
      if (out === 0) pin(of(["MCU", "SENSOR"]), coil, ["input", "input", "open-drain"]); else if (out === 1) lines.push("port " + coil);
      else if (out === 2) { // it drives another
        const up = r() < 0.5, two = of(["Q", "M"]) + (200 + row), load = "LOAD" + row;
        refs.push(two); lines.push(`${two} ${load} ${coil} ${up ? "VDD" : "GND"}${two[0] === "Q" ? (up ? " pnp" : "") : up ? " 1.5V pmos" : ""}${of(["", "", ' "a longer note"'])}`);
        for (let k = int(3); k > 0; k--) add(["L", "R", "LED"], up ? "GND" : "VDD", load);
        for (let k = int(3); k > 0; k--) add(["C", "R"], load, up ? "VBUS" : "GND");
        if (r() < 0.4) pin(of(["MCU", "SENSOR"]), load, ["input", "open-drain"]);
      }
    }
    if (r() < 0.6) pin(of(["MCU", "MCU", "SENSOR"]), nets[0]!, ["open-drain", "output"]);
    if (!q && r() < 0.6) pin(of(["MCU", "SENSOR", "SENSOR", "DISPLAY"]), nets.at(-1)!, ["input", "input", "open-drain"]);
    if (!q) for (const part of ["THIRD", "FOURTH"]) if (r() < 0.25) pin(part, nets.at(-1)!, ["input", "input", "open-drain", "output"]);
  }
  for (let k = int(2); k > 0; k--) add(["C"], "VDD", "GND");
  for (const part of ["MCU", "SENSOR", "THIRD", "FOURTH", "MODULE"]) if (r() < 0.2) for (let k = 1 + int(3); k > 0; k--) pin(part, of(["VDD", "GND", "VBUS"]), ["power", "power", "input"]);
  lines.push(...pins);
  for (const part of new Set(pins.map((p) => p.split(/[ .]/)[1]!))) { const as = of(["", " 3.3V", " 3.3V max 3.6V 30mA", " 3.3V max High 10mA Low 20mA"]); if (as) lines.push(`part ${part}${as}`); }
  if (shifts) lines.push("@layout", ...refs.map((x) => `${x} shift ${int(61) - 30},${int(21) - 10}`));
  return lines.join("\n");
}
