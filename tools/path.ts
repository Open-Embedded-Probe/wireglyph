// In what order to learn from the examples: a ground that everyone walks in the same order, and from there branches to choose from.
import { readFileSync } from "node:fs";
import { parse } from "../src/parse.ts";
import { entries, type Words } from "./catalog.ts";

/** Some circuits that belong together, and what they tell in this order. `core`: the ones not to leave out; `more`: those for one who wants more of it. */
export type Part = { title: Words; why: Words; core: string; more?: string };
/** A part of the way. `after`: what comes before it; those of the ground come one after the other. */
export type Stage = { id: string; title: Words; aim: Words; ground?: true; after: string[]; parts: Part[] };

const w = (ja: string, en: string): Words => ({ ja, en });

export const STAGES: Stage[] = [
  { id: "start", ground: true, after: [], title: w("電圧、電流、抵抗", "Voltage, current, resistance"),
    aim: w("電圧を見て、流れる電流を自分で計算できるようになります。この先のすべての回路で使います。", "You learn to see the voltages and work out the current yourself. Every circuit after this needs it."),
    parts: [
      { title: w("線 1 本から始める", "Beginning with a single wire"), why: w("部品のない線に、LED を足し、次に時間を細かくして見ます。線に電荷がたまると電圧が上がり、抜けると下がります。直結は両方とも速く、抵抗を入れると両方とも遅く、プルアップは上がる時だけ遅くなります。この先のボタンや分圧でも使う、大事な見方です。", "A bare wire, then an LED on it, then the same wire with the time drawn out. Its voltage goes up as charge collects on it and down as that leaves. Straight from the pin both are fast, with a resistor both are slow, and with a pull-up only the way up is. You will need that as early as the buttons and dividers."), core: "wire-only wire-led wire-direct wire-resistor wire-pullup" },
      { title: w("LED で、電流の決め方を知る", "How an LED gets its current"), why: w("LED に残る電圧はほぼ決まっています。だから、残りの電圧と抵抗で電流が決まります。抵抗がないとどうなるかも見ます。", "The voltage across an LED hardly changes, so the rest of the voltage and a resistor set the current. You also see what happens without one."), core: "led led-bare led-low led-switch led-order led-three", more: "led-colors led-share led-pwm resistors resistor-power resistor-array" },
      { title: w("一方向にだけ流す部品", "A part for one way only"), why: w("LED もダイオードの仲間です。光らないダイオードで、向きと、残る電圧を見ます。", "An LED is a kind of diode. See the direction, and the voltage that stays, in one that gives no light."), core: "diode-one-way", more: "diodes" },
      { title: w("抵抗 2 本で、電圧を分ける", "Two resistors share a voltage"), why: w("分圧は、いちばんよく出てくる形です。センサーも、つまみも、電圧の変換も、この形で読みます。", "The divider turns up more than anything else: sensors, knobs and lower voltages are all read this way."), core: "pot divider", more: "pot-taper pot-rheostat batteries pot-range divider-tolerance" },
      { title: w("入り組んだ回路を、簡単にして解く", "Making a larger circuit simple"), why: w("電源と抵抗のまとまりを、簡単な形に置き換えます。初めは飛ばして、計算で困った時に戻ってもかまいません。", "Supplies and resistors are put into a simpler form. You may skip this at first and come back when a sum gets hard."), core: "", more: "thevenin superposition" },
    ] },
  { id: "pins", ground: true, after: ["start"], title: w("マイコンの端子", "The pins of a microcontroller"),
    aim: w("High と Low を、電圧と電流の話として説明できるようになります。", "You learn to explain High and Low as voltages and currents."),
    parts: [
      { title: w("端子で、ボタンを読む", "Reading a button on a pin"), why: w("入力の端子は電圧を見るだけで、電流をほとんど取りません。だから、押していない時の電圧は、抵抗で決めておきます。", "An input only looks at the voltage and takes next to no current. So a resistor has to settle the voltage while nobody presses."), core: "button button-high" },
      { title: w("引く時だけ Low になる線", "A line that is only ever pulled Low"), why: w("いくつもの部品が 1 本の線を分け合うための形です。I2C も割り込みも、この形で動きます。", "This is how several parts share one line. I2C and interrupts both work this way."), core: "i2c-pullup interrupt" },
    ] },
  { id: "delay", ground: true, after: ["pins"], title: w("コンデンサーとコイル", "Capacitors and coils"),
    aim: w("「すぐには変わらないもの」が 2 つあると知り、波形の曲がり方を読めるようになります。コンデンサーは電圧が、コイルは電流が、急に変わりません。", "Two things take their time: the voltage of a capacitor and the current of a coil. With that you can read how a wave bends."),
    parts: [
      { title: w("ためる速さで、時間が決まる", "How fast it fills sets the time"), why: w("抵抗とコンデンサーの積（時定数）が、変わる速さを決めます。", "A resistor times a capacitor, the time constant, tells how fast it changes."), core: "rc", more: "rc-two" },
      { title: w("揺れを、周波数で分ける", "Telling ripples apart by frequency"), why: w("同じ 2 つの部品でも、置く向きを変えると、速い揺れを止めたり、遅い揺れを止めたりします。", "The same two parts hold back fast ripples or slow ones, depending on which way round they stand."), core: "filter highpass" },
      { title: w("コイルの電流は、急に止まれない", "The current of a coil cannot stop at once"), why: w("モーターやリレーを切った時に高い電圧が出るのは、このためです。後で必ず使います。", "This is why a motor or a relay gives a high voltage when it is turned off. You will need it later."), core: "coil-current" },
    ] },
  { id: "switch", ground: true, after: ["delay"], title: w("トランジスターを、スイッチとして使う", "Transistors as switches"),
    aim: w("端子では足りない電流や、違う電圧のものを、小さな信号で入り切りできるようになります。", "You learn to switch what takes more current than a pin has, or another voltage."),
    parts: [
      { title: w("小さな電流で、大きな電流を入り切りする", "A small current switches a large one"), why: w("抵抗が中に入ったデジタルトランジスターで、端子に直接つなぐ形から始めます。次に、抵抗を外に付けるふつうのトランジスターで、ベースに少し流すとコレクターにその何十倍も流れることを見ます。リレーでは、コイルの電流の逃げ道も要ります。", "Begin with a digital transistor, which has its resistors inside and goes straight to a pin. Then an ordinary one with its resistor outside: a little into the base lets many times as much into the collector. A relay also needs a way for the current of its coil."), core: "digital-switch transistor-switch digital-inside led-transistor two-switches relay", more: "speaker ir relay-contacts buzzer" },
      { title: w("MOSFET：電圧で動くスイッチ", "The MOSFET: a switch moved by a voltage"), why: w("ゲートには、ほとんど電流が要りません。GND の側に置く形と、電源の側に置く形があります。マイコンの出力端子の中身も、この 2 つの組み合わせです。", "Its gate takes next to no current. It stands either on the side of GND or on that of the supply. An output pin of a microcontroller has one of each inside."), core: "mosfet-switch led-series motor-one power-switch output-pin motor", more: "lamp-inrush solenoid thyristor" },
      { title: w("電圧の違う信号を受ける", "Taking a signal of another voltage"), why: w("5 V の部品と 3.3 V のマイコンをつなぐ、最初の方法です。電線でつながずに、光で渡す部品もあります。", "The first ways to join a part of 5 V to a microcontroller of 3.3 V. There is also a part that passes the signal on as light, with no wire between."), core: "level-down", more: "zener optocoupler" },
    ] },
  { id: "whole", ground: true, after: ["switch"], title: w("1 つの回路にまとめる", "Putting a circuit together"),
    aim: w("ここまでの部品がそろった形を見ます。終わったら、好きな系統へ進んでください。", "What you have met so far comes together. After this, take any branch you like."),
    parts: [
      { title: w("マイコンが動くまで", "Until a microcontroller runs"), why: w("電源、リセット、クロックのまわりに付く部品が、それぞれ何のためかを言えるようにします。", "You learn to say what each part around the supply, the reset and the clock is for."), core: "regulator minimal", more: "strap-pin" },
      { title: w("部品のそばのコンデンサー", "The capacitor beside each part"), why: w("ほとんどの IC のそばに 0.1 µF が付いている理由です。コンデンサーとコイルの両方が分かると読めます。", "Why nearly every IC has 0.1 µF beside it. It takes both the capacitor and the coil to see it."), core: "bypass", more: "bead" },
      { title: w("センサーを 1 つつなぐ", "Joining a sensor"), why: w("電圧を出すだけの、いちばん簡単なセンサーです。", "The simplest kind, which just gives a voltage."), core: "temperature" },
      { title: w("判断する部品と、覚える部品", "A part that decides, a part that remembers"), why: w("High と Low を受けて、High か Low を出す IC です。この先の通信やタイマーの回路にも出てくるので、いちばん簡単な 1 つずつを見ておきます。", "ICs that take High and Low and give High or Low. They turn up in the buses and timers further on, so here is the simplest of each."), core: "gate-and flip-flop-one" },
    ] },

  { id: "fault", after: ["whole"], title: w("動かない時に調べる", "When it does not work"),
    aim: w("部品を片端から替えるのではなく、測った電圧から、悪い所を 1 つに絞れるようになります。", "You learn to narrow it down to one bad place from the voltages you measure, not by swapping one part after another."),
    parts: [
      { title: w("電圧を測って、悪い所を見つける", "Finding the bad place with a voltmeter"), why: w("正しい時の電圧を知っていれば、違う所が見つかります。LED 1 つの回路から始めます。", "Once you know what the voltages should be, you find where they are not. It begins with a single LED."), core: "fault-led fault-trace" },
      { title: w("つなぎ忘れと、つなぎすぎ", "Not joined, or joined too much"), why: w("マイコンの回路で多い失敗です。GND を忘れる、端子を浮かせる、出力どうしがつながる、の 3 つから見ます。", "The usual mistakes around a microcontroller: no common GND, a pin left floating, two outputs joined."), core: "fault-gnd floating-pin pin-fight", more: "back-power" },
      { title: w("測る道具を知る", "Knowing your instruments"), why: w("テスターも回路の一部になります。中身を知ると、測った値をどこまで信じてよいかが分かります。", "A meter becomes part of the circuit. Knowing what is inside tells you how far to trust what it shows."), core: "meter-volts meter-amps meter-ohms" },
    ] },
  { id: "input", after: ["whole"], title: w("ボタン、つまみ、キー", "Buttons, knobs and keys"),
    aim: w("少ない端子で、多くの操作を間違いなく読みます。", "Reading many controls with few pins, and without mistakes."),
    parts: [
      { title: w("回した向きを読む", "Telling which way a knob turns"), why: w("2 つの接点のずれから、向きが分かります。", "Two contacts, one a little behind the other, tell the direction."), core: "encoder" },
      { title: w("1 本の端子で、いくつも読む", "Several on one pin"), why: w("電圧の高さで見分けるか、順に切り替えて読みます。", "They are told apart by their voltage, or read in turn."), core: "keys-adc mux" },
      { title: w("キーマトリクス", "Key matrices"), why: w("行と列に並べると端子が減ります。3 つ押した時の困りごとと、ダイオードでの直し方まで見ます。", "Rows and columns save pins. See what goes wrong with three keys down, and how diodes mend it."), core: "key-matrix key-ghost key-diode" },
      { title: w("押しボタン以外の読み方", "Other than buttons"), why: w("コンデンサーがたまる時間を測ると、触れたことも、抵抗の値も読めます。", "The time a capacitor takes to fill tells of a touch, or of the value of a resistor."), core: "touch", more: "touch-panel" },
    ] },
  { id: "bus", after: ["whole"], title: w("部品どうしの通信", "Talking to other parts"),
    aim: w("線の High と Low を、送られた数として読めるようになります。センサーや表示の IC を使う前に通ると楽です。", "You learn to read High and Low on a line as the numbers sent. It helps before you use sensors and displays with an IC."),
    parts: [
      { title: w("UART：線 1 本ずつで送り合う", "UART: one line each way"), why: w("クロックがなく、時間の長さだけを約束します。いちばん単純なので、最初に読みます。", "It has no clock, only an agreed length of time. It is the simplest, so it comes first."), core: "uart", more: "rs232 midi auto-reset lin" },
      { title: w("I2C：2 本の線に、いくつもつなぐ", "I2C: many parts on two lines"), why: w("番地で相手を選びます。センサーの多くが、これを使います。", "An address chooses the part. Most sensors use it."), core: "i2c-bus i2c-two", more: "eeprom rtc i2c-switch" },
      { title: w("SPI：速く送る", "SPI: faster"), why: w("線が増える代わりに速く、相手は 1 本の線で選びます。", "It takes more lines but is fast, and one line chooses the part."), core: "spi spi-two", more: "spi-modes flash" },
      { title: w("1 本の線で済ませる", "All over one line"), why: w("High と Low の長さで、0 と 1 を表します。", "How long the line is High or Low tells 0 from 1."), core: "one-wire" },
      { title: w("少ない線で、端子を増やす", "More pins over a few lines"), why: w("シフトレジスターは、入力を一度に取り込み、1 本の線で順に渡します。I2C の IC なら、2 本の線で入力も出力も増やせます。", "A shift register takes in all its inputs at once and passes them on over one line. An IC on I2C adds inputs and outputs over two."), core: "shift-in io-expander", more: "io-expander-in io-expander-quasi io-expander-int key-expander" },
    ] },
  { id: "show", after: ["bus"], title: w("LED と画面", "LEDs and displays"),
    aim: w("数十個の LED や、文字の出る画面を、少ない線で動かします。", "Driving dozens of LEDs, or a display with letters, over a few lines."),
    parts: [
      { title: w("順に光らせて、全部光って見せる", "Lit in turn, seen all at once"), why: w("目には残像があるので、1 行ずつ素早く光らせれば足ります。", "The eye holds on to what it saw, so it is enough to light one row after the other quickly."), core: "led-matrix led-digits", more: "led-charlie led-digits-anode" },
      { title: w("明るさをそろえる", "The same brightness for all"), why: w("電源が変わっても、電流が変わらないようにします。", "The current stays the same though the supply changes."), core: "led-constant", more: "jfet-constant" },
      { title: w("IC に送って、任せる", "Leaving it to an IC"), why: w("3 本の線で何個でもつなげるシフトレジスターが基本です。その先は、順に光らせる仕事まで IC がします。", "The basis is the shift register, with three lines for as many as you like. After that, the IC even lights them in turn."), core: "shift-out", more: "segment-decoder led-matrix-shift max7219 matrix-i2c" },
      { title: w("色の変わる LED と、文字の画面", "LEDs of any colour, and letters"), why: w("データの送り方が決まっている部品です。線の動きが、何を意味するかを追います。", "These parts have their own way of taking data. Follow what the lines do and what it means."), core: "ws2812", more: "lcd lcd-i2c oled" },
    ] },
  { id: "signal", after: ["bus"], title: w("信号の乱れとノイズ", "Signals that go wrong, and noise"),
    aim: w("図のとおりにつないだのに正しく動かない時、配線を疑えるようになります。後の項目ほど難しいので、困った時に戻って読んでもかまいません。", "You learn to suspect the wiring when a circuit is joined as drawn and still does not work. It gets harder as it goes on, so you may come back when you need it."),
    parts: [
      { title: w("読んだ電圧がずれる", "The voltage read is off"), why: w("読む相手の抵抗が大きい時、GND の線に大きな電流が流れる時、読む間隔が長すぎる時に起こります。", "It happens when the source has a large resistance, when a large current flows in the GND wire, or when it is read too seldom."), core: "adc-source ground-shift aliasing", more: "probe" },
      { title: w("隣の線から入ってくる", "Coming in from the wire beside it"), why: w("つながっていない線どうしも、小さなコンデンサーでつながっています。", "Wires that are not joined are still coupled by a small capacitor."), core: "crosstalk" },
      { title: w("コンデンサーを、どこに置くか", "Where to put the capacitors"), why: w("小さいものは IC のすぐそばに、大きいものは少し離れてもかまいません。受け持つ時間が違います。", "The small one goes right beside the IC, and the large one may be a little farther off. Each looks after a different stretch of time."), core: "bypass-distance bypass-bulk", more: "cap-shrink" },
      { title: w("揺れとはね返り", "Ringing and reflections"), why: w("速い信号が長い線を通ると、端ではね返って揺れます。抵抗を、種類に合った側に置いて止めます。", "A fast signal on a long wire bounces at the end and rings. A resistor stops it, on the side that suits its kind."), core: "cable damping damper-side", more: "reflection termination-kinds" },
      { title: w("遠くへ、速く送る", "Far and fast"), why: w("線が長くなると、ノイズと反射が問題になります。2 本の差で送り、端に抵抗を置きます。", "On long lines noise and reflections matter. The signal is sent as the difference of two lines, with resistors at the ends."), core: "rs485", more: "can" },
    ] },
  { id: "sense", after: ["bus"], title: w("センサーで測る", "Measuring with sensors"),
    aim: w("温度、明るさ、重さ、傾きなどを、数にして読みます。", "Turning warmth, light, weight or tilt into a number."),
    parts: [
      { title: w("抵抗や電流が変わるセンサー", "Sensors that change a resistance or a current"), why: w("分圧にして、電圧で読みます。通信を知らなくても始められます。", "Made into a divider, they are read as a voltage. This needs no bus yet."), core: "thermistor light-cds phototransistor", more: "night-light line-sensor soil photodiode-one fsr piezo rc-timing analog-mux battery-sense led-light gas" },
      { title: w("I2C のセンサー", "Sensors on I2C"), why: w("測った数が、そのまま届きます。測り終わるのを待つものや、起こす必要があるものもあります。", "The number itself arrives. Some have to be waited for, others to be woken first."), core: "temperature-i2c humidity", more: "sensor-pins light-sensor tilt gyro thermostat air" },
      { title: w("High と Low で伝えるセンサー", "Sensors that tell by High and Low"), why: w("High になったことだけを伝えるものと、パルスの長さで距離や数を表すものがあります。", "Some only go High when something happens. With others, how long a pulse lasts tells a distance or a number."), core: "reed pir distance", more: "hall-switch ir-receive humidity-one one-wire-sensor" },
    ] },
  { id: "drive", after: ["whole"], title: w("モーターと大きな電流", "Motors and large currents"),
    aim: w("動くもの、熱くなるもの、電圧の高いものを、マイコンから安全に扱います。", "Handling what moves, gets hot or has a high voltage, safely from a microcontroller."),
    parts: [
      { title: w("リレーの動かし方を選ぶ", "Ways to drive a relay"), why: w("専用の IC、MOSFET、押した後も動き続ける形を比べます。", "Compare an IC made for it, a MOSFET, and one that goes on after the button is let go."), core: "relay-mos", more: "relay-ic ssr-dc relay-hold relay-fast" },
      { title: w("負荷のどちら側で切るか", "On which side of a load to switch"), why: w("GND の側（ローサイド）と電源の側（ハイサイド）の違いを見比べてから、12 V を電源の側で切ります。マイコンの電圧では直接切れないので、間に小さなトランジスターか MOSFET をもう 1 つ入れます。", "First compare the side of GND (low side) with that of the supply (high side), then switch 12 V on the side of the supply. The voltage of the microcontroller cannot do that directly, so one more small transistor or MOSFET goes in between."), core: "side-switch digital-high high-side", more: "high-side-array shift-sink" },
      { title: w("モーターの向きと速さ", "Which way and how fast a motor turns"), why: w("4 つのスイッチの組み合わせ（H ブリッジ）を理解してから、専用の IC に進みます。", "First understand the four switches of an H-bridge, then go on to ICs made for it."), core: "select h-bridge motor-driver", more: "motor-brake dynamo motor-start motor-bipolar bldc h-bridge-12v" },
      { title: w("流れた電流を見る", "Seeing how much flows"), why: w("GND の側に抵抗を 1 本入れると、モーターが重くなったことや、流れすぎが分かります。次のステッピングモーターの IC も、同じような抵抗で電流を決めます。", "A single resistor on the side of GND tells when a motor has a heavy load or too much flows. The IC for a stepper, next, sets its current by such a resistor too."), core: "current-sense" },
      { title: w("決めた向きや角度で止める", "Stopping at an angle"), why: w("サーボはパルスの幅で、ステッピングモーターは巻線に流す順番で動きます。", "A servo goes by the width of a pulse, a stepper by the order in which its coils get a current."), core: "servo stepper-unipolar stepper", more: "servo-i2c stepper-half stepper-direct" },
      { title: w("ゲートを、速く確実に動かす", "Moving a gate fast and surely"), why: w("大きな MOSFET のゲートは、大きなコンデンサーです。速く充電できないと熱くなります。", "The gate of a large MOSFET is a large capacitor. Charged too slowly, the MOSFET gets hot."), core: "gate-driver", more: "gate-diode dead-time igbt bootstrap" },
    ] },
  { id: "ac", after: ["whole"], title: w("交流を扱う", "Working with AC"),
    aim: w("交流の大きさの表し方、直流に変える方法、マイコンから切り離して入り切りしたり測ったりする方法を知ります。コンセントの電圧は命にかかわります。しくみを知るための例で、そのまま作るためのものではありません。", "How AC is measured and turned into DC, and how a microcontroller switches and reads it while kept apart from it. Mains voltage can kill: the examples show how it works and are not for building as they are."),
    parts: [
      { title: w("交流の大きさと、時期のずれ", "How large AC is, and what comes early or late"), why: w("向きが入れ替わることと、実効値を知ります。次に、コンデンサーとコイルでは電流の時期がずれることを見ます。", "First that it changes its direction, and the RMS value. Then see how the current comes early in a capacitor and late in a coil."), core: "ac-slow ac-lamp ac-capacitor ac-coil", more: "ac-series power-factor three-phase" },
      { title: w("トランスで、下げて切り離す", "A transformer brings it down and keeps it apart"), why: w("巻数の比で電圧が決まり、2 つの側は電線でつながりません。", "The turns set the voltage, and no wire joins the two sides."), core: "transformer", more: "transformer-load" },
      { title: w("交流から直流を作る", "From AC to DC"), why: w("ダイオードで向きをそろえ、コンデンサーで谷を埋め、レギュレーターで平らにします。1 つずつ足して見ます。", "Diodes make it all go one way, a capacitor fills the valleys, and a regulator makes it flat. See them added one by one."), core: "rectifier-bare rectifier rectifier-bridge ac-supply", more: "rectifier-center supply-dual doubler multiplier" },
      { title: w("交流のものを入り切りする", "Switching things on AC"), why: w("リレーと SSR の違いを見てから、強さを変える方法へ進みます。", "See how a relay and an SSR differ, then go on to setting how strong something is."), core: "relay-ac ssr", more: "ssr-cycles zero-cross triac optotriac" },
      { title: w("交流を、マイコンで読む", "Reading AC with a microcontroller"), why: w("来ているかどうか、電流、電圧の順に見ます。どれも、切り離したまま読みます。", "First whether there is any, then its current and its voltage, always kept apart."), core: "mains-present current-transformer", more: "ac-voltage" },
    ] },
  { id: "mains", after: ["ac"], title: w("コンセントの電気", "Mains electricity"),
    aim: w("家の配線と、コンセントにつなぐ製品の中で起きていることを知ります。危険を見分けるための知識でもあります。どれも命にかかわる電圧なので、読むための例です。自分で組まないでください。", "What happens in the wiring of a home and inside the things you plug in. It also helps you to tell what is dangerous. All of it is at a voltage that can kill: these examples are for reading, not for building."),
    parts: [
      { title: w("家の配線", "The wiring of a home"), why: w("並列につなぐ理由、2 か所のスイッチ、電線の熱の順に見ます。", "Why it is in parallel, a light with two switches, and heat in the wires."), core: "lamps-ac power-strip", more: "stairs" },
      { title: w("感電と火事から守る", "Against shocks and fires"), why: w("アースと漏電遮断器は、2 つそろって人を守ります。", "An earth wire and a breaker for leaks protect people together."), core: "earth rcd", more: "three-wire" },
      { title: w("つなぐ製品の中", "Inside what you plug in"), why: w("ダイオード 1 本の回路から始めて、雷への備え、AC アダプター、調光器、扇風機のモーターへ進みます。", "From a circuit with a single diode on to what guards against lightning, an adapter, a dimmer and the motor of a fan."), core: "half-power pilot-ac varistor adapter-in", more: "dimmer dropper motor-ac" },
    ] },
  { id: "supply", after: ["whole"], title: w("電源を作る", "Making a supply"),
    aim: w("要る電圧を、少ない損で作る方法を比べます。", "Comparing ways to make the voltage you need and lose little."),
    parts: [
      { title: w("余りを熱にして下げる", "Going down by making heat"), why: w("簡単で静かですが、差の分だけ熱になります。最後に、その熱で部品が何度になるかを計算します。", "Simple and quiet, but the difference turns into heat. At the end, work out how hot that makes a part."), core: "supply-zener lm317 supply-transistor heat", more: "reference peltier" },
      { title: w("コンデンサーで運ぶ", "Carried by capacitors"), why: w("ためて持ち上げるだけで、高い電圧やマイナスの電圧ができます。電流はわずかです。", "Filled and then lifted, they give a higher or a negative voltage, for small currents."), core: "charge-pump", more: "inverter" },
      { title: w("コイルで運ぶ", "Carried by a coil"), why: w("損が少なく、大きな電流も出せます。下げる形、上げる形の順に見ると、残りは組み合わせとして読めます。", "Little is lost, even with large currents. See how it goes down, then how it goes up; the others are combinations of the two."), core: "buck boost", more: "buck-boost sepic flyback pfc" },
      { title: w("専用の IC を使う", "With an IC made for it"), why: w("出力を見て、オンの時間を自動で直します。まわりの部品の選び方を学びます。", "It watches the output and sets the time by itself. You learn to choose the parts around it."), core: "buck-ic", more: "boost-ic" },
      { title: w("電源の良し悪しを測る", "How good a supply is"), why: w("電流を変えた時に、電圧がどれだけ下がるかで分かります。", "It shows in how far the voltage drops when more current is drawn."), core: "source-ohms" },
    ] },
  { id: "battery", after: ["whole"], title: w("電池と、電源の切り替え、保護", "Batteries, switching and guarding supplies"),
    aim: w("電池で長く動かし、間違ったつなぎ方をしても壊れないようにします。", "Running long on a battery, and coming through a wrong connection unharmed."),
    parts: [
      { title: w("電池を長持ちさせる", "Making a battery last"), why: w("眠っている間の、わずかな電流が効いてきます。", "It is the little current drawn while asleep that counts."), core: "sleep-regulator coin-cell", more: "supercap ldo-enable" },
      { title: w("電源を入り切りする、切り替える", "Switching and choosing supplies"), why: w("逆に流れないようにすることと、入れた瞬間に流れ込む電流を抑えることが、共通の課題です。", "Two things matter in all of them: that nothing flows back, and the rush of current at the moment of turning on."), core: "ideal-diode load-switch power-or", more: "power-or-mos ideal-enable sd-insert power-sequence inrush soft-latch" },
      { title: w("リチウムイオン電池と、太陽電池", "Lithium-ion batteries and solar cells"), why: w("充電の決まりと、それを守る回路を見ます。リチウムイオン電池は、扱いを誤ると発火します。", "The rules of charging, and what enforces them. A lithium-ion battery that is misused can catch fire."), core: "li-ion li-ion-guard", more: "solar solar-charge balance li-ion-leds" },
      { title: w("間違いと故障から守る", "Guarding against mistakes and faults"), why: w("短絡、逆接、低すぎる電圧、高すぎる電圧の順に見ます。", "In turn: a short circuit, a reversed supply, too little voltage, and too much."), core: "fuse polyfuse reverse", more: "reset-ic over-voltage crowbar" },
    ] },
  { id: "usb", after: ["battery"], title: w("USB のまわり", "Around USB"),
    aim: w("USB から電源をもらい、差し込み口と信号線を守ります。", "Getting a supply from USB, and guarding the socket and its lines."),
    parts: [
      { title: w("もらえる電流と電圧を知る", "What current and voltage there is"), why: w("CC の線に付けた抵抗が、約束の始まりです。", "It starts with a resistor on the CC line."), core: "usb-c", more: "usb-pd usb-switch" },
      { title: w("差し込み口を守る", "Guarding the socket"), why: w("差した瞬間の電圧、静電気、ノイズに、それぞれ違う部品で備えます。", "The voltage at the moment of plugging in, static electricity and noise each call for another part."), core: "usb-port usb-esd", more: "usb-slow usb-plug usb-choke" },
    ] },
  { id: "level", after: ["bus"], title: w("電圧の違う相手とつなぐ", "Joining different voltages"),
    aim: w("5 V、12 V、24 V の相手と、壊さずに信号をやり取りします。", "Trading signals with parts of 5, 12 or 24 V without harm."),
    parts: [
      { title: w("両方向に、電圧を変える", "Changing the voltage both ways"), why: w("I2C のように両方から引く線では、MOSFET 1 つの形がよく使われます。", "For lines pulled from both sides, as those of I2C, a single MOSFET often does it."), core: "level-both i2c-shift", more: "i2c-shift-ic" },
      { title: w("頭を切る、電気を切り離す", "Cutting the top off, or keeping them apart"), why: w("高すぎる分だけを逃がす方法と、つながずに光で伝える方法です。", "One leads off only what is too much. The other sends the signal as light, with nothing joined."), core: "clip", more: "tvs optocoupler-npn" },
    ] },
  { id: "logic", after: ["whole"], title: w("論理回路", "Logic"),
    aim: w("High と Low だけで、判断し、覚え、数える仕組みを、部品から組み立てます。", "Building, from parts, what decides, remembers and counts with nothing but High and Low."),
    parts: [
      { title: w("判断する", "Deciding"), why: w("AND と OR を、部品で作り、組み合わせて使います。足し算も、この組み合わせです。", "AND and OR made from parts, and put to use together. Even adding is made of them."), core: "diode-logic interlock", more: "adder key-decoder" },
      { title: w("ゲートの中身", "What gates are made of"), why: w("MOSFET のスイッチとして見ると、電気をほとんど使わないわけが分かります。", "Seen as switches of MOSFETs, it is clear why they use next to no power."), core: "cmos-inverter", more: "cmos-nand switch-cmos trigger-two" },
      { title: w("覚える", "Remembering"), why: w("部品として使ったフリップフロップの、中身を見ます。出力を入力に戻すと、前の状態が残ります。", "What is inside the flip-flop you have used as a part. Lead the output back to the input, and what was before stays."), core: "latch toggle flip-flop", more: "d-latch debounce-latch" },
      { title: w("数える、送る", "Counting and passing on"), why: w("クロックのたびに 1 つ進む回路を並べます。", "They stand in a row, each going one further with the clock."), core: "counter shift-chain", more: "johnson up-down digit-counter" },
    ] },
  { id: "clock", after: ["logic"], title: w("発振とタイマー", "Oscillators and timers"),
    aim: w("プログラムを使わずに、決まった時間や、くり返す信号を作ります。", "Making times and repeating waves without a program."),
    parts: [
      { title: w("ためて、放す、をくり返す", "Filling and emptying over and over"), why: w("コンデンサーの電圧が境目に着くたびに、向きが変わります。", "Each time the voltage of the capacitor gets to a threshold, it turns round."), core: "clock blink-two", more: "ring divider-clock" },
      { title: w("555 タイマー", "The 555 timer"), why: w("同じ IC で、くり返す、1 回だけ、割合を変える、の 3 つができます。", "One IC does all three: repeating, once only, and changing the share."), core: "timer-blink timer-once", more: "timer-reset chaser timer-pwm siren" },
      { title: w("1 回だけのパルス", "A single pulse"), why: w("変わった瞬間や、途切れたことを知らせます。", "It tells the moment something changes, or that a signal has stopped."), core: "edge-pulse", more: "watchdog one-shot" },
    ] },
  { id: "opamp", after: ["whole"], title: w("オペアンプ", "Op-amps"),
    aim: w("「2 つの入力は同じ電圧になる」という見方だけで、多くの回路を解けるようになります。", "With one idea, that its two inputs end up at the same voltage, you can work out most of these circuits."),
    parts: [
      { title: w("まねる、大きくする", "Following and amplifying"), why: w("抵抗 2 本の比で、倍率が決まります。", "The ratio of two resistors sets the gain."), core: "follower amplify amp-invert", more: "offset slew op-limit cap-load" },
      { title: w("足す、引く", "Adding and subtracting"), why: w("引き算ができると、2 本の線の差だけを取り出せます。", "Once it can subtract, it can take out the difference of two lines."), core: "amp-difference", more: "amp-sum amp-instrument" },
      { title: w("上下に振れる信号を扱う", "Signals that swing both ways"), why: w("電源が 1 つしかない時は、真ん中の電圧を GND の代わりにします。", "With a single supply, a voltage half way up takes the place of GND."), core: "virtual-ground", more: "attenuator" },
      { title: w("比べて、High か Low にする", "Comparing, for a High or a Low"), why: w("境目でばたつかないように、境目を 2 つにします。", "Two thresholds instead of one keep it from fluttering."), core: "hysteresis", more: "window logic-analyzer hysteresis-loop ideal-inside" },
      { title: w("ためる、変化を取る、覚える", "Summing up, telling change, holding"), why: w("コンデンサーやダイオードを組み合わせると、計算や記憶ができます。", "With capacitors and diodes they calculate and remember."), core: "integrator peak-hold", more: "differentiator pi-control rectifier-precise amp-log rectifier-full" },
    ] },
  { id: "convert", after: ["bus", "opamp"], title: w("電圧と数を行き来する", "Between voltages and numbers"),
    aim: w("AD 変換と DA 変換を、使う側と中身の両方から見ます。", "Converters, seen both from outside and from inside."),
    parts: [
      { title: w("ごく小さな電圧を読む", "Reading tiny voltages"), why: w("大きくする方法と、差だけを取り出す方法が要ります。オペアンプをここで使います。", "They have to be made larger, and only their difference counts. This is where the op-amps come in."), core: "wheatstone", more: "photodiode four-wire load-cell thermocouple pulse" },
      { title: w("AD 変換の IC を足す", "Adding a converter"), why: w("入力を増やしたい時と、細かく読みたい時では、選ぶ IC が違います。", "More inputs and finer steps call for different ICs."), core: "adc-spi adc-i2c", more: "joystick" },
      { title: w("数から電圧を作る", "From numbers to voltages"), why: w("抵抗だけで作る形を先に見ると、IC の中身が想像できます。", "See it done with resistors alone, and you can picture what is in the IC."), core: "dac-r2r dac-i2c", more: "dac-spi digital-pot i2s" },
      { title: w("AD 変換の中身", "Inside a converter"), why: w("一度に比べる、時間で測る、割合で表す、の 3 つの方法を比べます。", "Three ways: compare all at once, measure a time, or show it as a share."), core: "sample-hold adc-flash adc-sar", more: "adc-slope adc-sigma" },
    ] },
  { id: "current", after: ["opamp"], title: w("電流を測る、決める", "Measuring and setting currents"),
    aim: w("小さな抵抗の電圧から電流を知り、それを使って電流を一定にしたり、抑えたりします。", "A small resistor tells the current. With that, the current can be held or limited."),
    parts: [
      { title: w("電流を測る", "Measuring"), why: w("小さな抵抗に出る電圧を、増幅して読みます。電源の側（ハイサイド）で測る形を知ってから、GND の側（ローサイド）と見比べ、両方向へ進みます。", "The voltage of a small resistor is amplified and read. See it on the side of the supply (high side) first, compare that with the side of GND (low side), then go on to both directions."), core: "current-amp side-shunt", more: "current-hall current-both current-ic h-bridge-sense" },
      { title: w("電流を決める", "Setting"), why: w("測った電圧を目標と比べ続ければ、電流が決まります。", "Keep comparing what is measured with what is wanted, and the current is set."), core: "current-set", more: "current-loop current-ground led-buck" },
      { title: w("流れすぎを抑える", "Limiting"), why: w("短絡した時に、壊れる前に止めます。", "It stops a short circuit before something breaks."), core: "current-limit", more: "foldback" },
    ] },
  { id: "transistor", after: ["opamp"], title: w("トランジスターで増幅する", "Amplifying with transistors"),
    aim: w("スイッチではなく、途中の状態で使います。教科書の回路が並ぶ系統です。", "Not as switches now but somewhere in between. This branch has the circuits of the textbooks."),
    parts: [
      { title: w("特性の図を読む", "Reading its curves"), why: w("部品が何をするかは、電圧と電流の図に全部出ています。", "What a part does is all in the graph of its current over its voltage."), core: "curve-tracer curves", more: "curves-mos" },
      { title: w("電圧はそのまま、電流を増やす", "The same voltage, more current"), why: w("スピーカーのような、重い相手を動かすための形です。", "This is for driving heavy loads such as a speaker."), core: "emitter-follower push-pull", more: "darlington push-pull-op push-pull-ab" },
      { title: w("電圧を大きくする", "A larger voltage"), why: w("バイアスを決めてから、揺れだけを通します。順番に計算できるようになるのが目標です。", "First the bias, then the ripple on it. The aim is to work it out step by step."), core: "bias amp-emitter", more: "phase-split jfet-amplify amp-source amp-base cascode" },
      { title: w("式で考える", "In formulas"), why: w("揺れだけを取り出すと、トランジスターを抵抗と電流源に置き換えられます。同じ考え方で、オペアンプの倍率が速い信号で落ちるわけも分かります。", "For the ripple alone, a transistor is a resistor and a current source. The same way shows why an op-amp gains less for fast signals."), core: "", more: "small-signal follower-model op-amp-model phase-margin" },
      { title: w("IC の中で使われる形", "What ICs are made of"), why: w("同じ特性のトランジスターを 2 つ並べられるのが、IC の強みです。", "An IC can have two transistors that are just alike, and makes the most of it."), core: "mirror diff-pair" },
      { title: w("増幅を、発振に使う", "From amplifying to oscillating"), why: w("増幅した信号を、コイルなどを通して入り口へ戻すと、揺れが続きます。", "Lead the amplified signal back through a coil, and it swings by itself."), core: "", more: "joule-thief colpitts hartley" },
    ] },
  { id: "audio", after: ["transistor"], title: w("オーディオ", "Audio"),
    aim: w("小さな音の信号を、弱めず、雑音を足さずに受け取り、スピーカーまで届けられるようになります。", "You learn to take in a small audio signal without weakening it or adding noise, and to bring it to a speaker."),
    parts: [
      { title: w("音の信号をつなぐ", "Joining audio signals"), why: w("音では電圧を渡します。受ける側の抵抗を大きくするのが基本です。", "Audio passes on a voltage, so the input should have a large resistance."), core: "line-in headphone", more: "guitar" },
      { title: w("音を拾う", "Picking up sound"), why: w("マイクに電源を送り、小さな信号を、読める大きさにします。", "A microphone gets its supply, and its small signal is made large enough to read."), core: "mic-electret microphone" },
      { title: w("雑音を減らす", "Less noise"), why: w("「ブーン」と「ボツッ」には、別々の理由があります。", "A hum and a thump have different causes."), core: "ground-loop pop-noise" },
      { title: w("大きさと音色を変える", "Louder, softer, brighter"), why: w("つまみで音の大きさや高さの釣り合いを変え、音を高さで分けます。", "Knobs change how loud it is and the balance of low and high, and a filter splits it up."), core: "tone", more: "crossover" },
      { title: w("スピーカーを大きく鳴らす", "A louder speaker"), why: w("IC を使う形、部品で組む形、PWM のまま電力にする形を比べます。", "Compare an IC, one built from parts, and one that works with PWM."), core: "amp-386", more: "amp-bridge amp-audio amp-switching" },
    ] },
  { id: "wave", after: ["opamp"], title: w("フィルターと波", "Filters and waves"),
    aim: w("要る周波数だけを残します。周波数の図を読めるようになります。", "Keeping only the frequencies you want, and reading a graph over frequency."),
    parts: [
      { title: w("オペアンプのフィルター", "Filters with op-amps"), why: w("RC を 2 つ重ね、オペアンプで角を立てます。", "Two RCs, with an op-amp to make the corner sharper."), core: "filter-op", more: "filter-high filter-band filter-notch" },
      { title: w("コイルとコンデンサー", "Coils and capacitors"), why: w("エネルギーをやり取りして、ある周波数だけで強く応えます。", "They pass energy to and fro and answer strongly to one frequency."), core: "resonance", more: "filter-lc resonance-parallel wireless-power" },
      { title: w("インピーダンスを合わせる、測る", "Matching and measuring impedances"), why: w("電圧を渡すなら合わせず、電力を渡すなら合わせます。抵抗、トランス、コイルとコンデンサーの順に見て、最後に電源のインピーダンスを周波数ごとに調べます。", "To pass on a voltage, do not match; to pass on power, do. First with resistors, then a transformer, then a coil and a capacitor. Last comes the impedance of a supply over the frequency."), core: "load-match", more: "matching l-match supply-impedance" },
      { title: w("波の形を扱う", "The shape of a wave"), why: w("高さをずらす、大きさだけを取り出す、ずれを図で見る、の 3 つです。", "Three things: moving it up, taking out how large it is, and seeing a shift as a picture."), core: "clamp envelope", more: "lissajous" },
      { title: w("三角波と PWM", "Triangles and PWM"), why: w("三角波と電圧を比べると、割合の変わる波になります。", "Compare a triangle with a voltage and you get PWM."), core: "pwm-make wave-triangle" },
      { title: w("なめらかな波を作る", "Smooth waves"), why: w("戻した信号が、同じ大きさ、同じ向きで帰ってくると、揺れが続きます。この系統でいちばん難しい所です。", "A swing goes on if what is fed back returns with the same size and at the same moment. This is the hardest part of the branch."), core: "", more: "wave-shift wave-sine" },
    ] },
];

/** Short ways for one who has something in mind to make. They lead through the branches, so a circuit may be in several. */
export const GOALS: { title: Words; why: Words; way: string }[] = [
  { title: w("LED とボタンで、小物を作る", "A gadget with LEDs and buttons"), why: w("光らせる、押したことを読む、LED を増やす、の順です。", "Light one, read a press, then have more LEDs."), way: "led led-switch button flip-flop-one toggle led-matrix shift-out ws2812" },
  { title: w("部屋の温度や明るさを記録する", "Logging how warm or bright a room is"), why: w("電圧で読むセンサーから I2C のセンサーへ進み、電池で動かします。", "From a sensor read by its voltage to one on I2C, and then on a battery."), way: "divider thermistor phototransistor i2c-pullup i2c-bus humidity sleep-regulator" },
  { title: w("動くロボットを作る", "A robot that moves"), why: w("モーターが止まる時の電圧と、向きの変え方が山場です。", "The voltage when a motor stops, and turning it round, are what matters most."), way: "motor-one coil-current mosfet-switch motor servo select h-bridge motor-driver battery-sense bypass" },
  { title: w("電池で、長く動かす", "Running long on a battery"), why: w("使わない部品の電源を切り、最後はマイコンが自分の電源を切ります。", "Turn off what is not in use, and in the end the microcontroller turns itself off."), way: "regulator transistor-switch mosfet-switch power-switch sleep-regulator battery-sense coin-cell li-ion soft-latch" },
  { title: w("音を出す、音を拾う", "Making and picking up sound"), why: w("動かない電圧を止めて揺れだけを通す所が、両方に共通です。", "Both need the steady voltage held back and only the ripple let through."), way: "transistor-switch speaker line-in highpass headphone follower amplify amp-386 mic-electret virtual-ground microphone" },
  { title: w("12 V や 24 V の機器につなぐ", "Working with 12 V or 24 V"), why: w("動かす側と、信号を受ける側の両方を見ます。", "Both sides of it: driving something, and taking its signal."), way: "transistor-switch two-switches relay level-down optocoupler high-side reverse uart cable rs485" },
  { title: w("学校で習う回路を、動かして確かめる", "Trying out the circuits of your course"), why: w("式で習った結果を、値を変えながら波形で見ます。", "See in waves what you learnt as formulas, and change the values."), way: "thevenin superposition filter amp-invert resonance curve-tracer curves emitter-follower bias amp-emitter small-signal" },
  { title: w("IC の中身を知る", "What is inside an IC"), why: w("デジタルの IC と、アナログの IC の両方を、部品から組み立てます。", "Digital and analog ICs, both built up from their parts."), way: "mosfet-switch output-pin gate-and latch cmos-inverter cmos-nand curves mirror follower amp-difference diff-pair op-amp-model" },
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
/** The easiest circuit that asks for some knowledge, and of those as easy the first on the way: where to meet it first. */
export const simplest = (key: string): string | undefined => WAY.map((x) => x.name).filter((n) => needsOf(n).includes(key)).sort((a, b) => entries().get(a)!.level - entries().get(b)!.level)[0];
/** What a circuit asks for that can be seen in an easier one before: that circuit, and all that it is the first to show. */
export const before = (name: string): Map<string, string[]> => {
  const level = entries().get(name)!.level, ways = new Map<string, string[]>();
  for (const key of needsOf(name)) { const to = simplest(key); if (to && to !== name && entries().get(to)!.level < level) ways.set(to, [...(ways.get(to) ?? []), key]); }
  return ways;
};
