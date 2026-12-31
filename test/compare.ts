// Works the examples out with ngspice too and tells how far apart the two are: npm run compare [NAME ...]
// Not one of the tests, for it needs ngspice. Each circuit is tried as written, with its sliders at either end, and
// without each thing that can be taken out.
import { execFile } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import "../src/languages.ts";
import { isEither, isSink, logicOf, type Feed, timerOf, type Switcher, type Timer } from "../src/logic.ts";
import { measure, valueAt } from "../src/measure.ts";
import { drivesAt, GND, isFilament, isSteady, parse, type Doc, type Element, type Pin, type Wave } from "../src/parse.ts";
import { cornersOf, IDEALS, litAmps, ohmsAt, regulatorOf, softOf, warmVolts, waveAt, wiperAt } from "../src/value.ts";
import { changes, contacts, endOf, MODEL, pinId, simulate, tiedIn, vddOf, warmsIn, type Run } from "../src/sim.ts";

const VT = 0.02585, CELSIUS = VT / 8.617333262e-5 - 273.15; // the temperature that VT is of
/** Switches for a supply, as `driven` leaves them: between which nets, when they are on, and the most they let through. */
type Guarded = Doc & { /** What goes one way only, as through a bipolar transistor. */ leaves?: { id: string; from: string; to: string; over: Switcher["below"]; on: [number, number][] }[]; /** What charges a battery, and the most it gives as it is. */ fills?: { id: string; from: string; to: string; limit: number; ohms: number }[]; /** What a charger gives, by the time. */ chargers?: { to: string; ohms: number; at: [number, number][] }[]; /** What passes a supply on while it is told to. */ feeds?: { id: string; from: string; to: string; how: Feed; volts: number; on: [number, number][] }[]; /** The switch of a regulator between two nets, and what goes into the capacitor that times it. */ switches?: { id: string; from: string; to: string; over: Switcher["below"]; ground: boolean; ct: string; how: Switcher; hurry: [number, boolean][] }[];  /** Outputs of a 555, and what shares out its supply. */ timers?: { id: string; to: string; of: Timer; volts: number }[]; shares?: { net: string; ohms: number; volts: number }[]; guards?: { id: string; from: string; to: string; ohms: number; short: number; most: number }[] };
/** What goes from one to the other through something that holds the current back to `most`. */
const heldBack = (x: string, ohms: number, most: string) => `(${x})/${ohms}*(1+min(1e30,abs((${x})/${ohms}/(${most}))**8))**-0.125`;
/** What a regulator gives to `out`: the least of three, which are what holds its output, what its input allows, and what it can. */
const regulator = (from: string, out: string, v: number, its: { drop: number; ohms: number; most: number }, foot = "0"): string => {
  const soft = (x: string, by: number) => `(${x} > ${by * 40} ? ${x} : ${by}*ln(1+exp(max((${x})/${by},-200)))+1e-30)`, hold = `${soft(`(${v}-v(${out},${foot}))`, 1e-5)}/${MODEL.regulatorOhms}`, allow = `${soft(`(v(${from})-v(${out})-${its.drop})`, 1e-3)}/${its.ohms}`;
  const least = `min((${hold}),min((${allow}),${its.most}))`, share = (x: string) => `(${least}/(${x}))**8`;
  return `${least}*(${share(hold)}+${share(allow)}+${share(`${its.most}`)})**-0.125`;
};
type Netlist = { lines: string[]; asked: [name: string, vector: string, isNet: boolean][] };

/** The same circuit with the same models. Outputs and switches take a ten-millionth of the time to change; gently, a hundred-thousandth, with coarser limits and no breakdown. */
function netlist(doc: Guarded, values: Map<string, number>, out: Set<string>, gently: boolean, held = false): Netlist {
  doc = { ...doc, drives: drivesAt(doc, values) };
  const end = endOf(doc), vdd = vddOf(doc), lines: string[] = [], models: string[] = [], asked: Netlist["asked"] = [];
  const nets = [...new Set([...doc.elements.flatMap((e) => e.nets), ...doc.pins.map((p) => p.net), ...doc.ports.keys()])].filter((n) => n !== GND);
  const N = (net: string) => (net === GND ? "0" : `n${nets.indexOf(net)}`);
  asked.push(...nets.map((n): Netlist["asked"][number] => [n, `v(${N(n)})`, true]));
  // a contact that goes by the current in its coil, one way or the other, or by the voltage of a net
  const relay = (e: Element, k: number) => {
    const { of, at, unit } = e.by!, back = unit === "A" ? MODEL.release : MODEL.lets;
    return { sense: unit === "A" ? `abs(i(Vi${doc.elements.findIndex((c) => c.ref === of)}))` : `v(${N(of)})`, model: `.model SW${k} SW(VT=${(at * (1 + back)) / 2} VH=${(at * (1 - back)) / 2} RON=${e.ohms ?? MODEL.switchOhms} ROFF=1e12)` };
  };
  const corners = (w: Wave) => `PWL(${w.shape === "square" ? `0 ${w.middle - w.top} ` : `0 ${w.middle} `}${(w.shape === "square" ? [0, ...cornersOf(w, end)] : cornersOf(w, end + 1 / w.hz)).flatMap((t, k) => { const [one, other] = k % 2 ? [w.middle + w.top, w.middle - w.top] : [w.middle - w.top, w.middle + w.top]; return w.shape === "square" ? [t + end * 1e-9, one, t + end * 1e-7, other] : [t, other]; }).join(" ")})`;
  const source = (name: string, high: number, all = doc.drives, how = changes) => {
    const d = all.find((d) => d.target === name), points: [number, number][] = [[0, 0]];
    for (const [t, on] of d ? how(d).filter((c) => c[0] < end) : []) {
      const was = points.at(-1)![1], now = on ? high : 0;
      if (t <= 0) points[0] = [0, now]; else if (now !== was) points.push([t, was], [t + end * (gently || how !== changes ? 1e-5 : 1e-7), now]);
    }
    return `PWL(${points.flat().join(" ")})`;
  };
  for (const net of tiedIn(doc)) lines.push(`Rz${N(net)} ${N(net)} 0 1k`); // where a part that stands apart is counted from
  for (const [net, v] of doc.power) if (nets.includes(net)) lines.push(`Vs${N(net)} ${N(net)} 0 ${v}`);
  for (const net of doc.ports.keys()) if (doc.drives.some((d) => d.target === net)) lines.push(`Vp${N(net)} ${N(net)} 0 ${source(net, vdd)}`);
  /** The output of a 555 of a known kind at the node `to`, on while v(`by`) is over a half. */
  const timed = (k: string, to: string, by: string, { high, low }: Timer, lo: number, hi: number) => {
    lines.push(`Vh${k} h${k} 0 ${hi}`, ...(high.volts ? [`Dh${k} h${k} y${k} DT${k}`] : [`Rh${k} h${k} y${k} 1u`]), `Sh${k} y${k} ${to} ${by} 0 SH${k}`, `Bl${k} ${to} 0 I=(v(${by})>0.5 ? 0 : 1)*(v(${to})-${lo})/${low}`);
    models.push(`.model SH${k} SW(VT=0.5 VH=0 RON=${high.ohms} ROFF=1e12)`, ...(high.volts ? [`.model DT${k} D(IS=${1e-3 / Math.exp(high.volts / (2 * VT))} N=2 RS=0)`] : []));
  };
  const chip = (e: Element, k: number) => {
    const c = e.chip!, [out, p, q, s] = e.nets.map(N) as [string, string, string, string], v = values.get(e.ref) ?? e.value;
    if (e.kind === "T" || e.kind === "CMC") {
      const own = e.kind === "T", [a, b, x, y] = own ? [out, p, q, s] : [out, q, p, s], ratio = own ? v! : 1, coil = own ? c.coil ?? MODEL.coil : v!;
      lines.push(`Vi${k} ${a} a${k} 0`, `Lm${k} a${k} m${k} ${coil}`, `Rm${k} m${k} ${b} 1e-6`, `F${k} a${k} ${b} Vj${k} ${-1 / ratio}`, `Vj${k} ${x} c${k} 0`, `Rw${k} c${k} e${k} ${MODEL.coilOhms}`, `E${k} e${k} ${y} a${k} ${b} ${1 / ratio}`);
      asked.push([e.ref, `i(Vi${k})`, false], [`${e.ref}/C`, `i(Vj${k})`, false]);
      return;
    }
    if (e.kind === "SSR") { // as a triac below, but that the light of its LED turns it on
      const [a, cathode, t2, t1] = [out, p, q, s], { near } = c, lit = `i(Vi${k})>${v}`;
      lines.push(`Vi${k} ${a} a${k} 0`, `D${k} a${k} ${cathode} DM${k}`, `Vj${k} ${t2} ya${k} 0`, `S${k} ya${k} yb${k} yc${k} 0 SW${k}`, e.ohms ? `Vyb${k} yb${k} ${t1} 0` : `Byb${k} yb${k} ${t1} V=${MODEL.leftVolts}*tanh(i(Vj${k})/1e-4)`, `Rc${k} yt${k} yc${k} 1`, `Cc${k} yc${k} 0 ${end * 1e-6}`);
      lines.push(`Bc${k} yt${k} 0 V=${e.ohms ? `(${lit}) ? 1 : -1` : `(${lit}) && (abs(v(${t2},${t1}))>${MODEL.leftVolts})${near ? ` && (abs(v(${t2},${t1}))<${near})` : ""} ? 1 : (abs(i(Vj${k}))>${e.amps ?? MODEL.litStays} ? 0 : -1)`}`);
      models.push(`.model DM${k} D(IS=${0.01 / Math.exp(MODEL.couplerVolts / (2 * VT))} N=2 RS=0)`, `.model SW${k} SW(VT=0 VH=0.5 RON=${e.ohms ?? MODEL.leftOhms} ROFF=1e12)`);
      asked.push([e.ref, `i(Vi${k})`, false], [`${e.ref}/C`, `i(Vj${k})`, false]);
      return;
    }
    if (e.kind === "PC") {
      const [a, cathode, collector, emitter] = [out, p, q, s];
      lines.push(`Vi${k} ${a} a${k} 0`, `D${k} a${k} ${cathode} DM${k}`, `Vj${k} ${collector} c${k} 0`, `B${k} c${k} ${emitter} I=${v! / 100}*max(i(Vi${k}),0)*(v(c${k},${emitter})<0 ? v(c${k},${emitter})/0.05 : 1-exp(-v(c${k},${emitter})/0.05))`);
      models.push(`.model DM${k} D(IS=${0.01 / Math.exp(MODEL.couplerVolts / (2 * VT))} N=2 RS=0)`);
      asked.push([e.ref, `i(Vi${k})`, false], [`${e.ref}/C`, `i(Vj${k})`, false]);
      return;
    }
    lines.push(`Vi${k} a${k} ${out} 0`); // out of it
    asked.push([e.ref, `i(Vi${k})`, false]);
    const its = e.kind === "REG" && regulatorOf(c.form);
    if (its) {
      lines.push(`.nodeset v(a${k})=${v} v(${p})=${v! + 2}` /* where to begin looking: it finds a false balance else */, `B${k} ${p} a${k} I=${regulator(p, `a${k}`, v!, its, its.adj && q)}${its.adj ? `+(v(${p},a${k})>0 ? ${its.adj.least}*tanh(v(${p},a${k})) : 0)` : ""}`, `Bg${k} ${p} ${q} I=v(${p},${q})>0 ? ${its.own}*tanh(v(${p},${q})) : 0`);
      return;
    }
    if (e.kind === "REG" || e.kind === "TS") { lines.push(`B${k} ${p} a${k} I=max(0,min(${e.kind === "TS" ? warmVolts(e, v!) : v},v(${p})-${c.drop})-v(a${k}))/${MODEL.regulatorOhms}`); return; }
    if (e.kind === "ID") { const { ohms, most, short, under } = IDEALS[c.form]!, x = `v(${p})-v(a${k})`; lines.push(`B${k} ${p} a${k} I=${heldBack(`(${x}>0.08 ? ${x} : 0.002*ln(1+exp(min(max((${x})/0.002,-500),100))))`, ohms, `${short}+${most - short}/(1+exp(min(-(v(a${k})-${under})/0.03,300)))`)}`); return; }
    if (e.kind === "FF" || e.kind === "TMR") { // what it remembers is the voltage of a small capacitor; a flip-flop has two, one before the other
      const lo = c.low, span = (c.high ?? vdd) - lo, share = (n: string) => `(v(${n})-${lo})/${span}`, keep = (n: string, I: string) => lines.push(`C${n} ${n} 0 1e-9`, `R${n} ${n} 0 1e12`, `B${n} 0 ${n} I=${I}`), slack = end * 1e-6, to = (n: string, want: string) => `(${want}-v(${n}))*1e-9/${slack}`;
      if (e.kind === "TMR") keep(`t${k}`, `${share(p)}<1/3 ? ${to(`t${k}`, "1")} : (${share(q)}>2/3 ? ${to(`t${k}`, "0")} : (v(t${k})>0.5 ? ${to(`t${k}`, "1")} : ${to(`t${k}`, "0")}))`);
      else { const [low, up] = MODEL.clock as [number, number]; keep(`m${k}`, `${share(q)}<${low} ? (${share(p)}>0.5 ? ${to(`m${k}`, "1")} : ${to(`m${k}`, "0")}) : 0`); keep(`t${k}`, `(time>${end * 1e-5}) && (${share(q)}>${up}) ? ${to(`t${k}`, `v(m${k})`)} : 0`); lines.push(`.ic v(t${k})=0`); }
      const type = timerOf(c.form);
      if (type) timed(`${k}`, `a${k}`, `t${k}`, type, lo, lo + span); else lines.push(`Bo${k} o${k} 0 V=${lo}+${span}*(v(t${k})>0.5 ? 1 : 0)`, `R${k} o${k} a${k} ${MODEL.pullOhms}`);
      if (s) { lines.push(`Vn${k} b${k} ${s} 0`); asked.push([`${e.ref}/C`, `i(Vn${k})`, false]); if (e.kind === "FF") lines.push(`Bn${k} x${k} 0 V=${lo}+${span}*(v(t${k})>0.5 ? 0 : 1)`, `Rn${k} x${k} b${k} ${MODEL.pullOhms}`); else lines.push(`Bn${k} 0 b${k} I=(v(t${k})>0.5 ? 0 : 1)*(${lo}-v(b${k}))/${type?.empties ?? MODEL.emptyOhms}`); }
      return;
    }
    const high = c.high ?? vdd, hi = Math.min(high, c.top ?? high) - (c.loud?.short ?? 0), lo = c.low + (c.loud?.short ?? 0), u = `u${k}`, fast = c.form === "OP" ? 2 * Math.PI * MODEL.bandOp : c.form === "AMP" ? 2 * Math.PI * (c.band ?? MODEL.bandOp) * v! : e.kind === "OP" ? 5e7 : 2e8, not = ["NOT", "NAND", "NOR", "XNOR"].includes(c.form) ? -1 : 1, span = high - lo;
    const [low, up] = MODEL.schmitt as [number, number], share = `(v(${u})-${lo})/${span}`, level = `(${lo}+${span}*(${!c.schmitt ? "0.5" : not > 0 ? `${up}-${up - low}*${share}` : `${low}+${up - low}*${share}`}))`;
    const x = `v(${p})`, y = `v(${q})`, of = e.nets.length < 3 ? `${x}-${level}` : c.form.endsWith("AND") ? `min(${x},${y})-${level}` : c.form[0] === "X" ? `(abs(${x}-${level})<abs(${y}-${level}) ? (${y}>${level} ? -1 : 1)*(${x}-${level}) : (${x}>${level} ? -1 : 1)*(${y}-${level}))` : `max(${x},${y})-${level}`;
    lines.push(`C${k} ${u} 0 ${1 / fast}`, `B${k} 0 ${u} I=${c.slew ? `max(${-c.slew / fast},min(${c.slew / fast},` : ""}${e.kind === "OP" ? `${x}-${y}${c.loud ? `+${high / 2 / v!}` : ""}` : `${not}*(${of})`}-v(${u})/${v ?? MODEL.gainOp}${c.slew ? `))` : ""}-1e6*max(v(${u})-${hi},0)+1e6*max(${lo}-v(${u}),0)`);
    if (c.openDrain) lines.push(`Bo${k} 0 a${k} I=-v(a${k})*(1-${share})/${MODEL.pullOhms}`); else if (c.short) lines.push(`Bo${k} 0 a${k} I=(v(${u})-v(a${k}))/${MODEL.outOhms}/sqrt(1+((v(${u})-v(a${k}))/${MODEL.outOhms * c.short})^2)`); else lines.push(`E${k} o${k} 0 ${u} 0 1`, `R${k} o${k} a${k} ${c.loud ? c.loud.ohms : e.kind === "OP" ? MODEL.outOhms : MODEL.pullOhms}`);
  };
  const element = (e: Element, k: number) => {
    if (e.chip) return chip(e, k);
    const v = values.get(e.ref) ?? e.value, a = `a${k}`, [p, q, s] = e.nets.map(N), sign = e.p ? -1 : 1;
    lines.push(`Vi${k} ${p} ${a} 0`); // its current is measured here
    asked.push([e.ref, `i(Vi${k})`, false]);
    const gives = () => gently || lines.push(`Bb${k} ${a} ${s} I=${sign}*0.01*exp(min((${sign}*(v(${a})-v(${s}))-${MODEL.breaks})/0.1,30))`);
    switch (e.kind) {
      case "R": case "C": lines.push(`${e.kind}${k} ${a} ${q} ${v}`); break;
      case "VR": if (e.form === "spdt" && e.by) {
        const { model, sense } = relay(e, k);
        lines.push(`Bc${k} by${k} 0 V=${sense}`, `Bn${k} off${k} 0 V=-${sense}`, `S${k}a ${a} ${q} off${k} 0 SN${k}`, `S${k}b ${q} ${s} by${k} 0 SW${k}`);
        models.push(model, model.replace(`SW${k}`, `SN${k}`).replace("VT=", "VT=-"));
        break;
      } else if (e.form === "spdt") {
        const driven = doc.drives.some((d) => d.target === e.ref);
        lines.push(`Vf${k} far${k} 0 ${source(e.ref, 1, doc.drives, (d) => contacts(d).far)}`, `Vn${k} near${k} 0 ${driven ? source(e.ref, 1, doc.drives, (d) => contacts(d).near) : 1}`, `S${k}a ${a} ${q} near${k} 0 SW${k}`, `S${k}b ${q} ${s} far${k} 0 SW${k}`);
        models.push(`.model SW${k} SW(VT=0.4 VH=0 RON=${MODEL.switchOhms} ROFF=1e12)`);
        break;
      } else { const share = wiperAt(e.taper, v! / 100), r = (part: number) => e.ohms! * Math.max(part, 1e-4); lines.push(`R${k}a ${a} ${q} ${r(1 - share)}`, `R${k}b ${q} ${s} ${r(share)}`); break; }
      case "MOT": { const still = e.volts! / e.amps!; lines.push(`L${k} ${a} w${k} ${MODEL.motorLag * still}`, `R${k} w${k} m${k} ${still}`, `E${k} m${k} ${q} s${k} 0 1`, `F${k} 0 s${k} Vi${k} 1`, `Rt${k} s${k} 0 ${Math.max(1e-6, e.volts! / v! - still)}`, `C${k} s${k} 0 ${e.start! / still}`); /* its turning stands on ground: so large a capacitor between two loose nets is more than ngspice can solve */ break; }
      case "X": lines.push(`C${k} ${a} ${q} ${MODEL.crystalFarads}`, `Ra${k} ${a} 0 1e12`, `Rb${k} ${q} 0 1e12`); break;
      case "LOAD": if (isFilament(e)) { // its temperature, over what it has unlit
        const { cold, climbs } = MODEL.filament, watts = e.volts! * v!, u = `max(${cold / 2},${cold}+v(h${k}))`, y = `${v! / e.volts!}/${u}**${climbs}`;
        lines.push(`B${k} ${a} ${q} I=v(${a},${q})*${y}`, `Bh${k} 0 h${k} I=v(${a},${q})*v(${a},${q})*${y}-${watts}*(${u}**4-${cold ** 4})`, `Ch${k} h${k} 0 ${(watts * e.start!) / warmsIn(0.95)}`); break;
      } lines.push(`R${k} ${a} ${q} ${e.volts! / v!}`); break;
      case "L": lines.push(`L${k} ${a} b${k} ${v}`, `R${k} b${k} ${q} ${e.ohms || 1e-6}`); break;
      case "SW": if (e.by) { const { model, sense } = relay(e, k); lines.push(`Bc${k} by${k} 0 V=${sense}`, `S${k} ${a} ${q} by${k} 0 SW${k}`); models.push(model); break; }
        lines.push(`Vc${k} c${k} 0 ${source(e.ref, 1)}`, `S${k} ${a} ${q} c${k} 0 SW${k}`); models.push(`.model SW${k} SW(VT=0.5 VH=0 RON=${e.ohms ?? MODEL.switchOhms} ROFF=1e12)`); break;
      case "NTC": case "LDR": lines.push(`R${k} ${a} ${q} ${ohmsAt(e, v!)}`); break;
      case "F": { // its heat, none of it at the beginning, and what stays put once that was enough
        const y = `v(${a},${q})*${e.value! / MODEL.fuseVolts}`;
        lines.push(`Vz${k} z${k} 0 PWL(0 0 1n 1)`, `Bh${k} 0 h${k} I=v(z${k})*(v(${a},${q})/${MODEL.fuseVolts})**2`, `Rh${k} h${k} 0 1`, `Ch${k} h${k} 0 ${MODEL.fuse.warms}`, `Vo${k} o${k} 0 1`, `So${k} o${k} m${k} h${k} 0 SW${k}`, `Rm${k} m${k} 0 1000`, `B${k} ${a} ${q} I=v(m${k})>0.5 ? 0 : ${y}`);
        models.push(`.model SW${k} SW(VT=0 VH=${MODEL.fuse.melts ** 2} RON=1 ROFF=1e9)`); break;
      }
      case "V": case "I": {
        const w = e.wave && waveAt(e, v!), of = w ? w.shape ? corners(w) : `SIN(${w.middle} ${w.top} ${w.hz} 0 0 ${w.ahead ?? 0})` : `${v}`, most = w ? Math.abs(w.middle) + w.top : v!;
        if (e.kind === "V") lines.push(`V${k} ${a} b${k} ${of}`, `R${k} b${k} ${q} ${e.ohms || MODEL.sourceOhms}`);
        else lines.push(`I${k} ${a} ${q} ${of}`, `Bi${k} ${a} ${q} I=${most}*(exp(min((v(${a})-v(${q})-${MODEL.sourceVolts})/${MODEL.sourceVolts / 600},30))-exp(min((v(${q})-v(${a})-${MODEL.sourceVolts})/${MODEL.sourceVolts / 600},30)))`);
        break;
      }
      case "FB": lines.push(`L${k} ${a} ${q} ${(Math.SQRT2 * v!) / (2 * Math.PI * 100e6)}`, `R${k} ${a} ${q} ${Math.SQRT2 * v!}`); break;
      case "PT": lines.push(`B${k} ${a} ${q} I=${litAmps(e, v!)}*(1-exp(min((v(${q})-v(${a}))/${MODEL.litVolts},30)))`); break;
      case "E": case "G": lines.push(e.kind === "E" ? `E${k} ${a} b${k} ${e.from!.nets.map(N).join(" ")} ${v}` : `G${k} ${a} ${q} ${e.from!.nets.map(N).join(" ")} ${v}`, ...(e.kind === "E" ? [`R${k} b${k} ${q} ${MODEL.sourceOhms}`] : [])); break;
      case "H": case "CF": { const r = doc.elements.find((c) => c.ref === e.from!.ref)!, g = v! / (values.get(r.ref) ?? r.value!), [c, d] = e.from!.nets.map(N); lines.push(e.kind === "H" ? `E${k} ${a} b${k} ${c} ${d} ${g}` : `G${k} ${a} ${q} ${c} ${d} ${g}`, ...(e.kind === "H" ? [`R${k} b${k} ${q} ${MODEL.sourceOhms}`] : [])); break; }
      case "PTC": { const { ohms, gives, holds, over, soft } = MODEL.ptc, y = `${v! / ohms}/(1+exp(min(60,(v(h${k})-${over})/${soft})))`; lines.push(`B${k} ${a} ${q} I=v(${a},${q})*${y}`, `Bh${k} 0 h${k} I=v(${a},${q})*v(${a},${q})*${y}`, `Ch${k} h${k} 0 ${holds * v!}`, `Rh${k} h${k} 0 ${1 / (gives * v!)}`); break; }
      case "TL": lines.push(`T${k} ${a} 0 ${q} 0 Z0=${e.ohms} TD=${v}`); break;
      case "PV": lines.push(`D${k} ${a} ${q} DM${k}`, `I${k} ${q} ${a} ${(e.amps! * v!) / 100}`); models.push(`.model DM${k} D(IS=${e.amps! / (Math.exp(MODEL.sunShare) - 1)} N=${e.volts! / MODEL.sunShare / VT} RS=0)`); break;
      case "PD": lines.push(`D${k} ${a} ${q} DP`, `I${k} ${q} ${a} ${litAmps(e, v!)}`); models.push(`.model DP D(IS=${MODEL.litLeak} N=1 RS=0)`); break;
      case "D": if (e.form === "diac") { // on from its voltage on, until its own current is as good as gone
          const { back, ohms, stays } = MODEL.diac;
          lines.push(`S${k} ${a} m${k} c${k} 0 SW${k}`, `Bm${k} m${k} ${q} V=${v! - back}*(v(${a},${q})>0 ? 1 : -1)`, `Rc${k} t${k} c${k} 1`, `Cc${k} c${k} 0 ${end * 1e-7}`, `Bc${k} t${k} 0 V=abs(v(${a},${q}))>=${v} ? 1 : (abs(i(Vi${k}))>${stays} ? 0 : -1)`);
          models.push(`.model SW${k} SW(VT=0 VH=0.5 RON=${ohms} ROFF=1e12)`); break;
        }
        if (e.form === "vdr") { const { amps, volts } = softOf(e, v!); lines.push(`B${k} ${a} ${q} I=${amps}*(exp(min((v(${a})-v(${q})-${v})/${volts},30))-exp(min((v(${q})-v(${a})-${v})/${volts},30)))`); break; }
        if (e.form === "tvs") { lines.push(`B${k} ${a} ${q} I=${MODEL.zenerAmps}*(exp(min((v(${a})-v(${q})-${v})/0.1,30))-exp(min((v(${q})-v(${a})-${v})/0.1,30)))`); break; }
        lines.push(`D${k} ${a} ${q} DM${k}`); models.push(e.form === "schottky" ? `.model DM${k} D(IS=${MODEL.schottkyAmps} N=${MODEL.schottkyN} RS=0)` : `.model DM${k} D(IS=2.52e-9 N=1.752 RS=0)`);
        if (v !== null) lines.push(`Bz${k} ${a} ${q} I=-${MODEL.zenerAmps}*exp(min((v(${q})-v(${a})-${v})/0.1,30))`);
        break;
      // ngspice takes no IS under 1e-28: less of it with a source in series comes to the same
      case "LED": lines.push(`Vl${k} ${a} b${k} ${(v ?? MODEL.ledVolts) - 1.2}`, `D${k} b${k} ${q} DM${k}`); models.push(`.model DM${k} D(IS=${(e.amps ?? MODEL.ledAmps) / Math.exp(1.2 / (2 * VT))} N=2 RS=0)`); break;
      case "Q": lines.push(`Q${k} ${a} ${e.inner ? `in${k}` : q} ${s} QM${k}`, ...(e.inner ? [`Ra${k} ${q} in${k} ${e.inner.ohms[0]}`, `Rb${k} in${k} ${s} ${e.inner.ohms[1]}`] : [])); models.push(`.model QM${k} ${e.p ? "PNP" : "NPN"}(IS=1e-14 BF=${v ?? MODEL.gain} BR=5)`); gives(); break;
      case "J": { const vp = v ?? MODEL.pinch; lines.push(`J${k} ${a} ${q} ${s} JM${k}`); models.push(`.model JM${k} ${e.p ? "PJF" : "NJF"}(VTO=${-vp} BETA=${(e.amps ?? MODEL.pinchAmps) / vp ** 2} LAMBDA=0 IS=1e-14 CGS=0 CGD=0)`); gives(); break; }
      case "TH": { // a switch that turns on where the gate has enough, and off where its own current is as good as gone
        const both = e.form === "triac", way = (x: string) => (both ? `abs(${x})` : x);
        lines.push(`Vj${k} ${q} g${k} 0`, `D${k} g${k} ${s} DG`, ...(both ? [`De${k} ${s} g${k} DG`] : []), `S${k} ${a} m${k} c${k} 0 SW${k}`, both ? `Bm${k} m${k} ${s} V=${MODEL.leftVolts}*tanh(i(Vi${k})/1e-4)` : `Vm${k} m${k} ${s} ${MODEL.leftVolts}`);
        lines.push(`Rc${k} t${k} c${k} 1`, `Cc${k} c${k} 0 ${end * 1e-6}`, `Bc${k} t${k} 0 V=(${way(`i(Vj${k})`)}>${v ?? MODEL.fires}) && (${way(`v(${a},${s})`)}>${MODEL.leftVolts}) ? 1 : (${way(`i(Vi${k})`)}>${e.amps ?? MODEL.stays} ? 0 : -1)`);
        models.push(".model DG D(IS=1e-14 N=1)", `.model SW${k} SW(VT=0 VH=0.5 RON=${MODEL.leftOhms} ROFF=1e12)`); asked.push([`${e.ref}/B`, `i(Vj${k})`, false]); break;
      }
      case "REF": lines.push(`B${k} ${a} ${s ?? q} I=${MODEL.refGain}*0.001*ln(1+exp(min((v(${s ? q : a},${s ?? q})-${v ?? MODEL.refVolts})/0.001,500)))*(v(${a},${s ?? q})>${MODEL.refLeast} ? 1-exp(-(v(${a},${s ?? q})-${MODEL.refLeast})/0.05) : 0)`, `D${k} ${s ?? q} ${a} DB`); break;
      case "M":
        if (e.form === "igbt") { // its channel behind a junction, as one formula
          const m = MODEL.igbt, vt = v ?? m.opens, u = (e.volts ?? m.left) - 0.8, kp = (e.amps ?? m.amps) / u / Math.max(1, m.gate - vt - u / 2), soft = (x: string, by: number) => `(${x} > ${by * 100} ? ${x} : ${by}*ln(1+exp(min((${x})/${by},100))))`; // its exp() goes on as a straight line from 228
          const over = soft(`v(${q},${s})-${vt}`, 0.04), at = soft(`v(${a},${s})-0.8`, 0.03);
          lines.push(`B${k} ${a} ${s} I=${kp}*(${at} < ${over} ? (${over}-${at}/2)*${at} : ${over}*${over}/2)`); break;
        }
        lines.push(`M${k} ${a} ${q} ${s} ${s} MM${k} W=100u L=100u`, e.p ? `D${k} ${a} ${s} DB` : `D${k} ${s} ${a} DB`);
        models.push(`.model MM${k} ${e.p ? "PMOS" : "NMOS"}(LEVEL=1 VTO=${sign * (v ?? MODEL.threshold)} KP=${1 / (e.ohms || MODEL.channelOhms) / MODEL.overdrive} GAMMA=0 LAMBDA=0 IS=1e-30)`);
        gives();
    }
  };
  doc.elements.forEach((e, k) => { if (!out.has(e.ref)) element(e, k); });
  doc.pins.forEach((p, i) => {
    const k = `p${i}`, ohms = p.ohms ?? MODEL.pinOhms;
    if (p.kind === "output") {
      const frees = doc.frees.some((d) => d.target === pinId(p));
      lines.push(`V${k} o${k} 0 ${source(pinId(p), p.volts ?? vdd)}`, `R${k} o${k} ${frees ? `r${k}` : N(p.net)} ${ohms}`);
      if (frees) { lines.push(`Vf${k} f${k} 0 ${source(pinId(p), 1, doc.frees)}`, `S${k} r${k} ${N(p.net)} 0 f${k} SF`); models.push(".model SF SW(VT=-0.001 VH=0 RON=1u ROFF=1e12)"); }
    }
    if (p.kind === "open-drain") { lines.push(`V${k} o${k} 0 ${source(pinId(p), 1)}`, `S${k} ${N(p.net)} 0 o${k} 0 SW${k}`); models.push(`.model SW${k} SW(VT=0.5 VH=0 RON=${ohms} ROFF=1e12)`); }
  });
  doc.timers?.forEach(({ id, to, of, volts }, i) => { const k = `t${i}`; lines.push(`Vb${k} b${k} 0 ${source(id, 1)}`, `Vq${k} q${k} ${N(to)} 0`); timed(k, `q${k}`, `b${k}`, of, 0, volts); asked.push([id, `i(Vq${k})`, false]); });
  doc.shares?.forEach(({ net, ohms, volts }, k) => lines.push(`Ve${k} e${k} 0 ${volts}`, `Re${k} e${k} ${N(net)} ${ohms}`));
  doc.switches?.forEach(({ id, from, to, over, ground, ct, how, hurry }, i) => {
    const k = `w${i}`, a = `a${k}`, b = `b${k}`, part = id.split(".")[0]!;
    lines.push(`Vb${k} c${k} 0 ${source(id, 1)}`, `Vq${k} ${ground ? `${N(from)} ${b}` : `${b} ${N(to)}`} 0`, `Sw${k} ${ground ? N(to) : N(from)} ${a} c${k} 0 SW${k}`, `Dw${k} ${a} ${b} DW${k}`); // out of the pin, one way or the other
    models.push(`.model SW${k} SW(VT=0.5 VH=0 RON=${over.ohms} ROFF=1e12)`, `.model DW${k} D(IS=${1e-3 / Math.exp(over.volts / (2 * VT))} N=2 RS=0)`);
    lines.push(`Ve${k} e${k} 0 ${source(`${part}.CT`, 1)}`, `Vf${k} f${k} 0 ${source("", 1, [{ target: "", on: hurry.flatMap(([t, on], n) => (on ? [[t, hurry[n + 1]?.[0] ?? end * 2] as [number, number]] : [])), bounce: false, line: 0 }])}`, `Bc${k} 0 ${N(ct)} I=v(e${k})>0.5 ? -${how.empty} : ${how.charge}*(v(f${k})>0.5 ? 100 : 1)`);
    asked.push([id, `i(Vq${k})`, false]); asked.splice(asked.findIndex((v) => v[0] === ct && v[2]), 1); // its own voltage goes by when it is told to, and drifts away from that
  });
  doc.leaves?.forEach(({ from, to, over, on }, i) => { const k = `y${i}`; lines.push(`Vb${k} c${k} 0 ${source("", 1, [{ target: "", on, bounce: false, line: 0 }])}`, `Sw${k} ${N(from)} a${k} c${k} 0 SW${k}`, `Dw${k} a${k} ${N(to)} DW${k}`); models.push(`.model SW${k} SW(VT=0.5 VH=0 RON=${over.ohms} ROFF=1e12)`, `.model DW${k} D(IS=${1e-3 / Math.exp(over.volts / (2 * VT))} N=2 RS=0)`); });
  doc.guards?.forEach(({ id, from, to, ohms, short, most }, k) => {
    lines.push(`Vg${k} g${k} 0 ${source(id, 1)}`, `Vq${k} q${k} ${N(to)} 0`, `Bg${k} ${N(from)} q${k} I=v(g${k})*${heldBack(`v(${N(from)})-v(q${k})`, ohms, `${most}*(${short}+${(1 - short) / 5}*max(0,min(5,v(q${k}))))`)}`);
    asked.push([id, `i(Vq${k})`, false]);
  });
  doc.chargers?.forEach(({ to, ohms, at }, i) => lines.push(`Vask${i} ask${i} 0 pwl(${at.flat().join(" ")})`, `Rask${i} ask${i} ${N(to)} ${ohms}`));
  doc.fills?.forEach(({ id, from, to, limit, ohms }, k) => { lines.push(`Vfill${k} fill${k} ${N(to)} 0`, `Von${k} on${k} 0 ${source(id, 1)}`, `Bfill${k} ${N(from)} fill${k} I=v(on${k})*(${regulator(N(from), `fill${k}`, 4.2, { drop: 0, ohms, most: limit })})`); asked.push([id, `i(Vfill${k})`, false]); });
  doc.feeds?.forEach(({ id, from, to, how, volts, on }, i) => {
    const k = `f${i}`, [p, q] = [N(from), `q${k}`], fast = end * 1e-7;
    // how far it has been turned on: at once, or slowly
    const steps = on.flatMap(([a, b]): [number, number][] => [...(a <= 0 ? [[0, 1] as [number, number]] : how.rise ? [[a + how.wait, 0], [a + how.wait + how.rise, 1]] as [number, number][] : [[a, 0], [a + fast, 1]] as [number, number][]), [b, 1], [b + fast, 0]]).filter(([t], j, all) => !j || t > all[j - 1]![0]);
    lines.push(`Vb${k} b${k} 0 ${source(id, 1)}`, `Vs${k} s${k} 0 PWL(${(steps[0]?.[0] === 0 ? steps : [[0, 0], ...steps]).map((s) => s.join(" ")).join(" ")})`, `Vq${k} ${q} ${N(to)} 0`);
    const x = `(v(${p})*v(s${k})-v(${q}))`;
    lines.push(`B${k} ${p} ${q} I=v(b${k})>0.5 ? ${how.least !== undefined ? `1e-3*ln(1+exp(min(600,(${x}-${how.least})/1e-3)))/${how.ohms}` : how.drop === undefined ? `(v(s${k})>0.999999 ? (v(${p})-v(${q}))/${how.ohms} : (${x} < 1e-3 ? 500*max(0,${x})**2 : ${x}-5e-4)/${how.ohms})` : `(${regulator(p, q, volts, { drop: how.drop, ohms: how.ohms, most: how.most })})`} : 0`);
    lines.push(`Bo${k} ${p} 0 I=v(${p},${q})>0 ? (v(b${k})>0.5 ? ${how.own[0]} : ${how.own[1]})*tanh(v(${p},${q})) : 0`);
    if (how.empties) lines.push(`Be${k} ${q} 0 I=v(b${k})>0.5 ? 0 : v(${q})/${how.empties}`);
    if (how.back) lines.push(`Db${k} ${q} ${p} DB`);
    asked.push([id, `i(Vq${k})`, false]);
  });
  models.push(".model DB D(IS=1e-12 N=1)");
  const how = `.options temp=${CELSIUS} tnom=${CELSIUS} ${held ? "reltol=1e-3 abstol=1e-8 vntol=1e-5 gmin=1e-9 cshunt=1e-12" : gently ? "reltol=1e-5 abstol=1e-9 vntol=1e-6 gmin=1e-13" : "reltol=1e-5 abstol=1e-13 vntol=1e-8 gmin=1e-13"} method=gear`;
  return { lines: ["compare", ...lines, ...models, how, `.tran ${end / 4000} ${end} 0 ${end / (doc.elements.some((e) => e.kind === "TMR") ? 100_000 : 4000)}`], asked };
}

const greatest = (y: number[], floor = 0) => y.reduce((m, v) => Math.max(m, Math.abs(v)), floor);
/** The greatest difference as a share of the most there is; a time off by a five-thousandth of the whole does not count. */
function apart(own: Run, a: number[], other: Run, b: number[], floor: number): number {
  const w = own.end / 5000, most = greatest(b, floor);
  let worst = 0, i = 0;
  for (let j = 1; j < 400; j++) {
    const s = (own.end * j) / 400, v = valueAt(own, a, s), near = [s - w, s, s + w].map((t) => valueAt(other, b, t));
    while (other.t[i]! < s - w) i++;
    for (let k = i; other.t[k]! <= s + w; k++) near.push(b[k]!);
    worst = Math.max(worst, (Math.min(...near) - v) / most, (v - Math.max(...near)) / most);
  }
  return worst;
}

/** The logic ICs in a circuit taken for pins that go as they went in the own run, and the outputs of drivers for switches and diodes: what is compared is all around them. */
function driven(source: string, values: Map<string, number>, out: Set<string>): Guarded {
  const doc = parse(source), guards: NonNullable<Guarded["guards"]> = [], leaves: NonNullable<Guarded["leaves"]> = [], feeds: NonNullable<Guarded["feeds"]> = [], timers: NonNullable<Guarded["timers"]> = [], shares: NonNullable<Guarded["shares"]> = [], switches: NonNullable<Guarded["switches"]> = [], chargers: NonNullable<Guarded["chargers"]> = [], fills: NonNullable<Guarded["fills"]> = [], logic = (p: Pin) => logicOf(doc.parts.get(p.part)?.type), pins = doc.pins.filter((p) => p.kind !== "power" && logic(p) && (p.kind !== "input" || logic(p)!.power || isEither(logic(p), p.name))), end = endOf(doc) * 2;
  if (!pins.length) return doc;
  const run = simulate(doc, values, out), spans = (e: [number, boolean][], is = true): [number, number][] => (e[0]?.[0] === 0 ? e : [[0, false] as [number, boolean], ...e]).flatMap(([t, on], k, all): [number, number][] => (on === is ? [[t, all[k + 1]?.[0] ?? end]] : [])).filter(([a, b]) => b > a);
  const lines: string[] = [], drives: Doc["drives"] = [], frees: Doc["drives"] = [], drive = (to: Doc["drives"], target: string, on: [number, number][]) => { if (on.length) to.push({ target, on, bounce: false, line: 0 }); };
  const ohms = new Map<string, number>(), sw = (n: number, a: string, b: string, r: number) => { ohms.set(`SW${n}`, r); return `SW${n} ${a} ${b}`; }; // how much a switch has is not for the text to say
  pins.forEach((p, k) => {
    const n = 8000 + 10 * k, id = pinId(p), power = logic(p)!.power, from = power && doc.pins.find((q) => q.part === p.part && q.name === power.from)?.net, ons = run.drives.get(id) ?? [], off = run.frees.get(id) ?? [], guard = p.gated ? logic(p)!.guard : undefined;
    const { mux, pump } = logic(p)!, other = (name: string) => doc.pins.find((q) => q.part === p.part && q.name === name)!.net;
    if (mux) { const group = mux.groups.find((g) => g.ways.includes(p.name)); if (group) { lines.push(sw(n, p.net, other(group.common), mux.ohms)); drive(drives, `SW${n}`, spans(ons)); } return; }
    if (pump && p.name !== "CAP+") { lines.push(sw(n, p.net, p.name === "VOUT" ? other("CAP-") : GND, p.ohms!)); drive(drives, `SW${n}`, spans(ons)); return; }
    const { asks, gives, charge } = logic(p)!;
    if (charge && p.name === charge.to) { // with one voltage of the battery throughout
      drive(drives, id, spans(off, false).length ? spans(off, false) : spans(ons)); fills.push({ id, from: other(charge.from), to: p.net, limit: run.i.get(`${p.part}.${charge.set}/set`)![0]! * (run.v.get(p.net)!.at(-1)! < charge.volts * charge.slow[1] ? charge.slow[0] : 1), ohms: charge.ohms }); return;
    }
    if (gives?.pins.includes(p.name)) { // a step wherever its number changes
      const all = run.codes.get(id)!, level = (code: number) => (code === -Infinity ? 0 : gives.stairs ? (code / 32768) * gives.own! : (code / 4096) * (p.volts ?? vddOf(doc)));
      chargers.push({ to: p.net, ohms: p.ohms!, at: all.flatMap(([t, code], k): [number, number][] => (k ? [[t, level(all[k - 1]![1])], [t + endOf(doc) * 1e-7, level(code)]] : [[0, level(code)]])) }); return;
    }
    if (asks && p.name === asks.to) { const [[from], [there]] = run.drives.get(`${p.part}.OSC`)! as [[number, boolean], [number, boolean]]; chargers.push({ to: p.net, ohms: p.ohms!, at: [[0, asks.first], [from, asks.first], [there, asks.first + (there - from) * asks.rate]] }); return; }
    const { ports, pair } = logic(p)!, how = logic(p)!.switcher;
    if (ports?.ohms && ports.pins.includes(p.name)) { // the resistor inside is there while something goes through it
      const pull = run.i.get(`${id}/up`)!, turns = run.t.flatMap((t, k): [number, boolean][] => ((pull[k] !== 0) !== (k > 0 && pull[k - 1] !== 0) ? [[t, pull[k] !== 0]] : []));
      if (turns.length) { lines.push(`power UP${n} ${p.volts ?? vddOf(doc)}`, sw(n, `UP${n}`, p.net, ports.ohms)); drive(drives, `SW${n}`, spans(turns)); }
      if (p.kind === "input") return;
    }
    if (pair && isEither(logic(p), p.name)) { // the resistor of a receiver
      if (pair.rest) lines.push(`power UP${n} ${pair.rest * (p.volts ?? vddOf(doc))}`);
      lines.push(`R${n} ${pair.rest ? `UP${n}` : GND} ${p.net} ${pair.loads}`);
      if (p.kind === "input") return;
    }
    if (how) {
      drive(drives, id, spans(ons));
      if (p.name === "CT") return;
      const own = (name: string) => doc.pins.find((q) => q.part === p.part && q.name === name)?.net, ground = p.name === "SWC", v = (net: string | undefined, k: number) => (net === undefined ? Infinity : doc.power.get(net) ?? run.v.get(net)![k]!);
      switches.push({ id, from: ground ? GND : own("SWC")!, to: p.net, over: ground ? how.below : how.above, ground, ct: own("CT")!, how, hurry: run.t.flatMap((t, k): [number, boolean][] => { const at = (k: number) => v(own("IPK"), k) < v(own("VCC"), k) - how.sense; return at(k) !== (k > 0 && at(k - 1)) ? [[t, at(k)]] : []; }) });
      return;
    }
    const timer = logic(p)!.timer, volts = p.volts ?? vddOf(doc), feed = p.gated && logic(p)!.feed;
    if (feed) { feeds.push({ id, from: doc.pins.find((q) => q.part === p.part && q.name === feed.from)!.net, to: p.net, how: feed, volts, on: spans(ons) }); drive(drives, id, spans(ons)); return; }
    if (timer && p.name === "CONT") { shares.push({ net: p.net, ohms: timer.share / 1.5, volts: (2 / 3) * volts }); return; }
    if (timer && p.kind === "output") { timers.push({ id, to: p.net, of: timer, volts }); drive(drives, id, spans(ons)); return; }
    if (guard) { guards.push({ id, from: doc.pins.find((q) => q.part === p.part && q.name === guard.from)!.net, to: p.net, ohms: guard.ohms, short: guard.short, most: run.i.get(`${p.part}.${guard.set}/set`)![0]! }); drive(drives, id, spans(ons)); return; }
    const { follows, sinks, grid } = logic(p)!;
    if (grid && !logic(p)!.plain?.includes(p.name)) { // a current from the supply, or a way to ground
      const gives = grid.sources.includes(p.name);
      if (gives) { guards.push({ id, from: other(follows!), to: p.net, ohms: grid.ohms, short: 1, most: grid.set ? run.i.get(`${p.part}.${grid.set}/set`)![0]! : grid.amps(0) }); drive(drives, id, spans(ons)); } else { lines.push(sw(n, other(follows!), p.net, grid.high)); drive(drives, `SW${n}`, spans(ons)); }
      lines.push(sw(n + 1, p.net, GND, gives ? grid.off : grid.low)); drive(drives, `SW${n + 1}`, spans(ons, false)); return;
    }
    if (follows && p.kind === "output") { if (off.length && off.at(-1)![1]) return; const watch = logic(p)!.watch; if (watch && p.name === "OD") { lines.push(sw(n + 2, `HOLD${n}`, GND, 1), `R${n} ${other(watch.at)} HOLD${n} ${watch.holds}`); drive(drives, `SW${n + 2}`, spans(ons, false)); } lines.push(sw(n, other(follows), p.net, p.ohms ?? MODEL.pinOhms), sw(n + 1, p.net, sinks?.[p.name] ? other(sinks[p.name]!) : GND, p.ohms ?? MODEL.pinOhms)); drive(drives, `SW${n}`, spans(ons)); drive(drives, `SW${n + 1}`, spans(ons, false)); return; }
    if (!power || logic(p)!.plain?.includes(p.name)) { drive(drives, id, spans(ons)); drive(frees, id, spans(off)); return; }
    if (isSink(power) && power.mos) {
      if (p.kind === "input") return;
      lines.push(sw(n, p.net, GND, power.ohms), ...(from ? [`LED${n + 1} ${p.net} ${from} ${power.drop}V ${power.amps}A`] : []));
      drive(drives, `SW${n}`, spans(ons)); return;
    }
    if (isSink(power)) {
      if (p.kind === "input") { lines.push(`R${n} ${p.net} Y${n} ${power.input.ohms}`, `LED${n} Y${n} GND ${power.input.volts}V 1mA`); return; }
      lines.push(sw(n, p.net, `Y${n}`, power.ohms), `LED${n} Y${n} GND ${power.left}V 100mA`, ...(from ? [`LED${n + 1} ${p.net} ${from} ${power.drop}V ${power.amps}A`] : []));
      drive(drives, `SW${n}`, spans(ons)); return;
    }
    if (p.kind !== "output") return;
    if (power.bare) {
      const isLow = spans(ons, false).flatMap(([a, b]): [number, number][] => { const cuts = [a, ...spans(off).flat().filter((t) => t > a && t < b), b]; return cuts.slice(1).flatMap((to, k): [number, number][] => (spans(off).some(([x, y]) => (cuts[k]! + to) / 2 > x && (cuts[k]! + to) / 2 < y) ? [] : [[cuts[k]!, to]])); });
      leaves.push({ id, from: from!, to: p.net, over: power.bare.above, on: spans(ons) }, { id, from: p.net, to: doc.pins.find((q) => q.part === p.part && q.name === power.below?.[p.name])?.net ?? GND, over: power.bare.below, on: isLow }); return;
    }
    lines.push(sw(n, from!, p.net, power.ohms), sw(n + 1, p.net, power.below ? other(power.below[p.name]!) : GND, power.ohms), `LED${n} ${p.net} ${from} ${power.drop}V ${power.amps}A`, `LED${n + 1} ${power.below ? other(power.below[p.name]!) : GND} ${p.net} ${power.drop}V ${power.amps}A`);
    const high = spans(ons), free = spans(off), cuts = [...new Set([0, end, ...high.flat(), ...free.flat()])].sort((a, b) => a - b), within = (all: [number, number][], t: number) => all.some(([a, b]) => t >= a && t < b);
    drive(drives, `SW${n}`, high); drive(drives, `SW${n + 1}`, cuts.slice(1).flatMap((b, k): [number, number][] => { const a = cuts[k]!, mid = (a + b) / 2; return within(high, mid) || within(free, mid) ? [] : [[a, b]]; }));
  });
  const whole = parse(`${lines.join("\n")}\n${source}`), gone = (p: Pin) => (!!logic(p)?.power && !logic(p)!.plain?.includes(p.name)) || !!p.gated || (!!logic(p)?.mux && isEither(logic(p), p.name)) || (!!logic(p)?.pump && p.name === "CAP-") || (!!logic(p)?.asks && p.name === logic(p)!.asks!.to) || !!logic(p)?.gives?.pins.includes(p.name) || (!!logic(p)?.follows && p.kind === "output") || (!!logic(p)?.timer && p.kind === "output") || !!logic(p)?.switcher;
  for (const e of whole.elements) e.ohms = ohms.get(e.ref) ?? e.ohms;
  return { ...whole, leaves, chargers, fills, guards, feeds, timers, shares, switches, time: endOf(doc), parts: new Map([...whole.parts].map(([n, { type, ...p }]) => [n, p])), pins: whole.pins.filter((p) => !gone(p)), drives: [...whole.drives, ...drives], frees: [...whole.frees, ...frees] };
}
type Case = { name: string; source: string; values: Map<string, number>; out: Set<string> };
const folder = mkdtempSync(join(tmpdir(), "wireglyph-")), run = promisify(execFile);
// where a coil is cut off ngspice may find no way on: then with a little capacitance on every net, for both; at last gently, where nothing comes near the breakdown that is left out
const PICOFARADS = [0, 100, 10, 1000, 0, 0], GENTLY = 4; // and the last time with 1 pF on every node, in ngspice alone
async function compare({ name, source, values, out }: Case, k: number, attempt = 0): Promise<string> {
  const pf = PICOFARADS[attempt]!, gently = attempt >= GENTLY;
  const bare = driven(source, values, out), nets = [...new Set(bare.elements.flatMap((e) => e.nets))].filter((n) => n !== GND && !bare.power.has(n));
  const text = pf ? `${nets.map((n, i) => `C${9000 + i} ${n} GND ${pf}p`).join("\n")}\n${source}` : source, file = join(folder, `${k}`), again = () => (attempt + 1 === PICOFARADS.length ? `${name.padEnd(26)} ngspice did not get to the end` : compare({ name, source, values, out }, k, attempt + 1));
  let doc = bare;
  if (pf) try { doc = driven(text, values, out); } catch { return again(); }
  const { lines, asked } = netlist(doc, values, out, gently, attempt > GENTLY), next = again;
  let own: Run;
  try { own = simulate(parse(text), values, out); } catch (e) { if (!pf) throw e; return next(); } // a coil rings on and on with what was put on its nets
  if (gently && Math.max(...[...own.v.values()].map((y) => greatest(y))) > MODEL.breaks / 2) return `${name.padEnd(26)} ngspice did not get to the end`;
  // a timer that goes round by itself is High as it begins, with all capacitors empty; so are they with a switching regulator
  const first = (n: string) => (n === GND ? 0 : doc.power.get(n) ?? own.v.get(n)![0]!), empty = doc.elements.every((e) => e.kind !== "C" || Math.abs(first(e.nets[0]) - first(e.nets[1])) < 0.01);
  if (doc.switches?.length || (doc.timers?.length && empty) || doc.elements.some((e) => e.kind === "TMR" && own.v.get(e.nets[0])![0]! > vddOf(doc) / 2)) lines.push(`${lines.pop()!} uic`);
  // a gate with hysteresis before a flip-flop: ngspice needs to be told what it begins with
  if (doc.elements.some((e) => e.kind === "FF")) lines.splice(-1, 0, ...doc.elements.flatMap((e, n) => (e.kind === "GATE" && e.chip!.schmitt && !e.chip!.openDrain && !out.has(e.ref) ? [`.ic v(u${n})=${own.v.get(e.nets[0])![0]}`] : [])));
  // what goes by itself, in balance or nearly so, is set off alike in both
  if (!doc.drives.length && !doc.switches?.length && !doc.elements.some((e) => e.wave || e.kind === "TMR" || e.kind === "FF")) {
    const own0 = asked.filter((a) => a[2] && own.v.has(a[0]) && !doc.power.has(a[0])).map((a) => [a[1], own.v.get(a[0])![0]!] as const);
    if (own0.some(([, v]) => Math.abs(v) > 0.01)) lines.splice(-1, 0, ...own0.map(([n, v]) => `.ic ${n}=${v}`));
    else { let k = 0; lines.push(`${lines.pop()!} uic`); lines.forEach((l, i) => { if (/^C\d+ /.test(l)) lines[i] = `${l} ic=${MODEL.noiseVolts * (1 + k++ / 10)}`; }); doc.elements.forEach((e, k) => { const i = lines.findIndex((l) => l.startsWith(`L${k} `)); if (e.kind === "L") lines[i] += ` ic=${own.i.get(e.ref)![0]}`; }); }
  }
  writeFileSync(`${file}.cir`, [...lines, ".control", "set wr_singlescale", "set numdgt=12", "run", `wrdata ${file}.dat ${asked.map((a) => a[1]).join(" ")}`, "quit", ".endc", ".end"].join("\n"));
  const rows = await run("ngspice", ["-b", `${file}.cir`], { timeout: 15_000, killSignal: "SIGKILL" })
    .then(() => readFileSync(`${file}.dat`, "utf8").trim().split("\n").map((l) => l.trim().split(/\s+/).map(Number))).catch((e: NodeJS.ErrnoException) => { if (e.code === "ENOENT" && e.path === "ngspice") throw new Error("ngspice is not there"); return []; });
  if (!((rows.at(-1)?.[0] ?? 0) > own.end * 0.999)) return next();
  const other: Run = { ...own, t: rows.map((r) => r[0]!), v: new Map(), i: new Map() };
  asked.forEach(([n, , isNet], j) => (isNet ? own.v : own.i).has(n) && (isNet ? other.v : other.i).set(n, rows.map((r) => r[j + 1]!)));
  for (const p of doc.pins) if (p.sets) { other.v.delete(p.net); for (const e of doc.elements) if (e.nets.includes(p.net)) other.i.delete(e.ref); } // what is on such a line is not worked out
  const flows = [...other.i].filter(([n]) => !n.startsWith("C")), most = greatest(flows.map(([, y]) => greatest(y)), 1e-6); // less than a microamp is none
  const volts = Math.max(0, ...[...other.v].map(([n, y]) => apart(own, own.v.get(n)!, other, y, 0.1))), amps = Math.max(0, ...flows.map(([n, y]) => apart(own, own.i.get(n)!, other, y, most * 0.01)));
  if (process.env.EACH) console.log(name, [...other.v].map(([n, y]) => `${n} ${(apart(own, own.v.get(n)!, other, y, 0.1) * 100).toFixed(1)}%`).join(", "), flows.map(([n, y]) => `${n} ${(apart(own, own.i.get(n)!, other, y, most * 0.01) * 100).toFixed(1)}% of ${greatest(y).toPrecision(3)}`).join(", "));
  const unlike = doc.show.measures.filter((m) => m.what !== "current" || other.i.has(m.of)).flatMap((m) => { const a = measure(doc, own, m), b = measure(doc, other, m); return a === b || (a !== null && b !== null && Math.abs(a - b) <= Math.max(1e-9, 0.01 * Math.abs(b))) ? [] : [`${m.what} ${m.of} ${a}, ngspice ${b}`]; });
  return `${name.padEnd(26)} voltages ${(volts * 100).toFixed(2).padStart(5)} %  currents ${(amps * 100).toFixed(2).padStart(5)} %  ${unlike.join("; ")}${pf ? ` (with ${pf} pF on every net)` : gently ? " (gently)" : ""}`;
}

const wanted = process.argv.slice(2), cases: Case[] = [];
for (const f of readdirSync("examples").filter((f) => f.endsWith(".glyph") && (!wanted.length || wanted.includes(f.slice(0, -6))))) {
  const kept = readFileSync(`examples/${f}`, "utf8"), doc = parse(kept), name = f.slice(0, -6);
  const source = isSteady(doc) ? kept.replace("\n@", "\n@drive\n  time 1m\n\n@") : kept; // what does not move is looked at for a while
  const at = (end: "from" | "to") => new Map(doc.show.sliders.flatMap((s) => s.refs.map((r) => [r, s[end]] as const))), none = new Set<string>();
  cases.push({ name, source, values: new Map(), out: none });
  if (doc.show.sliders.length) cases.push({ name: `${name}, least`, source, values: at("from"), out: none }, { name: `${name}, most`, source, values: at("to"), out: none });
  for (const t of doc.show.toggles) cases.push({ name: `${name}, no ${t.ref}`, source, values: new Map(), out: new Set([t.ref]) });
}
try {
  const said: string[] = [], left = [...cases.entries()];
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, async () => { for (let c; (c = left.shift());) said[c[0]] = await compare(c[1], c[0]); }));
  console.log(said.join("\n"));
} finally { if (process.env.KEEP) console.log(folder); else rmSync(folder, { recursive: true }); }
