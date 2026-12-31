// Bytes that go over some wires, each written on one line of @drive, as the times at which those wires are High and Low.
export type Bus = "i2c" | "uart" | "spi" | "ws2812" | "1wire" | "dht" | "nec" | "lcd" | "i2s";
/** For I2C: to or from which address, and what is written or how many bytes are read. Over 1-Wire there is no address, and nothing but one for what is written and one for what is read. */
type Talk = { address: number; bytes: number[]; read: number | null };
export type Send = { bus: Bus; pins: string[]; at: number; rate: number; bytes: number[]; talks: Talk[]; line: number };
/** A wire: the level it rests at, and when it has the other one. */
export type Wire = { name: string; rests: boolean; away: [number, number][]; from: number; to: number; /** What it says is what the pin does, not how the line is: one that is an open-drain pulls where it is High. */ inside?: true };

const USAGE: Record<Bus, string> = {
  i2c: "SCL SDA i2c START SPEED write ADDRESS BYTE ... read ADDRESS HOW-MANY, such as MCU.SCL MCU.SDA i2c 5u 100kHz write 0x20 0x12 read 0x20 1",
  uart: 'TX uart START SPEED BYTE ... or "TEXT", such as MCU.TX uart 20u 115200 "A"',
  ws2812: "DIN ws2812 START COLOUR ..., such as MCU.D6 ws2812 5u 0xFF0000 0x00FF00",
  spi: "SCK MOSI [CS] spi START SPEED BYTE ..., such as MCU.SCK MCU.MOSI MCU.CS spi 2u 1MHz 0x06 0x00, with - for a MOSI that is not there",
  lcd: "RS E D4 D5 D6 D7 lcd START [init] INSTRUCTION ... \"TEXT\" ..., such as MCU.RS MCU.E MCU.D4 MCU.D5 MCU.D6 MCU.D7 lcd 50u init 0x28 0x0C \"Hello\"",
  nec: "IR nec START ADDRESS COMMAND, such as MCU.IR nec 1m 0x00 0x45",
  dht: "DATA dht START LOW, such as MCU.DATA dht 1m 1.1m, where LOW is how long the line is held Low",
  i2s: "BCK LRCK DIN i2s START SAMPLES-A-SECOND LEFT RIGHT ..., such as MCU.BCK MCU.LRCK MCU.DOUT i2s 5u 48kHz 12000 -12000",
  "1wire": "DQ 1wire START BYTE ... [read HOW-MANY], such as MCU.DQ 1wire 20u 0xCC 0xBE read 2",
};
/** The times of a remote control as NEC does it: from its beginning to the first bit, from one bit to the next, and how many flashes each has. */
export const NEC = { head: 13.5e-3, zero: 1.125e-3, one: 2.25e-3, waves: 21 };
export const busOf = (words: string[]): Bus | null => words.slice(1, 7).find((t): t is Bus => Object.hasOwn(USAGE, t)) ?? null;
const byteOf = (t: string, most = 255): number | null => { const v = /^(0x[\da-f]+|0b[01]+|\d+)$/i.test(t) ? Number(t) : NaN; return v <= most ? v : null; };

/** One such line, or what it should have been. */
export function readSend(bus: Bus, all: { text: string; quoted: boolean }[], line: number, valueOf: (text: string, unit: string) => number | null): Send | string {
  const no = `a line like this is ${USAGE[bus]}`, k = all.findIndex((t) => !t.quoted && t.text === bus), pins = all.slice(0, k).map((t) => t.text), from = all[k + 1], speed = bus === "ws2812" ? { text: "800kHz" } : bus === "1wire" ? { text: "1Hz" } : all[k + 2], rest = all.slice(k + (bus === "ws2812" || bus === "1wire" ? 2 : 3));
  const at = from ? (from.text === "0" ? 0 : valueOf(from.text, "s")) : null, rate = speed ? valueOf(speed.text, bus === "uart" ? "" : "Hz") : null;
  if (bus === "lcd") { // a letter has its 8th bit set over a byte
    const rest = all.slice(k + 2), first = rest[0]?.text === "init" && !rest[0].quoted, told = (first ? rest.slice(1) : rest).map((t) => (t.quoted ? [...t.text].map((c) => (c.charCodeAt(0) < 128 ? 256 + c.charCodeAt(0) : null)) : [byteOf(t.text)])).flat();
    if (at === null || pins.length !== 6 || new Set(pins).size < 6 || !rest.length) return no;
    if (told.includes(null)) return "what an lcd line sends is instructions, such as 0x01, and text in quotes, with letters from A to z, digits and signs";
    return told.length > 256 ? "no more than 256 bytes go in one line" : { bus, pins, at, rate: first ? 1 : 2, bytes: told as number[], talks: [], line };
  }
  if (bus === "i2s") { // numbers with a sign, for the left and the right in turn
    const told = rest.map((t) => (/^-?\d+$/.test(t.text) && Math.abs(Number(t.text) + 0.5) < 32768 ? Number(t.text) : null));
    if (at === null || !rate || pins.length !== 3 || new Set(pins).size < 3 || !told.length || told.length % 2) return no;
    if (told.includes(null)) return `${rest[told.indexOf(null)]!.text} is no number of 16 bits: those go from -32768 to 32767`;
    return told.length > 256 ? "no more than 256 numbers go in one line" : { bus, pins, at, rate, bytes: told as number[], talks: [], line };
  }
  if (bus === "nec") { const two = all.slice(k + 2).map((t) => byteOf(t.text)); return at === null || pins.length !== 1 || two.length !== 2 || two.includes(null) ? no : { bus, pins, at, rate: 38e3, bytes: two.flatMap((b) => [b!, 255 - b!]), talks: [], line }; }
  if (bus === "dht") { const low = all[k + 2] ? valueOf(all[k + 2]!.text, "s") : null; return at === null || !low || pins.length !== 1 || all.length !== k + 3 ? no : { bus, pins, at, rate: 1 / low, bytes: [0, 0, 0, 0, 0], talks: [], line }; }
  if (at === null || !rate || !rest.length || !(bus === "uart" || bus === "ws2812" || bus === "1wire" ? [1] : bus === "i2c" ? [2] : [2, 3]).includes(pins.length) || new Set(pins).size < pins.length || pins.some((p, j) => p === "-" && !(bus === "spi" && j === 1))) return no;
  const send: Send = { bus, pins, at, rate, bytes: [], talks: [], line };
  if (bus === "ws2812") { // red, green and blue in one number; they go out with green first
    for (const t of rest) { const v = /^0x[\da-f]{6}$/i.test(t.text) ? Number(t.text) : NaN; if (Number.isNaN(v)) return `${t.text} is no colour: those go as 0xFF8000, with two digits each for red, green and blue`; send.bytes.push((v >> 8) & 255, v >> 16, v & 255); }
    return send.bytes.length > 768 ? "no more than 256 colours go in one line" : send;
  }
  if (bus === "1wire") {
    const cut = rest.findIndex((t) => t.text === "read"), given = (cut < 0 ? rest : rest.slice(0, cut)).map((t) => byteOf(t.text)), read = cut < 0 ? 0 : byteOf(rest[cut + 1]?.text ?? "");
    if (!read && cut >= 0 || (cut >= 0 && rest.length > cut + 2) || !given.length) return no;
    if (given.includes(null)) return `${rest[given.indexOf(null)]!.text} is no byte: those go from 0 to 255, such as 65, 0x41 or 0b01000001`;
    send.bytes.push(...(given as number[]), ...Array<number>(read!).fill(255)); // to read is to send High, and look
    return send.bytes.length > 64 ? "no more than 64 bytes go in one line" : send;
  }
  if (bus !== "i2c") {
    for (const t of rest) {
      const got = t.quoted ? [...new TextEncoder().encode(t.text)] : [byteOf(t.text)];
      if (got.includes(null)) return `${t.text} is no byte: those go from 0 to 255, such as 65, 0x41 or 0b01000001`;
      send.bytes.push(...(got as number[]));
    }
    return send.bytes.length > 256 ? "no more than 256 bytes go in one line" : send;
  }
  for (let j = 0; j < rest.length; ) {
    const way = rest[j++]!.text, address = byteOf(rest[j++]?.text ?? "", 127);
    if (way !== "write" && way !== "read") return no;
    if (address === null) return `${rest[j - 1]?.text ?? "nothing"} is no address: ${way} needs one from 0 to 0x7F, without the bit that says which way`;
    const own: number[] = [];
    for (; j < rest.length && !["write", "read"].includes(rest[j]!.text); j++) { const v = byteOf(rest[j]!.text); if (v === null) return `${rest[j]!.text} is no byte: those go from 0 to 255, such as 65, 0x41 or 0b01000001`; own.push(v); }
    if (way === "read" && (own.length > 1 || own[0] === 0)) return "read needs an address and how many bytes, such as read 0x20 1; the address alone asks whether there is an answer";
    send.talks.push({ address, bytes: way === "read" ? [] : own, read: way === "read" ? own[0] ?? 0 : null });
  }
  return send.talks.reduce((s, t) => s + (t.read ?? t.bytes.length), 0) > 256 ? "no more than 256 bytes go in one line" : send;
}

const round = (t: number) => Number(t.toPrecision(12));
/** Levels one after the other, as the times at which they are not the one the wire rests at. */
function wire(name: string, rests: boolean, set: [number, boolean][], from: number, to: number): Wire {
  const away: [number, number][] = [];
  let was = rests;
  for (const [t, v] of set) { if (v === was) continue; if (v !== rests) away.push([round(t), round(to)]); else away.at(-1)![1] = round(t); was = v; }
  return { name, rests, away, from: round(from), to: round(to) };
}
/** Over 1-Wire: how long the Low is that calls all, when the first bit goes, and how long each has. */
export const CALLS = { low: 480e-6, all: 960e-6, bit: 70e-6 };
const bits = (byte: number): boolean[] => Array.from({ length: 8 }, (_, k) => !!((byte >> (7 - k)) & 1));

export function wiresOf({ bus, pins, at, rate, bytes, talks }: Send): Wire[] {
  const T = 1 / rate;
  if (bus === "uart") { // a Low, the bits from the lowest on, and a High
    const all = bytes.flatMap((b) => [false, ...bits(b).reverse(), true]);
    return [wire(pins[0]!, true, all.map((v, k) => [at + k * T, v]), at, at + all.length * T)];
  }
  if (bus === "lcd") { // half a byte each time E goes Low, and then a while for it to be done
    const halves: [time: number, rs: boolean, half: number][] = [], set = pins.map((): [number, boolean][] => []);
    let t = at;
    if (rate === 1) for (const [half, wait] of [[3, 4.2e-3], [3, 110e-6], [3, 50e-6], [2, 50e-6]] as const) { halves.push([t, false, half]); t += wait; }
    for (const b of bytes) { const letter = b > 255; halves.push([t, letter, (b >> 4) & 15], [t + 4e-6, letter, b & 15]); t += !letter && b && b < 4 ? 1.6e-3 : 50e-6; }
    for (const [from, letter, half] of halves) { set[0]!.push([from, letter]); set[1]!.push([from + 1e-6, true], [from + 2e-6, false]); for (let j = 0; j < 4; j++) set[2 + j]!.push([from, !!((half >> j) & 1)]); }
    return pins.map((p, j) => wire(p, false, [...set[j]!, [t, false]], at, t));
  }
  if (bus === "nec") { // bursts of flashes; how long it is dark after each tells what it is
    const all = bytes.flatMap((b) => bits(b).reverse()), out: [number, boolean][] = [], burst = (from: number, many: number) => { for (let j = 0; j < many; j++) out.push([from + j * T, true], [from + (j + 1 / 3) * T, false]); };
    let t = at + NEC.head;
    burst(at, 342);
    for (const v of all) { burst(t, NEC.waves); t += v ? NEC.one : NEC.zero; }
    burst(t, NEC.waves);
    return [{ ...wire(pins[0]!, false, out, at, t + 1e-3), inside: true }];
  }
  if (bus === "dht") return [wire(pins[0]!, true, [[at, false], [at + T, true]], at, at + T + 5.5e-3)]; // it lets go, and the other end answers
  if (bus === "1wire") return [wire(pins[0]!, true, [[at, false], [at + CALLS.low, true], ...bytes.flatMap((b) => bits(b).reverse()).flatMap((v, k): [number, boolean][] => { const t = at + CALLS.all + k * CALLS.bit; return [[t, false], [t + (v ? 6e-6 : 60e-6), true]]; })], at, at + CALLS.all + bytes.length * 8 * CALLS.bit)];
  if (bus === "ws2812") { const all = bytes.flatMap(bits); return [wire(pins[0]!, false, all.flatMap((v, k): [number, boolean][] => [[at + k * T, true], [at + k * T + (v ? 0.85e-6 : 0.4e-6), false]]), at, at + all.length * T)]; }
  if (bus === "i2s") { // LRCK is Low for the left, and changes a clock before the first bit; all change as BCK goes down, for it to count as that goes up
    const t = T / 32, all = bytes.flatMap((v) => [...bits((v >> 8) & 255), ...bits(v & 255)]), many = all.length + 1, end = at + many * t;
    return [
      wire(pins[0]!, false, Array.from({ length: many }, (_, k): [number, boolean][] => [[at + (k + 0.5) * t, true], [at + (k + 1) * t, false]]).flat(), at, end),
      wire(pins[1]!, true, [...bytes.map((_, k): [number, boolean] => [at + 16 * k * t, k % 2 === 1]), [at + (many - 1) * t, false], [end, true]], at, end),
      wire(pins[2]!, false, [...all.map((v, k): [number, boolean] => [at + (k + 1) * t, v]), [end, false]], at, end),
    ];
  }
  if (bus === "spi") { // the data is there half a clock before the clock goes up
    const all = bytes.flatMap(bits), end = at + (all.length + 0.5) * T;
    return [
      wire(pins[0]!, false, all.flatMap((_, k): [number, boolean][] => [[at + (k + 0.5) * T, true], [at + (k + 1) * T, false]]), at, end),
      ...(pins[1] === "-" ? [] : [wire(pins[1]!, false, [...all.map((v, k): [number, boolean] => [at + k * T, v]), [at + all.length * T, false]], at, end)]),
      ...(pins[2] ? [wire(pins[2], true, [[at, false], [end, true]], at, end)] : []),
    ];
  }
  // SDA changes only while SCL is Low, but for the start and the stop. SCL is Low a little longer than High, as the rules for 400 kHz ask
  const scl: [number, boolean][] = [], sda: [number, boolean][] = [[at, false]], low = 0.55 * T, late = T / 8;
  let t = at + T / 2;
  const clock = (v: boolean) => { sda.push([t + late, v]); scl.push([t, false], [t + low, true]); };
  const byte = (b: number, acknowledge: boolean) => { for (const v of [...bits(b), acknowledge]) { clock(v); t += T; } };
  talks.forEach(({ address, bytes: own, read }, k) => {
    if (k) { clock(true); sda.push([t + low + T / 2, false]); t += low + T; } // it starts again, without a stop
    byte(2 * address + Number(read !== null), true);
    if (read === null) for (const b of own) byte(b, true); else for (let n = read; n; n--) byte(255, n === 1); // and answers all but the last
  });
  clock(false);
  const end = t + low + T / 2;
  sda.push([end, true]);
  return [wire(pins[0]!, true, scl, at, end), wire(pins[1]!, true, sda, at, end)];
}
