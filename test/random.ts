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
  // with numbers of their own, for the rest to stay as it was: chains on a line, and a transistor with something under its emitter
  const s = numbers(seed + 1e6), some = (n: number) => Math.floor(s() * n), one = <T,>(a: T[]) => a[some(a.length)]!;
  const more = (kinds: string[], a: string, b: string) => {
    const kind = one(kinds), ref = kind + (refs.length + 1);
    refs.push(ref);
    lines.push([ref, ...(s() < 0.5 ? [a, b] : [b, a]), { R: "4.7k", C: "100n", LED: "2V", LOAD: "10mA 3.3V" }[kind] ?? "", one(["", "", "assumed", '"配線の容量"'])].join(" "));
  };
  const chains = (net: string, most: number) => { for (let k = some(most); k > 0; k--) { const j = `K${refs.length}`, end = one(["GND", "GND", "VDD"]); more(["R"], net, j); if (s() < 0.3) { more(["D"], j, "J" + j); more(["LED"], "J" + j, end); } else more(["LED", "SW"], j, end); } };
  const out = (part: string, net: string, kinds: string[]) => pins.push(`pin ${part}.P${pins.length} ${net} ${one(kinds)}`);
  if (s() < 0.35) {
    const net = one(["N", "LINE", "信号"]) + "8", far = s() < 0.5 ? net : net + "_2";
    chains(net, 4); more(["R", "SW"], net, "GND");
    if (far !== net) { more(["R"], net, far); chains(far, 3); }
    if (s() < 0.7) out("MCU", net, ["output", "open-drain"]);
    if (s() < 0.5) out("SENSOR", far, ["input", "analog"]);
  }
  if (s() < 0.35) {
    const high = s() < 0.35, bare = s() < 0.3, [up, low] = high ? ["GND", "VDD"] : ["VDD", "GND"], ref = one(["Q9", "M9"]), base = s() < 0.5 ? "B9" : "IN9", c = bare ? up : "C9", e = one(["E9", "SENSE9"]);
    if (base === "B9") { more(["R"], "IN9", base); chains("IN9", 3); }
    out("MCU", "IN9", ["output"]);
    refs.push(ref); lines.push(`${ref} ${c} ${base} ${e}${high ? (ref === "Q9" ? " pnp" : " 1.5V pmos") : ""}${one(["", ' "a longer note"'])}`);
    if (!bare) { for (let k = 1 + some(2); k > 0; k--) more(["R", "LED", "LOAD"], up, c); for (let k = some(3) - 1; k > 0; k--) more(["C", "R"], c, low); }
    for (let k = 1 + some(2); k > 0; k--) more(["R", "C", "LED"], e, low);
    for (let k = some(3) - 1; k > 0; k--) more(["R"], e, up);
    chains(e, 2);
    const end = s() < 0.4 ? "F9" : e;
    if (end !== e) { more(["R"], e, end); more(["C"], end, "GND"); }
    const to = some(4);
    if (to === 0) out(one(["MCU", "SENSOR"]), end, ["input", "analog"]); else if (to === 1) lines.push("port " + end); else if (to === 2 && !bare) out("SENSOR", c, ["input"]);
  }
  if (s() < 0.35) { // two on one collector, or a bridge of four
    const one_ = s() < 0.5, bridge = s() < 0.5, kinds = one_ ? ["M"] : ["M", "Q"];
    const pair = (n: number, x: string) => {
      const up = one_ ? `IN${n}` : `UP${n}`, low = one_ ? up : `LOW${n}`, kind = one(kinds), other = one(kinds);
      refs.push(`${kind}${n}1`, `${other}${n}2`);
      lines.push(`${kind}${n}1 ${x} ${up} VDD ${kind === "Q" ? "pnp" : "pmos"}${one(["", ' "a longer note"'])}`, `${other}${n}2 ${x} ${low} GND${one(["", ' "a longer note"'])}`);
      if (s() < 0.4) more(["R"], "VDD", up);
      if (s() < 0.4) more(["R", "C"], low, "GND");
      if (s() < 0.3) { more(["R"], low, `S${n}`); if (s() < 0.8) out(one(["MCU", "SENSOR"]), `S${n}`, ["output", "open-drain"]); }
      else if (s() < 0.8) out("MCU", low, ["output"]);
      if (!one_ && s() < 0.8) out("MCU", up, ["output", "open-drain"]);
    };
    pair(70, "XA");
    if (bridge) { pair(80, "XB"); more(["R", "LOAD", "LED", "SW"], "XA", "XB"); }
    else {
      for (let k = some(3); k > 0; k--) more(["R", "LED", "LOAD", "C"], "XA", "GND");
      for (let k = some(3); k > 0; k--) more(["R", "LED"], "VDD", "XA");
      chains("XA", 3);
      const to = some(3);
      if (to === 0) out("SENSOR", "XA", ["input"]); else if (to === 1) lines.push("port XA");
    }
  }
  // and again: what goes on from a collector, to a part or to the base of another transistor
  const w = numbers(seed + 2e6), upTo = (n: number) => Math.floor(w() * n), any = <T,>(a: T[]) => a[upTo(a.length)]!;
  const also = (kinds: string[], a: string, b: string) => {
    const kind = any(kinds), ref = kind + (refs.length + 1);
    refs.push(ref);
    lines.push([ref, ...(w() < 0.5 ? [a, b] : [b, a]), { R: "4.7k", C: "100n", L: "10u", LED: "2V", LOAD: "10mA 3.3V" }[kind] ?? "", any(["", "", "assumed", '"配線の容量"'])].join(" "));
  };
  if (w() < 0.4) {
    let base = "T60";
    also(["R"], "S60", base); if (w() < 0.8) pins.push(`pin MCU.P${pins.length} S60 output`);
    for (let n = 61, left = 1 + upTo(3); left > 0; n++, left--) {
      const two = w() < 0.25, high = !two && w() < 0.4, kind = two ? "M" : any(["Q", "M"]), c = `C${n}`, low = high ? "VDD" : "GND", up = high ? "GND" : "VDD", e = !two && w() < 0.25 ? `E${n}` : low;
      if (two) { refs.push(`M${n}9`); lines.push(`M${n}9 ${c} ${base} VDD pmos`); }
      refs.push(kind + n); lines.push(`${kind}${n} ${c} ${base} ${e}${high ? (kind === "Q" ? " pnp" : " pmos") : ""}${any(["", ' "a longer note"'])}`);
      if (e !== low) { also(["R"], e, low); if (w() < 0.5) also(["C", "LED"], e, low); }
      for (let k = upTo(3); k > 0; k--) also(["R", "LED", "LOAD"], up, c);
      for (let k = upTo(3) - 1; k > 0; k--) also(["R", "C"], c, low);
      let at = c;
      for (let k = 1 + upTo(2); k > 0; k--) {
        const to = `${any(["D", "LONG_NAME", "信号"])}${n}_${k}`;
        also(["R", "L", "C", "D", "SW", "LED", "LOAD"], at, to); if (w() < 0.2) also(["R", "D"], at, to);
        for (let i = upTo(3); i > 0; i--) also(["R", "C", "LED"], to, "GND");
        for (let i = upTo(3); i > 0; i--) also(["R", "D"], "VBUS", to);
        if (k > 1 || w() < 0.4) also(["R"], to, "GND");
        at = to;
      }
      base = at;
    }
    if (w() < 0.6) pins.push(`pin ${any(["SENSOR", "MCU"])}.P${pins.length} ${base} ${any(["input", "analog"])}`); else lines.push("port " + base);
  }
  // and pairs whose gates others drive, alone or as the halves of a bridge
  const v = numbers(seed + 3e6), below3 = (n: number) => Math.floor(v() * n);
  if (v() < 0.35) {
    const bridge = v() < 0.5, way = below3(4), r1 = v() < 0.4, r2 = v() < 0.4, foot = bridge && v() < 0.5 ? "SNS9" : "GND";
    const put = (ref: string, rest: string) => { refs.push(ref); lines.push(`${ref} ${rest}${v() < 0.2 ? ' "a longer note"' : ""}`); };
    for (const n of bridge ? [1, 2] : [1]) {
      const out = `Y${n}`, gate = `GY${n}`, low = way === 1 ? gate : `HY${n}`, kind = way !== 1 && v() < 0.3 ? "Q" : "M", part = () => pins.push(`pin ${v() < 0.8 ? "MCU" : "SENSOR"}.P${pins.length} `);
      put(`${kind}${n}901`, `${out} ${gate} VBUS ${kind === "Q" ? "pnp" : "pmos"}`); put(`M${n}902`, `${out} ${low} ${foot}`);
      const driver = (to: string, k: number, series: boolean) => { // on `to` straight, or over a resistor
        const at = series ? to + "C" : to, base = `BY${n}${k}`;
        put(`Q${n}91${k}`, `${at} ${base} GND`); put(`R${n}92${k}`, `IY${n}${k} ${base} 4.7k`);
        if (series) put(`R${n}93${k}`, `${at} ${to} 1k`);
        for (let i = 1 + below3(2); i > 0; i--) put(`R${n}94${k}${i}`, `VBUS ${to} 10k`);
        if (v() < 0.85) { part(); pins[pins.length - 1] += `IY${n}${k} output`; }
      };
      if (way !== 3) driver(gate, 0, r1);
      else if (v() < 0.9) { part(); pins[pins.length - 1] += `${gate} output`; }
      if (way >= 2) driver(low, 1, r2);
      else if (way === 0 && v() < 0.9) { part(); pins[pins.length - 1] += `${low} output`; }
      if (!bridge) { for (let i = below3(3); i > 0; i--) put(`LOAD${n}95${i}`, `${out} GND 10mA 3.3V`); if (v() < 0.4) { put(`L${n}960`, `${out} Z${n} 10u`); put(`C${n}961`, `Z${n} GND 1u`); if (v() < 0.5) { part(); pins[pins.length - 1] += `Z${n} input`; } } else if (v() < 0.4) { part(); pins[pins.length - 1] += `${out} input`; } }
    }
    if (bridge) put("L970", `${v() < 0.5 ? "Y1 Y2" : "Y2 Y1"} 1m 10`);
    if (foot !== "GND") { // a line under both halves
      for (let i = 1 + below3(3); i > 0; i--) put(`R98${i}`, `${foot} GND 1`);
      let at = foot; const to = below3(4);
      for (let i = below3(3); i > 0; i--) { put(`R99${i}`, `${at} AD${i} 1k`); at = `AD${i}`; if (v() < 0.6) put(`C99${i}`, `${at} GND 100n`); if (v() < 0.3 && to < 2) put(`D99${i}`, `${at} VDD`); }
      if (to < 2) pins.push(`pin ${to ? "MCU" : "SENSOR"}.P${pins.length} ${at} analog`); else if (to === 2) lines.push("port " + at);
    }
  }
  // and what is on the two ends of a bridge: side by side with what is between them, and to a supply or to ground
  const u = numbers(seed + 4e6), few = (n: number) => Math.floor(u() * n);
  for (const [a, b] of [["XA", "XB"], ["Y1", "Y2"]] as const) if (u() < 0.6 && lines.some((l) => l.startsWith("M") || l.startsWith("Q") ? l.split(" ")[1] === b : false)) {
    const put = (kind: string, from: string, to: string) => {
      const ref = kind + (refs.length + 1000);
      refs.push(ref);
      lines.push([ref, ...(u() < 0.5 ? [from, to] : [to, from]), { R: "4.7k", C: "100n", LED: "2V", LOAD: "10mA 3.3V" }[kind] ?? "", ["", "", "assumed", '"配線の容量"', '"a longer note"'][few(5)]].join(" "));
    }, kind = (all: string[]) => all[few(all.length)]!;
    for (let k = few(3); k > 0; k--) put(kind(["R", "C", "LED", "SW", "LOAD", "D"]), a, b);
    for (const end of [a, b]) for (let k = few(4); k > 0; k--) {
      const to = u() < 0.5 ? "GND" : u() < 0.5 ? "VDD" : "VBUS", mid = `W${refs.length}`;
      if (u() < 0.25) { put("R", end, mid); put(kind(["C", "LED"]), mid, to); } else put(kind(["D", "R", "LED", "SW"]), end, to);
    }
  }
  // a row that begins at the wiper of a potentiometer, and diodes that let a current through backwards
  const p = numbers(seed + 5e6), up = (n: number) => Math.floor(p() * n);
  if (p() < 0.3) {
    const wiper = ["POT", "LONG_WIPER_NAME", "音量"][up(3)]!, [a, b] = [["VDD", "GND"], ["GND", "VBUS"], ["VBUS", "VDD"], ["VDD", "VBUS"]][up(4)]!, put = (kind: string, rest: string) => { const ref = kind + (refs.length + 2000); refs.push(ref); lines.push(`${ref} ${rest}${["", "", ' "a longer note"', " max 250mW", " assumed"][up(5)]}`); };
    put("VR", `${a} ${wiper} ${b} 10k${p() < 0.5 ? " 30%" : ""}`);
    let at = wiper;
    for (let k = up(3); k > 0; k--) { put("R", `${at} ${wiper}${k} 1k`); at = `${wiper}${k}`; }
    for (let k = up(3); k > 0; k--) put("C", `${p() < 0.5 ? at : wiper} GND 1u`);
    for (let k = up(3); k > 0; k--) put("D", `GND ${p() < 0.5 ? at : wiper} 5.1V`);
    for (let k = up(2); k > 0; k--) put("D", `${at} VDD`);
    const to = up(5);
    if (to < 2) pins.push(`pin ${to ? "MCU" : "SENSOR"}.P${pins.length} ${at} analog`); else if (to === 2) lines.push("port " + at);
    else if (to === 3) { pins.push(`pin SENSOR.P${pins.length} ${at} analog`, `pin THIRD.P${pins.length + 1} ${at} input`); }
    else { const q = `Q${refs.length + 2000}`; refs.push(q); lines.push(`${q} CP ${at} GND`); put("LOAD", "VBUS CP 100mA 5V"); }
  }
  // and lines that part again and again: over elements, to pins and to transistors, from a pin or from a collector
  const q = numbers(seed + 6e6), max = (n: number) => Math.floor(q() * n), pick = <T,>(a: T[]) => a[max(a.length)]!;
  if (q() < 0.35) {
    let left = 3 + max(6), n = 0; // so many branches
    const put = (kind: string, rest: string) => { const ref = kind + (refs.length + 3000); refs.push(ref); lines.push(`${ref} ${rest}${pick(["", "", ' "a longer note"', " assumed"])}`); };
    const value: Record<string, string> = { R: "4.7k", C: "100n", L: "10u", LED: "2V", LOAD: "10mA 3.3V", D: "", SW: "" };
    const some2 = (kinds: string[], a: string, b: string) => { const kind = pick(kinds); put(kind, `${q() < 0.5 ? `${a} ${b}` : `${b} ${a}`} ${value[kind]}`); };
    const drive = (base: string, deep: number) => {
      const high = q() < 0.3, kind = pick(["Q", "M"]), c = `CT${n++}`, e = q() < 0.2 ? `ET${n++}` : high ? "VDD" : "GND", loads = 1 + max(2);
      put(kind, `${c} ${base} ${e}${high ? (kind === "Q" ? " pnp" : " pmos") : ""}`);
      if (e.startsWith("ET")) { some2(["R"], e, high ? "VDD" : "GND"); if (q() < 0.4) pins.push(`pin SENSOR.P${pins.length} ${e} analog`); else if (!high && q() < 0.4) grow(e, 3); }
      for (let k = loads; k > 0; k--) some2(["R", "LED", "LOAD"], high ? "GND" : "VBUS", c);
      if (deep < 3 && q() < 0.4) grow(c, deep + 1);
    };
    const grow = (net: string, deep: number) => {
      for (let k = max(3); k > 0; k--) some2(["R", "C", "LED"], net, pick(["GND", "GND", "VDD"]));
      const ways = Math.min(left, max(4));
      left -= ways;
      for (let k = 0; k < ways; k++) {
        const to = q();
        if (to < 0.25) pins.push(`pin ${pick(["MCU", "SENSOR", "THIRD"])}.P${pins.length} ${net} ${pick(["input", "analog"])}`);
        else if (to < 0.45) drive(net, deep);
        else { const far = `${pick(["T", "LONG_BRANCH", "信号"])}_${n++}`; some2(["R", "L", "D", "SW", "LED"], net, far); if (q() < 0.15) some2(["R", "C"], net, far); if (deep < 4) grow(far, deep + 1); }
      }
    };
    if (q() < 0.6) { pins.push(`pin MCU.P${pins.length} TREE output`); grow("TREE", 0); }
    else { some2(["R"], "TB", "TIN"); pins.push(`pin MCU.P${pins.length} TIN output`); put("Q", "TREE TB GND"); some2(["R"], "VDD", "TREE"); grow("TREE", 0); }
  }
  if (q() < 0.15) { // a matrix of keys, or of LEDs, some of them missing, with or without their diodes
    const across = 2 + max(3), down = 2 + max(3), odd = q() < 0.5, kept = q() < 0.3 ? max(across * down) : -1;
    for (let i = 0; i < across; i++) for (let j = 0; j < down; j++) if (i * down + j !== kept || across * down < 6) {
      const light = !odd && (across + down) % 3 === 0, ref = `${light ? "LED" : "SW"}${refs.length + 5000}`, word = pick(["", "", "", ' "a longer note"']);
      refs.push(ref);
      if (odd && q() < 0.7) { const mid = `${pick(["_", "KEY"])}${i}${j}`, d = `D${refs.length + 5000}`; refs.push(d); lines.push(`${ref} ROW${i} ${mid}${word}`, `${d} ${q() < 0.8 ? `COL${j} ${mid}` : `${mid} COL${j}`}`); }
      else lines.push(`${ref} ${q() < 0.5 ? `ROW${i} COL${j}` : `COL${j} ROW${i}`}${light ? " 2V" : ""}${word}`);
    }
    for (let j = 0; j < down; j++) if (q() < 0.8) { const ref = `R${refs.length + 5000}`; refs.push(ref); lines.push(`${ref} ${pick(["VDD", "VBUS"])} COL${j} 10k${pick(["", "", ' "a longer note"'])}`); }
    for (let i = 0; i < across; i++) if (q() < 0.9) pins.push(`pin MCU.P${pins.length} ROW${i} open-drain`);
    const w = numbers(seed + 8e7), through = w() < 0.4; // a resistor on the way to the pin, in most columns
    for (let j = 0; j < down; j++) if (q() < 0.9) {
      const part = q() < 0.9 ? "MCU" : "SENSOR", ref = `R${refs.length + 5000}`, led = through && w() < 0.8;
      if (led) { refs.push(ref); lines.push(`${ref} ${w() < 0.5 ? `COL${j} FAR${j}` : `FAR${j} COL${j}`} 220${w() < 0.2 ? ' "a longer note"' : ""}`); }
      pins.push(`pin ${part}.P${pins.length} ${led ? "FAR" : "COL"}${j} input`);
    } else lines.push(`port COL${j}`);
  }
  if (q() < 0.2) { const ref = "D" + (refs.length + 4000); refs.push(ref); lines.push(`${ref} ${q() < 0.5 ? "VDD VBUS" : "VBUS VDD"}${pick(["", ' "a longer note"', " assumed"])}`); }
  for (let k = int(2); k > 0; k--) add(["C"], "VDD", "GND");
  for (const part of ["MCU", "SENSOR", "THIRD", "FOURTH", "MODULE"]) if (r() < 0.2) for (let k = 1 + int(3); k > 0; k--) pin(part, of(["VDD", "GND", "VBUS"]), ["power", "power", "input"]);
  lines.push(...pins);
  for (const part of new Set(pins.map((p) => p.split(/[ .]/)[1]!))) { const as = of(["", " 3.3V", " 3.3V max 3.6V 30mA", " 3.3V max High 10mA Low 20mA"]); if (as) lines.push(`part ${part}${as}`); }
  if (shifts) lines.push("@layout", ...refs.map((x) => `${x} shift ${int(61) - 30},${int(21) - 10}`));
  return lines.join("\n");
}

/** Anything on any net, which may not be drawn; but what is drawn is to be right. */
export function tangle(seed: number): string {
  const r = numbers(seed + 7e6), int = (n: number) => Math.floor(r() * n), of = <T,>(a: T[]) => a[int(a.length)]!;
  const nets = ["A", "B", "SDA", "LONG_NET_NAME", "信号", "F"].slice(0, 3 + int(4)), any = (not: string[] = []) => of(nets.filter((n) => !not.includes(n)));
  const lines = ["power VDD 3.3", "power VBUS 5"], word = () => of(["", "", "", ' "a longer note"']);
  for (let k = 1; k <= 3 + int(7); k++) {
    const kind = r(), a = any(), b = any([a]);
    if (kind < 0.3) { const up = r() < 0.3, q = r() < 0.5; lines.push(`${q ? "Q" : "M"}${k} ${a} ${b} ${r() < 0.2 ? any([a, b]) : up ? "VDD" : "GND"}${up ? (q ? " pnp" : " pmos") : ""}${word()}`); }
    else if (kind < 0.34) lines.push(`VR${k} ${kind < 0.32 ? "VDD" : b} ${a} ${kind < 0.33 ? "GND" : any([a, b])} 10k${word()}`);
    else { const [name, value] = of([["R", "4.7k"], ["R", "1k"], ["C", "100n"], ["L", "10u"], ["D", ""], ["LED", "2V"], ["SW", ""], ["LOAD", "10mA 3.3V"]]) as [string, string], to = r() < 0.55 ? b : of(["VDD", "VBUS", "GND", "GND"]); lines.push(`${name}${k} ${r() < 0.5 ? `${a} ${to}` : `${to} ${a}`} ${value}${word()}`); }
  }
  for (let k = int(4); k > 0; k--) lines.push(`pin ${of(["MCU", "MCU", "SENSOR"])}.P${k} ${any()} ${of(["input", "input", "output", "analog", "open-drain"])}`);
  if (r() < 0.2) lines.push(`port ${any()}`);
  return lines.join("\n");
}

/** Chips wired as they usually are, one after another, with other things on the lines between them. */
export function chips(seed: number): string {
  const r = numbers(seed + 8e6), int = (n: number) => Math.floor(r() * n), of = <T,>(a: T[]) => a[int(a.length)]!, word = () => of(["", "", "", ' "a longer note"', " assumed"]);
  const lines = ["power VDD 3.3", "power VBUS 5"], values: Record<string, string> = { R: "4.7k", C: "100n", L: "10u", LED: "2V", LOAD: "10mA 3.3V", D: "", SW: "" };
  let n = 0, pins = 0;
  const put = (kind: string, rest: string) => { lines.push(`${kind}${++n} ${rest}${word()}`); }, two = (kinds: string[], a: string, b: string) => { const kind = of(kinds); put(kind, `${r() < 0.5 ? `${a} ${b}` : `${b} ${a}`} ${values[kind]}`); };
  const pin = (net: string, kinds: string[], parts = ["MCU", "MCU", "SENSOR"]) => { lines.push(`pin ${of(parts)}.P${++pins} ${net} ${of(kinds)}`); };
  const rails = () => of(["", " 5V", " 5V", " ±12V", " -5V 5V", " 5V out 3.5V"]);
  /** A net at some voltage in between: a supply, ground, a divider or a pin. */
  const level = (): string => {
    const how = int(5), net = `${of(["REF", "LONG_LEVEL", "基準"])}${n}`;
    if (how < 2) return ["GND", "VDD"][how]!;
    if (how === 2) pin(net, ["output", "analog"]); else { two(["R"], "VDD", net); if (how === 3) two(["R", "C", "D"], net, "GND"); else { two(["R"], net, "GND"); two(["C"], net, "GND"); } }
    return net;
  };
  const between = (net: string) => { for (let k = int(3); k > 0; k--) two(["R", "C", "LED", "LOAD"], net, of(["GND", "GND", "VDD"])); };
  for (let row = 1 + int(2); row > 0; row--) {
    let at = `IN${row}`;
    const start = int(6);
    if (start < 3) pin(at, ["output", "open-drain"], ["MCU", "SENSOR"]); else if (start === 3) lines.push(`port ${at}`); else if (start === 4) { two(["R", "SW"], "VDD", at); two(["R", "SW"], at, "GND"); } else { two(["C"], `S${row}`, at); two(["R"], at, "GND"); pin(`S${row}`, ["output"], ["SENSOR"]); }
    for (let left = 1 + int(4); left > 0; left--) {
      const to = `${of(["OUT", "OUT", "A_LONG_NAME", "信号"])}${row}_${left}`, fb = `FB${n}`, what = int(11);
      if (what === 0) put("OP", `${to} ${at} ${to}${rails()}`);
      else if (what === 1) { put("OP", `${to} ${at} ${fb}${rails()}`); two(["R"], to, fb); if (r() < 0.8) two(["R"], fb, of(["GND", "GND", "VDD", `BASE${n}`])); if (r() < 0.3) two(["C", "D"], to, fb); }
      else if (what === 2) { put("OP", `${to} ${level()} ${fb}${rails()}`); two(["R", "C"], at, fb); for (let k = 1 + int(3); k > 0; k--) two(["R", "C", "D"], fb, to); for (let k = int(3) - 1; k > 0; k--) { const other = `ADD${n}`; two(["R"], other, fb); pin(other, ["output"]); } }
      else if (what === 3) { const swap = r() < 0.5, ref = level(); put("CMP", `${to} ${swap ? `${at} ${ref}` : `${ref} ${at}`} 5V${of(["", " open-drain"])}`); if (swap && r() < 0.5) two(["R"], to, at); if (r() < 0.6) two(["R"], "VDD", to); }
      else if (what === 4) put(of(["NOT", "BUF"]), `${to} ${at}${of(["", " 3.3V", " 3.3V schmitt", " 3.3V open-drain"])}`);
      else if (what === 5) { const other = of([at, `EN${n}`, "VDD"]); if (other.startsWith("EN")) pin(other, ["output"]); put(of(["NAND", "NOR", "AND", "OR", "XOR", "XNOR"]), `${to} ${r() < 0.5 ? `${at} ${other}` : `${other} ${at}`} 3.3V${of(["", " schmitt"])}`); }
      else if (what === 6) { const a = `AN${n}`; two(["R"], at, a); const low = r() < 0.6; put("PC", `${a} GND ${low ? `${to} GND` : `VDD ${to}`}${of(["", " 50%"])}`); two(["R"], low ? "VDD" : "GND", to); }
      else if (what === 7) { put("REG", `${to} ${r() < 0.5 ? "VBUS" : at} 3.3V${of(["", " drop 1V"])}`); for (let k = int(3); k > 0; k--) two(["C"], of(["VBUS", to]), "GND"); }
      else if (what === 8) { const c = `CC${n}`; two(["R"], at, `B${c}`); put("Q", `${to} B${c} GND`); two(["R", "LED", "LOAD"], "VDD", to); }
      else if (what === 9) { const x = `X${n}`, p = `P${n}`; two(["R"], at, x); two(["R"], x, p); two(["C"], x, to); two(["C"], p, "GND"); put("OP", `${to} ${p} ${to}${rails()}`); }
      else { two(["R", "L"], at, to); two(["C"], to, "GND"); }
      between(to); at = to;
    }
    const end = int(4);
    if (end < 2) pin(at, ["input", "analog"], ["MCU", "SENSOR"]); else if (end === 2) lines.push(`port ${at}`);
  }
  return lines.join("\n");
}
/** Chips among anything, on any net. */
export function chipTangle(seed: number): string {
  const r = numbers(seed + 9e6), int = (n: number) => Math.floor(r() * n), of = <T,>(a: T[]) => a[int(a.length)]!;
  const text = tangle(seed).split("\n"), nets = ["A", "B", "SDA", "LONG_NET_NAME", "信号", "F"].slice(0, 3 + int(4)), any = (not: string[] = []) => of(nets.filter((n) => !not.includes(n))), end = (not: string[] = []) => (r() < 0.75 ? any(not) : of(["VDD", "VBUS", "GND"].filter((n) => !not.includes(n))));
  for (let k = 1 + int(4); k > 0; k--) {
    const out = any(), what = int(6), word = of(["", "", "", ' "a longer note"', " assumed"]);
    if (what < 2) { const p = end([out]); text.push(`${what ? of(["OP", "CMP"]) : "OP"}10${k} ${out} ${p} ${end([p])}${of(["", " 5V", " ±12V"])}${word}`); }
    else if (what === 2) text.push(`${of(["NOT", "BUF"])}10${k} ${out} ${end([out])} 3.3V${of(["", " schmitt", " open-drain"])}${word}`);
    else if (what === 3) text.push(`${of(["NAND", "NOR", "AND", "OR", "XOR", "XNOR"])}10${k} ${out} ${end([out])} ${end([out])} 3.3V${word}`);
    else if (what === 4) text.push(`${["TS", "REG", "ID"][k % 3]}10${k} ${out} ${of(["VDD", "VBUS", any([out])])} ${["MCP9700", of(["3.3V", "3.3V LM1117", "7805"]), "CH213"][k % 3]}${word}`);
    else { const a = end(), c = end(); text.push(`PC10${k} ${a} ${end([a])} ${c} ${end([c])}${word}`); }
  }
  return text.join("\n");
}
/** The same circuit with some of its two-ended parts others of the kind: sources, a battery, a sensor, a fuse, a Schottky diode, a capacitor with a + end, a JFET, a transformer, a common-mode choke, a motor, a lamp, a buzzer, a speaker, a crystal, an analog switch, an amplifier of a fixed gain, a TVS diode, a phototransistor, a photodiode, a flip-flop, a timer, a ferrite bead, an IGBT, an SSR. */
export function others(seed: number, text: string): string {
  const r = numbers(seed + 1e7), of = <T,>(a: T[]) => a[Math.floor(r() * a.length)]!;
  const values: Record<string, string[]> = {
    R: ["NTC 10k 40C", "LDR 10k 100lx", "F 500mA", "R", "R", "V 5V"], C: ["C polar", "C polar", "I 1mA", "C"], D: ["D schottky", "D schottky", "D"], L: ["F 1A", "L", "V 1.65V ±1V 1kHz"],
    LOAD: ["PV 6V 100mA 50%", "BAT 3V 10", "V ±1V 1kHz", "V 5V", "I 2mA ±1mA 1kHz", "I 20mA", "LDR 5k"], LED: ["LDR 10k", "LED", "LED"], SW: ["F 200mA", "SW", "SW", "NTC 10k"],
  };
  // a base, a gate or a wiper on a supply, on GND or on another end
  const held = (line: string) => { const m = /^((?:Q|M|J|VR)\d+) (\S+) (\S+) (\S+)(.*)$/.exec(line); return m && w() < 0.15 ? `${m[1]} ${m[2]} ${["GND", "VDD", m[2], m[4]][Math.floor(w() * 4)]} ${m[4]}${m[5]}` : line; }, w = numbers(seed + 2e7);
  const x = numbers(seed + 3e7), over = (line: string) => { const m = /^VR(\d+ \S+ \S+ \S+) [\d.]+k?(?: \d+%)?(.*)$/.exec(line); return m && x() < 0.4 ? `SPDT${m[1]}${m[2]}` : line; };
  // contacts that a coil moves
  const u = numbers(seed + 5e7), coil = /^(L\d\S*) /m.exec(text)?.[1], relays = (line: string, _k: number, all: string[]) => { const m = /^(SW\d\S* \S+ \S+|SPDT\d\S* \S+ \S+ \S+)(.*)$/.exec(line); return m && coil && all.some((l) => l.startsWith(`${coil} `)) && u() < 0.4 ? `${m[1]} by ${coil} 50mA${m[2]}` : line; };
  // a supply under ground
  const z = numbers(seed + 4e7), sinks = z() < 0.3, under = (line: string) => (sinks && !/^p(ower|art|ort)/.test(line) && z() < 0.4 ? line.replaceAll(" GND", " VEE") : line);
  const s = numbers(seed + 8e7);
  // what is wired to a microcontroller besides
  const y = numbers(seed + 6e7), wired: Record<string, string[]> = { LOAD: ["MOT 6V 100mA 1A", "MOT 3V 80mA 800mA 20ms", "LAMP 100mA 5V", "BZ 20mA 5V"], R: ["SPK 8"], C: ["X 16MHz"], L: ["MOT 6V 100mA 1A"] };
  const used = (line: string, _k: number, all: string[]) => { const m = /^(R|C|L|LOAD)(\d\S*) (\S+ \S+)(.*)$/.exec(line); if (!m || y() >= (m[1] === "LOAD" || m[1] === "L" ? 0.5 : 0.1) || all.some((l) => l.includes(`by ${m[1]}${m[2]} `))) return line; const [now, ...own] = wired[m[1]!]![Math.floor(y() * wired[m[1]!]!.length)]!.split(" "); return `${now}${m[2]} ${m[3]} ${own.join(" ")}${/( "[^"]*")?\s*$/.exec(m[4]!)![0]}`; };
  // and what a voltage or light moves
  const p = numbers(seed + 7e7), nets = [...new Set([...text.matchAll(/^(?:pin \S+|[RC]\d\S*) (\S+)/gm)].map((m) => m[1]!).filter((n) => n !== "GND"))], later = (line: string, _k: number, all: string[]) => {
    const m = /^([A-Z]+)(\d\S*) (.*)$/.exec(line), words = /( "[^"]*")?\s*$/.exec(line)![0];
    if (!m || p() >= (/^(N?AND|N?OR|XOR|PC)$/.test(m[1]!) ? 0.6 : 0.25)) return line;
    const [, kind, n, rest] = m as unknown as [string, string, string, string], [a, b, c, d] = rest.split(" ");
    if ((kind === "SW" || kind === "SPDT") && nets.length && !rest.includes(" by ")) return `${kind}${n} ${a} ${b}${kind === "SPDT" ? ` ${c}` : ""} by ${nets[Math.floor(p() * nets.length)]} 1.5V${p() < 0.5 ? " 70" : ""}${words}`;
    if (kind === "OP") return `AMP${n} ${a} ${b} ${c} 50${p() < 0.5 ? " 3.3V" : ""}${words}`;
    if (kind === "NAND" || kind === "NOR" || kind === "AND" || kind === "XOR") { const last = p() < 0.7 && nets.length ? ` ${[b, c, nets[Math.floor(p() * nets.length)]][Math.floor(p() * 3)]}` : ""; return `${p() < 0.5 ? "TMR" : "DFF"}${n} ${a} ${b} ${c}${last}${words}`; }
    if (kind === "PC") return /^(GND|V\w+)$/.test(c!) || c === a || c === b ? line : `${p() < 0.5 ? "TMR" : "DFF"}${n} ${c} ${a} ${b} ${p() < 0.5 ? d : p() < 0.5 ? a : b}${words}`;
    if (kind === "M" && !/pmos/.test(rest) && ![a, b, c].some((n, k, all) => all.indexOf(n) !== k)) return `IGBT${n} ${a} ${b} ${c}${p() < 0.5 ? " 5V 1.7V 20A" : ""}${words}`;
    if (kind === "L") return p() < 0.5 && !all.some((l) => l.includes(` by L${n} `)) ? `FB${n} ${a} ${b} 600${words}` : line;
    if (kind === "D") return `${p() < 0.5 ? `${Number(n) % 3 ? "TVS" : "DIAC"}${n} ${a} ${b} ${Number(n) % 3 ? 6 : 12}V` : `PD${n} ${a} ${b} 1uA 300lx`}${words}`;
    return kind === "LED" || (kind === "R" && p() < 0.3) ? `PT${n} ${a} ${b} 30uA${words}` : line;
  };
  return text.split("\n").map((line) => {
    const g = /^Q(\d\S*) (\S+ \S+ \S+)(?: npn)?(( "[^"]*")?)\s*$/.exec(line);
    if (g && y() < 0.25) return `${["SCR", "TRIAC", "REF"][Math.floor(y() * 3)]}${g[1]} ${g[2]}${g[3]}`;
    const q = /^(M|PC)(\d+) (\S+ \S+ \S+)( pmos| [\d.]+V.*?pmos)?(.*)$/.exec(line);
    if (q && r() < 0.5) { const words = /( assumed)?( "[^"]*")?\s*$/.exec(line)![0]; return q[1] === "M" ? `J${q[2]} ${q[3]}${q[4] ? " pjf" : ""}${of(["", " -2V", " 1V 3mA"])}${words}` : ((ends, turns) => `${Number(q[2]) % 2 && new Set(ends).size === 4 ? `CMC${q[2]} ${ends.join(" ")} 10u` : `T${q[2]} ${ends.join(" ")} ${turns}`}${words}`)(line.split(" ").slice(1, 5), of(["10:1", "1:2 1m"])); }
    const m = /^(R|C|D|L|LOAD|LED|SW)(\d\S*) (\S+) (\S+)(.*)$/.exec(line);
    if (!m || (m[1] === "D" && /^ *\d/.test(m[5]!))) return line; // a Zener diode stays one
    const [, kind, n, a, b, rest] = m as unknown as [string, string, string, string, string, string], [now, ...own] = of(values[kind]!).split(" "), words = /( (assumed|max [^"]*?))*( "[^"]*")?\s*$/.exec(rest)![0];
    return now === kind ? `${line.trimEnd().replace(/( assumed| max| "|$)/, (w) => (own.length ? ` ${own.join(" ")}` : "") + w)}` : `${now}${n} ${a} ${b} ${own.join(" ")}${words}`;
  }).map((line) => { // and one that light turns on
    const m = /^PC(\d+) (\S+ \S+ \S+ \S+)(?: \d+%)?(.*)$/.exec(line);
    return m && s() < 0.4 ? `SSR${m[1]} ${m[2]}${["", " 5mA", " 3mA zero", " 5mA 1mA zero", " 3mA 50m"][Math.floor(s() * 5)]}${m[3]}` : line;
  }).map(held).map(over).map(under).map(relays).map(used).map(later).join("\n") + (sinks ? "\npower VEE -5" : "");
}
