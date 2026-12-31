// What to know before the circuits: how to read them, the sums they need, how a real one differs, and all the words, for examples/guide.html
import type { Words } from "./catalog.ts";

const w = (ja: string, en: string): Words => ({ ja, en });
/** A piece of a chapter. In the texts `[word](key)` leads to a word of the glossary, or to a page. */
export type Piece = { p: Words } | { h: Words } | { list: Words[]; steps?: true } | { table: Words[][] } | { circuit: string; says: Words } | { symbols: { source: string; name: Words; does: Words; key?: string }[] };
export type Chapter = { id: string; title: Words; pieces: Piece[] };

export const CHAPTERS: Chapter[] = [
  { id: "c-before", title: w("どこまで知っていれば始められるか", "What you need to begin"), pieces: [
    { p: w("中学校の理科と数学で始められます。電気の公式を覚えている必要はありません。プログラムも書きません。「マイコン（MCU）」が何かだけ、先に知っておいてください。", "Science and maths from school are enough. You need not remember any formulas about electricity, and there is no programming. The one thing to know beforehand is what a microcontroller is.") },
    { p: w("マイコンは、プログラムで動く小さなコンピューターの IC です。たくさんの端子があり、プログラムは、端子の電圧を High（電源の電圧）か Low（0 V）にしたり、端子の電圧を読んだりできます。Arduino や ESP32 の基板に載っている、いちばん大きな IC がそれです。このサイトの回路のほとんどは、その端子に何をつなぐかの話です。", "A microcontroller (MCU) is an IC with a small computer in it. It has many pins. Its program can make a pin High, at the voltage of the supply, or Low, at 0 V, and it can read the voltage of a pin. It is the largest IC on an Arduino or an ESP32 board. Most of the circuits here are about what to connect to such pins.") },
    { h: w("使う計算", "The sums you will meet") },
    { table: [
      [w("計算", "What"), w("使う所", "Where"), w("できなくても進めるか", "Can you do without?")],
      [w("掛け算、割り算、分数、比", "Multiplying, dividing, fractions, ratios"), w("オームの法則、分圧。ほぼすべての回路", "Ohm’s law, dividers: nearly everywhere"), w("いいえ。これだけは要ります", "No, this one you need")],
      [w("1000 倍ごとの記号（k、m、µ、n、p）", "The signs for each step of 1000 (k, m, µ, n, p)"), w("部品の値、電流、時間", "Values, currents, times"), w("初めは[用語集](prefix)を見ながらで大丈夫です", "Look them up in the [glossary](prefix) at first")],
      [w("式の並べ替え（V = I × R から R = V ÷ I）", "Turning a formula round (from V = I × R to R = V ÷ I)"), w("部品の値を決める時", "Choosing the value of a part"), w("計算の欄に、並べ替えた後の式もあります", "The sums on each page show it done")],
      [w("2 乗、平方根", "Squares and square roots"), w("電力、共振、実効値", "Power, resonance, rms"), w("星 1〜2 の回路は、ほぼなしで読めます", "Circuits with one or two stars hardly need them")],
      [w("2 進数、16 進数", "Binary and hexadecimal"), w("通信、AD 変換、論理回路", "Buses, converters, logic"), w("その系統に進む時に、[2 進数](binary)を読めば足ります", "Read about [binary numbers](binary) when you get to those branches")],
      [w("指数、対数、三角関数", "Exponentials, logarithms, sines"), w("充電の途中の時間、増幅、フィルター", "Times while charging, amplifiers, filters"), w("はい。形と結果だけ知っていれば読めます", "Yes. It is enough to know the shapes and the results")],
    ] },
    { p: w("微分、積分、複素数は使いません。教科書がそれで書く所は、「1 秒あたりどれだけ変わるか」という言葉と、動く波形で説明しています。", "There are no derivatives, integrals or complex numbers. Where a textbook uses them, the pages speak of how much something changes in a second, and show the wave.") },
    { h: w("進み方", "How to go on") },
    { list: [
      w("このページの「回路図の読み方」と「ページの使い方」を先に読みます。用語集は、覚えずに、必要な時に戻ってくれば十分です。", "First read “Reading a schematic” and “Using a page” below. Do not learn the glossary by heart; come back to it when you need a word."),
      w("[学ぶ順番](path.html)の「土台」を、上から順に開きます。", "Open the circuits of the ground in [the order to learn in](path.html), from the top."),
      w("1 つの回路では、あらましを読み、順を追った説明のボタンを押し、最後につまみを自分で動かします。動かす前に「どうなるか」を予想すると、よく身につきます。", "With each circuit, read what it is in short, press the buttons of the steps, and then move the sliders yourself. Guess what will happen before you move one: that is how it sticks."),
      w("土台が終わったら、作りたいものに近い系統を選びます。系統の順番は自由です。", "After the ground, choose the branch closest to what you want to make. They can be taken in any order."),
    ], steps: true },
  ] },
  { id: "c-read", title: w("回路図の読み方", "Reading a schematic"), pieces: [
    { p: w("回路図は、部品のつながりだけを表します。実物の大きさや、置く場所は表しません。", "A schematic tells only what is connected to what. It says nothing about how large the parts are or where they sit.") },
    { circuit: `title 読み方の例\npower VDD 3.3\nR1   VDD BTN  10k\nSW1  BTN GND\nC1   BTN GND  100n\npin MCU.IN  BTN  input\n`, says: w("上の VDD が電源（3.3 V）、下の記号が GND（0 V）です。右の、端がぼやけた箱はマイコンの一部で、IN という端子だけを切り出しています。", "VDD at the top is the supply (3.3 V), and the sign at the bottom is GND (0 V). The box that fades out is a part of the microcontroller, of which only the pin IN is shown.") },
    { h: w("線の決まり", "Rules of the lines") },
    { list: [
      w("1 本につながった線は、どこでも同じ電圧です。長くても、曲がっていても変わりません。BTN のような名前は、その線全体の名前です。", "A line that is joined up has the same voltage everywhere, however long or bent it is. A name such as BTN is the name of all of it."),
      w("黒丸のある所は、つながっています。黒丸がなく、ただ交わっている所は、つながっていません。", "Where there is a dot, lines are joined. Where they cross without a dot, they are not."),
      w("離れた所に同じ名前が書いてあれば、線を描かなくてもつながっています。GND と電源の記号も同じで、どこにあっても 1 つにつながっています。", "The same name in two places means they are joined, though no line is drawn. It is the same with the signs for GND and a supply: all of them are one."),
      w("破線の枠は、「実物ではこれで 1 つの部品」という印です。中の働きが見えるように、分けて描いています。", "A dashed frame means that this is one part in reality. It is drawn in pieces to show what happens inside."),
    ] },
    { h: w("読む順番", "In what order to read") },
    { list: [
      w("電源と GND を見つけます。電圧の高い所が上、0 V が下になるように描いてあります。", "Find the supply and GND. High voltages are drawn at the top and 0 V at the bottom."),
      w("信号を、左から右へたどります。入口はどこで、出口はどこかを見ます。", "Follow the signal from left to right. Where does it come in, and where does it go out?"),
      w("電流の輪を 1 つ見つけます。電源から出て、部品を通り、GND へ戻る道です。", "Find a loop for the current: out of the supply, through the parts and back to GND."),
      w("残った部品について、「これを外したら何が困るか」を考えます。外せる部品には、ページにチェックの欄があるので、試せます。", "For the parts left over, ask what would go wrong without them. Where a part can be taken out, the page has a box to tick, so you can try."),
    ], steps: true },
    { h: w("図記号", "Symbols") },
    { p: w("ページの上の「図記号」で、新しい JIS・IEC の形と、古い JIS・ANSI の形を切り替えられます。古い本や海外の回路図には、後者がよく出てきます。", "With “Symbols” at the top you can switch between the shapes of IEC and those of ANSI. Many American schematics and older books use the latter.") },
    { symbols: [
      { source: "R1 A B 10k", name: w("抵抗", "Resistor"), does: w("電流を流しにくくします。流れる電流を決めるのに使います。", "Makes it harder for a current to flow, and so sets how much does."), key: "ohm" },
      { source: "C1 A B 100n", name: w("コンデンサー", "Capacitor"), does: w("電気をためます。電圧が急に変わるのを防ぎます。", "Stores charge, and keeps a voltage from changing at once."), key: "capacitor" },
      { source: "C1 A B 100u polar", name: w("極性のあるコンデンサー", "Polarised capacitor"), does: w("向きがあります。＋の側を、電圧の高い方につなぎます。逆にすると壊れます。", "It has a direction: + goes to the higher voltage. The wrong way round it breaks."), key: "capacitor" },
      { source: "L1 A B 100u", name: w("コイル", "Coil (inductor)"), does: w("電流が急に変わるのを防ぎます。", "Keeps a current from changing at once."), key: "inductor" },
      { source: "D1 A B", name: w("ダイオード", "Diode"), does: w("三角の向きにだけ電流を通します。棒のある側がカソードです。", "Lets a current through only the way the triangle points. The end with the bar is the cathode."), key: "diode" },
      { source: "D1 A B 5.1V", name: w("ツェナーダイオード", "Zener diode"), does: w("決まった電圧を超えると、逆向きにも流します。", "Beyond a certain voltage it conducts the other way, too."), key: "zener" },
      { source: "LED1 A B 2V", name: w("LED", "LED"), does: w("電流が流れると光ります。電流を決める抵抗が必ず要ります。", "Lights up when a current flows. It always needs something to set that current."), key: "led" },
      { source: "SW1 A B", name: w("スイッチ", "Switch"), does: w("押すと、両端がつながります。", "Joins its two ends when pressed."), key: "bounce" },
      { source: "VR1 VDD OUT GND 10k\npower VDD 3.3\nport OUT", name: w("ボリューム（可変抵抗）", "Potentiometer"), does: w("回すと、真ん中の端子が抵抗の上を動きます。", "Turning it moves the middle terminal along a resistor."), key: "divider" },
      { source: "Q1 C B GND 100", name: w("トランジスター（NPN）", "Transistor (NPN)"), does: w("左のベースに流した少しの電流で、上から下への大きな電流を動かします。", "A little current into the base on the left lets a large one flow from top to bottom."), key: "bjt" },
      { source: "M1 D G GND 2V 50m", name: w("MOSFET（N チャネル）", "MOSFET (N-channel)"), does: w("左のゲートの電圧で、上から下への電流を入り切りします。", "The voltage of the gate on the left switches the current from top to bottom."), key: "mosfet" },
      { source: "power VDD 5\nOP1 OUT IN OUT 5V", name: w("オペアンプ", "Op-amp"), does: w("2 つの入力の差を、とても大きくして出します。", "Gives the difference of its two inputs, made very much larger."), key: "opamp" },
      { source: "NAND1 OUT A B 3.3V", name: w("論理ゲート（NAND）", "Logic gate (NAND)"), does: w("入力の High と Low の組み合わせで、出力が決まります。", "Which of its inputs are High decides about its output."), key: "gate" },
    ] },
  ] },
  { id: "c-use", title: w("ページの使い方", "Using a page"), pieces: [
    { table: [
      [w("見えるもの", "What you see"), w("意味", "What it means")],
      [w("図の中の矢印と太い線", "Arrows and thick lines in the circuit"), w("その時刻に電流が流れている道と、その向き。そばの数字が大きさです。", "Where a current flows at that time, and which way. The number beside it tells how much.")],
      [w("線の名前の下の電圧", "The voltage under the name of a line"), w("その時刻の、GND から見た電圧です。", "Its voltage over GND at that time.")],
      [w("グラフの縦の線", "The upright line in the graph"), w("いま図に出ている時刻です。「時刻」のつまみか、グラフを押すと動きます。", "The time that the circuit is shown at. Move it with the slider “Time”, or press in the graph.")],
      [w("グラフの上のボタン", "The buttons over the graph"), w("見たい所を大きくします。「全体」で元に戻ります。そこで何が見えるかは、「拡大して見る」に書いてあります。", "They take you closer to a part worth seeing. “All” takes you back. What there is to see is told under “Look closer”.")],
      [w("灰色の帯", "The grey band"), w("High とも Low とも決まらない範囲です。入力の電圧がここに長くいると、読み違えることがあります。", "Where a voltage is neither High nor Low. An input that stays there for long may be misread.")],
      [w("細い破線の波形", "A thin dashed wave"), w("つまみを動かす前の波形です。変えた後と見比べるために残しています。", "The wave before you moved a slider, kept for you to compare.")],
      [w("赤い印と文字", "Red marks and words"), w("部品の限りを超えています。実物なら壊れる所です。ここでは壊れないので、安心して試してください。", "A part is beyond its limits, and a real one would break. Nothing breaks here, so do try it.")],
    ] },
    { p: w("ボタンの付いた「何が起こるか、順を追って」が、いちばんの読みどころです。押すと、図とグラフがその場面に変わります。", "The heart of a page is “What happens, step by step”. Press a button there, and the circuit and the graph go to that moment.") },
  ] },
  { id: "c-sums", title: w("計算の進め方", "How to work something out"), pieces: [
    { p: w("回路の計算は、次の順でほとんど解けます。[LED を光らせる回路](led.html)を例にします。電源は 3.3 V、LED1 の順電圧は 2 V、R1 は 330 Ω です。", "Nearly every circuit gives way to these steps. Take [the one that lights an LED](led.html): the supply has 3.3 V, the LED a forward voltage of 2 V, and R1 has 330 Ω.") },
    { list: [
      w("分かっている電圧を、図に書き込みます。電源は 3.3 V、GND は 0 V、光っている LED の上は約 2 V です。", "Write down the voltages you know. The supply is at 3.3 V, GND at 0 V, and the upper end of the lit LED at about 2 V."),
      w("抵抗の両端の差を求めます。3.3 V − 2 V = 1.3 V です。抵抗に「かかる」電圧とは、この差のことです。", "Take the difference between the two ends of the resistor: 3.3 V − 2 V = 1.3 V. That is what “the voltage across” it means."),
      w("オームの法則で電流を求めます。1.3 V ÷ 330 Ω = 0.0039 A、つまり 3.9 mA です。", "Ohm’s law gives the current: 1.3 V ÷ 330 Ω = 0.0039 A, or 3.9 mA."),
      w("同じ道に並んだ部品には、同じ電流が流れます。だから LED も 3.9 mA です。", "Parts along the same way have the same current, so the LED has 3.9 mA as well."),
      w("限りを超えていないか確かめます。端子と LED の最大定格、抵抗の電力（1.3 V × 3.9 mA = 5 mW）を見ます。", "Check the limits: the most the pin and the LED can take, and the power in the resistor (1.3 V × 3.9 mA = 5 mW)."),
    ], steps: true },
    { p: w("ページの数字も 3.9 mA です。細かく見ると、端子の中の 25 Ω で少し減り、電流が少ない時の LED の電圧が 2 V より低い分で少し増えて、ほぼ打ち消し合っています。手計算は、1〜2 割の違いなら成功です。部品の値にも、それくらいのばらつきがあります。", "The page says 3.9 mA, too. Looked at closely, the 25 Ω inside the pin take a little away, and the LED, which has less than 2 V at such a small current, gives a little back. A sum by hand that is within 10 to 20 % is a good one: the parts themselves vary by about as much.") },
    { h: w("単位の組み合わせ", "Units that go together") },
    { table: [
      [w("組み合わせ", "Put together"), w("答えの単位", "Gives"), w("例", "Example")],
      [w("V ÷ kΩ", "V ÷ kΩ"), w("mA", "mA"), w("5 V ÷ 1 kΩ = 5 mA", "5 V ÷ 1 kΩ = 5 mA")],
      [w("V ÷ MΩ", "V ÷ MΩ"), w("µA", "µA"), w("3 V ÷ 1 MΩ = 3 µA", "3 V ÷ 1 MΩ = 3 µA")],
      [w("mA × kΩ", "mA × kΩ"), w("V", "V"), w("2 mA × 1 kΩ = 2 V", "2 mA × 1 kΩ = 2 V")],
      [w("kΩ × µF", "kΩ × µF"), w("ms", "ms"), w("10 kΩ × 0.1 µF = 1 ms", "10 kΩ × 0.1 µF = 1 ms")],
      [w("kΩ × nF", "kΩ × nF"), w("µs", "µs"), w("1 kΩ × 1 nF = 1 µs", "1 kΩ × 1 nF = 1 µs")],
      [w("V × mA", "V × mA"), w("mW", "mW"), w("5 V × 20 mA = 100 mW", "5 V × 20 mA = 100 mW")],
    ] },
  ] },
  { id: "c-sheet", title: w("データシートの読み方", "Reading a datasheet"), pieces: [
    { p: w("データシートは、部品の説明書です。何十ページもありますが、初めに見る所は決まっています。", "A datasheet is the manual of a part. It may run to dozens of pages, but you begin with only a few of them.") },
    { table: [
      [w("書いてある所", "Look for"), w("何が分かるか", "What it tells")],
      [w("絶対最大定格（Absolute Maximum Ratings）", "Absolute Maximum Ratings"), w("一瞬でも超えると壊れるかもしれない値です。ここまで使ってよい、という意味ではありません。", "Values that may break the part if passed even for a moment. It does not mean that you may use it up to there.")],
      [w("推奨動作条件（Recommended Operating Conditions）", "Recommended Operating Conditions"), w("ふだん使う範囲です。設計は、こちらに合わせます。", "The range for normal use. This is what to design for.")],
      [w("電気的特性（Electrical Characteristics）の Min、Typ、Max", "Electrical Characteristics: Min, Typ, Max"), w("Typ は普通の値、Min と Max は保証される範囲です。1 つだけ作るなら Typ で見当を付け、最後は Min か Max の悪い方で確かめます。", "Typ is what is usual, Min and Max what is guaranteed. Start with Typ, then check with the worse of Min and Max.")],
      [w("条件（Conditions）の欄", "The column of conditions"), w("その値を測った時の電圧、電流、温度です。LED の順電圧なら「20 mA の時」のように書いてあります。条件が違えば、値も変わります。", "The voltage, current and temperature it was measured at. The forward voltage of an LED is given “at 20 mA”, say. Under other conditions the value is another.")],
      [w("端子の表と、応用回路の例", "The table of pins, and typical circuits"), w("まわりに要る部品と、その値の出発点になります。", "What parts it needs around it, and values to start from.")],
    ] },
    { p: w("このサイトの部品の値も、データシートの普通の値（Typ）をもとにしています。", "The parts on this site go by the usual values (Typ) of their datasheets.") },
  ] },
  { id: "c-real", title: w("計算と実物の違い", "How a real circuit differs"), pieces: [
    { p: w("ページの波形は、電圧と電流を計算した結果です。実物の動きの理由を知るためのもので、そのとおりになる保証ではありません。違いが出るのは、おもに次の所です。", "The waves on a page are worked out. They are there to show why a circuit behaves as it does, and not to promise that yours will do exactly the same. It differs mostly in these ways.") },
    { list: [
      w("部品の値はばらつきます。抵抗は ±1〜5 %、コンデンサーは ±10〜20 % が普通で、さらに大きく減るものもあります。", "Parts vary: resistors by 1 to 5 %, capacitors by 10 to 20 % as a rule, and some lose much more."),
      w("温度で変わります。部品は使っている間に温まります。", "They change with temperature, and they get warm in use."),
      w("配線にも、わずかな抵抗とコイルの働きがあります。速い信号や大きな電流では、これが効きます。必要な例では、部品として描いてあります。", "Wires have a little resistance and act as small coils. That matters with fast signals and large currents. Where it does, the example shows it as a part."),
      w("ページの下の「仮定」に、計算で簡単にした所を書いてあります。", "Under “Assumed”, each page tells what was made simpler."),
      w("測る道具も回路の一部になります。オシロスコープのプローブをつなぐと、普通は 10 MΩ と 10 pF ほどが加わります。", "Your instruments become part of the circuit. The probe of an oscilloscope usually adds about 10 MΩ and 10 pF."),
    ] },
  ] },
  { id: "c-safe", title: w("実物で試す前に", "Before you build one"), pieces: [
    { p: w("回路の多くは 3.3 V か 5 V で動き、触っても感電しません。それでも、熱、火、部品の破裂には気を付けます。", "Most of these circuits run on 3.3 V or 5 V, which will not give you a shock. Heat, fire and bursting parts are still something to mind.") },
    { h: w("してはいけないこと", "Do not") },
    { list: [
      w("家庭のコンセントの電気を使う回路を、自分で組まないでください。触れると死ぬことがあります。[トライアック](triac.html)や[ゼロクロス](zero-cross.html)、「[コンセントの電気](path.html#s-mains)」の例は、しくみを読むためのものです。使いたい時は、安全の認証を受けた製品を買います。", "Do not build anything for mains voltage yourself. It can kill. The examples with [a triac](triac.html), [the zero crossing](zero-cross.html) and those about [mains electricity](path.html#s-mains) are for reading. If you need such a thing, buy one that is certified."),
      w("リチウムイオン電池を、短絡させたり、専用の IC なしで充電したりしないでください。発火します。保護回路の付いた電池を使います。", "Do not short a lithium-ion battery, and do not charge it without an IC made for that. It can catch fire. Use one with a protection circuit."),
      w("電源をつないだまま、配線を変えないでください。", "Do not change the wiring while the supply is on."),
    ] },
    { h: w("初めにそろえるもの", "What to get first") },
    { list: [
      w("ブレッドボードとジャンパー線：はんだ付けなしで部品をつなげます。", "A breadboard and jumper wires, to connect parts without soldering."),
      w("テスター（デジタルマルチメーター）：電圧と抵抗を測ります。電流を測る時だけ、回路の途中に入れます。電流のレンジのまま電源の両端に当てると、短絡になります。", "A multimeter, for voltage and resistance. Only for a current does it go into the circuit. Set to current and held across a supply, it is a short circuit."),
      w("USB から電源をとるマイコンのボード。抵抗、コンデンサー、LED、ボタンの詰め合わせ。", "A microcontroller board that runs from USB, and an assortment of resistors, capacitors, LEDs and buttons."),
    ] },
    { h: w("電源を入れる前に", "Before you turn it on") },
    { list: [
      w("電源と GND が、直接つながっていないことをテスターで確かめます。", "Check with the meter that the supply and GND are not joined directly."),
      w("向きのある部品（電解コンデンサー、ダイオード、LED、IC）の向きを見直します。", "Look again at the parts with a direction: electrolytic capacitors, diodes, LEDs and ICs."),
      w("入れたらすぐ、熱い部品や、においがないかを見ます。おかしければ、まず電源を切ります。触る前に、手を近づけて熱を確かめます。", "Once it is on, watch for hot parts and smells. If something is wrong, turn it off first. Hold your hand near a part before you touch it."),
    ], steps: true },
  ] },
  { id: "c-fault", title: w("動かない時の調べ方", "When it does not work"), pieces: [
    { p: w("部品を替える前に、測ります。正しい時の電圧を先に考えておき、測った値と違う所を探すのが、いちばんの近道です。", "Measure before you swap parts. Think what the voltages should be, and look for where they are not. Nothing is quicker.") },
    { list: [
      w("電源を切って、見ます。向き、差し込みの列、はんだの付け忘れ、くずがないかを確かめます。", "Turn it off and look: directions, rows of the breadboard, joints not soldered, bits of solder."),
      w("切ったまま、電源と GND の間の抵抗を測ります。ほぼ 0 Ω なら、ショートです。見つかるまで電源を入れません。", "Still off, measure the resistance between the supply and GND. Near 0 Ω there is a short. Do not turn it on until you have found it."),
      w("電源を入れて、電源の電圧を測ります。[電源から順に](fault-trace.html)、IC の電源の足までたどります。", "Turn it on and measure the supply. Follow it [from there on](fault-trace.html) to the supply pin of each IC."),
      w("マイコンのリセットの端子と、書き込みの設定の端子を見ます。リセットは High になっているはずです。", "Look at the reset pin of the microcontroller, and at those that choose how it starts. On most, reset should be High."),
      w("LED を 1 つ光らせるだけのプログラムで、マイコンが動いていることを確かめます。", "Run a program that only blinks an LED, to know that the microcontroller works."),
      w("それから、動かない部品を 1 つずつ足します。足した途端に動かなくなったら、原因はその部品の周りです。", "Then add the parts one at a time. If it stops at one of them, the cause is near that one."),
    ], steps: true },
    { h: w("測った電圧から分かること", "What a voltage tells") },
    { p: w("3.3 V のマイコンの回路で、黒い棒を GND に当てた時の目安です。", "For a circuit at 3.3 V, with the black probe on GND.") },
    { table: [
      [w("測った所と電圧", "Where, and how much"), w("考えられる原因", "What it may be"), w("次にすること", "What next")],
      [w("どこを測っても 0 V", "0 V everywhere"), w("電源が来ていない。黒い棒を当てた GND が切れている", "There is no supply, or the GND under the black probe is broken"), w("電源の出口で、直接測ります", "Measure right at the supply")],
      [w("電源が 3.3 V よりずっと低い", "The supply is far below 3.3 V"), w("どこかで流れすぎている。電池が減っている", "Something takes too much, or the battery is low"), w("熱い部品を探し、[部品を外して](source-ohms.html)変わるかを見ます", "Look for a hot part, and see if it changes [with less joined to it](source-ohms.html)")],
      [w("電源は 3.3 V、IC の足は 0 V", "3.3 V at the supply, 0 V at the IC"), w("途中が切れている", "The way is broken"), w("[境目](fault-trace.html)を探します", "Look for [where it ends](fault-trace.html)")],
      [w("LED の抵抗の先が、電源と同じ", "Behind the resistor of an LED, as much as the supply"), w("電流が流れていない。LED が逆、または付いていない", "No current flows: the LED is the wrong way round or not joined"), w("[LED の向き](fault-led.html)を見ます", "Look at [the LED](fault-led.html)")],
      [w("LED の抵抗の先が 0 V", "Behind the resistor of an LED, 0 V"), w("LED の両足がつながっている。端子が Low のまま", "The LED is shorted, or the pin is still Low"), w("抵抗の手前（端子の側）も測ります", "Measure before the resistor too, at the pin")],
      [w("端子が 1 V から 2 V あたり", "A pin at 1 V to 2 V"), w("[浮いている](floating-pin.html)。[出力どうしがぶつかっている](pin-fight.html)。または、速く切り替わっていて平均が見えている", "It is [floating](floating-pin.html), or [two outputs fight](pin-fight.html), or it switches fast and you see the average"), w("相手を外して、もう一度測ります", "Take off what is joined to it and measure again")],
      [w("I2C の線が 0 V のまま", "An I2C line stays at 0 V"), w("プルアップがない。部品が線を引いたまま止まっている", "There is no pull-up, or a part has stopped while pulling it Low"), w("電源を入れ直し、[プルアップ](i2c-pullup.html)を確かめます", "Turn it off and on, and check the [pull-up](i2c-pullup.html)")],
      [w("電源を切っても 1 V から 2 V 残る", "1 V to 2 V stay with the supply off"), w("[信号の線から回り込んでいる](back-power.html)", "It comes in [through a signal line](back-power.html)"), w("つないだ相手の電源も切ります", "Turn off what is joined to it as well")],
    ] },
    { p: w("測る道具にも癖があります。[電圧計](meter-volts.html)、[抵抗計](meter-ohms.html)、[電流計](meter-amps.html)の中身を知っておくと、値を読み間違えません。", "Instruments have their ways, too. Knowing what is inside a [voltmeter](meter-volts.html), an [ohmmeter](meter-ohms.html) and an [ammeter](meter-amps.html) keeps you from misreading them.") },
  ] },
  { id: "c-stuck", title: w("つまずきやすい所", "Where people get stuck"), pieces: [
    { table: [
      [w("よくある思い込み", "It is easy to think"), w("実際は", "In fact")],
      [w("電流は、部品を通ると減っていく", "A current gets less as it passes through parts"), w("減りません。並んだ部品には、同じ電流が流れます。減っていくのは電圧です。", "It does not. Parts in a row all have the same current. It is the voltage that goes down.")],
      [w("電源が 5 V なら、どの部品にも 5 V がかかる", "With a supply of 5 V, each part gets 5 V"), w("並んだ部品が分け合い、足すと 5 V になります。", "The parts in a row share it. Together they have 5 V.")],
      [w("20 mA の LED は、つなげば 20 mA 流れる", "An LED of 20 mA takes 20 mA when connected"), w("電流を決めるのは抵抗です。LED だけをつなぐと、流れすぎて壊れます。", "The resistor sets the current. An LED on its own takes too much and breaks.")],
      [w("500 mA の電源をつなぐと、500 mA 流れ込む", "A supply of 500 mA pushes 500 mA in"), w("それは「出せる限り」です。流れる量は、つないだ回路が決めます。多めに出せる電源を使っても、壊れません。", "That is the most it can give. How much flows is up to the circuit, so a supply that could give more does no harm.")],
      [w("何もつないでいない入力は Low", "An input with nothing connected is Low"), w("決まりません。触るだけで変わります。[プルアップ](pull-up)で決めます。", "It is neither. Even a touch changes it. A [pull-up](pull-up) settles it.")],
      [w("GND は、電気を捨てる所", "GND is where electricity is thrown away"), w("電流は GND を通って電源に戻ります。別の機器とつなぐ時も、GND どうしをつながないと、信号が伝わりません。", "The current goes back to the supply through GND. That is why two devices need their GNDs joined before a signal can get across.")],
    ] },
  ] },
];

/** The words of `learn/*.json`, each once, in the order one meets them. */
export const GLOSSARY: { id: string; title: Words; keys: string }[] = [
  { id: "g-base", title: w("電気の基礎", "The basics"), keys: "voltage current ohm prefix kirchhoff series-parallel divider power max-rating" },
  { id: "g-pins", title: w("マイコンの端子", "Pins"), keys: "high-low output-pin input-pin pull-up open-drain bounce interrupt reset" },
  { id: "g-delay", title: w("コンデンサーとコイル", "Capacitors and coils"), keys: "capacitor charge rc-time rc-filter stray bypass inductor freewheel stored resonance noise" },
  { id: "g-semi", title: w("ダイオードとトランジスター", "Diodes and transistors"), keys: "diode led schottky zener bjt saturation digital-transistor mosfet pmos body-diode ideal-diode low-high-side gate-charge level-shift jfet cmos" },
  { id: "g-wave", title: w("揺れる電圧", "Voltages that swing"), keys: "frequency pwm sine rms reactance power-factor ac-coupling gain oscillation timer555 crystal" },
  { id: "g-mains", title: w("コンセントの電気", "Mains electricity"), keys: "mains earth three-phase" },
  { id: "g-digital", title: w("論理と通信", "Logic and buses"), keys: "binary gate flip-flop clock shift-register matrix multiplex uart i2c spi one-wire differential termination" },
  { id: "g-analog", title: w("オペアンプと増幅", "Op-amps and amplifying"), keys: "opamp feedback virtual-short bandwidth comparator hysteresis bias gm small-signal constant-current" },
  { id: "g-solve", title: w("回路を簡単にして解く", "Making circuits simple"), keys: "source-ohms impedance thevenin superposition load-line" },
  { id: "g-sense", title: w("測る", "Measuring"), keys: "multimeter adc dac sampling thermistor photo bridge shunt" },
  { id: "g-drive", title: w("動かす", "Driving things"), keys: "relay motor h-bridge servo stepper thyristor ssr isolation" },
  { id: "g-supply", title: w("電源", "Supplies"), keys: "regulator efficiency converter volt-second rectifier transformer inrush fuse esd li-ion solar-cell usb-c" },
];
