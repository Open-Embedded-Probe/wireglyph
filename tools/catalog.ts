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
  fault: { ja: "動かない時", en: "Finding faults" },
  meter: { ja: "測る道具", en: "Instruments" },
  match: { ja: "インピーダンス", en: "Impedance" },
  rule: { ja: "回路の決まり", en: "Rules of circuits" },
  choose: { ja: "部品の選び方", en: "Choosing parts" },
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
wire-pullup 1 adc noise
led 1
led-bare 1
led-low 1
led-switch 1
led-order 1
led-colors 1
led-three 1
led-share 1
led-pwm 1 pwm
button 1 time
button-high 1 time
pot 1 adc
pot-rheostat 1
pot-taper 1
divider 1 rule level adc
resistors 1 rule
batteries 1 rule battery
diode-one-way 1
diodes 1
resistor-power 2 choose guard
resistor-array 2 choose
divider-tolerance 2 choose adc
digital-switch 2
transistor-switch 2
digital-inside 2
led-transistor 2
mosfet-switch 2
led-series 2
thevenin 2 rule
superposition 2 rule
rc 2 pwm filter dac
rc-two 2 pwm filter
highpass 2 filter
coil-current 2 time
output-pin 2 inside
minimal 2 supply` },
  { id: "input", title: { ja: "ボタンとつまみ", en: "Buttons and knobs" }, examples: `
encoder 2
keys-adc 2 adc
mux 2 adc pins
pot-range 2 adc
key-matrix 2 pins
reed 2 battery time
hall-switch 2 sensor time
strap-pin 3 pins
toggle 3 memory time
debounce-latch 3 gate memory
analog-mux 3 adc pins sensor
key-ghost 3 pins
key-diode 3 pins
shift-in 3 pins spi
joystick 3 i2c adc
touch 3 sensor time
rc-timing 3 time sensor
touch-panel 4 adc pins
key-decoder 4 pins gate
key-expander 4 pins i2c` },
  { id: "fault", title: { ja: "動かない時の調べ方と、測る道具", en: "Finding faults, and what you measure with" }, examples: `
fault-led 1 fault
fault-trace 2 fault
fault-gnd 2 fault
floating-pin 2 fault noise
pin-fight 2 fault
meter-volts 2 fault meter
meter-ohms 2 fault meter
meter-amps 2 fault meter current guard
back-power 3 fault supply
logic-analyzer 3 meter noise` },
  { id: "display", title: { ja: "LED と画面で見せる", en: "Showing things with LEDs and displays" }, examples: `
led-constant 3 current
led-matrix 3 pins display
led-charlie 3 pins display
led-digits 3 pins display
led-digits-anode 3 pins display
segment-decoder 3 pins display gate
shift-out 3 pins spi
ws2812 3 wire1 level display
led-matrix-shift 4 pins display spi
digit-counter 4 display gate memory
max7219 4 display spi
matrix-i2c 4 display i2c
lcd-i2c 4 display i2c
oled 4 display i2c
lcd 4 display` },
  { id: "sensor", title: { ja: "センサーで測る", en: "Measuring with sensors" }, examples: `
thermistor 1 adc
temperature 1 adc
phototransistor 1 adc
light-cds 1 adc sensor
night-light 2
soil 2 adc sensor
pir 2 sensor
line-sensor 2 adc sensor
photodiode-one 2 adc
distance 2 sensor time
fsr 2 sensor adc
sensor-pins 2 sensor i2c
temperature-i2c 3 i2c sensor
led-light 3 sensor time
battery-sense 3 battery adc
adc-source 3 battery adc
ground-shift 3 adc noise
aliasing 3 adc noise time
light-sensor 3 i2c sensor
gas 3 sensor adc
photodiode 3 adc amplify
humidity 3 i2c sensor
humidity-one 3 wire1 sensor
one-wire-sensor 3 wire1 sensor
thermostat 3 i2c sensor
tilt 3 i2c sensor
gyro 3 i2c sensor
wheatstone 3 rule sensor amplify adc
four-wire 3 sensor amplify adc
piezo 3 adc filter match
probe 4 noise time
pulse 4 sensor adc amplify filter
air 4 i2c sensor
thermocouple 4 spi sensor
load-cell 4 sensor amplify adc` },
  { id: "bus", title: { ja: "部品と通信する", en: "Talking to other parts" }, examples: `
uart 2 serial
i2c-pullup 2 i2c
interrupt 2 pins
i2c-bus 2 i2c
i2c-two 3 i2c
spi 3 spi memory
spi-modes 3 spi memory
spi-two 3 spi
one-wire 3 wire1
rs232 3 serial level
midi 3 serial guard
cable 3 noise
crosstalk 3 noise
ir-receive 3 wire1
adc-spi 3 spi adc
adc-i2c 3 i2c adc amplify
dac-i2c 3 i2c dac
dac-r2r 3 dac
dac-spi 3 spi dac
i2s 3 sound dac
digital-pot 3 spi dac
eeprom 3 i2c memory
rtc 3 i2c time
io-expander 3 i2c pins
io-expander-in 3 i2c pins
io-expander-quasi 3 i2c pins
i2c-switch 4 i2c pins sensor
rs485 4 serial
can 4 serial
lin 4 serial
damping 4 noise
damper-side 4 noise
reflection 4 guard noise
termination-kinds 4 noise
auto-reset 4 serial usb
flash 4 spi memory
io-expander-int 4 i2c pins` },
  { id: "level", title: { ja: "電圧の違う相手とつなぐ", en: "Joining different voltages" }, examples: `
level-down 2 level
zener 2 guard level
clip 2 guard
tvs 3 guard
level-both 3 level
optocoupler 3 level guard
optocoupler-npn 3 level guard sensor
i2c-shift 4 i2c level
i2c-shift-ic 4 i2c level memory` },
  { id: "opamp", title: { ja: "オペアンプ", en: "Op-amps" }, examples: `
follower 2 adc
amp-invert 2 amplify
amplify 3 amplify adc current
amp-sum 3 amplify
amp-difference 3 amplify
offset 3 amplify
slew 3
op-limit 3 current
integrator 3
differentiator 3
peak-hold 3 memory
sample-hold 3 memory adc
hysteresis 3
hysteresis-loop 3
window 3
adc-flash 3 adc inside
adc-sar 3 adc inside
amp-instrument 4 amplify sensor
cap-load 4 noise
virtual-ground 4 amplify supply
amp-log 4 amplify
rectifier-precise 4
rectifier-full 4
pi-control 4
adc-slope 4 adc time
op-amp-model 5 amplify inside
phase-margin 5 noise
adc-sigma 5 adc inside` },
  { id: "transistor", title: { ja: "トランジスターと MOSFET の基本", en: "Basics of transistors and MOSFETs" }, examples: `
curve-tracer 2
emitter-follower 2
bias 3 rule amplify
curves 3
curves-mos 3
phase-split 3 amplify
jfet-amplify 3 amplify sound
darlington 3
mirror 3 current inside
push-pull 3 amplify
cmos-inverter 3 gate inside
cmos-nand 3 gate inside
switch-cmos 3 gate inside
flip-flop 3 memory inside
amp-emitter 4 amplify
amp-base 4 amplify
small-signal 4 amplify
follower-model 4 amplify
amp-source 4 amplify
diff-pair 4 amplify inside
push-pull-ab 4 amplify
push-pull-op 4 amplify
trigger-two 4 inside
one-shot 4 time
cascode 5 amplify` },
  { id: "audio", title: { ja: "オーディオ", en: "Audio" }, examples: `
line-in 2 sound match
attenuator 3 sound
headphone 3 sound filter match
crossover 3 filter sound
mic-electret 3 sound sensor
ground-loop 3 sound noise apart
pop-noise 3 sound noise
amp-386 3 amplify sound
amp-bridge 3 amplify sound
microphone 4 amplify sound adc
guitar 4 sound filter match
tone 4 sound filter amplify
amp-audio 5 amplify sound
amp-switching 5 amplify sound pwm` },
  { id: "wave", title: { ja: "フィルターと波", en: "Filters and waves" }, examples: `
filter 2 filter
clamp 2
load-match 2 match
lissajous 3 filter
filter-op 3 filter
filter-high 3 filter
filter-lc 3 filter
resonance 3 filter
resonance-parallel 3 filter
matching 3 sound match
envelope 3
filter-band 4 filter
filter-notch 4 filter
l-match 4 match filter` },
  { id: "time", title: { ja: "発振、タイマー、カウンター", en: "Oscillators, timers and counters" }, examples: `
clock 2 oscillate
gate-and 2 gate
interlock 2 guard
diode-logic 2 gate
flip-flop-one 2 memory
latch 2 memory
blink-two 3 oscillate time
ring 3 oscillate inside
timer-blink 3 oscillate time
chaser 3 oscillate time gate
timer-once 3 time
timer-reset 3 oscillate time sound
watchdog 3 time guard
pwm-make 3 pwm
counter 3 memory
d-latch 3 memory inside
adder 3 gate inside
edge-pulse 3 time
shift-chain 3 memory inside
johnson 3 memory
timer-pwm 4 pwm time
siren 4 oscillate sound
wave-triangle 4 oscillate
wave-shift 4 oscillate
divider-clock 4 oscillate gate
up-down 4 gate memory
wave-sine 5 oscillate
colpitts 5 oscillate
hartley 5 oscillate` },
  { id: "drive", title: { ja: "モーターや大きな電流を動かす", en: "Motors and larger currents" }, examples: `
two-switches 2
ir 2 pwm
speaker 2 sound pwm
buzzer 2 sound
relay 2
relay-contacts 2
relay-ic 2
relay-mos 2
solenoid 2
lamp-inrush 2
ssr-dc 2
motor-one 2 motor
motor-brake 2 motor
servo 2 pwm motor
select 2 motor
jfet-constant 2 current
dynamo 2 motor supply
current-sense 2 current adc
current-hall 2 current sensor
peltier 3 current
high-side-array 3
relay-fast 3 guard
relay-hold 3 memory
thyristor 3
motor 3 pwm motor
motor-start 3
servo-i2c 3 i2c pwm motor
motor-driver 3 pwm
stepper-unipolar 3 motor
stepper-half 3 motor
h-bridge 3 motor
current-loop 3 current sensor
current-amp 3 current amplify
side-shunt 3 current amplify adc
side-switch 3 guard
shift-sink 4 pins spi
igbt 4 ac
motor-bipolar 4 pwm
stepper 4 motor current
stepper-direct 4 motor current
h-bridge-sense 4 motor current
bldc 4 motor
gate-diode 4
gate-driver 4
dead-time 4
current-set 4 current
current-ground 4 current
current-limit 4 current guard
current-both 4 current amplify
current-ic 4 current i2c
h-bridge-12v 5 motor
bootstrap 5
foldback 5 current guard supply` },
  { id: "ac", title: { ja: "交流を扱う", en: "Working with AC" }, examples: `
ac-slow 1 ac
ac-lamp 2 ac
ac-capacitor 2 ac
ac-coil 2 ac
transformer 2 ac apart
relay-ac 2 ac apart
ssr 2 ac
ac-series 3 ac filter
power-factor 3 ac
transformer-load 3 ac apart supply
ssr-cycles 3 ac pwm time
zero-cross 3 ac time
mains-present 3 ac
current-transformer 3 ac current adc apart
ac-voltage 3 ac adc apart
three-phase 3 ac
triac 4 ac time
optotriac 4 ac time noise` },
  { id: "mains", title: { ja: "コンセントの電気（読むための例）", en: "Mains electricity (for reading only)" }, examples: `
lamps-ac 2 ac rule
stairs 2 ac button
power-strip 2 ac guard
half-power 2 ac
pilot-ac 2 ac
earth 2 ac guard
rcd 3 ac guard
three-wire 3 ac guard
varistor 3 ac guard
dimmer 4 ac time
dropper 4 ac supply
adapter-in 4 ac supply
motor-ac 4 ac motor` },
  { id: "supply", title: { ja: "電源を作る、切り替える", en: "Making and switching supplies" }, examples: `
regulator 2 supply
lm317 2 supply
sleep-regulator 2 supply battery
reference 2 supply
supply-zener 2 supply
rectifier-bare 2 supply ac
supercap 2 supply battery
solar 2 battery supply
solar-charge 2 battery supply
power-switch 2 supply sensor
source-ohms 2 supply match
bypass 3 supply noise
bead 3 supply filter noise
ldo-enable 3 supply battery
power-sequence 3 supply time
supply-transistor 3 supply
heat 3 supply guard choose
rectifier 3 supply ac
rectifier-bridge 3 supply ac
rectifier-center 3 supply ac
supply-dual 3 supply ac
ac-supply 3 supply ac apart
doubler 3 supply ac
charge-pump 3 supply
inverter 3 supply
coin-cell 3 battery supply
power-or 3 supply battery usb
power-or-mos 3 supply battery usb
load-switch 3 supply
digital-high 3 supply
high-side 3 supply
sd-insert 3 supply
bypass-distance 4 supply noise
bypass-bulk 4 supply noise choose
cap-shrink 4 supply noise choose
multiplier 4 supply ac
buck 4 supply pwm
boost 4 supply pwm
buck-boost 4 supply pwm
inrush 4 supply guard
soft-latch 4 supply battery
supply-impedance 4 supply match
wireless-power 4 supply apart
led-buck 4 supply led current
sepic 5 supply pwm battery
buck-ic 5 supply
boost-ic 5 supply
flyback 5 supply pwm
pfc 5 supply ac pwm
joule-thief 5 supply battery oscillate` },
  { id: "guard", title: { ja: "USB と電源を守る", en: "USB, and guarding a supply" }, examples: `
usb-c 2 usb
usb-slow 2 usb guard noise
fuse 2 guard
polyfuse 2 guard usb
ideal-diode 2 guard supply
usb-pd 3 usb supply
usb-port 3 usb guard supply
usb-plug 3 usb guard supply
usb-esd 3 usb guard
usb-choke 3 usb filter noise
usb-switch 3 usb pins
li-ion 3 battery supply
li-ion-leds 3 battery supply
balance 3 battery guard
reverse 3 guard supply
ideal-inside 3 guard supply inside
ideal-enable 3 guard supply
reset-ic 3 guard supply
li-ion-guard 4 battery guard
over-voltage 4 guard supply
crowbar 4 guard supply` },
];

export type Entry = { name: string; group: string; level: number; tags: string[]; titles: Words };
let all: Map<string, Entry> | undefined;
/** Every example of the groups, with all its tags in the order of `TAGS`. */
export function entries(): Map<string, Entry> {
  return (all ??= new Map(GROUPS.flatMap((g) => g.examples.trim().split("\n").map((line): [string, Entry] => {
    const [name, level, ...given] = line.split(" ") as [string, string, ...string[]], source = readFileSync(`examples/${name}.glyph`, "utf8"), [ja, en] = [parse(source, "ja"), parse(source, "en")];
    const kinds = new Set(ja.elements.flatMap((e) => [e.form === "spdt" ? "SW" : (e.kind as string), e.form ?? ""]));
    const has = (tag: string) => given.includes(tag) || (tag === "response" && ja.show.response !== null) || (tag === "xy" && ja.show.xy !== null) || (TAGS[tag]!.of?.split(" ").some((k) => kinds.has(k)) ?? false);
    for (const t of given) if (!TAGS[t]) throw new Error(`${name}: no tag is called ${t}`);
    return [name, { name, group: g.id, level: Number(level), tags: Object.keys(TAGS).filter(has), titles: { ja: ja.title, en: en.title } }];
  }))));
}
export const stars = (level: number): string => "★".repeat(level) + "☆".repeat(5 - level);
