// In what order to learn from the examples: a ground that everyone walks in the same order, and from there branches to choose from.
import { readFileSync } from "node:fs";
import { parse } from "../src/parse.ts";
import type { Words } from "./catalog.ts";

/** Some circuits that belong together, and what they tell in this order. `core`: the ones not to leave out; `more`: those for one who wants more of it. */
export type Part = { title: Words; why: Words; core: string; more?: string };
/** A part of the way. `after`: what comes before it; those of the ground come one after the other. */
export type Stage = { id: string; title: Words; aim: Words; ground?: true; after: string[]; parts: Part[] };

const w = (ja: string, en: string): Words => ({ ja, en });

export const STAGES: Stage[] = [
  { id: "start", ground: true, after: [], title: w("電圧、電流、抵抗", "Voltage, current, resistance"),
    aim: w("電圧を見て、流れる電流を自分で計算できるようになります。この先のすべての回路で使います。", "You learn to see the voltages and work out the current yourself. Every circuit after this needs it."),
    parts: [
      { title: w("線 1 本から始める", "Beginning with a single wire"), why: w("部品のない線に、LED を足し、次に時間を細かくして見ます。電圧は一瞬では変わらず、少し鈍ります。この先のボタンや分圧でも使う、大事な見方です。", "A bare wire, then an LED on it, then the same wire with the time drawn out. A voltage does not change at once but is blunted a little. You will need that as early as the buttons and dividers."), core: "wire-only wire-led wire-direct wire-resistor" },
      { title: w("LED で、電流の決め方を知る", "How an LED gets its current"), why: w("LED に残る電圧はほぼ決まっています。だから、残りの電圧と抵抗で電流が決まります。", "The voltage across an LED hardly changes, so the rest of the voltage and a resistor set the current."), core: "led led-order led-low led-three led-series", more: "diodes led-colors led-share led-pwm resistors" },
      { title: w("抵抗 2 本で、電圧を分ける", "Two resistors share a voltage"), why: w("分圧は、いちばんよく出てくる形です。センサーも、つまみも、電圧の変換も、この形で読みます。", "The divider turns up more than anything else: sensors, knobs and lower voltages are all read this way."), core: "pot divider", more: "pot-range pot-taper pot-rheostat batteries" },
      { title: w("入り組んだ回路を、簡単にして解く", "Making a larger circuit simple"), why: w("電源と抵抗のまとまりを、簡単な形に置き換えます。初めは飛ばして、計算で困った時に戻ってもかまいません。", "Supplies and resistors are put into a simpler form. You may skip this at first and come back when a sum gets hard."), core: "", more: "thevenin superposition" },
    ] },
  { id: "pins", ground: true, after: ["start"], title: w("マイコンの端子", "The pins of a microcontroller"),
    aim: w("High と Low を、電圧と電流の話として説明できるようになります。", "You learn to explain High and Low as voltages and currents."),
    parts: [
      { title: w("読む端子と、出す端子", "A pin that reads and one that drives"), why: w("入力は電圧を見るだけで、電流をほとんど取りません。出力は、中のスイッチで電源か GND につなぎます。", "An input only looks at the voltage and takes next to no current. An output has switches inside that join it to the supply or to GND."), core: "button button-high output-pin" },
      { title: w("引く時だけ Low になる線", "A line that is only ever pulled Low"), why: w("いくつもの部品が 1 本の線を分け合うための形です。I2C も割り込みも、この形で動きます。", "This is how several parts share one line. I2C and interrupts both work this way."), core: "i2c-pullup interrupt" },
    ] },
  { id: "delay", ground: true, after: ["pins"], title: w("コンデンサーとコイル", "Capacitors and coils"),
    aim: w("「すぐには変わらないもの」が 2 つあると知り、波形の曲がり方を読めるようになります。コンデンサーは電圧が、コイルは電流が、急に変わりません。", "Two things take their time: the voltage of a capacitor and the current of a coil. With that you can read how a wave bends."),
    parts: [
      { title: w("ためる速さで、時間が決まる", "How fast it fills sets the time"), why: w("抵抗とコンデンサーの積（時定数）が、変わる速さを決めます。", "A resistor times a capacitor, the time constant, tells how fast it changes."), core: "rc", more: "rc-two" },
      { title: w("揺れを、周波数で分ける", "Telling ripples apart by frequency"), why: w("同じ 2 つの部品でも、置く向きを変えると、速い揺れを止めたり、遅い揺れを止めたりします。", "The same two parts hold back fast ripples or slow ones, depending on which way round they stand."), core: "filter highpass" },
      { title: w("コイルの電流は、急に止まれない", "The current of a coil cannot stop at once"), why: w("モーターやリレーを切った時に高い電圧が出るのは、このためです。後で必ず使います。", "This is why a motor or a relay gives a high voltage when it is turned off. You will need it later."), core: "coil-current" },
      { title: w("部品のそばのコンデンサー", "The capacitor beside each part"), why: w("ほとんどの IC のそばに 0.1 µF が付いている理由です。コンデンサーとコイルの両方が分かると読めます。", "Why nearly every IC has 0.1 µF beside it. It takes both the capacitor and the coil to see it."), core: "bypass", more: "bead" },
    ] },
  { id: "switch", ground: true, after: ["delay"], title: w("トランジスターを、スイッチとして使う", "Transistors as switches"),
    aim: w("端子では足りない電流や、違う電圧のものを、小さな信号で入り切りできるようになります。", "You learn to switch what takes more current than a pin has, or another voltage."),
    parts: [
      { title: w("小さな電流で、大きな電流を入り切りする", "A small current switches a large one"), why: w("ベースに少し流すと、コレクターにその何十倍も流せます。リレーでは、コイルの電流の逃げ道も要ります。", "A little into the base lets many times as much into the collector. A relay also needs a way for the current of its coil."), core: "led-transistor two-switches relay", more: "speaker ir relay-contacts buzzer" },
      { title: w("MOSFET：電圧で動くスイッチ", "The MOSFET: a switch moved by a voltage"), why: w("ゲートには、ほとんど電流が要りません。GND の側に置く形と、電源の側に置く形があります。", "Its gate takes next to no current. It stands either on the side of GND or on that of the supply."), core: "motor power-switch" },
      { title: w("電圧の違う信号を受ける", "Taking a signal of another voltage"), why: w("5 V の部品と 3.3 V のマイコンをつなぐ、最初の方法です。", "The first ways to join a part of 5 V to a microcontroller of 3.3 V."), core: "level-down", more: "zener" },
    ] },
  { id: "whole", ground: true, after: ["switch"], title: w("1 つの回路にまとめる", "Putting a circuit together"),
    aim: w("ここまでの部品がそろった形を見ます。終わったら、好きな系統へ進んでください。", "What you have met so far comes together. After this, take any branch you like."),
    parts: [
      { title: w("マイコンが動くまで", "Until a microcontroller runs"), why: w("電源、リセット、クロックのまわりに付く部品が、それぞれ何のためかを言えるようにします。", "You learn to say what each part around the supply, the reset and the clock is for."), core: "regulator minimal" },
      { title: w("センサーを 1 つつなぐ", "Joining a sensor"), why: w("電圧を出すだけのセンサーから始めます。IC の余った端子の扱いも見ておきます。", "Begin with one that simply gives a voltage. See also what to do with the pins you do not use."), core: "temperature sensor-pins" },
    ] },

  { id: "input", after: ["whole"], title: w("ボタン、つまみ、キー", "Buttons, knobs and keys"),
    aim: w("少ない端子で、多くの操作を間違いなく読みます。", "Reading many controls with few pins, and without mistakes."),
    parts: [
      { title: w("押したことを、1 回だけ読む", "Reading one press as one"), why: w("接点は、押すたびに何度かはね返ります。それを数えないための回路です。", "Contacts bounce each time they close. These circuits keep that from being counted."), core: "toggle", more: "debounce-latch encoder" },
      { title: w("1 本の端子で、いくつも読む", "Several on one pin"), why: w("電圧の高さで見分けるか、順に切り替えて読みます。", "They are told apart by their voltage, or read in turn."), core: "keys-adc mux", more: "analog-mux joystick" },
      { title: w("キーマトリクス", "Key matrices"), why: w("行と列に並べると端子が減ります。3 つ押した時の困りごとと、ダイオードでの直し方まで見ます。", "Rows and columns save pins. See what goes wrong with three keys down, and how diodes mend it."), core: "key-matrix key-ghost key-diode", more: "key-decoder" },
      { title: w("押しボタン以外の読み方", "Other than buttons"), why: w("コンデンサーがたまる時間を測ると、触れたことも、抵抗の値も読めます。", "The time a capacitor takes to fill tells of a touch, or of the value of a resistor."), core: "touch", more: "rc-timing" },
      { title: w("IC で、端子を増やす", "More pins with an IC"), why: w("ボタンの状態を一度に取り込み、1 本の線で順に受け取ります。", "All the buttons are taken in at once and come over one line in turn."), core: "shift-in", more: "key-expander" },
    ] },
  { id: "show", after: ["whole"], title: w("LED と画面", "LEDs and displays"),
    aim: w("数十個の LED や、文字の出る画面を、少ない線で動かします。", "Driving dozens of LEDs, or a display with letters, over a few lines."),
    parts: [
      { title: w("順に光らせて、全部光って見せる", "Lit in turn, seen all at once"), why: w("目には残像があるので、1 行ずつ素早く光らせれば足ります。", "The eye holds on to what it saw, so it is enough to light one row after the other quickly."), core: "led-matrix led-digits", more: "led-charlie led-digits-anode" },
      { title: w("IC に送って、任せる", "Leaving it to an IC"), why: w("3 本の線で何個でもつなげるシフトレジスターが基本です。その先は、順に光らせる仕事まで IC がします。", "The basis is the shift register, with three lines for as many as you like. After that, the IC even lights them in turn."), core: "shift-out", more: "led-matrix-shift segment-decoder max7219 matrix-i2c" },
      { title: w("明るさをそろえる", "The same brightness for all"), why: w("電源が変わっても、電流が変わらないようにします。", "The current stays the same though the supply changes."), core: "led-constant", more: "jfet-constant" },
      { title: w("色の変わる LED と、文字の画面", "LEDs of any colour, and letters"), why: w("データの送り方が決まっている部品です。線の動きが、何を意味するかを追います。", "These parts have their own way of taking data. Follow what the lines do and what it means."), core: "ws2812", more: "lcd lcd-i2c" },
    ] },
  { id: "bus", after: ["whole"], title: w("部品どうしの通信", "Talking to other parts"),
    aim: w("線の High と Low を、送られた数として読めるようになります。センサーや表示の IC を使う前に通ると楽です。", "You learn to read High and Low on a line as the numbers sent. It helps before you use sensors and displays with an IC."),
    parts: [
      { title: w("UART：線 1 本ずつで送り合う", "UART: one line each way"), why: w("クロックがなく、時間の長さだけを約束します。いちばん単純なので、最初に読みます。", "It has no clock, only an agreed length of time. It is the simplest, so it comes first."), core: "uart", more: "rs232 midi auto-reset" },
      { title: w("I2C：2 本の線に、いくつもつなぐ", "I2C: many parts on two lines"), why: w("番地で相手を選びます。センサーの多くが、これを使います。", "An address chooses the part. Most sensors use it."), core: "i2c-bus i2c-two", more: "eeprom rtc i2c-switch" },
      { title: w("SPI：速く送る", "SPI: faster"), why: w("線が増える代わりに速く、相手は 1 本の線で選びます。", "It takes more lines but is fast, and one line chooses the part."), core: "spi spi-modes spi-two", more: "flash" },
      { title: w("1 本の線で済ませる", "All over one line"), why: w("High と Low の長さで、0 と 1 を表します。", "How long the line is High or Low tells 0 from 1."), core: "one-wire", more: "ir-receive" },
      { title: w("通信で、端子を増やす", "More pins over a bus"), why: w("I2C の IC に、出力や入力を任せます。", "An IC on I2C takes over outputs and inputs."), core: "io-expander", more: "io-expander-in io-expander-int io-expander-quasi" },
      { title: w("遠くへ、速く送る", "Far and fast"), why: w("線が長くなると、ノイズと反射が問題になります。2 本の差で送り、端に抵抗を置きます。", "On long lines noise and reflections matter. The signal is sent as the difference of two lines, with resistors at the ends."), core: "rs485", more: "can" },
    ] },
  { id: "signal", after: ["whole"], title: w("信号の乱れとノイズ", "Signals that go wrong, and noise"),
    aim: w("図のとおりにつないだのに正しく動かない時、配線を疑えるようになります。後の項目ほど難しいので、困った時に戻って読んでもかまいません。", "You learn to suspect the wiring when a circuit is joined as drawn and still does not work. It gets harder as it goes on, so you may come back when you need it."),
    parts: [
      { title: w("読んだ電圧がずれる", "The voltage read is off"), why: w("読む相手の抵抗が大きい時と、GND の線に大きな電流が流れる時に起こります。", "It happens when the source has a large resistance, or when a large current flows in the GND wire."), core: "adc-source ground-shift" },
      { title: w("隣の線から入ってくる", "Coming in from the wire beside it"), why: w("つながっていない線どうしも、小さなコンデンサーでつながっています。", "Wires that are not joined are still coupled by a small capacitor."), core: "crosstalk" },
      { title: w("コンデンサーを、どこに置くか", "Where to put the capacitors"), why: w("小さいものは IC のすぐそばに、大きいものは少し離れてもかまいません。受け持つ時間が違います。", "The small one goes right beside the IC, and the large one may be a little farther off. Each looks after a different stretch of time."), core: "bypass-distance bypass-bulk" },
      { title: w("揺れとはね返り", "Ringing and reflections"), why: w("速い信号が長い線を通ると、端ではね返って揺れます。抵抗を、種類に合った側に置いて止めます。", "A fast signal on a long wire bounces at the end and rings. A resistor stops it, on the side that suits its kind."), core: "damping damper-side", more: "reflection termination-kinds" },
    ] },
  { id: "sense", after: ["bus"], title: w("センサーで測る", "Measuring with sensors"),
    aim: w("温度、明るさ、重さ、傾きなどを、数にして読みます。", "Turning warmth, light, weight or tilt into a number."),
    parts: [
      { title: w("抵抗や電流が変わるセンサー", "Sensors that change a resistance or a current"), why: w("分圧にして、電圧で読みます。通信を知らなくても始められます。", "Made into a divider, they are read as a voltage. This needs no bus yet."), core: "thermistor phototransistor", more: "night-light battery-sense" },
      { title: w("I2C のセンサー", "Sensors on I2C"), why: w("測った数が、そのまま届きます。測り終わるのを待つものや、起こす必要があるものもあります。", "The number itself arrives. Some have to be waited for, others to be woken first."), core: "temperature-i2c humidity", more: "light-sensor tilt gyro air thermostat" },
      { title: w("時間で伝えるセンサー", "Sensors that tell by time"), why: w("パルスの長さが、距離や数を表します。", "How long a pulse lasts tells a distance or a number."), core: "distance", more: "humidity-one one-wire-sensor" },
      { title: w("ごく小さな電圧を読む", "Reading tiny voltages"), why: w("大きくする方法と、差だけを取り出す方法が要ります。オペアンプの系統を先に見ると分かりやすくなります。", "They have to be made larger, and only their difference counts. The branch on op-amps helps with this."), core: "wheatstone", more: "photodiode load-cell thermocouple" },
    ] },
  { id: "drive", after: ["whole"], title: w("モーターと大きな電流", "Motors and large currents"),
    aim: w("動くもの、熱くなるもの、電圧の高いものを、マイコンから安全に扱います。", "Handling what moves, gets hot or has a high voltage, safely from a microcontroller."),
    parts: [
      { title: w("リレーの動かし方を選ぶ", "Ways to drive a relay"), why: w("専用の IC、MOSFET、押した後も動き続ける形を比べます。", "Compare an IC made for it, a MOSFET, and one that goes on after the button is let go."), core: "relay-mos", more: "relay-ic relay-hold relay-fast ssr-dc" },
      { title: w("12 V のものを、電源の側で入り切りする", "Switching 12 V on the side of the supply"), why: w("マイコンの電圧では直接切れないので、もう 1 つトランジスターを使います。", "The voltage of the microcontroller cannot do it directly, so there is one transistor more."), core: "high-side", more: "high-side-array shift-sink" },
      { title: w("モーターの向きと速さ", "Which way and how fast a motor turns"), why: w("4 つのスイッチの組み合わせ（H ブリッジ）を理解してから、専用の IC に進みます。", "First understand the four switches of an H-bridge, then go on to ICs made for it."), core: "select h-bridge motor-driver", more: "motor-start motor-bipolar h-bridge-12v" },
      { title: w("決めた向きや角度で止める", "Stopping at an angle"), why: w("サーボはパルスの幅で、ステッピングモーターは巻線に流す順番で動きます。", "A servo goes by the width of a pulse, a stepper by the order in which its coils get a current."), core: "servo stepper", more: "servo-i2c stepper-unipolar stepper-direct stepper-half" },
      { title: w("ゲートを、速く確実に動かす", "Moving a gate fast and surely"), why: w("大きな MOSFET のゲートは、大きなコンデンサーです。速く充電できないと熱くなります。", "The gate of a large MOSFET is a large capacitor. Charged too slowly, the MOSFET gets hot."), core: "gate-driver", more: "gate-diode bootstrap igbt" },
    ] },
  { id: "supply", after: ["whole"], title: w("電源を作る", "Making a supply"),
    aim: w("要る電圧を、少ない損で作る方法を比べます。", "Comparing ways to make the voltage you need and lose little."),
    parts: [
      { title: w("余りを熱にして下げる", "Going down by making heat"), why: w("簡単で静かですが、差の分だけ熱になります。", "Simple and quiet, but the difference turns into heat."), core: "supply-zener supply-transistor", more: "reference" },
      { title: w("交流から直流を作る", "From AC to DC"), why: w("ダイオードで向きをそろえ、コンデンサーで谷を埋め、レギュレーターで平らにします。1 つずつ足して見ます。", "Diodes make it all go one way, a capacitor fills the valleys, and a regulator makes it flat. See them added one by one."), core: "rectifier-bare rectifier rectifier-bridge ac-supply", more: "rectifier-center supply-dual doubler multiplier" },
      { title: w("コンデンサーで運ぶ", "Carried by capacitors"), why: w("ためて持ち上げるだけで、高い電圧やマイナスの電圧ができます。電流はわずかです。", "Filled and then lifted, they give a higher or a negative voltage, for small currents."), core: "charge-pump", more: "inverter" },
      { title: w("コイルで運ぶ", "Carried by a coil"), why: w("損が少なく、大きな電流も出せます。下げる形、上げる形の順に見ると、残りは組み合わせとして読めます。", "Little is lost, even with large currents. See how it goes down, then how it goes up; the others are combinations of the two."), core: "buck boost", more: "buck-boost sepic flyback joule-thief" },
      { title: w("専用の IC を使う", "With an IC made for it"), why: w("出力を見て、オンの時間を自動で直します。まわりの部品の選び方を学びます。", "It watches the output and sets the time by itself. You learn to choose the parts around it."), core: "buck-ic", more: "boost-ic" },
    ] },
  { id: "ac", after: ["whole"], title: w("交流を扱う", "Working with AC"),
    aim: w("交流の大きさの表し方と、マイコンから切り離して入り切りしたり測ったりする方法を知ります。コンセントの電圧は命にかかわります。しくみを知るための例で、そのまま作るためのものではありません。", "How AC is measured, and how a microcontroller switches and reads it while kept apart from it. Mains voltage can kill: the examples show how it works and are not for building as they are."),
    parts: [
      { title: w("交流の大きさと、時期のずれ", "How large AC is, and what comes early or late"), why: w("まず実効値を知ります。次に、コンデンサーとコイルでは電流の時期がずれることを見ます。", "First the RMS value. Then see how the current comes early in a capacitor and late in a coil."), core: "ac-lamp ac-capacitor ac-coil", more: "ac-series power-factor" },
      { title: w("トランスで、下げて切り離す", "A transformer brings it down and keeps it apart"), why: w("巻数の比で電圧が決まり、2 つの側は電線でつながりません。", "The turns set the voltage, and no wire joins the two sides."), core: "transformer", more: "transformer-load" },
      { title: w("交流のものを入り切りする", "Switching things on AC"), why: w("リレーと SSR の違いを見てから、強さを変える方法へ進みます。", "See how a relay and an SSR differ, then go on to setting how strong something is."), core: "relay-ac ssr", more: "ssr-cycles zero-cross triac optotriac" },
      { title: w("交流を、マイコンで読む", "Reading AC with a microcontroller"), why: w("来ているかどうか、電流、電圧の順に見ます。どれも、切り離したまま読みます。", "First whether there is any, then its current and its voltage, always kept apart."), core: "mains-present current-transformer", more: "ac-voltage" },
    ] },
  { id: "battery", after: ["whole"], title: w("電池と、電源の切り替え、保護", "Batteries, switching and guarding supplies"),
    aim: w("電池で長く動かし、間違ったつなぎ方をしても壊れないようにします。", "Running long on a battery, and coming through a wrong connection unharmed."),
    parts: [
      { title: w("電池を長持ちさせる", "Making a battery last"), why: w("眠っている間の、わずかな電流が効いてきます。", "It is the little current drawn while asleep that counts."), core: "sleep-regulator coin-cell", more: "ldo-enable supercap" },
      { title: w("電源を入り切りする、切り替える", "Switching and choosing supplies"), why: w("入れた瞬間に流れ込む電流を抑えるのが、共通の課題です。", "What they share is the rush of current at the moment of turning on."), core: "load-switch power-or", more: "inrush soft-latch power-or-mos" },
      { title: w("リチウムイオン電池と、太陽電池", "Lithium-ion batteries and solar cells"), why: w("充電の決まりと、それを守る回路を見ます。リチウムイオン電池は、扱いを誤ると発火します。", "The rules of charging, and what enforces them. A lithium-ion battery that is misused can catch fire."), core: "li-ion li-ion-guard", more: "li-ion-leds solar solar-charge" },
      { title: w("間違いと故障から守る", "Guarding against mistakes and faults"), why: w("逆接、短絡、高すぎる電圧、低すぎる電圧の順に見ます。", "In turn: a reversed supply, a short circuit, too much voltage, and too little."), core: "reverse polyfuse", more: "over-voltage crowbar reset-ic" },
    ] },
  { id: "usb", after: ["battery"], title: w("USB のまわり", "Around USB"),
    aim: w("USB から電源をもらい、差し込み口と信号線を守ります。", "Getting a supply from USB, and guarding the socket and its lines."),
    parts: [
      { title: w("もらえる電流と電圧を知る", "What current and voltage there is"), why: w("CC の線に付けた抵抗が、約束の始まりです。", "It starts with a resistor on the CC line."), core: "usb-c", more: "usb-pd usb-switch" },
      { title: w("差し込み口を守る", "Guarding the socket"), why: w("差した瞬間の電圧、静電気、ノイズに、それぞれ違う部品で備えます。", "The voltage at the moment of plugging in, static electricity and noise each call for another part."), core: "usb-port usb-esd", more: "usb-plug usb-slow usb-choke" },
    ] },
  { id: "level", after: ["bus"], title: w("電圧の違う相手とつなぐ", "Joining different voltages"),
    aim: w("5 V、12 V、24 V の相手と、壊さずに信号をやり取りします。", "Trading signals with parts of 5, 12 or 24 V without harm."),
    parts: [
      { title: w("両方向に、電圧を変える", "Changing the voltage both ways"), why: w("I2C のように両方から引く線では、MOSFET 1 つの形がよく使われます。", "For lines pulled from both sides, as those of I2C, a single MOSFET often does it."), core: "level-both i2c-shift", more: "i2c-shift-ic" },
      { title: w("電気を切り離す、頭を切る", "Keeping them apart, or cutting the top off"), why: w("つながずに光で伝える方法と、高すぎる分だけを逃がす方法です。", "One sends the signal as light, with nothing joined. The other leads off only what is too much."), core: "optocoupler", more: "clip tvs optocoupler-npn" },
    ] },
  { id: "opamp", after: ["whole"], title: w("オペアンプ", "Op-amps"),
    aim: w("「2 つの入力は同じ電圧になる」という見方だけで、多くの回路を解けるようになります。", "With one idea, that its two inputs end up at the same voltage, you can work out most of these circuits."),
    parts: [
      { title: w("まねる、大きくする", "Following and amplifying"), why: w("抵抗 2 本の比で、倍率が決まります。", "The ratio of two resistors sets the gain."), core: "follower amplify amp-invert" },
      { title: w("足す、引く", "Adding and subtracting"), why: w("引き算ができると、2 本の線の差だけを取り出せます。", "Once it can subtract, it can take out the difference of two lines."), core: "amp-difference", more: "amp-sum amp-instrument" },
      { title: w("上下に振れる信号を扱う", "Signals that swing both ways"), why: w("電源が 1 つしかない時は、真ん中の電圧を GND の代わりにします。", "With a single supply, a voltage half way up takes the place of GND."), core: "virtual-ground microphone" },
      { title: w("比べて、High か Low にする", "Comparing, for a High or a Low"), why: w("境目でばたつかないように、境目を 2 つにします。", "Two thresholds instead of one keep it from fluttering."), core: "hysteresis", more: "window hysteresis-loop" },
      { title: w("ためる、変化を取る、覚える", "Summing up, telling change, holding"), why: w("コンデンサーやダイオードを組み合わせると、計算や記憶ができます。", "With capacitors and diodes they calculate and remember."), core: "integrator peak-hold", more: "differentiator rectifier-precise amp-log rectifier-full" },
      { title: w("中身と、限り", "Its inside and its limits"), why: w("速い信号で倍率が落ちるわけを、中の回路から考えます。", "Why the gain falls for fast signals, seen from what is inside."), core: "", more: "op-amp-model" },
    ] },
  { id: "convert", after: ["bus", "opamp"], title: w("電圧と数を行き来する", "Between voltages and numbers"),
    aim: w("AD 変換と DA 変換を、使う側と中身の両方から見ます。", "Converters, seen both from outside and from inside."),
    parts: [
      { title: w("AD 変換の IC を足す", "Adding a converter"), why: w("入力を増やしたい時と、細かく読みたい時では、選ぶ IC が違います。", "More inputs and finer steps call for different ICs."), core: "adc-spi adc-i2c" },
      { title: w("数から電圧を作る", "From numbers to voltages"), why: w("抵抗だけで作る形を先に見ると、IC の中身が想像できます。", "See it done with resistors alone, and you can picture what is in the IC."), core: "dac-r2r dac-i2c", more: "dac-spi digital-pot" },
      { title: w("AD 変換の中身", "Inside a converter"), why: w("一度に比べる、時間で測る、割合で表す、の 3 つの方法を比べます。", "Three ways: compare all at once, measure a time, or show it as a share."), core: "sample-hold adc-flash adc-sar", more: "adc-slope adc-sigma" },
    ] },
  { id: "current", after: ["opamp"], title: w("電流を測る、決める", "Measuring and setting currents"),
    aim: w("小さな抵抗の電圧から電流を知り、それを使って電流を一定にしたり、抑えたりします。", "A small resistor tells the current. With that, the current can be held or limited."),
    parts: [
      { title: w("電流を測る", "Measuring"), why: w("抵抗を GND の側に置く形から始めて、電源の側、両方向へ進みます。", "Begin with the resistor on the side of GND, then on that of the supply, then both directions."), core: "current-sense current-amp", more: "current-both current-ic current-hall h-bridge-sense" },
      { title: w("電流を決める", "Setting"), why: w("測った電圧を目標と比べ続ければ、電流が決まります。", "Keep comparing what is measured with what is wanted, and the current is set."), core: "current-set", more: "current-ground current-loop" },
      { title: w("流れすぎを抑える", "Limiting"), why: w("短絡した時に、壊れる前に止めます。", "It stops a short circuit before something breaks."), core: "current-limit", more: "foldback" },
    ] },
  { id: "transistor", after: ["opamp"], title: w("トランジスターで増幅する", "Amplifying with transistors"),
    aim: w("スイッチではなく、途中の状態で使います。教科書の回路が並ぶ系統です。", "Not as switches now but somewhere in between. This branch has the circuits of the textbooks."),
    parts: [
      { title: w("特性の図を読む", "Reading its curves"), why: w("部品が何をするかは、電圧と電流の図に全部出ています。", "What a part does is all in the graph of its current over its voltage."), core: "curve-tracer curves", more: "curves-mos" },
      { title: w("電圧はそのまま、電流を増やす", "The same voltage, more current"), why: w("スピーカーのような、重い相手を動かすための形です。", "This is for driving heavy loads such as a speaker."), core: "emitter-follower push-pull", more: "darlington push-pull-op push-pull-ab" },
      { title: w("電圧を大きくする", "A larger voltage"), why: w("バイアスを決めてから、揺れだけを通します。順番に計算できるようになるのが目標です。", "First the bias, then the ripple on it. The aim is to work it out step by step."), core: "bias amp-emitter", more: "phase-split amp-source jfet-amplify cascode amp-base" },
      { title: w("式で考える", "In formulas"), why: w("揺れだけを取り出すと、トランジスターを抵抗と電流源に置き換えられます。", "For the ripple alone, a transistor is a resistor and a current source."), core: "", more: "small-signal follower-model" },
      { title: w("IC の中で使われる形", "What ICs are made of"), why: w("同じ特性のトランジスターを 2 つ並べられるのが、IC の強みです。", "An IC can have two transistors that are just alike, and makes the most of it."), core: "mirror diff-pair" },
      { title: w("スピーカーを大きく鳴らす", "A louder speaker"), why: w("IC を使う形、部品で組む形、PWM のまま電力にする形を比べます。", "Compare an IC, one built of parts, and one that stays with PWM all the way."), core: "amp-386", more: "amp-audio amp-switching matching amp-bridge" },
    ] },
  { id: "wave", after: ["opamp"], title: w("フィルターと波", "Filters and waves"),
    aim: w("要る周波数だけを残します。周波数の図を読めるようになります。", "Keeping only the frequencies you want, and reading a graph over frequency."),
    parts: [
      { title: w("オペアンプのフィルター", "Filters with op-amps"), why: w("RC を 2 つ重ね、オペアンプで角を立てます。", "Two RCs, with an op-amp to make the corner sharper."), core: "filter-op", more: "filter-high filter-band filter-notch" },
      { title: w("コイルとコンデンサー", "Coils and capacitors"), why: w("エネルギーをやり取りして、ある周波数だけで強く応えます。", "They pass energy to and fro and answer strongly to one frequency."), core: "resonance", more: "filter-lc resonance-parallel" },
      { title: w("波の形を扱う", "The shape of a wave"), why: w("高さをずらす、大きさだけを取り出す、ずれを図で見る、の 3 つです。", "Three things: moving it up, taking out how large it is, and seeing a shift as a picture."), core: "clamp envelope", more: "lissajous" },
    ] },
  { id: "clock", after: ["whole"], title: w("発振とタイマー", "Oscillators and timers"),
    aim: w("プログラムを使わずに、決まった時間や、くり返す波を作ります。", "Making times and repeating waves without a program."),
    parts: [
      { title: w("ためて、放す、をくり返す", "Filling and emptying over and over"), why: w("コンデンサーの電圧が境目に着くたびに、向きが変わります。", "Each time the voltage of the capacitor gets to a threshold, it turns round."), core: "clock blink-two", more: "ring divider-clock" },
      { title: w("555 タイマー", "The 555 timer"), why: w("同じ IC で、くり返す、1 回だけ、割合を変える、の 3 つができます。", "One IC does all three: repeating, once only, and changing the share."), core: "timer-blink timer-once", more: "timer-pwm timer-reset siren" },
      { title: w("1 回だけのパルス", "A single pulse"), why: w("変わった瞬間や、途切れたことを知らせます。", "It tells the moment something changes, or that a signal has stopped."), core: "edge-pulse", more: "one-shot watchdog" },
      { title: w("三角波と PWM", "Triangles and PWM"), why: w("三角波と電圧を比べると、割合の変わる波になります。オペアンプを先に見ておきます。", "Compare a triangle with a voltage and you get PWM. See the op-amps first."), core: "wave-triangle pwm-make" },
      { title: w("なめらかな波を作る", "Smooth waves"), why: w("戻した信号が、同じ大きさ、同じ向きで帰ってくると、揺れが続きます。この系統でいちばん難しい所です。", "A swing goes on if what is fed back returns with the same size and at the same moment. This is the hardest part of the branch."), core: "", more: "wave-sine wave-shift colpitts hartley" },
    ] },
  { id: "logic", after: ["whole"], title: w("論理回路", "Logic"),
    aim: w("High と Low だけで、判断し、覚え、数える仕組みを、部品から組み立てます。", "Building, from parts, what decides, remembers and counts with nothing but High and Low."),
    parts: [
      { title: w("判断する", "Deciding"), why: w("AND と OR から始めます。足し算も、この組み合わせです。", "It begins with AND and OR. Even adding is made of them."), core: "diode-logic interlock", more: "adder" },
      { title: w("ゲートの中身", "What gates are made of"), why: w("MOSFET のスイッチとして見ると、電気をほとんど使わないわけが分かります。", "Seen as switches of MOSFETs, it is clear why they use next to no power."), core: "cmos-inverter", more: "cmos-nand switch-cmos trigger-two" },
      { title: w("覚える", "Remembering"), why: w("出力を入力に戻すと、前の状態が残ります。", "Lead the output back to the input, and what was before stays."), core: "latch flip-flop", more: "d-latch" },
      { title: w("数える、送る", "Counting and passing on"), why: w("クロックのたびに 1 つ進む回路を並べます。", "They stand in a row, each going one further with the clock."), core: "counter shift-chain", more: "up-down johnson chaser digit-counter" },
    ] },
];

/** Short ways for one who has something in mind to make. They lead through the branches, so a circuit may be in several. */
export const GOALS: { title: Words; why: Words; way: string }[] = [
  { title: w("LED とボタンで、小物を作る", "A gadget with LEDs and buttons"), why: w("光らせる、押したことを読む、LED を増やす、の順です。", "Light one, read a press, then have more LEDs."), way: "led button toggle led-matrix shift-out ws2812" },
  { title: w("部屋の温度や明るさを記録する", "Logging how warm or bright a room is"), why: w("電圧で読むセンサーから I2C のセンサーへ進み、電池で動かします。", "From a sensor read by its voltage to one on I2C, and then on a battery."), way: "divider thermistor phototransistor i2c-pullup i2c-bus humidity sleep-regulator" },
  { title: w("動くロボットを作る", "A robot that moves"), why: w("モーターが止まる時の電圧と、向きの変え方が山場です。", "The voltage when a motor stops, and turning it round, are what matters most."), way: "coil-current motor h-bridge motor-driver servo battery-sense bypass" },
  { title: w("電池で、長く動かす", "Running long on a battery"), why: w("使わない部品の電源を切り、最後はマイコンが自分の電源を切ります。", "Turn off what is not in use, and in the end the microcontroller turns itself off."), way: "regulator power-switch battery-sense sleep-regulator coin-cell li-ion soft-latch" },
  { title: w("音を出す、音を拾う", "Making and picking up sound"), why: w("動かない電圧を止めて揺れだけを通す所が、両方に共通です。", "Both need the steady voltage held back and only the ripple let through."), way: "highpass speaker follower amplify virtual-ground microphone amp-386" },
  { title: w("12 V や 24 V の機器につなぐ", "Working with 12 V or 24 V"), why: w("動かす側と、信号を受ける側の両方を見ます。", "Both sides of it: driving something, and taking its signal."), way: "two-switches relay level-down high-side optocoupler rs485 reverse" },
  { title: w("学校で習う回路を、動かして確かめる", "Trying out the circuits of your course"), why: w("式で習った結果を、値を変えながら波形で見ます。", "See in waves what you learnt as formulas, and change the values."), way: "thevenin superposition filter resonance amp-invert curves amp-emitter small-signal" },
  { title: w("IC の中身を知る", "What is inside an IC"), why: w("デジタルの IC と、アナログの IC の両方を、部品から組み立てます。", "Digital and analog ICs, both built up from their parts."), way: "output-pin cmos-inverter cmos-nand latch curves mirror diff-pair op-amp-model" },
];

export const namesIn = (some: string | undefined): string[] => (some ?? "").split(" ").filter(Boolean);
/** Every circuit in the order of the way, with where it stands. */
export const WAY: { name: string; stage: Stage; part: Part; core: boolean }[] = STAGES.flatMap((stage) => stage.parts.flatMap((part) => [...namesIn(part.core).map((name) => ({ name, stage, part, core: true })), ...namesIn(part.more).map((name) => ({ name, stage, part, core: false }))]));
/** What a branch leads on from, all the way back. */
export const behind = (stage: Stage): Stage[] => { const all = new Set<Stage>(), go = (s: Stage) => { for (const id of s.after) { const b = STAGES.find((x) => x.id === id)!; if (!all.has(b)) { all.add(b); go(b); } } }; go(stage); return STAGES.filter((s) => all.has(s)); };
let asked: Map<string, string[]> | undefined;
/** What each circuit asks a reader to know: the names of `learn/*.json`. */
export const needsOf = (name: string): string[] => (asked ??= new Map(WAY.map((x) => [x.name, parse(readFileSync(`examples/${x.name}.glyph`, "utf8"), "ja").learn.needs.flatMap((n) => ("key" in n ? [n.key] : []))]))).get(name) ?? [];
/** What is new in a stage to one who comes the shortest way: asked for by its main circuits and by none before. */
export const newIn = (stage: Stage): string[] => { const main = (s: Stage) => s.parts.flatMap((p) => namesIn(p.core)).flatMap(needsOf), known = new Set(behind(stage).flatMap(main)); return [...new Set(main(stage))].filter((k) => !known.has(k)); };
