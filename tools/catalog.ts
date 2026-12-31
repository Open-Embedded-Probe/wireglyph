// The examples as a reader looks for them: the groups they stand in, how hard each is, and its tags.
import { readFileSync } from "node:fs";
import { parse } from "../src/parse.ts";

export const LANGS = ["ja", "en"] as const;
export type Words = Record<(typeof LANGS)[number], string>;

/** How hard a circuit is to follow, from 1 to 5. */
export const LEVELS: Words[] = [
  { ja: "部品が数個で、1 つのことだけを見る", en: "a few parts and a single thing to see" },
  { ja: "時間や割合など、考えることが 1 つ増える", en: "one more thing to think of, such as time or a ratio" },
  { ja: "トランジスター、オペアンプ、通信などの基本を使う", en: "uses the basics of transistors, op-amps or a bus" },
  { ja: "いくつもの部品が、互いに関わりながら動く", en: "several parts that act on each other" },
  { ja: "いくつもの働きが重なり、順に追う必要がある", en: "several things at work at once, to be followed step by step" },
];

/** The tags. Those with `of` go to every circuit that has an element of one of these kinds or forms; the others are given below. */
export const TAGS: Record<string, Words & { of?: string }> = {
  led: { ja: "LED", en: "LED", of: "LED" },
  button: { ja: "ボタン・スイッチ", en: "Buttons and switches", of: "SW" },
  volume: { ja: "ボリューム", en: "Potentiometers", of: "VR" },
  sensor: { ja: "センサー", en: "Sensors", of: "NTC LDR PT PD TS" },
  display: { ja: "表示", en: "Displays" },
  sound: { ja: "音", en: "Sound", of: "speaker buzzer" },
  motor: { ja: "モーター", en: "Motors", of: "MOT" },
  bjt: { ja: "トランジスター", en: "Transistors", of: "Q" },
  mosfet: { ja: "MOSFET", en: "MOSFETs", of: "M" },
  diode: { ja: "ダイオード", en: "Diodes", of: "D" },
  opamp: { ja: "オペアンプ", en: "Op-amps", of: "OP AMP" },
  coil: { ja: "コイル・トランス", en: "Coils and transformers", of: "L T CMC" },
  gate: { ja: "論理回路", en: "Logic", of: "GATE FF" },
  i2c: { ja: "I2C", en: "I2C" },
  spi: { ja: "SPI", en: "SPI" },
  serial: { ja: "シリアル通信", en: "Serial lines" },
  wire1: { ja: "線 1 本の通信", en: "One line for data" },
  adc: { ja: "電圧を読む", en: "Reading a voltage" },
  dac: { ja: "電圧を作る", en: "Making a voltage" },
  pwm: { ja: "PWM", en: "PWM" },
  pins: { ja: "端子を増やす", en: "More pins" },
  memory: { ja: "覚える", en: "Memory" },
  level: { ja: "電圧を変える", en: "Shifting levels" },
  amplify: { ja: "増幅", en: "Amplifiers" },
  filter: { ja: "フィルター", en: "Filters" },
  noise: { ja: "ノイズ・信号の乱れ", en: "Noise and ringing" },
  oscillate: { ja: "発振", en: "Oscillators" },
  time: { ja: "時間を作る", en: "Timing" },
  current: { ja: "電流を測る・決める", en: "Measuring or setting a current" },
  supply: { ja: "電源", en: "Supplies" },
  battery: { ja: "電池", en: "Batteries", of: "battery" },
  ac: { ja: "交流", en: "Alternating current" },
  apart: { ja: "切り離す（絶縁）", en: "Kept apart (isolation)", of: "PC SSR" },
  guard: { ja: "保護", en: "Protection" },
  usb: { ja: "USB", en: "USB" },
  inside: { ja: "IC の中身", en: "Inside an IC" },
  rule: { ja: "回路の決まり", en: "Rules of circuits" },
  response: { ja: "周波数の図", en: "Graph over frequency" },
  xy: { ja: "X-Y の図", en: "X-Y graph" },
};

/** One line for each example: its name, how hard it is, and the tags that its elements do not tell. */
export const GROUPS: { id: string; title: Words; examples: string }[] = [
  { id: "basics", title: { ja: "はじめの一歩", en: "First steps" }, examples: `
wire-only 1 adc
wire-led 1 adc
wire-direct 1 adc noise
wire-resistor 1 adc noise
led 1
led-low 1
led-order 1
led-colors 1
led-three 1
led-share 1
led-series 2
led-transistor 2
led-pwm 1 pwm
button 1 time
button-high 1 time
pot 1 adc
pot-rheostat 1
pot-taper 1
divider 1 rule level adc
resistors 1 rule
batteries 1 rule battery
thevenin 2 rule
superposition 2 rule
diodes 1
rc 2 pwm filter dac
rc-two 2 pwm filter
highpass 2 filter
coil-current 2 time
output-pin 2 inside
minimal 2 supply` },
  { id: "input", title: { ja: "ボタンとつまみ", en: "Buttons and knobs" }, examples: `
toggle 3 memory time
debounce-latch 3 gate memory
encoder 2
keys-adc 2 adc
mux 2 adc pins
analog-mux 3 adc pins sensor
pot-range 2 adc
key-matrix 2 pins
key-ghost 3 pins
key-diode 3 pins
key-decoder 4 pins gate
key-expander 4 pins i2c
shift-in 3 pins spi
joystick 3 i2c adc
touch 3 sensor time
rc-timing 3 time sensor` },
  { id: "display", title: { ja: "LED と画面で見せる", en: "Showing things with LEDs and displays" }, examples: `
led-constant 3 current
led-matrix 3 pins display
led-charlie 3 pins display
led-digits 3 pins display
led-digits-anode 3 pins display
led-matrix-shift 4 pins display spi
segment-decoder 3 pins display gate
digit-counter 4 display gate memory
shift-out 3 pins spi
max7219 4 display spi
matrix-i2c 4 display i2c
ws2812 3 wire1 level display
lcd-i2c 4 display i2c
lcd 4 display` },
  { id: "sensor", title: { ja: "センサーで測る", en: "Measuring with sensors" }, examples: `
thermistor 1 adc
temperature 1 adc
temperature-i2c 3 i2c sensor
phototransistor 1 adc
night-light 2
battery-sense 3 battery adc
adc-source 3 battery adc
ground-shift 3 adc noise
light-sensor 3 i2c sensor
photodiode 3 adc amplify
humidity 3 i2c sensor
humidity-one 3 wire1 sensor
one-wire-sensor 3 wire1 sensor
air 4 i2c sensor
thermocouple 4 spi sensor
thermostat 3 i2c sensor
tilt 3 i2c sensor
gyro 3 i2c sensor
distance 2 sensor time
load-cell 4 sensor amplify adc
wheatstone 3 rule sensor amplify adc
sensor-pins 2 sensor i2c` },
  { id: "bus", title: { ja: "部品と通信する", en: "Talking to other parts" }, examples: `
uart 2 serial
i2c-pullup 2 i2c
interrupt 2 pins
i2c-bus 2 i2c
i2c-two 3 i2c
i2c-switch 4 i2c pins sensor
spi 3 spi memory
spi-modes 3 spi memory
spi-two 3 spi
one-wire 3 wire1
rs232 3 serial level
midi 3 serial guard
rs485 4 serial
can 4 serial
crosstalk 3 noise
damping 4 noise
damper-side 4 noise
reflection 4 guard noise
termination-kinds 4 noise
ir-receive 3 wire1
auto-reset 4 serial usb
adc-spi 3 spi adc
adc-i2c 3 i2c adc amplify
dac-i2c 3 i2c dac
dac-r2r 3 dac
dac-spi 3 spi dac
digital-pot 3 spi dac
eeprom 3 i2c memory
flash 4 spi memory
rtc 3 i2c time
io-expander 3 i2c pins
io-expander-in 3 i2c pins
io-expander-int 4 i2c pins
io-expander-quasi 3 i2c pins` },
  { id: "level", title: { ja: "電圧の違う相手とつなぐ", en: "Joining different voltages" }, examples: `
level-down 2 level
zener 2 guard level
tvs 3 guard
clip 2 guard
i2c-shift 4 i2c level
i2c-shift-ic 4 i2c level memory
level-both 3 level
optocoupler 3 level guard
optocoupler-npn 3 level guard sensor` },
  { id: "opamp", title: { ja: "オペアンプ", en: "Op-amps" }, examples: `
follower 2 adc
amplify 3 amplify adc current
amp-invert 2 amplify
amp-sum 3 amplify
amp-difference 3 amplify
amp-instrument 4 amplify sensor
virtual-ground 4 amplify supply
microphone 4 amplify sound adc
integrator 3
differentiator 3
amp-log 4 amplify
rectifier-precise 4
rectifier-full 4
peak-hold 3 memory
sample-hold 3 memory adc
hysteresis 3
hysteresis-loop 3
window 3
op-amp-model 5 amplify inside
adc-flash 3 adc inside
adc-sar 3 adc inside
adc-slope 4 adc time
adc-sigma 5 adc inside` },
  { id: "transistor", title: { ja: "トランジスターと MOSFET の基本", en: "Basics of transistors and MOSFETs" }, examples: `
amp-emitter 4 amplify
bias 3 rule amplify
amp-base 4 amplify
small-signal 4 amplify
follower-model 4 amplify
cascode 5 amplify
curve-tracer 2
curves 3
curves-mos 3
emitter-follower 2
phase-split 3 amplify
amp-source 4 amplify
jfet-amplify 3 amplify sound
darlington 3
mirror 3 current inside
diff-pair 4 amplify inside
push-pull 3 amplify
push-pull-ab 4 amplify
push-pull-op 4 amplify
amp-386 3 amplify sound
amp-audio 5 amplify sound
amp-bridge 3 amplify sound
amp-switching 5 amplify sound pwm
cmos-inverter 3 gate inside
cmos-nand 3 gate inside
switch-cmos 3 gate inside
flip-flop 3 memory inside
trigger-two 4 inside
one-shot 4 time` },
  { id: "wave", title: { ja: "フィルターと波", en: "Filters and waves" }, examples: `
filter 2 filter
lissajous 3 filter
filter-op 3 filter
filter-high 3 filter
filter-band 4 filter
filter-notch 4 filter
filter-lc 3 filter
resonance 3 filter
resonance-parallel 3 filter
matching 3 sound
clamp 2
envelope 3` },
  { id: "time", title: { ja: "発振、タイマー、カウンター", en: "Oscillators, timers and counters" }, examples: `
blink-two 3 oscillate time
clock 2 oscillate
ring 3 oscillate inside
timer-blink 3 oscillate time
chaser 3 oscillate time gate
timer-once 3 time
timer-pwm 4 pwm time
timer-reset 3 oscillate time sound
siren 4 oscillate sound
watchdog 3 time guard
wave-triangle 4 oscillate
wave-sine 5 oscillate
wave-shift 4 oscillate
colpitts 5 oscillate
hartley 5 oscillate
pwm-make 3 pwm
counter 3 memory
divider-clock 4 oscillate gate
up-down 4 gate memory
interlock 2 guard
diode-logic 2 gate
latch 2 memory
d-latch 3 memory inside
adder 3 gate inside
edge-pulse 3 time
shift-chain 3 memory inside
johnson 3 memory` },
  { id: "drive", title: { ja: "モーターや大きな電流を動かす", en: "Motors and larger currents" }, examples: `
two-switches 2
high-side-array 3
shift-sink 4 pins spi
ir 2 pwm
speaker 2 sound pwm
buzzer 2 sound
relay 2
relay-contacts 2
relay-fast 3 guard
relay-ic 2
relay-mos 2
relay-hold 3 memory
ssr-dc 2
igbt 4 ac
motor 3 pwm motor
motor-start 3
servo 2 pwm motor
servo-i2c 3 i2c pwm motor
motor-driver 3 pwm
motor-bipolar 4 pwm
stepper 4 motor current
stepper-direct 4 motor current
stepper-unipolar 3 motor
stepper-half 3 motor
select 2 motor
h-bridge 3 motor
h-bridge-12v 5 motor
bootstrap 5
h-bridge-sense 4 motor current
gate-diode 4
gate-driver 4
jfet-constant 2 current
current-set 4 current
current-loop 3 current sensor
current-ground 4 current
current-limit 4 current guard
foldback 5 current guard supply
current-sense 2 current adc
current-amp 3 current amplify
current-both 4 current amplify
current-hall 2 current sensor
current-ic 4 current i2c` },
  { id: "ac", title: { ja: "交流を扱う", en: "Working with AC" }, examples: `
ac-lamp 2 ac
ac-capacitor 2 ac
ac-coil 2 ac
ac-series 3 ac filter
power-factor 3 ac
transformer 2 ac apart
transformer-load 3 ac apart supply
relay-ac 2 ac apart
ssr 2 ac
ssr-cycles 3 ac pwm time
zero-cross 3 ac time
triac 4 ac time
optotriac 4 ac time noise
mains-present 3 ac
current-transformer 3 ac current adc apart
ac-voltage 3 ac adc apart` },
  { id: "supply", title: { ja: "電源を作る、切り替える", en: "Making and switching supplies" }, examples: `
bypass 3 supply noise
bypass-distance 4 supply noise
bypass-bulk 4 supply noise
bead 3 supply filter noise
regulator 2 supply
sleep-regulator 2 supply battery
ldo-enable 3 supply battery
reference 2 supply
supply-zener 2 supply
supply-transistor 3 supply
rectifier-bare 2 supply ac
rectifier 3 supply ac
rectifier-bridge 3 supply ac
rectifier-center 3 supply ac
supply-dual 3 supply ac
ac-supply 3 supply ac apart
doubler 3 supply ac
multiplier 4 supply ac
charge-pump 3 supply
inverter 3 supply
buck 4 supply pwm
boost 4 supply pwm
buck-boost 4 supply pwm
sepic 5 supply pwm battery
buck-ic 5 supply
boost-ic 5 supply
flyback 5 supply pwm
joule-thief 5 supply battery oscillate
coin-cell 3 battery supply
supercap 2 supply battery
solar 2 battery supply
solar-charge 2 battery supply
power-or 3 supply battery usb
power-or-mos 3 supply battery usb
power-switch 2 supply sensor
load-switch 3 supply
inrush 4 supply guard
soft-latch 4 supply battery
high-side 3 supply` },
  { id: "guard", title: { ja: "USB と電源を守る", en: "USB, and guarding a supply" }, examples: `
usb-c 2 usb
usb-pd 3 usb supply
usb-port 3 usb guard supply
usb-plug 3 usb guard supply
usb-esd 3 usb guard
usb-slow 2 usb guard noise
usb-choke 3 usb filter noise
usb-switch 3 usb pins
li-ion 3 battery supply
li-ion-leds 3 battery supply
li-ion-guard 4 battery guard
reverse 3 guard supply
polyfuse 2 guard usb
over-voltage 4 guard supply
crowbar 4 guard supply
reset-ic 3 guard supply` },
];

export type Entry = { name: string; group: string; level: number; tags: string[]; titles: Words };
let all: Map<string, Entry> | undefined;
/** Every example of the groups, with all its tags in the order of `TAGS`. */
export function entries(): Map<string, Entry> {
  return (all ??= new Map(GROUPS.flatMap((g) => g.examples.trim().split("\n").map((line): [string, Entry] => {
    const [name, level, ...given] = line.split(" ") as [string, string, ...string[]], source = readFileSync(`examples/${name}.glyph`, "utf8"), [ja, en] = [parse(source, "ja"), parse(source, "en")];
    const kinds = new Set(ja.elements.flatMap((e) => [e.kind as string, e.form ?? ""]));
    const has = (tag: string) => given.includes(tag) || (tag === "response" && ja.show.response !== null) || (tag === "xy" && ja.show.xy !== null) || (TAGS[tag]!.of?.split(" ").some((k) => kinds.has(k)) ?? false);
    for (const t of given) if (!TAGS[t]) throw new Error(`${name}: no tag is called ${t}`);
    return [name, { name, group: g.id, level: Number(level), tags: Object.keys(TAGS).filter(has), titles: { ja: ja.title, en: en.title } }];
  }))));
}
export const stars = (level: number): string => "★".repeat(level) + "☆".repeat(5 - level);
