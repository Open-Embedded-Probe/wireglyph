// Where one thing can be done in several ways: the circuits side by side, and when to take which. For examples/ways.html, and for the box under each circuit.
import type { Words } from "./catalog.ts";

export type Way = { id: string; title: Words; rows: { name: string; says: Words }[] };
const w = (ja: string, en: string): Words => ({ ja, en });
/** One circuit in a line: its name, and what speaks for and against it in both languages. */
const way = (id: string, ja: string, en: string, rows: string): Way => ({
  id, title: w(ja, en),
  rows: rows.trim().split("\n").map((line) => { const [name, says, too, ...more] = line.split(" | "); if (!too || more.length) throw new Error(`${id}: NAME | Japanese | English, not ${line}`); return { name: name!, says: w(says!, too) }; }),
});

export const WAYS: { id: string; title: Words; ways: Way[] }[] = [
  { id: "g-led", title: w("LED と表示", "LEDs and displays"), ways: [
    way("led-side", "LED を端子につなぐ向き", "Which way round an LED goes on a pin", `
led | High で光る。考えやすい。端子が電流を出すので、流せる量の小さいマイコンもある | Lit on High, which is easy to think of. The pin gives the current, which some MCUs do less well
led-low | Low で光る。端子は吸い込むほうが得意なことが多い | Lit on Low. Many pins take in more current than they give`),
    way("led-many", "LED を 3 つ光らせる", "Lighting three LEDs", `
led-three | 並列で、抵抗は 1 つずつ。順電圧が少し違っても明るさがそろい、低い電圧で済む。電流は 3 つ分になる | In parallel with a resistor each. Equally bright even if the LEDs differ a little, and a low voltage will do, but it takes three times the current
led-transistor | 並列で、電流は電源からもらう。端子の負担が増えず、明るくできる。部品が 2 つ増える | In parallel, with the current from the supply. The pin has little to do and the LEDs can be bright, for two more parts
led-series | 直列。電流は 1 つ分で、明るさもそろう。高い電圧が要る | In series. The current of one, and equally bright, but it needs a higher voltage
led-share | 抵抗を 1 つで済ませた並列。流れやすい LED に電流が、1 本の抵抗に熱が集まるので避ける | In parallel on one resistor. One LED gets most of the current and one resistor all the heat, so avoid it`),
    way("led-dim", "LED の明るさを決める", "Setting how bright an LED is", `
led | 抵抗の値で決める。変えるには部品を替える | By a resistor. To change it, change the part
led-pwm | 速く点滅させる。プログラムで変えられ、色も変わらない | By switching it fast. A program can change it, and the colour stays the same
led-constant | 電流を一定にする。電源や順電圧が変わっても、明るさが変わらない | By a constant current. It stays the same whatever the supply and the LED do
jfet-constant | 部品 1 つで電流を一定にする。電流は細かく選べない | A constant current from a single part, but there is little choice of how much`),
    way("led-lots", "少ない端子で、たくさんの LED を光らせる", "Many LEDs on few pins", `
led-matrix | 縦横に並べて順に光らせる。部品は少ないが、休まず切り替え続ける | Rows and columns lit in turn. Few parts, but the program can never stop
led-charlie | 端子の数がいちばん少ない。配線と順番がややこしい | The fewest pins of all. The wiring and the order are tricky
shift-out | 線 3 本で 8 個ずつ増やせる。順に光らせなくてよい | Three wires, eight more at a time, and no need to take turns
led-matrix-shift | シフトレジスターとマトリクスを合わせる。もっと多くを並べられる | A shift register and a matrix together, for still more of them
max7219 | IC に送るだけで、切り替えも明るさも任せられる | Send it once, and the IC does the turns and the brightness
matrix-i2c | 同じことを I2C の 2 本で行う | The same over the two wires of I2C
ws2812 | 線 1 本で、何個でもつなげる。1 つずつ色も変えられる | One wire for any number, each in a colour of its own`),
    way("digits", "数字を表示する", "Showing digits", `
led-digits | カソードコモンを、マイコンが順に光らせる | Common cathodes, lit in turn by the MCU
led-digits-anode | アノードコモンの場合。High と Low が逆になる | The same with common anodes: High and Low change places
segment-decoder | 数を 4 本で渡すと、IC が形に直す | Four lines give the number, and an IC makes the shape
max7219 | 8 桁まで、IC が全部受け持つ | Up to eight digits, all done by an IC
lcd | 文字も出せる。線が多く要る | Letters as well, but it takes many lines
lcd-i2c | 文字の画面を、2 本の線で使う | The same display over two wires`),
  ] },
  { id: "g-input", title: w("ボタンとつまみ", "Buttons and knobs"), ways: [
    way("button-side", "ボタンを押した時の向き", "What a button gives when pressed", `
button | 押すと Low。マイコンの中のプルアップを使えるので、いちばん多い | Low when pressed. The pull-up inside the MCU can be used, so this is the most common
button-high | 押すと High。読む時に考えやすいが、プルダウンの抵抗が要ることが多い | High when pressed. Easier to think of, but it often needs a resistor of its own`),
    way("bounce", "接点のはね返りを消す", "Getting rid of bounce", `
button | コンデンサーでならす。部品は少ないが、少し遅れる | A capacitor smooths it. Few parts, but a little late
toggle | シュミットトリガーと組み合わせ、1 回ずつ切り替える | With a Schmitt trigger, for one change at each press
debounce-latch | 切り替えスイッチとラッチ。遅れがなく、確実 | A changeover switch and a latch: no delay, and certain`),
    way("pot-use", "ボリュームの使い方", "Using a potentiometer", `
pot | 3 本を使い、位置を電圧にする。全体の抵抗が違っても読みが変わらない | All three terminals turn the position into a voltage. The total resistance does not matter
pot-rheostat | 2 本を使い、値の変わる抵抗にする。電流を加減する時に | Two terminals make a resistor that can be changed, to set a current
pot-taper | A、B、C のカーブの違い。音量は A、位置を読むのは B | The tapers A, B and C: A for a volume, B for a position
pot-range | 両側に抵抗を足して、使う範囲を細かく読む | Resistors at both ends, for a finer reading of a part of the range
digital-pot | マイコンから動かす | Moved by an MCU
encoder | 端がなく、何回でも回せる。変わった量だけが分かる | Turns without end, and tells only how far it has moved`),
    way("many-buttons", "たくさんのボタンを読む", "Reading many buttons", `
keys-adc | 端子 1 本。数個までで、同時に押すと分かりにくい | One pin, for a few buttons, best pressed one at a time
key-matrix | 縦横の交わる所に置く。16 個を 8 本で読める | Rows and columns: 16 buttons on eight pins
key-diode | マトリクスにダイオードを足す。いくつ同時に押してもよい | A matrix with diodes, so any number can be pressed at once
key-decoder | 行を選ぶ端子も減らす | Fewer pins to choose the rows, too
key-expander | I2C の 2 本で済ませる | Only the two wires of I2C
shift-in | 線 3 本で、8 個ずつ増やせる | Three wires, eight more at a time`),
  ] },
  { id: "g-pins", title: w("端子を増やす", "More pins"), ways: [
    way("more-pins", "入力や出力の端子を増やす", "More inputs and outputs", `
shift-out | 出力だけ。安くて速い | Outputs only, cheap and fast
shift-in | 入力だけ。安くて速い | Inputs only, cheap and fast
io-expander | I2C で 16 本。入力にも出力にもなる | 16 over I2C, inputs or outputs
io-expander-int | 変わった時だけ知らせてもらう | It tells you when something has changed
io-expander-quasi | 設定がいらず、簡単。High はとても弱い | No settings and easy to use, but its High is very weak`),
    way("more-analog", "電圧を読む入力を増やす", "More analog inputs", `
mux | 切り替えの考え方を、スイッチ 1 つで見る | The idea, with a single switch
analog-mux | マイコンの AD 変換のまま、8 本に増やす | Eight inputs for the converter the MCU has
adc-spi | 外の IC で測る。速い | Measured by another IC, fast
adc-i2c | 外の IC で測る。ゆっくりだが、細かい | Measured by another IC, slow but fine
rc-timing | AD 変換のない端子で、時間を使って測る | On a pin with no converter, by the time it takes`),
  ] },
  { id: "g-level", title: w("電圧の違う相手", "Different voltages"), ways: [
    way("lower", "高い電圧の信号を、低い電圧の入力で受ける", "A higher voltage into a lower input", `
level-down | 抵抗 2 本。安いが、相手の電圧が決まっている時だけ | Two resistors. Cheap, but only for a voltage you know
zener | 相手の電圧がはっきりしない時に | For a voltage that you are not sure of
clip | 電源へ逃がすダイオード。瞬間の高い電圧から守る | Diodes to the supply, against short peaks
level-both | MOSFET で両方向に。I2C にも使える | A MOSFET, both ways, for I2C as well
optocoupler | 電気をつながずに受ける。工場の 24 V などに | Nothing is joined at all. For the 24 V of machines and the like`),
    way("both-ways", "1 本の線を、両方向に変換する", "Changing the voltage of a line in both directions", `
level-both | MOSFET 1 つと抵抗 2 本。押し引きのゆっくりな線に | One MOSFET and two resistors, for lines that are not too fast
i2c-shift | 同じ形を、I2C の 2 本に使う | The same on the two lines of I2C
i2c-shift-ic | IC に任せる。線が長い時や、部品が多い時に | Done by an IC, for long lines or many parts`),
    way("opto-side", "工場の機器の出力を受ける", "Taking in the output of a machine", `
optocoupler | PNP 出力（知らせる時に 24 V を出す）の相手 | For a PNP output, which gives 24 V
optocoupler-npn | NPN 出力（知らせる時に GND へ引く）の相手 | For an NPN output, which pulls to GND`),
  ] },
  { id: "g-bus", title: w("通信", "Buses"), ways: [
    way("buses", "近くの部品と通信する", "Talking to a part nearby", `
uart | 2 本。1 対 1 で、互いに速さを決めておく | Two wires, one to one, at a speed agreed on
i2c-two | 2 本に何個でもつなげる。速さはほどほど | Two wires for any number of parts, at a moderate speed
spi-two | 4 本と、部品ごとに 1 本。いちばん速い | Four wires, one more for each part. The fastest
one-wire | 1 本。遅く、時間を正確に作る必要がある | One wire. Slow, and the timing has to be exact`),
    way("far", "遠くへ送る", "Sending far", `
rs232 | 1 対 1 で、十数 m まで。昔からの機器に | One to one, up to some 15 m, for older equipment
rs485 | 2 本の差で送る。1 km ほどまで、何台でも | As a difference of two wires. About 1 km, and many parts
can | 差で送り、ぶつかっても大事なほうが残る。車や機械に | A difference too, and when two send at once the more important wins. For cars and machines
midi | 電気を切り離して送る。楽器どうしに | Isolated, between instruments
current-loop | 電流で送る。線の抵抗に影響されず、断線も分かる | As a current. The resistance of the wire does not matter, and a break shows
ir | 光で送る。線がいらない | As light, with no wire at all`),
    way("memory", "データを残しておく", "Keeping data", `
eeprom | 1 バイトずつ書ける。設定などの少ないデータに | Written byte by byte, for a few settings
flash | 大きなデータに。消してから、まとめて書く | For large data. It is erased first and written in blocks`),
    way("ringing", "信号の乱れを抑える", "Keeping a signal clean", `
damping | 出す側に直列の抵抗を入れる。いつも電流を使わない | A resistor in series at the sender. It takes no steady current
reflection | 長い線の端の抵抗で、はね返りを消す | A resistor at the end of a long line stops the reflection
termination-kinds | 3 つの方法（直列、並列、抵抗とコンデンサー）を並べて比べる | Three ways side by side: in series, in parallel, and with a capacitor`),
    way("resistor-side", "抵抗を、線のどちら側に付けるか", "Which end of a line a resistor goes to", `
damper-side | ダンピング抵抗は、信号を出す側。受ける側では、ほとんど効かない | A damping resistor goes to the side that sends. At the receiver it does little
reflection | GND へつなぐ終端の抵抗は、受ける側の端 | A resistor that ends the line to GND goes to the far end
rs485 | 2 本の間の終端は、いちばん遠い両端だけ。途中の機器には付けない | Between the two lines, at the two farthest ends only, and not at the devices along the way
i2c-pullup | プルアップは、どこに付けても働く。バス全体で 1 組 | A pull-up works anywhere. One pair for the whole bus`),
  ] },
  { id: "g-sense", title: w("センサー", "Sensors"), ways: [
    way("temperature", "温度を測る", "Measuring temperature", `
thermistor | 安い。曲線なので、計算か表が要る | Cheap, but not linear, so it takes a formula or a table
temperature | 電圧が温度に比例する。読むだけで計算が簡単 | A voltage in proportion to the temperature, easy to work out
temperature-i2c | 数で届く。線が長くても値が変わらない | It arrives as a number, which a long wire does not change
one-wire-sensor | 1 本の線に何個でも。離れた所の温度に | Any number on one wire, for places further away
thermocouple | 数百 ℃ 以上も測れる。電圧がごく小さい | For hundreds of degrees and more, with a tiny voltage
thermostat | 決めた温度で、自分から知らせる | It tells by itself when a temperature is reached
humidity | 湿度も一緒に測る | Humidity along with it`),
    way("light", "明るさを測る", "Measuring light", `
night-light | 光で抵抗が変わる部品。変化はゆっくり | A part whose resistance changes with light, slowly
phototransistor | 安くて、部品も少ない。明るさの比較に | Cheap and with few parts, to compare
photodiode | 正確で速い。オペアンプが要る | Exact and fast, but it takes an op-amp
light-sensor | ルクスの数で届く | It arrives as a number of lux`),
    way("measure-current", "電流を測る", "Measuring a current", `
current-sense | GND の側に小さな抵抗。簡単だが、GND が少し浮く | A small resistor on the side of GND. Easy, but it lifts GND a little
current-amp | 電源の側で測る。GND が浮かない | On the side of the supply, and GND stays where it is
current-both | 両方向の電流を測る | In both directions
current-ic | 電流も電力も、数で届く | Current and power arrive as numbers
current-hall | 磁気で測る。つながずに済み、大きな電流に向く | By its magnetism, with nothing joined, for large currents`),
    way("ac-current", "交流を測る", "Measuring AC", `
mains-present | 来ているかどうかだけ | Only whether there is any
zero-cross | 0 V を通る時刻 | When it passes 0 V
current-transformer | 電流。電線を切らずに測る | The current, without cutting the wire
ac-voltage | 電圧と周波数 | The voltage and the frequency`),
  ] },
  { id: "g-drive", title: w("動かす", "Driving things"), ways: [
    way("side", "負荷を入り切りする場所", "Where a load is switched", `
two-switches | GND の側。トランジスターと MOSFET の違いも比べる | On the side of GND, with a transistor and with a MOSFET
high-side | 電源の側。負荷の片側を GND につないでおける | On the side of the supply, so the load can stay on GND
power-switch | センサーの電源を切る。信号の線から電流が回り込まない | The supply of a sensor, so no current sneaks in by its signals
load-switch | IC に任せる。電圧の上がり方もゆるやかにできる | Done by an IC, which can also bring the voltage up gently`),
    way("relays", "リレーを動かす", "Driving a relay", `
relay | トランジスター 1 つ。いちばん基本の形 | One transistor, the basic form
relay-mos | MOSFET。端子から電流を取らない | A MOSFET, which takes no current from the pin
relay-ic | IC 1 つで 7 個まで。ダイオードも入っている | One IC for up to seven, with the diodes inside
relay-contacts | COM、NO、NC のどれにつなぐか | Which of COM, NO and NC to use
relay-hold | ボタンを離しても動き続ける | It stays on once the button is let go
relay-fast | 接点を早く離す | To open the contact fast`),
    way("switch-apart", "切り離したまま、入り切りする", "Switching something kept apart", `
relay-ac | リレー。交流も直流も切れ、熱くならない。音がして、回数に限りがある | A relay. For AC and DC and not warm, but it clicks and wears out
ssr | SSR（トライアック）。音も減りもない。交流だけで、1 A につき約 1 W の熱 | An SSR with a triac. Silent and no wear, for AC only, with about 1 W of heat per ampere
ssr-dc | フォト MOS リレー。直流も切れる。小さな電流向き | A photoMOS relay. For DC too, with smaller currents
optotriac | 小さなフォトトライアックで、大きなトライアックを動かす。SSR の中身 | A small phototriac turns on a larger triac, as inside an SSR`),
    way("ac-strength", "交流のものの強さを変える", "Setting how strong something on AC is", `
ssr-cycles | 流す波の数で変える。ヒーター向き。雑音が少ない | By the number of waves. For heaters, with little noise
triac | 波の途中でオンにする。ランプ向き。雑音が多い | By turning on part of the way through each wave. For lamps, with more noise`),
    way("dc-motor", "モーターを動かす", "Driving a motor", `
motor | 一方向に、速さを変える | One direction, at any speed
select | リレーなどの接点で、向きを変える | Contacts change its direction
h-bridge | トランジスター 4 つで、向きも速さも変える | Four transistors change direction and speed
motor-driver | 同じことを IC で行う。守りも入っている | The same from an IC, with its protection
servo | 角度を指定するだけでよい | You only tell it the angle`),
    way("steppers", "ステッピングモーターを回す", "Turning a stepper motor", `
stepper-unipolar | 5 本線のモーターを、2 つずつ流して回す | A motor with five wires, two coils at a time
stepper-half | 1 つと 2 つを交互に流し、半分の角度で進む | One coil, then two, for steps half as large
stepper-direct | 4 本線のモーターを、H ブリッジ 2 つで直接動かす | A motor with four wires on two H-bridges
stepper | IC が電流を一定に保つ。細かく、速く回せる | An IC keeps the current constant, for fine and fast steps`),
    way("sound", "音を出す", "Making sound", `
buzzer | 合図の音に。自励式と他励式の違い | For a signal, with an active or a passive buzzer
speaker | トランジスター 1 つ。矩形波の音 | One transistor, for square waves
amp-386 | 小さなアンプの IC。声や音楽に | A small amplifier IC, for voice and music
amp-audio | オペアンプとトランジスターで組む | Built from an op-amp and transistors
amp-bridge | 両側から動かし、低い電源でも大きな音に | Driven from both sides, loud from a low supply
amp-switching | 速い入り切りで増幅する。熱が少ない | Amplifies by switching fast, with little heat`),
    way("gates", "MOSFET のゲートを動かす", "Driving the gate of a MOSFET", `
gate-diode | 抵抗とダイオードで、切る時だけ速くする | A resistor and a diode, to turn it off faster
gate-driver | IC で大きな電流を流し、素早く入り切りする | An IC gives a large current, for fast switching
bootstrap | 電源の側の N チャネルを、電源より高い電圧で動かす | For an N-channel at the supply, with a voltage above it`),
  ] },
  { id: "g-supply", title: w("電源", "Supplies"), ways: [
    way("lower-supply", "電圧を下げて電源を作る", "A lower supply", `
supply-zener | ツェナーと抵抗だけ。電流はごくわずか | Only a Zener and a resistor, for very little current
supply-transistor | トランジスターを足して、電流を増やす | A transistor added, for more of it
regulator | IC 1 つ。静かで簡単だが、差は熱になる | One IC, quiet and easy, but the difference turns into heat
buck | コイルで運ぶ。効率がよい。しくみを見る | Carried by a coil, efficient. How it works
buck-ic | 実際に使う形 | The same as really used`),
    way("raise-supply", "電圧を上げる", "A higher supply", `
charge-pump | コンデンサーだけで 2 倍に。電流は少ない | Twice the voltage from capacitors alone, for little current
boost | コイルで上げる。しくみを見る | By a coil. How it works
boost-ic | 実際に使う形 | The same as really used
joule-thief | トランジスター 1 つで、使いかけの電池から | One transistor, from a battery that is nearly empty`),
    way("up-down", "上げも下げもする、マイナスを作る", "Up and down, and below zero", `
buck-boost | 部品は少ないが、出力がマイナスになる | Few parts, but the output is negative
sepic | 電池が出力より高くても低くてもよい。コイルが 2 つ | For a battery above or below the output. Two coils
flyback | トランスを使い、切り離すこともできる | With a transformer, and isolated if you like
inverter | コンデンサーだけでマイナスを作る。電流は少ない | A negative voltage from capacitors alone, for little current`),
    way("ac-dc", "交流を直流にする", "From AC to DC", `
rectifier-bare | 向きをそろえるだけ。0 V まで下がる | One direction only. It still falls to 0 V
rectifier | ダイオード 1 つ。半波だけなので、揺れが大きい | One diode. Only half of the wave, so the ripple is large
rectifier-bridge | ダイオード 4 つで全波。いちばん多い | Four diodes for all of it. The most common
rectifier-center | 中央の端子があるトランスなら、2 つで全波 | Two diodes, if the transformer has a tap in the middle
supply-dual | プラスとマイナスを、1 つの交流から | Plus and minus from one AC
doubler | 約 2 倍の電圧を取り出す | About twice the voltage
rectifier-precise | 信号用。小さな電圧もそのまま整流する | For signals: even a small voltage comes through as it is
rectifier-full | 信号用の全波。絶対値になる | For signals, both halves: the absolute value`),
    way("choose-supply", "2 つの電源を切り替える", "Changing between two supplies", `
power-or | ダイオード 2 つ。簡単だが、電圧を失う | Two diodes. Simple, but they lose voltage
power-or-mos | 電池の側を MOSFET に。電池の電圧を失わない | A MOSFET for the battery, which loses next to nothing`),
    way("protect", "電源を故障から守る", "Guarding a supply", `
reverse | 逆につないだ時 | Against the wrong way round
polyfuse | 流れすぎた時。冷えると戻る | Against too much current. It comes back once cool
over-voltage | 電圧が高すぎる時に、切り離す | Cuts off a voltage that is too high
crowbar | 電圧が高すぎる時に、わざとショートさせてヒューズを切る | Shorts one that is too high, to blow the fuse
current-limit | 流れすぎを一定の電流で抑える | Holds the current at a limit
foldback | 抑えた後、さらに電流を絞る | Holds it and then lowers it further
inrush | つないだ瞬間の大きな電流を抑える | Against the rush at the moment of plugging in`),
    way("resting", "休んでいる間の電流を減らす", "Taking less while resting", `
power-switch | 使う時だけ、センサーの電源を入れる | Switch the sensor on only when needed
ldo-enable | レギュレーターごと止める | Stop the regulator itself
sleep-regulator | 自分が使う電流の少ないレギュレーターを選ぶ | Choose a regulator that takes little itself
soft-latch | ボタンで入れ、マイコンが自分で切る | Switched on by a button, and off by the MCU itself`),
    way("capacitor-place", "電源のコンデンサーを、どこに置くか", "Where the capacitors of a supply go", `
bypass | 0.1 µF を、どの IC にも 1 つずつ。まずはこれだけ | 0.1 µF for each IC. Begin with this
bypass-distance | 0.1 µF は、電源端子のすぐそば。数 cm 離れると効かなくなる | The 0.1 µF goes right beside the supply pin. A few cm away it hardly helps
bypass-bulk | 10 µF 以上の大きいものは、数 cm 離れてもよい。電流を多く使う部品の近くに足す | One of 10 µF or more may be a few cm away. Add it near a part that takes a lot of current`),
  ] },
  { id: "g-analog", title: w("増幅とフィルター", "Amplifiers and filters"), ways: [
    way("amplifiers", "オペアンプで大きくする", "A larger signal with an op-amp", `
follower | 1 倍。電圧はそのまま、電流を増やす | Once. The same voltage with more current behind it
amplify | 非反転。入力が電流を取らない | Not inverted, and it takes no current
amp-invert | 反転。1 より小さい倍率も作れる | Inverted. The gain can also be less than one
amp-sum | いくつもの信号を足す | Adds several signals
amp-difference | 2 つの差を取る | Takes the difference of two
amp-instrument | 差を取り、しかも入力が電流を取らない | Takes the difference without taking any current`),
    way("one-transistor", "トランジスター 1 つで増幅する", "Amplifying with one transistor", `
amp-emitter | エミッター接地。電圧が大きくなり、上下が逆になる | Common emitter: a larger voltage, upside down
amp-base | ベース接地。上下はそのまま。入力の抵抗が小さく、速い | Common base: not upside down, a low input resistance, and fast
emitter-follower | コレクター接地。電圧はそのまま、電流を増やす | Common collector: the same voltage with more current
amp-source | MOSFET のソース接地 | Common source, with a MOSFET
jfet-amplify | JFET のソースフォロワー。とても弱い信号を受ける | A source follower with a JFET, for very weak sources
cascode | 2 つ重ねて、速い信号でも倍率を保つ | Two on top of each other, to keep the gain for fast signals`),
    way("output-class", "スピーカーなどへ大きな電流を出す", "A large current for a speaker", `
push-pull | B 級。休んでいる間の電流は 0。つなぎ目がひずむ | Class B. No current at rest, but a gap in the middle
push-pull-ab | AB 級。少し流しておき、つなぎ目をなくす | Class AB. A small current all the time closes the gap
push-pull-op | オペアンプで、つなぎ目を補う | An op-amp makes up for the gap
darlington | 2 つ重ねて、入力の電流を減らす | Two in a row take less current at the input
amp-switching | D 級。速い入り切りで、熱を減らす | Class D. Fast switching, for less heat`),
    way("filters", "周波数で選び分ける", "Choosing by frequency", `
filter | 低いほうを通す。抵抗とコンデンサーだけ | Passes what is low, with one resistor and one capacitor
highpass | 高いほうを通す | Passes what is high
rc-two | 2 段にして、もっと急に落とす | Two in a row fall more steeply
filter-op | オペアンプで、境目をはっきりさせる | An op-amp makes the corner sharper
filter-band | ある幅だけを通す | Passes only a band
filter-notch | ある周波数だけを消す | Takes out one frequency
filter-lc | 電流の大きい所や、高い周波数に | For large currents or high frequencies
resonance | 直列の共振。1 つの周波数だけをよく通す | In series: one frequency gets through best
resonance-parallel | 並列の共振。1 つの周波数だけが残る | In parallel: one frequency is left`),
    way("levels", "境目で High と Low を分ける", "Telling High from Low", `
hysteresis | 境目を 2 つにして、揺れで何度も変わるのを防ぐ | Two thresholds, so that noise does not switch it again and again
window | 決めた範囲の中か外かを分ける | Tells whether it is within a range`),
  ] },
  { id: "g-convert", title: w("電圧と数", "Voltages and numbers"), ways: [
    way("to-voltage", "数から電圧を作る", "From a number to a voltage", `
rc | PWM をならす。部品は少ないが、変化が遅い | PWM made smooth. Few parts, but slow
dac-r2r | 抵抗だけ。速いが、端子が多く要る | Resistors only. Fast, but it takes many pins
dac-i2c | IC に送る。正確で、線は 2 本 | Sent to an IC, exact, over two wires
dac-spi | IC に送る。もっと速い | Sent to an IC, faster still
digital-pot | 抵抗の値を変える | Changes a resistance instead`),
    way("adc-inside", "AD 変換のしくみ", "How converters work", `
adc-flash | 全部を一度に比べる。いちばん速く、部品が多い | Compares all at once. The fastest, with the most parts
adc-sar | 半分ずつ絞り込む。マイコンの中はほとんどこれ | Halves the range each time. What most MCUs have
adc-slope | 時間で測る。ゆっくりだが正確。テスターに | By time. Slow but exact, for multimeters
adc-sigma | 1 と 0 の割合で測る。とても細かい。音や重さに | By the share of ones. Very fine, for sound and weight`),
  ] },
  { id: "g-time", title: w("時間と論理", "Time and logic"), ways: [
    way("oscillators", "くり返す信号を作る", "A signal that repeats", `
clock | シュミットトリガー 1 つ。いちばん部品が少ない | One Schmitt trigger, with the fewest parts
timer-blink | 555。広い範囲の速さを作れる | The 555, over a wide range of speeds
blink-two | トランジスター 2 つ | Two transistors
ring | インバーターを輪にする。とても速い | Inverters in a ring, very fast
divider-clock | 速いクロックを割る。正確 | A fast clock divided, exact
wave-triangle | 三角波も一緒に取れる | A triangle wave as well`),
    way("sines", "なめらかな波を作る", "A smooth wave", `
wave-sine | ウィーンブリッジ。音の高さの範囲に。きれいな波 | The Wien bridge, for the range of sound. A clean wave
wave-shift | 部品が安い。低い周波数に | Cheap parts, for low frequencies
colpitts | コイルと、コンデンサー 2 つ。高い周波数に | A coil and two capacitors, for high frequencies
hartley | 分かれたコイルと、コンデンサー 1 つ | A coil in two parts and one capacitor`),
    way("one-pulse", "1 回だけのパルスを作る", "A single pulse", `
timer-once | 555。長い時間も作れる。途中の合図は無視する | The 555, for long times too. A press in between does nothing
one-shot | トランジスターで組む | Built from transistors
edge-pulse | 変わった瞬間だけの、短いパルス | A short pulse just at a change
watchdog | 合図のたびに計り直す。止まったことに気づける | Starts anew at each signal, and so notices when they stop`),
    way("pwms", "PWM を作る", "Making PWM", `
timer-pwm | 555 とつまみだけで作る | Only a 555 and a knob
pwm-make | 三角波と比べる。電圧で割合を決められる | Compared with a triangle, so a voltage sets the share`),
    way("remember", "1 か 0 を覚える", "Remembering a one or a zero", `
latch | ボタン 2 つで、入れると切る | Two buttons, one for on and one for off
d-latch | 開いている間だけ、入力をそのまま通す | Passes its input on while it is open
flip-flop | トランジスターで見る、覚えるしくみ | How remembering works, with transistors
toggle | 1 つのボタンで、押すたびに変わる | One button changes it at each press`),
    way("count", "数える、順に動かす", "Counting and going in turn", `
counter | 2 進数で数える。変化が順に伝わる | In binary. A change passes on from stage to stage
up-down | 増やすことも減らすこともできる | Up as well as down
digit-counter | 10 進の数字で表示する | Shown as a decimal digit
johnson | 少しずつずれた波を作る | Waves that follow each other a little later
chaser | 10 のうち 1 つを順に High にする | One of ten goes High in turn`),
  ] },
];
export const ALL_WAYS = WAYS.flatMap((g) => g.ways);
/** What a circuit is one of several ways to do. */
export const waysOf = (name: string): Way[] => ALL_WAYS.filter((x) => x.rows.some((r) => r.name === name));
