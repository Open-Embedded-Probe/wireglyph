# WireGlyph

[English](README.md)

回路をテキストで書くと、読みやすい回路図と、動きを試せるページができます。

**[動く例を見る](https://open-embedded-probe.github.io/wireglyph/examples/)**　[GitHub](https://github.com/Open-Embedded-Probe/wireglyph)

マイコンのまわりの回路から一部を切り取り、どう動くかを調べて学ぶための道具です。基板を作るための道具ではありません。

![ボタンとプルアップの回路図](examples/button.svg)

## 使い方

Node.js 22 以上が必要です。

```sh
npm install
npm run build
node build/src/cli.js examples/button.glyph -o button.svg     # 回路図
node build/src/cli.js examples/button.glyph -o button.html    # 動かせるページ
```

ページは 1 つのファイルで完結し、ネットにつながっていなくても開けます。回路図の線の名前のそばには、波形で見ている時刻の電圧が出ます。

| 指定 | 意味 |
|---|---|
| `-o FILE.svg` / `-o FILE.html` | 書き出す先。ないときは SVG を標準出力へ |
| `--still` | 動く回路を 1 枚の SVG に。回路図、波形、測った値が並びます |
| `--theme auto\|light\|dark\|print` | 色。`print` は印刷用のグレースケール |
| `--symbols iec\|ansi` | 図記号の規格。`iec` は今の JIS（C 0617）と IEC、`ansi` は旧 JIS（C 0301）と ANSI の形。書かなければ `iec` |
| `--source` | ページに「この図の書き方」を付け、元のテキストも見せます。例のページはこれで作っています |
| `--index URL` | ページの上に「回路の一覧」へ戻るリンクを付けます |
| `--lang ja` | 言語 |

ページでは、図記号、スタイル（明るい、暗い、印刷用の白黒）、言語を選べます。選んだものはブラウザーの中（`localStorage`）に残り、同じサイトのほかのページにも効きます。

図の下の「回路図をコピー」は、電流や電圧を除いた回路図だけを画像（PNG）としてコピーします。つまみで変えた値と、選んだ図記号はそのまま入ります。スタイルが「自動」か「明るい」なら背景は白です。「SVG で保存」は同じ図をファイルにします。

印刷用の 1 枚は `--still --theme print` で作ります。動きを書く `@drive` がない回路では、波形の代わりに、つまみの値と電圧の関係を表す曲線が出ます。つまみがいくつかあるページでは、曲線の横軸にするつまみを、そのすぐ上で選べます。

## 最初の回路

```glyph
title ボタンとプルアップ
power VDD 3.3
R1   VDD BTN  10k
SW1  BTN GND
C1   BTN GND  100n
pin MCU.IN  BTN  input

@drive
  time 60m
  SW1 on 5m..25m bounce

@show
  slider R1 1k..100k
  wave BTN
  measure falls MCU.IN is 1

@style
  lang ja
```

初めの 6 行がつながりです。`R1 VDD BTN 10k` は「R1 は VDD と BTN の間にある 10 kΩ」と読みます。同じ名前の線は、つながっています。場所は書きません。

`@` で始まる行から後ろは、動き、見せ方、見た目です。なくても回路図は描けます。行の頭か空白の後の `#` から、行の終わりまではメモです。

## つながり

| 書き方 | 意味 |
|---|---|
| `title 題` | 題 |
| `power VDD 3.3` | 電源とその電圧。`power VEE -5` のようなマイナスの電源は、GND と同じく下側に描きます |
| `GND`（`0` でも同じ） | 0 V。宣言はいりません |
| `port SIG` | 図の外へ続く線 |
| `R1 A B 10k` | 抵抗 |
| `C1 A B 100n` | コンデンサー。`C1 A B 100u polar` なら極性のあるコンデンサーで、初めに書いた側が ＋ |
| `L1 A B 100m 70` | コイル。2 つ目の値は巻線の抵抗 |
| `FB1 A B 600` | フェライトビーズ。値は 100 MHz での抵抗（インピーダンス） |
| `D1 A K` | ダイオード。アノード、カソードの順。`D1 A K 5.1V` のように電圧（1 V から 60 V）を書くとツェナーダイオードになり、その電圧で逆向きにも電流を流します。`D1 A K schottky` ならショットキーダイオード |
| `TVS1 A B 15V` | TVS ダイオード。どちら向きでも、書いた電圧を超えると電流を流します。片方の向きだけのものは、ツェナーダイオードの `D1` で書きます |
| `LED1 A K 2V 20mA` | LED。データシートの Vf（順電圧）と、その時の電流。電流を書かないと 20 mA |
| `VR1 A W B 10k 30%` | ボリューム（可変抵抗）。片方の端、動く接点、もう片方の端の順。値は両端の間の抵抗と、接点の位置。100 % で初めに書いた端に着きます。位置を書かないと 50 % |
| `SW1 A B` | スイッチ |
| `SPDT1 A COM B` | 切り替えスイッチ。片方の端、動く接点、もう片方の端の順。初めは最初に書いた端につながり、オンの間は後の端につながります |
| `SW1 A B by L1 50mA` | リレーの接点。コイル `L1` に、書いた値以上の電流が流れると閉じます。1 つのコイルで、いくつでも動かせます。`SPDT1` にも付けられます |
| `SW1 A B by SEL 1.5V 70` | アナログスイッチ。線 `SEL` の電圧が書いた値以上になると閉じます。最後の値は閉じている時の抵抗で、書かないと 1 Ω。`SPDT1` に付けると、2 つから 1 つを選ぶもの（マルチプレクサー）になります |
| `LOAD1 A B 10mA 3.3V` | 負荷。センサーや無線の部品など、中身を問わず電流を使うもの。値はその電圧で流れる電流。図では「負荷」と書いた箱になります |
| `MOT1 A B 6V 100mA 1A 50ms` | DC モーター。値は、定格の電圧、その電圧で回っている時の電流、止まっている時の電流、回り始めてから速くなるまでの時間の目安。時間を書かないと 50 ms。回っている間は自分でも電圧を作り、動く図には速さが出ます |
| `LAMP1 A B 100mA 5V` | 電球。値は負荷と同じ。`BZ1` なら発振回路を持つブザー |
| `SPK1 A B 8` | スピーカー。値は抵抗 |
| `X1 A B 16MHz` | 水晶振動子。図だけで、振動は計算しません。つながった線の電圧と読みも出しません |
| `Q1 C B E 100` | トランジスター。コレクター、ベース、エミッターの順。値は hFE。PNP は `pnp` を付けます |
| `M1 D G S 1.5V 50m` | MOSFET。ドレイン、ゲート、ソースの順。値はしきい値とオンの時の抵抗。P チャネルは `pmos` を付けます。2 本の線の間にも、ゲートを電源につないで置けます。P チャネルと N チャネルのドレインをつなぐと、上下に重ねて描きます |
| `J1 D G S -2V 5mA` | 接合型の FET（JFET）。ドレイン、ゲート、ソースの順。値は、電流が止まるゲートの電圧と、ゲートとソースが同じ電圧の時の電流。P チャネルは `pjf` を付けます |
| `IGBT1 C G E 5V 1.7V 20A` | IGBT。コレクター、ゲート、エミッターの順。値は、流れ始めるゲートの電圧と、その電流を流している時に残る電圧（ゲート 15 V の時）。書かないとこの値です |
| `SCR1 A G K 5mA 10mA` | サイリスター。アノード、ゲート、カソードの順。値は、オンにするゲートの電流と、オンのままでいるのに要る電流。書かないとこの値です。`TRIAC1 T2 G T1 5mA` はトライアックで、どちら向きの電流も流します |
| `REF1 K R A 2.5V` | TL431 のような基準電圧 IC。カソード、基準の端子、アノードの順。値は基準の端子が保つ電圧。`REF1 K A` のように 2 つだけ書くと、基準の端子をカソードにつないだ使い方になります |
| `OP1 OUT IN+ IN- 5V` | オペアンプ。出力、入力 2 つの順。値は電源の電圧で、0 V からその電圧までです。マイナスの電源もあれば `±12V` や `-5V 5V` と書きます。書かなければ、最初に書いた電源です。回路にマイナスの電源もあれば、そこから振れます。出力が電源の電圧まで上がらないものは `out 3.5V` を付けます。`OP1 OUT IN OUT` のように出力を `IN-` につなぐと、ボルテージフォロワーです |
| `CMP1 OUT IN+ IN- 5V` | 比較器（コンパレーター）。Low に引くだけのものは `open-drain` を付けます |
| `AMP1 OUT IN+ IN- 50 3.3V` | 倍率の決まった増幅器。2 つの入力の差を、書いた倍率にして出します。電流検出アンプなどに使います。電源の書き方はオペアンプと同じです |
| `NAND1 OUT A B 3.3V` | 論理ゲート。出力、入力の順。`NOT` と `BUF` は入力が 1 つ、`AND`、`OR`、`NAND`、`NOR`、`XOR`、`XNOR` は 2 つ。入力がシュミットトリガーなら `schmitt`、Low に引くだけなら `open-drain` を付けます |
| `DFF1 Q D CLK NQ 3.3V` | D フリップフロップ。出力、D、クロック、逆の出力の順。クロックが Low から High に変わる瞬間の D を覚えます。逆の出力は書かなくてもかまいません |
| `TMR1 OUT TRIG THR DIS 5V` | 555 タイマー。出力、トリガー、スレッショルド、ディスチャージの順。`TRIG` が電源の 1/3 を下回ると High、`THR` が 2/3 を超えると Low になり、Low の間は `DIS` を GND へ引きます。`DIS` は書かなくてもかまいません。`NE555` か `LMC555` を付けると、出力がその IC に近くなります。`RESET` と `CONT` も使うなら、下の「555 タイマー」のように描きます |
| `REG1 OUT IN 3.3V drop 0.3V` | レギュレーター。出力、入力の順。値は、出す電圧と、入力がそれより何 V 高ければ働くか。`REG1 OUT IN 3.3V AMS1117` のように型番を書くと、必要な電圧差、流せる電流、自分で使う電流がその IC に合います。型番は `LM1117`（`AMS1117`、`AZ1117`、`LD1117` も同じ）、`7805` などの 78 シリーズ、`NJU7223`、`LP2950`、`MCP1703`。3 本目の端子は GND につながります |
| `TS1 OUT IN MCP9700 25C` | 温度センサーの IC。出力、電源の順。値は型番と、今の温度。温度に応じた電圧を出します。型番は `MCP9700`、`MCP9701`、`LM35`、`LM61`、`TMP36`。温度を書かなければ 25 ℃。3 本目の端子は GND につながります |
| `ID1 OUT IN CH213` | 理想ダイオードの IC。出力、入力の順。ほとんど電圧を落とさずに一方向にだけ流し、流れすぎも抑えます。電源の逆接を防ぐのに使います。3 本目の端子は GND につながります |
| `PC1 A K C E 50%` | フォトカプラ。LED のアノードとカソード、トランジスターのコレクターとエミッターの順。値は CTR で、LED の電流の何 % をトランジスターが流せるか。書かなければ 100 % |
| `T1 A B C D 10:1 1m` | トランス。1 つ目のコイルの両端、2 つ目のコイルの両端の順。`A` と `C` が同じ向きの端で、図では点が付きます。値は巻数の比と、1 つ目のコイルのインダクタンス。インダクタンスは書かなくてもかまいません |
| `V1 A B 5V` | 電圧源。＋の側が先。回路全体の電源ではない電圧や、つまみで変えたい電圧に使います |
| `V1 A B 1.65V ±1V 1kHz` | 正弦波。真ん中の電圧、上下に振れる大きさ、周波数の順。真ん中を書かないと 0 V。`V1 A B ±9V 50Hz 1` のように、内部抵抗も書けます |
| `V1 A B 0V..5V 1kHz square 30%` | 矩形波。低い方と高い方の電圧、周波数、高い時間の割合の順。割合を書かないと 50 %。`triangle` なら三角波。`±1V 1kHz square` のようにも書けます |
| `BAT1 A B 3V 10` | 電池。＋の側が先。値は電圧と内部抵抗 |
| `I1 A B 1mA` | 電流源。初めに書いた側から入り、後の側へ出る電流。`I1 A B 2mA ±1mA 1kHz` のように正弦波にもできます |
| `NTC1 A B 10k 25C B3950` | サーミスター。25 ℃での抵抗、今の温度、B 定数。後の 2 つを書かないと 25 ℃と 3950 |
| `LDR1 A B 10k 100lx` | 光センサー（CdS セル）。10 lx での抵抗と、今の明るさ。明るさを書かないと 10 lx |
| `PT1 C E 30uA 300lx` | フォトトランジスター。コレクター、エミッターの順。値は 100 lx で流れる電流と、今の明るさ。明るさを書かないと 100 lx |
| `PD1 A K 1uA 300lx` | フォトダイオード。アノード、カソードの順。値は同じで、電流は矢印と逆向きに流れます |
| `F1 A B 500mA` | ヒューズと、その定格の電流 |
| `pin MCU.IN NET input` | 部品の端子 |
| `part MCU 3.3V` | 端子を持つ部品の電源の電圧。名前の横に出ます |

部品の行の終わりには、次の 3 つを付けられます。

- `"説明"`：記号の横に出る短い説明。
- `max 30mA`：最大定格。電流（A）、かかる電圧（V）、発熱（W）を単位つきで書きます。いくつでも並べられます。
- `assumed`：実際に置いた部品ではなく、仮定したもの。配線の容量などに使い、点線で描きます。

値は `4.7k` `4k7` `100n` `100nF` のように書きます。`m` はミリ、`M` はメガです。

### 端子

| 種類 | 動き |
|---|---|
| `input` | 読むだけ。電流は流れません |
| `output` | High か Low を出します |
| `open-drain` | GND へ引くか、離すかのどちらか |
| `analog` | 電圧を数として読みます。`pin MCU.ADC NET analog 12bit` なら、0 V で 0、部品の電源の電圧で 4095。ビット数を書かないと 12 です |
| `power` | 部品が電源や GND を受ける端子。電流は計算に入れません |

`part` の電圧は、その部品の `output` の High と、読みの High と Low を決めます。端子ごとに変えるには、`pin` の行に電圧を書きます（例：`pin SENSOR.OUT SIG output 50 5V`。50 は出力の抵抗）。`open-drain` には、引く時の抵抗を書けます。

`input`、`analog`、`power` は、電源や GND に直接つなげます（例：`pin SENSOR.AD0 GND input`、`pin SENSOR.VDD VDD power`）。

### ロジック IC

`part` の行に型番を書くと、中の働きまで計算します。`output` の端子は、`input` の端子の High と Low に従って動きます。

```text
part SR1  3.3V 74HC595
pin SR1.SER    DATA   input
pin SR1.SRCLK  CLK    input
pin SR1.RCLK   LATCH  input
pin SR1.QA     QA     output
```

| 型番 | 働き | 入力 | 出力 |
|---|---|---|---|
| `74HC595` | 1 本の線で順に受け取り、まとめて出す | `SER` `SRCLK` `RCLK`（`OE` `SRCLR`） | `QA`〜`QH` `QH'` |
| `TPIC6B595` | 同じ。出力は、GND へ引くだけの `open-drain` で、大きな電流を流せる | `SER` `SRCK` `RCK`（`G` `SRCLR`） | `DRAIN0`〜`DRAIN7` `SEROUT` |
| `74HC165` | まとめて取り込み、1 本の線で順に渡す | `SH/LD` `CLK`（`INH` `SER` `A`〜`H`） | `QH` `QH'` |
| `74HC138` | 3 本の線で、8 つのうち 1 つを Low にする | `A` `B` `C`（`G1` `G2A` `G2B`） | `Y0`〜`Y7` |
| `CD4017` | クロックのたびに、10 のうち 1 つを順に High にする | `CLK`（`INH` `CLR`） | `Q0`〜`Q9` `CO` |
| `74HC00` `74HC02` `74HC08` `74HC32` `74HC86` | ゲート 4 つ。順に NAND、NOR、AND、OR、XOR | `1A` `1B`〜`4A` `4B` | `1Y`〜`4Y` |
| `74HC04` `74HC14` | 反転 6 つ。`74HC14` は、境目が 2 つある（シュミットトリガー） | `1A`〜`6A` | `1Y`〜`6Y` |
| `74HC125` `74HC126` | 4 本をそのまま出す。`OE` が High の間（`74HC126` は Low の間）は離す | `1A`〜`4A`（`1OE`〜`4OE`） | `1Y`〜`4Y` |
| `74HC540` `74HC541` | 8 本を出す。`74HC540` は反転する | `A1`〜`A8`（`OE1` `OE2`） | `Y1`〜`Y8` |
| `74HC245` | 8 本をどちら向きにも通す。`DIR` が High なら `A` から `B` | `DIR`（`OE`） | `A1`〜`A8` `B1`〜`B8` |
| `74HC573` `74HC574` | 8 bit を覚える。`LE` が Low の間、または `CLK` が上がった時から | `LE` か `CLK`（`OE` `D1`〜`D8`） | `Q1`〜`Q8` |
| `74HC74` | フリップフロップ 2 つ | `1D` `1CLK` `2D` `2CLK`（`1PRE` `1CLR` `2PRE` `2CLR`） | `1Q` `1Q'` `2Q` `2Q'` |
| `74HC164` | 1 本の線で順に受け取り、すぐに出す | `A` `CLK`（`B` `CLR`） | `QA`〜`QH` |
| `74HC161` `74HC163` | 15 まで数える。`CLR` はすぐに（`74HC163` はクロックで）効く | `CLK`（`CLR` `LOAD` `ENP` `ENT` `A`〜`D`） | `QA`〜`QD` `RCO` |
| `74HC393` | 15 まで数えるものが 2 つ | `1CLK` `2CLK`（`1CLR` `2CLR`） | `1QA`〜`1QD` `2QA`〜`2QD` |
| `74HC4040` | 4095 まで数える | `CLK`（`CLR`） | `QA`〜`QL` |
| `74HC139` | 4 つのうち 1 つを Low にする。2 組 | `1A` `1B` `2A` `2B`（`1G` `2G`） | `1Y0`〜`1Y3` `2Y0`〜`2Y3` |
| `74HC151` | 8 つのうち 1 つを出す | `A` `B` `C`（`G` `D0`〜`D7`） | `Y` と、反転した `W` |
| `74HC157` | 2 つのうち 1 つを出す。4 組。`A/B` が High なら `B` | `A/B` `1A` `1B`〜`4A` `4B`（`G`） | `1Y`〜`4Y` |
| `CD4511` | High で光る 7 セグメントに数字を出す | `A`〜`D`（`LT` `BI` `LE`） | `a`〜`g` |

かっこの中の端子は書かなくてもかまいません。部品が働く側の値とみなし、データは Low とみなします。使わない出力も省けます。`74HC245` の `A` と `B` は、`DIR` の向きに合わせて `input` か `output` と書きます。

`74HCT125` のように間に `T` があれば、入力は電源の半分ではなく、0.8 V と 2 V で切り替わります。3.3 V の MCU から 5 V の部品へ送る時に使えます。ほかの文字の違いでは、働きは変わりません。

### 555 タイマー

端子をすべて使うなら、555 も `part` で描けます。型番は `NE555`（`NJM555` と `LM555` も同じ）か `LMC555` です。

```text
part U1   5V NE555
pin U1.TRIG   CAP   input
pin U1.THRES  CAP   input
pin U1.RESET  EN    input
pin U1.DISCH  DIS   open-drain
pin U1.CONT   CONT  analog
pin U1.OUT    OUT   output
```

`RESET` は 0.7 V を下回ると働きます。書かなければ、電源につないだものとみなします。`TRIG` は `CONT` の半分、`THRES` は `CONT` の電圧で切り替わります。`CONT` に何もつながなければ、電源の 2/3 です。

### AD 変換 IC

`MCP3208`、`MCP3204`、`MCP3008`、`MCP3004` は、`CLK` `DIN` `CS` に送られたとおりに入力を読み、その数を `DOUT` に 1 ビットずつ返します。`CH0` からの入力は `analog`、`DOUT` は `output` です。`VREF` を `power` の端子として電源につなぐと、その電圧までを読みます。書かなければ `part` の電圧までです。

### アナログの電圧を切り替える IC

`74HC4051` は 8 つから 1 つ、`74HC4052` は 4 つから 1 つを 2 組、`74HC4053` は 2 つから 1 つを 3 組選んで、つなぎます。

```text
part U1   3.3V 74HC4051
pin U1.A   A    input
pin U1.B   B    input
pin U1.C   GND  input
pin U1.X0  IN0  input
pin U1.X1  IN1  input
pin U1.X   ADC  output
```

| 型番 | 選ぶ入力 | 端子 |
|---|---|---|
| `74HC4051` | `A` `B` `C` | `X0`〜`X7` と `X` |
| `74HC4052` | `A` `B`（2 組とも同じ） | `X0`〜`X3` と `X`、`Y0`〜`Y3` と `Y` |
| `74HC4053` | `A` が `X`、`B` が `Y`、`C` が `Z` を選ぶ | `X0` `X1` と `X`、`Y0` `Y1` と `Y`、`Z0` `Z1` と `Z` |

端子の名前は、会社によって違います。`X` を `output`、つなぐ先を `input` と書くか、その逆に書きます。電流はどちら向きにも流れます。`INH` を High にすると、すべて切り離します。書かなければ GND につないだものとします。`VEE` は GND とみなします。

### 色を送る LED

`WS2812B`（`WS2811`〜`WS2813`、`SK6812` も同じ）は、1 本の線で色を受け取り、その後に来た分を次の LED へ渡します。

```text
part MCU   3.3V
part U1    5V 74HCT125
part LED1  5V WS2812B
part LED2  5V WS2812B
pin MCU.D6    DATA  output
pin U1.1A     DATA  input
pin U1.1Y     D5V   output
pin LED1.DIN  D5V   input
pin LED1.DOUT NEXT  output
pin LED2.DIN  NEXT  input

@drive
  time 200u
  MCU.D6 ws2812 5u 0xFF4000 0x0040FF
```

光っている色は、`DIN` の所に描きます。この入力は、データシートのとおり、電源の 70 % を超えると High、30 % を下回ると Low です。

### LED を順に光らせる IC

`MAX7219` は、7 セグメント LED 8 桁か、8×8 の LED を、SPI で受け取ったとおりに光らせます。

```text
part U1  5V MAX7219
pin U1.LOAD  LOAD  input
pin U1.CLK   SCK   input
pin U1.DIN   MOSI  input
pin U1.V+    V5    power
pin U1.ISET  ISET  analog
pin U1.SEGA  A     output
pin U1.SEGB  B     output
pin U1.DIG0  D0    output
R4    V5  ISET  28k
LED1  A   D0    1.8V
LED2  B   D0    1.8V
```

端子は、セグメントが `SEGA`〜`SEGG` と `SEGDP`、桁が `DIG0`〜`DIG7`、次の IC へ渡すのが `DOUT` です。使うものだけを書きます。`ISET` と `V+` の間には、電流を決める抵抗が要ります。`LOAD` が High になった時に、その前の 16 bit を、番地と中身として受け取ります。

| 番地 | 中身 |
|---|---|
| `0x01`〜`0x08` | 0〜7 桁目に出すもの |
| `0x09` | 桁ごとに、数字として読む（1）か、1 bit ずつセグメントに出す（0、上から DP、A、B、…、G）か |
| `0x0A` | 明るさ。`0x00`〜`0x0F` |
| `0x0B` | 使う桁の数 − 1 |
| `0x0C` | `0x01` で光らせる。初めは消えている |
| `0x0F` | `0x01` ですべてを光らせる（試験用） |

LED は、キーマトリクスのように、格子に並べて描きます。

### 数を電圧にする IC

`MCP4725` は、0〜4095 の数を、`VOUT`（`output`）の電圧にします。電源の電圧が 4096 にあたります。数は 2 バイトで書きます（例：1024 なら `write 0x60 0x04 0x00`）。`A0` を High にすると、番地は `0x61` です。初めは、新品の記憶にある 2048 です。

次の IC は、`SCK` `SDI` `CS` の SPI で 16 bit を受け取ります。上の 4 bit は設定で、順に、どちらの出力か、使わない桁、倍率（0 なら 2 倍）、出力を使うかです。残りが、上の桁からの数です。出力は、`CS` が High になった時に変わります。`LDAC` を描けば、それに従います。

| 型番 | 出力 | 一番上の電圧 |
|---|---|---|
| `MCP4901` `MCP4911` `MCP4921`（8、10、12 bit） | `VOUT` | `VREF`（`power` で電源につなぐ）の電圧 |
| `MCP4902` `MCP4912` `MCP4922` | `VOUTA` `VOUTB` | `VREFA` と `VREFB` の電圧 |
| `MCP4802` `MCP4812` `MCP4822` | `VOUTA` `VOUTB` | 中にある 2.048 V |

### I2C で端子を増やす IC

`MCP23017` は、I2C で送られたとおりに 16 本の端子を動かし、読まれた値を返します。

```text
part MCU  3.3V
part U1   3.3V MCP23017
pin MCU.SDA  SDA  open-drain
pin MCU.SCL  SCL  open-drain
pin U1.SDA   SDA  open-drain
pin U1.SCL   SCL  input
pin U1.GPA0  LED  output
pin U1.GPB0  BTN  input

@drive
  MCU.SCL MCU.SDA i2c 20u 100kHz write 0x20 0x00 0xFE
```

`GPA0`〜`GPA7` と `GPB0`〜`GPB7` は、使い方に合わせて `output` か `input` と書きます。実物と同じく、どれも初めは入力です。`output` と書いた端子も、`IODIRA`（0x00）か `IODIRB`（0x01）の、その端子の桁に 0 を送るまでは働きません。`input` と書いた端子は、何を送っても出力になりません。

番地は `A0` `A1` `A2` で決まります。書かない端子は GND につないだものとし、3 つとも書かなければ `0x20` です。`RESET` は、書かなければ電源につないだものとします。`INTA` と `INTB` はありません。

`PCF8574` の `P0`〜`P7` には、向きの設定がありません。0 を書いた端子は GND へ引き、1 を書いた端子は離して、読めるようになります（例：`write 0x20 0xFE`、`read 0x20 1`）。初めはどれも 1 です。`INT` は `open-drain` で、入力が前に読んだ時と違う間 Low になります。番地は `0x20`（`PCF8574A` は `0x38`）に、`A0`〜`A2` を足したものです。

### PWM を出し続ける IC

`PCA9685` は、I2C で送られたとおりに、`LED0`〜`LED15`（`output`）から PWM を出し続けます。番地は `0x40` に `A0`〜`A5` を足したものです。初めは止まっているので、`0xFE` に周期を書き、`0x00` で動かしてから、`0x06` からの、出力ごとに 4 つある番号へ書きます。`EXTCLK` と、すべての IC に共通の番地はありません。

```text
part U1   3.3V PCA9685
pin U1.SDA   SDA   open-drain
pin U1.SCL   SCL   input
pin U1.LED0  PWM0  output

@drive
  time 45m
  MCU.SCL MCU.SDA i2c 100u 400kHz write 0x40 0xFE 0x79
  MCU.SCL MCU.SDA i2c 200u 400kHz write 0x40 0x00 0x20
  MCU.SCL MCU.SDA i2c 800u 400kHz write 0x40 0x06 0x00 0x00 0x33 0x01
```

### 記憶の IC

`24LC64`、`24LC256`、`24LC512` は、I2C で書いたものを覚えます。番地（`0x50` に `A0`〜`A2` を足したもの）の後に、場所を 2 バイトで送り、中身を続けます（例：`write 0x50 0x00 0x10 0x41`）。読む時は、場所を書いてから `read` を続けます（例：`write 0x50 0x00 0x10 read 0x50 1`）。書いた後の 5 ms は返事をしません。`WP` が High だと、返事はしますが、中身は変わりません。中身は初めの 128 バイトだけで、初めはどれも `0xFF` です。

### 電池を充電する IC

`MCP73831` は、リチウムイオン電池を 4.2 V まで充電します。電流は、`PROG` から GND への抵抗で決まり、1000 ÷ 抵抗（Ω）が電流（A）です。`STAT` は、充電の間は Low、終わると High です。`MCP73832` の `STAT` は、終わると離すので、`open-drain` と書きます。

```text
part U2  MCP73831
pin U2.VDD   VCC   power
pin U2.STAT  STAT  output
pin U2.PROG  PROG  analog
pin U2.VBAT  VB    output
R21   PROG GND 5k
BAT2  VB   GND 3.7V 0.2
```

`TP4056` は、1200 ÷ 抵抗（Ω）の電流（A）で、最大 1 A まで充電します。端子は `VCC`（`power`）、`CE`（`input`、High で充電する）、`PROG`（`analog`）、`BAT`（`output`）、`CHRG` と `STDBY`（`open-drain`）です。`CHRG` は充電の間に、`STDBY` は終わると、Low に引きます。

### 電池を守る IC

`DW01A` は、1 つのリチウムイオン電池を見張り、使いすぎ、充電しすぎ、流しすぎの時に、外の N チャネルの MOSFET を切ります。

| 端子 | 書き方 | 働き |
| --- | --- | --- |
| `VCC` | `power` | 電池の電圧。470 Ω と 0.1 µF を通してつなぐ |
| `CS` | `analog` | MOSFET 2 つに残る電圧。1 kΩ を通して、負荷のマイナス側につなぐ |
| `OD` | `output` | 出ていく電流を切る MOSFET のゲート |
| `OC` | `output` | 入ってくる電流を切る MOSFET のゲート |

```text
part U3  DW01A
pin U3.VCC  VC  power
pin U3.CS   CS  analog
pin U3.OD   OD  output
pin U3.OC   OC  output
BAT3  PP  GND  3.7V 50m
R31   PP  VC   470
C31   VC  GND  100n
M31   MID OD   GND  1V 50m
M32   MID OC   PM   1V 50m
R32   PM  CS   1k
```

負荷は、`PP` と `PM` の間につなぎます。

### リセット IC

`MCP100` は、電源が十分な電圧になってからしばらくたつまで、`RESET` を Low にして MCU を止めます。`MCP101` は、High で止めます。型番の後の数字が電圧を表し、`270` `300` `315` `450` `460` `475` `485` があります。

```text
part U1  3V MCP100-270
pin U1.VDD    VDD  power
pin U1.RESET  RST  output
```

### I2C のセンサー、AD 変換、時計の IC

`ADT7410` は温度を、`SHT31` は温度と湿度を、`MCP3425` は 2 つの入力の差を、`DS3231` は時刻を、I2C で返します。

```text
part U1   3.3V ADT7410 25C
pin U1.SDA   SDA  open-drain
pin U1.SCL   SCL  input
part U2   3.3V MCP3425
pin U2.SDA   SDA  open-drain
pin U2.SCL   SCL  input
pin U2.VIN+  P    analog
pin U2.VIN-  M    analog

@drive
  MCU.SCL MCU.SDA i2c 5u 100kHz read 0x48 2

@show
  slider U1 -40C..125C
```

- `ADT7410` の温度は `part` の行に書き、`slider` で動かせます。書かなければ 25 ℃ です。番地は `A0` と `A1` で決まり、書かなければ `0x48` です。`INT` と `CT` はありません。
- `SHT31` の温度と湿度は、`part U1 3.3V SHT31 25C 50%` のように書きます。書かなければ 25 ℃ と 50 % で、温度は `slider` で動かせます。番地は、`ADDR` が Low なら `0x44`、High なら `0x45` です。`0x24` で始まる測定の命令だけに応えます。測り終わるまでは、読んでも返事をしません。`SHT30` と `SHT35` も同じ動きです。
- `DS3231` の番地は `0x68` です。時刻、2 つのアラーム、温度と、`INT/SQW` から出す合図（1 Hz〜8.192 kHz）を扱います。`INT/SQW` は `open-drain` です。
- `MCP3425` の番地は `0x68` です。`VIN-` は、書かなければ GND につないだものとします。送った 1 バイトで、桁の数（12、14、16 bit）と倍率（1、2、4、8 倍）が決まります。

### 2 本の線の差で送る IC

`MAX485` は RS-485、`MCP2561` は CAN の IC です。どちらも、2 本の線の電圧の差で送り、差を見て受けます。

```text
part U1   5V MAX485
pin U1.DI   DI   input
pin U1.DE   DE   input
pin U1.RE#  DE   input
pin U1.A    A    output
pin U1.B    B    output
part U2   5V MCP2561
pin U2.TXD   TXD   input
pin U2.RXD   RXD   output
pin U2.CANH  CANH  output
pin U2.CANL  CANL  output
```

- 2 本の線の端子（`A` と `B`、`CANH` と `CANL`）は、送ることがあれば両方を `output`、受けるだけなら両方を `input` と書きます。`output` と書いても、送っていない間は線を離し、受けます。
- `MAX485` は、`DE` が High の間送り、`RE#` が Low の間 `RO` に出します。`DI` が High なら `A` を高く、Low なら `B` を高くします。
- `MCP2561` は、`TXD` が Low の間だけ 2 本を引き離します。その間、線につながるどの IC の `RXD` も Low です。`STBY` は、書かなければ GND につないだものとします。
- `LTC485` や `MAX3485` のような名前は `MAX485`、`MCP2551` と `MCP2562` は `MCP2561` と同じに扱います。

### ドライバー IC

モーターやリレーを動かす IC も、型番を書けば出力まで計算します。

```text
part DR1  3.3V TB6612FNG
pin DR1.AIN1  X1   input
pin DR1.AIN2  X2   input
pin DR1.PWMA  X3   input
pin DR1.STBY  VDD  input
pin DR1.VM    VCC  power
pin DR1.AO1   M1   output
pin DR1.AO2   M2   output
```

| 型番 | 働き | 入力 | 出力 | 電源 |
|---|---|---|---|---|
| `TB6612FNG` | モーター 2 つを両方向に回す | `AIN1` `AIN2` `PWMA` `BIN1` `BIN2` `PWMB` `STBY` | `AO1` `AO2` `BO1` `BO2` | `VM` |
| `DRV8835` | 同じ。`MODE` を High にすると、`AIN1` が向き、`AIN2` が入り切りになる | `AIN1` `AIN2` `BIN1` `BIN2`（`MODE`） | `AOUT1` `AOUT2` `BOUT1` `BOUT2` | `VM` |
| `TB67H450` | モーター 1 つを両方向に回す | `IN1` `IN2` | `OUT1` `OUT2` | `VM` |
| `L298N` | モーター 2 つを両方向に回す。中身は普通のトランジスターで、ダイオードはない | `IN1` `IN2` `ENA` `IN3` `IN4` `ENB` | `OUT1`〜`OUT4` | `VS` |
| `A4988` | ステッピングモーターを、`STEP` が上がるたびに 1 段回す | `STEP` `DIR` `SLEEP` `RESET`（`MS1` `MS2` `MS3` `ENABLE`） | `OUT1A` `OUT1B` `OUT2A` `OUT2B` | `VBB` |
| `DRV8825` | 同じ。1 段を 32 分の 1 まで細かくできる | `STEP` `DIR` `nSLEEP` `nRESET`（`MODE0` `MODE1` `MODE2` `nENBL`） | `AOUT1` `AOUT2` `BOUT1` `BOUT2` | `VMA` |
| `ULN2003` | 7 つの線を GND へ引く。出力は `open-drain` と書く | `1B`〜`7B` | `1C`〜`7C` | （`COM`） |
| `TBD62083` | 8 つの線を、MOSFET で GND へ引く。出力は `open-drain` と書く | `I1`〜`I8` | `O1`〜`O8` | （`COMMON`） |

入力は、使う出力に関わるものだけを書きます。`VM` は `power` の端子で、出力の High はここから来ます。`ULN2003` の `COM` と `TBD62083` の `COMMON` は、コイルの電圧を逃がすダイオードの行き先です。

`L298N` には、`power` の端子として `VSS`（信号の側の 5 V）も書けます。電流を測る抵抗は、`analog` の `SENSEA` と `SENSEB` につなぎます。書かなければ、どちらも GND につないだとみなします。モーターやコイルには、ダイオードを外に付けます。

`A4988` には、電流を決める `REF` と、電流を測る `SENSE1` `SENSE2` も要ります。どれも `analog` の端子です。`SENSE1` と `SENSE2` は、それぞれ 0.1 Ω ほどの抵抗で GND につなぎます。`DRV8825` では、`AVREF` `BVREF` と `ISENA` `ISENB` です。モーターの巻線は、`L1 A1 B1 2.8m 1.5` のように、抵抗のあるコイルとして書きます。

### DC/DC コンバーターの IC

`MC34063`（`NJM2360` も同じ）は、コイルと組み合わせて、電源より低い電圧も高い電圧も作れます。

```text
part U1   MC34063A
pin U1.SWC  IPK  power
pin U1.SWE  SW   output
pin U1.CT   CT   analog
pin U1.VCC  VIN  power
pin U1.IPK  IPK  input
pin U1.FB   FB   input
```

| 端子 | 働き |
|---|---|
| `SWC` `SWE` | スイッチの両端（コレクターとエミッター）。上のように書くと、電源と線の間のスイッチです。線を GND へ引くスイッチにするなら、`SWC` を `open-drain` と書き、`SWE` は書きません |
| `CT` | 速さを決めるコンデンサーをつなぐ端子 |
| `FB` | 1.25 V と比べる入力 |
| `IPK` | 電流を見る入力。`VCC` より 0.3 V 低くなると、その回のオンを早く終えます。書かなければ、抑えません |

残りの `DRC`（ドライバーのコレクター）は、`SWC` につないだものとみなします。

### マイナスの電圧を作る IC

`TJ7660`（`ICL7660`、`NJU7660` も同じ）は、コンデンサー 2 つで、電源をマイナスにした電圧を作ります。

```text
C8    CP   CM    10u
C9    GND  VNEG  10u
part U1  TJ7660
pin U1.V+    VCC   power
pin U1.CAP+  CP    output
pin U1.CAP-  CM    open-drain
pin U1.VOUT  VNEG  output
```

4 本とも要ります。`LV` と `OSC` はありません。`@drive` には、`time 5m` のように見る長さを書きます。

### USB PD で電圧を頼む IC

`CH224K` は、USB PD の充電器に、9 V や 12 V などを出すよう頼みます。

```text
R20   CFG  GND   24k
part U1  CH224K
pin U1.VBUS  VBUS  output
pin U1.CFG1  CFG   analog
pin U1.PG    PG    open-drain
```

充電器と IC をまとめて 1 つの部品とみなすので、`VBUS` は `output` と書きます。`CFG1` と GND の間の抵抗が 6.8 kΩ なら 9 V、24 kΩ なら 12 V、56 kΩ なら 15 V、何もなければ 20 V です。頼んだ電圧になると、`PG` が GND へ引きます。`CFG2` と `CFG3` で決める使い方と、`VDD` や CC の線は扱いません。

### EN で入り切りする電源

`TCK106AF`、`TCK107AF`、`TCK108AF` は、電源を入り切りするロードスイッチです。`MIC5219` と `RT9080` は、入り切りできるレギュレーターです。

```text
part U1   TCK107AF
pin U1.VIN      V33   power
pin U1.VOUT     V3S   output
pin U1.CONTROL  EN1   input
part U2   RT9080-33GJ5
pin U2.VIN      VCC   power
pin U2.VOUT     VRF   output
pin U2.EN       EN2   input
```

- `CONTROL` か `EN` が High の間オンになります。`TCK108AF` だけは、Low の間オンです。
- `MIC5219` の端子の名前は `IN` `OUT` `EN` です。
- レギュレーターが出す電圧は、型番の `-3.3` や `-33` から読みます。型番にない時は、`part U2 3.3V RT9080` のように書きます。

### USB の電源スイッチ

`CH217` は、USB の差し込み口の電源を入り切りして、流れすぎを防ぐ IC です。

```text
part U1   CH217K
pin U1.VIN    V5    power
pin U1.VOUT   VBUS  output
pin U1.EN#    EN    input
pin U1.FLAG#  OVC   open-drain
pin U1.ISET   SET   analog
R7  SET GND  56k
```

`EN#` が Low の間だけ、`VIN` から `VOUT` へ流します。流せる電流は、`ISET` と GND の間の抵抗で決まります（60000 ÷ 抵抗。22 kΩ が下限）。抑えた状態が 8 ms 続くと、`FLAG#` を Low にします。`FLAG#` は省けます。

### 電流を測る IC

`INA219` は、`VIN+` と `VIN-` の間の電圧と、`VIN-` の電圧を測ります。2 つの端子は `analog` と書きます。動く図では、IC が読む値が端子の横に出ます。`SDA` は `open-drain`、`SCL` と `A0` `A1` は `input` です。通信でやり取りする中身は扱いません。

```text
part CS1  3.3V INA219
pin CS1.VIN+  VCC   analog
pin CS1.VIN-  LOAD  analog
R5  VCC LOAD  0.1
R6  LOAD GND  10
```

### 最大定格

部品の行に `max` を付けると、図に出ます。動く図では、超えた時から部品に赤い印が付き、何をどれだけ超えたかも文で出ます。`part MCU 3.3V max 3.6V 30mA` は、端子 1 本ごとの電圧と電流の最大です。流し出す電流（High の時）と引き込む電流（Low の時）で違うなら、`max High 10mA Low 20mA` と分けて書きます。

電圧は一瞬でも超えれば知らせます。電流と発熱は、超えている時間が合わせて全体の 0.5 % より短ければ知らせません。

## 動き `@drive`

| 書き方 | 意味 |
|---|---|
| `time 60m` | 見る時間の長さ。これだけを書けば、発振回路のようにひとりでに動く回路を動かせます。正弦波だけの回路では、書かなければ 4 周期を見ます |
| `SW1 on 5m..25m 30m..40m` | その間だけオン |
| `MCU.SCL on 3u..4u every 2u times 10` | くり返し |
| `MCU.SCL on 20u..520u` と `MCU.SCL on 1.6m..1.61m every 75u times 8` | 同じ名前の行は、時間が重ならなければ何行でも書けます |
| `SW1 on 5m..25m bounce` | 接点がはね返る（スイッチだけ） |
| `FLASH.DO free 0..10u` | `output` が線を離している時間。`on` とは別の行に書きます |
| `MCU.TX uart 20u 115200 "A"` | UART で送る。始まりの時刻、速さ、送るものの順。送るものは、`"文字"` か、`65` `0x41` `0b01000001` のような 0 から 255 の数を並べます |
| `MCU.SCK MCU.MOSI spi 2u 1MHz 0x9F 0x00` | SPI（モード 0）で送る。クロック、データの順に端子を書きます。3 つ目に CS の端子も書くと、送る間だけ Low にします |
| `MCU.D6 ws2812 5u 0xFF4000 0x0040FF` | 並んだ `WS2812B` に色を送る。始める時刻と、LED 1 つごとの色（赤、緑、青を 2 桁ずつ） |
| `MCU.SCL MCU.SDA i2c 5u 100kHz write 0x20 0x12 0x01` | I2C で書く。`write` の後は、7 bit の番地、送る値の順 |
| `MCU.SCL MCU.SDA i2c 5u 100kHz write 0x20 0x13 read 0x20 1` | 続けて読む。`read` の後は、番地と、受け取るバイト数。番地だけなら、返事があるかを確かめるだけです。途中で止めず、もう一度始めます |

これらで送ったバイトは、その線の波形の上に枠で並びます。計算した電圧から読み取るので、IC の返事も、読めないほど崩れた波形の影響も出ます。SPI の返事は、送る側の `input` のうち、端子か線の名前に `MISO` `DOUT` `SDO` を含むものを読みます。

「オン」は、スイッチなら閉じること、切り替えスイッチなら後に書いた端へ切り替わること、`open-drain` なら GND へ引くこと、`output` と `port` なら High です。1 本の線で 2 つの `output` が同時に High と Low を出すと、警告が出ます。

## 見せ方 `@show`

| 書き方 | 意味 |
|---|---|
| `slider R1 1k..100k` | 値を変えるつまみ。`slider R1 R2 1k..100k` なら一緒に動きます。ボリュームは `slider VR1 0%..100%` のように位置を、フォトカプラは CTR を、レギュレーターは電圧を変えます。電圧源は `slider V1 0V..5V` や `slider V1 -5V..5V` のように電圧を、正弦波なら振れる大きさか、`slider V1 100Hz..10kHz` のように周波数を変えます。矩形波は `slider V1 10%..90%` のように高い時間の割合も変えられます。サーミスターと温度センサーは `slider NTC1 0C..60C` のように温度を、光センサーは `slider LDR1 1lx..1000lx` のように明るさを変えます |
| `slider MCU.PWM 10%..90%` | `every` でくり返す端子の、オンの割合（デューティ比）を変えるつまみ |
| `slider MCU.PWM 1m..9m` | `every` でくり返す端子の、最初にオンになる時刻を変えるつまみ。オンの長さは変わりません |
| `toggle C1` | 部品の有無を切り替えます |
| `wave BTN R1 MCU.SDA` | 波形。線は GND から見た電圧、部品は電流、`input` と `open-drain` の端子は読んだ High と Low、`output` の端子は電流。ないときは全部の線。端子を書かないと、入力の読みは全部出ます |
| `zoom 4m..8m "押した所"` | 大きく見られる所。全体の波形の上に、色と名前で出ます |
| `at 26m "離した所"` | 最初に見せる時刻。`zoom` の名前を付けると、`--still` の図はその所を大きく見せます |
| `note "説明"` | 説明の文 |

`measure` は値を測ります。`max`、`min`、`is` と値を付けると、合っているかを ○ と × で示します。最後に `"見出し"` も付けられます。

| 書き方 | 測るもの |
|---|---|
| `measure rise SDA max 300n` | 立ち上がりの時間（30 → 70 %） |
| `measure low SDA max 0.4` | いちばん低い電圧 |
| `measure high COIL max 40` | いちばん高い電圧 |
| `measure swing OUT 6m..8m max 0.15` | 揺れの幅（いちばん高い電圧といちばん低い電圧の差）。時間を書かないと全体 |
| `measure current L1 min 50m` | いちばん大きい電流。`output` か `open-drain` の端子も書けます |
| `measure falls MCU.IN is 1` | 端子が Low になったと読んだ回数 |
| `measure settle SW1 MCU.IN max 20m` | SW1 を離してから、読みが落ち着くまでの時間 |

## 見た目 `@style` と `@layout`

```text
@style
  lang ja            # この文章の言語
  symbols ansi       # 書かなければ iec
  theme auto         # light、dark、print も

@layout
  SENSOR left        # 部品を左か右に置く
  R1 shift 2,0       # 右へ 2、下へ 0 だけ動かす（1 は 10 px）
  R1.label shift 0,1 # 文字だけを動かす
```

部品は自動で並びます。線がいくつかの先へ分かれる時は、いちばん長く続く先がまっすぐ右へ進み、ほかは下の段に描きます。輪になったつながりや、同じ部品の別の端につないだゲートのように、線を引けない所は、両方の端に同じ名前を書きます。同じ名前の線はつながっています（動くページには、その説明も出ます）。`@layout` は、気になる所だけを直すためのものです。動かせない所を指定すると、警告が出て、その行は使われません。

## ほかの言語 `@text`

ページは、読む人のブラウザーの言語に合わせて切り替わります。その言語がなければ英語になります。アドレスの終わりに `?lang=ja` を付けると、言語を指定して開けます。

「電圧」や「測った値」のような決まった言葉は、日本語、英語、ドイツ語、フランス語、スペイン語、ポルトガル語、韓国語、中国語（簡体字、繁体字）で用意してあります。日本語と英語のほかは、その言語を母語とする人の確認を受けていません。

自分で書いた言葉は、回路の後ろに訳を並べます。

```text
@text en
  title A button and its pull-up
  C1 "capacitance of the wiring"
  MCU.SDA "data"
  zoom "pressed"
  note "The contacts of a button bounce several times."
```

`zoom`、`note`、`measure` の訳は、元の文と同じ順に書きます。

決まった言葉を、その回路だけ別の言い方にもできます。キーの一覧は [lang/ja.json](lang/ja.json) にあります。

```text
@text ja
  word closed "押した"
  word open "離した"
```

## 計算の約束

部品は簡単なモデルで計算します。実物との違いに気をつけてください。使った仮定は、ページと `--still` の図の下にも出ます。

- 抵抗、コンデンサー、コイルの値は、動く回路では必ず書きます。ほかは書かなければ、出力と `open-drain` の抵抗は 50 Ω、LED は 2 V（20 mA の時）、ボリュームの位置は 50 %、hFE は 100、MOSFET のしきい値は 1.5 V、オンの抵抗は 0.1 Ω、JFET が止まる電圧は 2 V、ゲートとソースが同じ電圧の時の電流は 5 mA、トランスのインダクタンスは 10 H です。
- 閉じたスイッチは 1 Ω です。切り替えスイッチは、両方の端に同時には触れません。`bounce` を付けると、1 ms の間どちらにも触れずに動き、着いた側だけではね返ります。リレーの接点は、コイルの電流が決めた値に達するとすぐに動き、その 30 % まで減ると戻ります。動くまでの遅れと、はね返りは扱いません。
- アナログスイッチは、書いた電圧に達するとすぐに閉じ、その 90 % を下回ると開きます。通せる電圧に限りはありません。実物は、自分の電源の電圧の範囲しか通せません。
- フェライトビーズは、コイルと抵抗を並べたものとして計算します。100 MHz で書いた値になります。直流の電流が大きいと効きが落ちることは扱いません。
- ショットキーダイオードの Vf は、10 mA で約 0.3 V です。
- モーターの速さ 100 % は、何も動かしていない時の速さです。速さに比例した電圧を作り、動かす物が重いほど遅くなって電流が増えます。`LOAD1` や `L1` で描いたモーターには、この電圧が入りません。電球とブザーは、いつも同じ抵抗です。点いたばかりの電球に流れる大きな電流は扱いません。
- 内部抵抗を書かない電圧源は 0.01 Ω です。電流源が電流を流せるのは 60 V までです。正弦波と三角波は真ん中から上がる所で、矩形波は低い所から上がる瞬間に始まります。
- 光センサーの抵抗は、明るさが 10 倍になると約 5 分の 1 になります（γ = 0.7）。フォトトランジスターとフォトダイオードの電流は、明るさに比例します。反応の遅れは扱いません。
- ヒューズは、定格の電流で 0.1 V 落ちます。定格を超えると赤い印が付きますが、切れはしません。
- ツェナーダイオードの電圧は、逆向きに 5 mA 流した時の値です。電流が 10 分の 1 になると、約 0.2 V 下がります。TVS ダイオードも同じです。
- 入力は、その線の High の電圧の 70 % で High、30 % で Low と読みます。その間では前の読みを保ちます。High の電圧は、端子に書いた電圧、プルアップの先の電源、出力の電圧の順で決まり、どれもなければ最初に書いた電源です。
- トランジスター、MOSFET、JFET は、40 V を超えると耐えられずに電流を流します。
- IGBT は、オンの間も約 0.8 V が残り、電流が増えるとその分だけ上がります。逆向きには流れず、600 V まで耐えます。ゲートの容量と、切る時に少し遅れて止まる電流は扱いません。
- サイリスターとトライアックは、オンの間も両端に約 0.9 V が残ります。600 V まで耐えます。急な電圧の変化で勝手にオンになることと、電流を止めた直後の回復の遅れは扱いません。
- 基準電圧 IC の両端は、約 1.9 V より低くなりません。働くために要る最小の電流（TL431 なら約 1 mA）は扱わないので、抵抗は余裕を見て決めてください。
- オペアンプは、入力の差を最大 10 万倍にします。周波数が高いほど倍率は下がり、1 MHz で 1 倍になります。出力の抵抗は 10 Ω で、`out` を書かなければ電源の電圧いっぱいまで動きます。入力に電流は流れません。入力のずれ（オフセット）と、出力電流の限界は扱いません。倍率の決まった増幅器（`AMP1`）は、1 MHz までついていき、入力の電圧が電源より高くても働きます。
- 論理ゲートは、電源の半分の電圧を境に切り替わります。`schmitt` を付けると、上がる時は 60 %、下がる時は 35 % が境目です。出力の抵抗は 50 Ω です。
- フリップフロップの出力は、初めは Low です。実物では、電源を入れた直後の出力は決まっていません。クロックは電源の半分を超えると High です。555 タイマーは CMOS 版と同じく電源の電圧いっぱいまで動き、`DIS` は 10 Ω で引きます。どちらも出力の抵抗は 50 Ω で、遅れは扱いません。
- `NE555` の High は、1 mA で電源より 1.3 V 低く、100 mA で 1.6 V 低くなります。Low は 20 Ω、`DISCH` は 19 Ω です。`LMC555` は High が 150 Ω、Low が 38 Ω、`DISCH` が 15 Ω です。どれも、データシートの 5 V の代表値に合わせました。入力の電流と、切り替わりの遅れは扱いません。
- ロジック IC の入力は、電源の半分を超えると High です。`74HC14` は上がる時に 60 %、下がる時に 35 %、`74HCT` は 2 V と 0.8 V で切り替わります。中に覚えているものは、初めはすべて Low です。出力の抵抗は 50 Ω で、遅れと、電源の電圧の範囲は扱いません。
- ドライバー IC の抵抗とダイオードは、データシートの代表値です。1 つの出力は、`TB6612FNG` が 0.25 Ω、`DRV8835` が約 0.15 Ω、`TB67H450` が 0.3 Ω で、ダイオードは 1 A で 1 V です。`ULN2003` は、100 mA で約 0.9 V が残ります。過熱や過電流で止まる働きと、`TB67H450` の電流を抑える働きは扱いません。
- `INA219` は、差を 10 µV ずつ ±320 mV まで、電圧を 4 mV ずつ 26 V まで読みます。誤差と、測るのにかかる時間は扱いません。
- AD 変換 IC は、クロックの決まった瞬間の電圧を、そのまま数にします。取り込みにかかる時間と誤差は扱いません。
- `SHT31` が返すのは、測るように頼まれた瞬間の値です。測るのにかかる時間はデータシートの最大の値（15 ms、6 ms、4 ms）で、誤差は扱いません。`0x2C` で始まる命令（測り終わるまで SCL を引いて待たせる）、くり返して測る命令、ヒーター、`ALERT` はありません。
- `DS3231` の時刻は、見始めた時に 2000 年 1 月 1 日の 0 時ちょうどで、ずれなしに進むとみなします。`VBAT`、`32kHz`、`RST` はありません。
- `ADT7410` と `MCP3425` は、読まれた瞬間の値を返します。測るのにかかる時間（`ADT7410` は 240 ms、`MCP3425` は 12 bit で約 4 ms、16 bit で約 67 ms）と誤差は扱いません。
- `WS2812B` は、0.6 µs より長い High を 1、短い High を 0 と読み、50 µs 途切れた所で色を変えます（新しいものは 280 µs 待ちます）。使う電流、遅れ、電源の電圧の範囲は扱いません。`@drive` は、1 bit を 1.25 µs とし、1 なら 0.85 µs、0 なら 0.4 µs の間 High にします。
- `MCP4725` の出力の抵抗は 1 Ω で、止めている間は GND へ 1 kΩ、100 kΩ、500 kΩ のどれかです。数が届くとすぐに変わります（実物では落ち着くまで約 6 µs）。電源を切っても残る記憶と、誤差は扱いません。
- `MCP4921` などの出力の抵抗も 1 Ω とみなします。止めている間は GND へ 500 kΩ です。実物では、落ち着くまで約 4.5 µs かかります。出力は、電源の電圧を超えません。
- `PCF8574` の離した端子には、33 kΩ のプルアップがあるとみなします（3.3 V で 0.1 mA）。データシートにあるのは、0.03〜0.3 mA という範囲だけです。1 を書いた直後に短く強く引く働きと、`INT` の遅れは扱いません。
- `PCA9685` の時計は 25 MHz ちょうどで、見始めた時から数えているとみなします。実物は数 % ずれ、動かし始めた時から数えます。出力の抵抗は 50 Ω で、I2C の区切り（ストップ）で変わります。
- `MCP100` は、データシートの標準の電圧（`270` なら 2.625 V）で働き、0.05 V 上で戻り始めて、350 ms 待ちます。実物では 150〜700 ms です。気づくまでの約 10 µs と、働くのに 1 V 要ることは扱いません。
- `A4988` の電流の上限は、`REF` の電圧 ÷（8 × 測る抵抗）です。1 つの出力は 0.32 Ω、ダイオードは 1.5 A で 1.2 V です。電流は 30 µs だけ切り、入れてから 1 µs は見ません。`ROSC` は VDD につないだとみなします。軸の回り方、回るモーターが起こす電圧、起きるまでの 1 ms、過熱や過電流で止まる働きは扱いません。
- `DRV8825` の電流の上限は、`AVREF` と `BVREF` の電圧 ÷（5 × 測る抵抗）です。電流は 33 µs ごと（30 kHz）に入れ直し、入れてから 3.75 µs は見ません。そのため、電源の電圧が高くて巻線のインダクタンスが小さいと、決めた値を超えることがあります。1 つの出力は 0.2 Ω（25 ℃の値）です。`DECAY` はつながないとみなします。ダイオードの電圧はデータシートに無いので、1 A で 1 V とします。
- `TBD62083` の出力は 2 Ω です。ダイオードは、データシートの最大の 2 V とします。入力は 2.5 V から High、0.6 V までが Low です。入力の電流（実物は 0.1 mA 以下）は扱いません。
- `TPIC6B595` の出力は 4.2 Ω で、離した端子は 50 V に抑えます。入力は、電源の 85 % から High、15 % までが Low です。約 0.5 A で電流を抑える働きは扱いません。中身は、初めはすべて 0 とみなします。
- `L298N` の出力は、1 A を流すと、High では `VS` より約 1.35 V 低く、Low では約 1.2 V 残ります。入力は 2.3 V から High、1.5 V までが Low です。IC が使う電流（数十 mA）と、過熱で止まる働きは扱いません。外にダイオードがないと、実物は壊れます。ここでは、コイルの電圧を 50 V で止めるとみなします。
- 記憶の IC は、書いたものを残すのに、データシートの最大の 5 ms をいつも使います。実物は、もっと早く終わることが多いです。
- `MCP73831` は、名前に `-2AC` が付くもので、標準の値を使います。電源が 3.45 V を超えると働きます。IC が使う電流（約 0.5 mA）と、熱くなると電流を減らす働きは扱いません。電池は、充電しても増えず、書いた電圧のままです。
- `TP4056` も標準の値を使います。電源が 3.8 V を超え、電池より 0.1 V 高いと働きます。電流の式の 1200 は、作った会社や年によって 1000 や 1100 のことがあります。`TEMP` は GND につないだ（温度を見ない）とみなし、書けません。
- `MAX7219` は標準の値を使います。1 桁は 1/6400 秒で、その初めの 1/32 は暗くします。セグメントの電流は、データシートの表（2 V の LED）に合う式で抵抗から求め、9.53 kΩ より小さくしても増えません。セグメントの端子と電源の間が約 1 V より小さくなると減ります。入力は、データシートのとおり 3.5 V を超えると High、0.8 V を下回ると Low です。桁の中身は、初めはすべて 0 とみなします。IC が使う電流は扱いません。
- `DW01A` は標準の値を使います。充電しすぎは 4.3 V を超えて 80 ms、使いすぎは 2.4 V を下回って 40 ms、流しすぎは `CS` が 0.15 V を超えて 10 ms、ショートは 1.35 V を超えて 5 µs で切ります。負荷が外れたことは、流しすぎで切った後の `CS` を中の 20 kΩ で GND に引いて調べるとみなします。この値は資料になく、負荷が約 500 kΩ より大きければ外れたとみなす、という説明に合わせた仮のものです。電池がほとんど空の時に充電を止める働きと、IC が使う電流（約 3 µA）は扱いません。
- `MAX485` は、1 本ごとに 30 Ω で駆動し、各端子に GND への 15 kΩ があります。`A` と `B` の差が 10 mV を上回ると High、−10 mV を下回ると Low と読み、間では前の読みを保ちます。データシートが約束するのは ±200 mV からです。`MCP2561` は 45 Ω で駆動し（60 Ω の両端で 2 V）、各端子に電源の半分への 30 kΩ があります。差が 0.75 V を上回ると `RXD` を Low に、0.65 V を下回ると High にします。どちらも、遅れ、耐えられる電圧、送りすぎを止める働き、線の端での反射は扱いません。
- `MC34063` のスイッチには、1 A を流した時、線と GND の間なら約 1.05 V、電源と線の間なら約 1.5 V が残ります。オンの長さは、データシートの式（`CT` のコンデンサー ÷ 40 µF 秒）に合わせました。放電は、その 6 分の 1 の時間です。切り替わりの遅れと、IC 自身が使う電流は扱いません。
- `74HC4051`、`74HC4052`、`74HC4053` は、選んだ端子どうしを 80 Ω でつなぎます（電源が 4.5 V の時の標準値）。電源が低いほど増えること、切り替わりの遅れ、中の容量は扱いません。
- `TJ7660` は、中の 4 つのスイッチを 5 kHz で切り替えます。1 つ 7 Ω とし、10 µF のコンデンサーで、出力の抵抗がデータシートの標準の 60 Ω になるように合わせました。自分で 100 µA を使います。電源の電圧による違いは扱いません。
- `CH224K` につながる充電器は、はじめ 5 V を出し、100 ms たつと 1 µs に 30 mV の速さで頼んだ電圧へ上げるものとします。実物の時間は充電器によります。抵抗は 0.1 Ω で、流せる電流に限りはなく、頼んだ電圧は必ずもらえます。`CFG1` の抵抗は、データシートにある 3 つのうち一番近い値で読みます。
- `TCK106AF`、`TCK107AF`、`TCK108AF` は、オンの時 63 mΩ（電源が 5 V の時の値）です。オンにしてから約 85 µs 待ち、約 160 µs かけて電圧を上げます（3.3 V の時の値）。電源の電圧による違いは扱いません。オフの時も、出力の方が高ければ、中のダイオードを通って入力へ流れます。`TCK107AF` と `TCK108AF` は、オフの間、出力を 100 Ω で GND へつなぎます。
- `MIC5219` は、入力が出力より 0.1 V + 0.5 Ω × 電流だけ高い必要があり、流せるのは 0.7 A まで、自分で使うのは 80 µA です。`RT9080` は 0.52 Ω × 電流、1.1 A まで、2 µA で、オフの間は出力を 80 Ω で GND へつなぎます。どれも、データシートの代表値に合わせました。熱で止まる働きは扱いません。
- `CH217` はオンの時 70 mΩ です。抑える電流は、出力が 5 V なら決めた値、0 V ならその 60 % とし、間はまっすぐ結びます。電源が 2.2 V に届くまでは働かず、2.0 V を下回ると切れます。`CH213` は 160 mΩ で、1.3 A までに抑えます（出力が 0.95 V より低ければ 0.25 A）。どちらも、熱で止まる働き、オンになる時の遅れ、切れた後に出力を放電する働きは扱いません。
- 型番を書いたレギュレーターは、データシートの代表値に合わせます。`NJU7223` の流せる電流は、最大定格の 0.7 A です。`MCP1703` は、出力をショートした時の 0.4 A です。電流が増えた時に自分で使う電流も増えること（`LP2950` は 100 mA で約 8 mA）と、熱で止まる働きは扱いません。
- 型番のないレギュレーターが自分で使う電流はなく、出せる電流に限りはありません。フォトカプラの LED の Vf は約 1.2 V で、切り替わりの遅れは扱いません。
- トランスに損失はなく、2 つのコイルは完全に結び付いています。直流は伝わりません。鉄心の飽和は扱わないので、コイルの電流はどこまでも増えます。
- MOSFET は、しきい値の少し手前（0.1 V ほど）から、わずかに電流を流し始めます。
- 電源は、いくら電流を流しても電圧が下がりません。
- サーミスターのほかの部品の温度と、部品のばらつきは扱いません。

計算が合っているかは、回路シミュレーターの ngspice と比べて確かめています。部品のモデルをそろえると、動く例の電圧と電流はほぼ一致します。差が目立つのは、MOSFET のゲートがしきい値に近い時です。上に書いた「少し手前から」の分だけ違います。もう 1 つは、オフのトランジスターと LED の間のように、宙に浮いた線の電圧です。ごくわずかな漏れ電流だけで決まるので、当てになりません。コイルとコンデンサーで何十回も揺れ続ける時は、揺れの大きさは合いますが、時刻が少しずつずれます。これは計算の確かめで、実物の部品との比較ではありません。

## まだ描けないもの

描けない回路では、違う図を出す代わりに、エラーで理由を伝えます。

- エミッターかソースに何もつながっていないトランジスター

図は、描いた線からつながりを読み直し、テキストと同じかを確かめてから出します。

## 例

| 回路 | 書いたもの | 図 |
|---|---|---|
| ボタンとプルアップ | [button.glyph](examples/button.glyph) | [SVG](examples/button.svg) |
| はね返りを読まない切り替えスイッチ | [debounce-latch.glyph](examples/debounce-latch.glyph) | [SVG](examples/debounce-latch.svg) |
| 押すたびに点いたり消えたりするボタン | [toggle.glyph](examples/toggle.glyph) | [SVG](examples/toggle.svg) |
| ロータリーエンコーダー | [encoder.glyph](examples/encoder.glyph) | [SVG](examples/encoder.svg) |
| 1 本の端子でボタンを 3 つ | [keys-adc.glyph](examples/keys-adc.glyph) | [SVG](examples/keys-adc.svg) |
| 2 つの電圧を 1 つの端子で読む | [mux.glyph](examples/mux.glyph) | [SVG](examples/mux.svg) |
| キーマトリクス | [key-matrix.glyph](examples/key-matrix.glyph) | [SVG](examples/key-matrix.svg) |
| 押していないキーが見える理由 | [key-ghost.glyph](examples/key-ghost.glyph) | [SVG](examples/key-ghost.svg) |
| キーごとのダイオード | [key-diode.glyph](examples/key-diode.glyph) | [SVG](examples/key-diode.svg) |
| マイコンを動かすために要る部品 | [minimal.glyph](examples/minimal.glyph) | [SVG](examples/minimal.svg) |
| LED | [led.glyph](examples/led.glyph) | [SVG](examples/led.svg) |
| Low で光らせる LED | [led-low.glyph](examples/led-low.glyph) | [SVG](examples/led-low.svg) |
| 1 つの端子に LED を 3 つ | [led-three.glyph](examples/led-three.glyph) | [SVG](examples/led-three.svg) |
| 出力端子の中身 | [output-pin.glyph](examples/output-pin.glyph) | [SVG](examples/output-pin.svg) |
| 分圧 | [divider.glyph](examples/divider.glyph) | [SVG](examples/divider.svg) |
| ボリュームの位置を読む | [pot.glyph](examples/pot.glyph) | [SVG](examples/pot.svg) |
| 調整できる範囲を絞る | [pot-range.glyph](examples/pot-range.glyph) | [SVG](examples/pot-range.svg) |
| 1 本の AD 変換で、いくつもの電圧を読む | [analog-mux.glyph](examples/analog-mux.glyph) | [SVG](examples/analog-mux.svg) |
| サーミスターで温度を読む | [thermistor.glyph](examples/thermistor.glyph) | [SVG](examples/thermistor.svg) |
| 温度センサーの IC で温度を読む | [temperature.glyph](examples/temperature.glyph) | [SVG](examples/temperature.svg) |
| I2C の IC で温度を読む | [temperature-i2c.glyph](examples/temperature-i2c.glyph) | [SVG](examples/temperature-i2c.svg) |
| 暗くなると点くライト | [night-light.glyph](examples/night-light.glyph) | [SVG](examples/night-light.svg) |
| 明るさをフォトトランジスターで読む | [phototransistor.glyph](examples/phototransistor.glyph) | [SVG](examples/phototransistor.svg) |
| ダイオード 3 種類の順電圧 | [diodes.glyph](examples/diodes.glyph) | [SVG](examples/diodes.svg) |
| 指で触れたことを読む | [touch.glyph](examples/touch.glyph) | [SVG](examples/touch.svg) |
| PWM をならす RC フィルター | [rc.glyph](examples/rc.glyph) | [SVG](examples/rc.svg) |
| PWM を 2 段でならす | [rc-two.glyph](examples/rc-two.glyph) | [SVG](examples/rc-two.svg) |
| 2 つの LED が交互に光る | [blink-two.glyph](examples/blink-two.glyph) | [SVG](examples/blink-two.svg) |
| ボルテージフォロワー | [follower.glyph](examples/follower.glyph) | [SVG](examples/follower.svg) |
| 小さな電圧を増幅して読む | [amplify.glyph](examples/amplify.glyph) | [SVG](examples/amplify.svg) |
| 境目でのばたつきを止める | [hysteresis.glyph](examples/hysteresis.glyph) | [SVG](examples/hysteresis.svg) |
| シュミットトリガーで発振させる | [clock.glyph](examples/clock.glyph) | [SVG](examples/clock.svg) |
| 止める条件を回路で足す | [interlock.glyph](examples/interlock.glyph) | [SVG](examples/interlock.svg) |
| 555 タイマーで点滅させる | [timer-blink.glyph](examples/timer-blink.glyph) | [SVG](examples/timer-blink.svg) |
| 押すと、しばらく点いて消えるライト | [timer-once.glyph](examples/timer-once.glyph) | [SVG](examples/timer-once.svg) |
| 555 で音を出し、マイコンで止める | [timer-reset.glyph](examples/timer-reset.glyph) | [SVG](examples/timer-reset.svg) |
| フリップフロップでパルスを数える | [counter.glyph](examples/counter.glyph) | [SVG](examples/counter.svg) |
| 光の小さな電流を電圧に変える | [photodiode.glyph](examples/photodiode.glyph) | [SVG](examples/photodiode.svg) |
| 動く電圧を、読む間だけ止めておく | [sample-hold.glyph](examples/sample-hold.glyph) | [SVG](examples/sample-hold.svg) |
| 周波数で変わる RC フィルター | [filter.glyph](examples/filter.glyph) | [SVG](examples/filter.svg) |
| オペアンプを使う 2 次のフィルター | [filter-op.glyph](examples/filter-op.glyph) | [SVG](examples/filter-op.svg) |
| マイクの小さな信号を増幅して読む | [microphone.glyph](examples/microphone.glyph) | [SVG](examples/microphone.svg) |
| 三角波から PWM を作る | [pwm-make.glyph](examples/pwm-make.glyph) | [SVG](examples/pwm-make.svg) |
| 弱い信号を減らさずに受け取る | [jfet-amplify.glyph](examples/jfet-amplify.glyph) | [SVG](examples/jfet-amplify.svg) |
| 小さな信号で大きな電流を出す | [push-pull.glyph](examples/push-pull.glyph) | [SVG](examples/push-pull.svg) |
| 大きな電流でも信号を崩さない | [push-pull-op.glyph](examples/push-pull-op.glyph) | [SVG](examples/push-pull-op.svg) |
| UART | [uart.glyph](examples/uart.glyph) | [SVG](examples/uart.svg) |
| I2C のプルアップ | [i2c-pullup.glyph](examples/i2c-pullup.glyph) | [SVG](examples/i2c-pullup.svg) |
| I2C の通信 | [i2c-bus.glyph](examples/i2c-bus.glyph) | [SVG](examples/i2c-bus.svg) |
| I2C に部品を 2 つ | [i2c-two.glyph](examples/i2c-two.glyph) | [SVG](examples/i2c-two.svg) |
| センサーのすべての端子 | [sensor-pins.glyph](examples/sensor-pins.glyph) | [SVG](examples/sensor-pins.svg) |
| 1-Wire | [one-wire.glyph](examples/one-wire.glyph) | [SVG](examples/one-wire.svg) |
| USB から書き込みモードで起動させる | [auto-reset.glyph](examples/auto-reset.glyph) | [SVG](examples/auto-reset.svg) |
| SPI | [spi.glyph](examples/spi.glyph) | [SVG](examples/spi.svg) |
| SPI に部品を 2 つ | [spi-two.glyph](examples/spi-two.glyph) | [SVG](examples/spi-two.svg) |
| アナログ入力を SPI の IC で増やす | [adc-spi.glyph](examples/adc-spi.glyph) | [SVG](examples/adc-spi.svg) |
| I2C の IC で出力の端子を増やす | [io-expander.glyph](examples/io-expander.glyph) | [SVG](examples/io-expander.svg) |
| I2C の IC で入力の端子を増やす | [io-expander-in.glyph](examples/io-expander-in.glyph) | [SVG](examples/io-expander-in.svg) |
| 向きを決めずに使える端子を I2C で増やす | [io-expander-quasi.glyph](examples/io-expander-quasi.glyph) | [SVG](examples/io-expander-quasi.svg) |
| 電源が下がったら MCU を止める | [reset-ic.glyph](examples/reset-ic.glyph) | [SVG](examples/reset-ic.svg) |
| I2C の AD 変換 IC で、小さな差を読む | [adc-i2c.glyph](examples/adc-i2c.glyph) | [SVG](examples/adc-i2c.svg) |
| I2C で好きな電圧を作る | [dac-i2c.glyph](examples/dac-i2c.glyph) | [SVG](examples/dac-i2c.svg) |
| 電源を切っても残る記憶を、I2C で使う | [eeprom.glyph](examples/eeprom.glyph) | [SVG](examples/eeprom.svg) |
| 温度と湿度を、測り終わるのを待って読む | [humidity.glyph](examples/humidity.glyph) | [SVG](examples/humidity.svg) |
| 時計の IC で、1 秒ごとの合図を作る | [rtc.glyph](examples/rtc.glyph) | [SVG](examples/rtc.svg) |
| SPI の DA 変換 IC で波を作る | [dac-spi.glyph](examples/dac-spi.glyph) | [SVG](examples/dac-spi.svg) |
| I2C でサーボを何台も動かす | [servo-i2c.glyph](examples/servo-i2c.glyph) | [SVG](examples/servo-i2c.svg) |
| 1 本の線で、つないだ LED の色を変える | [ws2812.glyph](examples/ws2812.glyph) | [SVG](examples/ws2812.svg) |
| 7 セグメント LED を順に光らせる | [max7219.glyph](examples/max7219.glyph) | [SVG](examples/max7219.svg) |
| RS-485 で、雑音のある所を通す | [rs485.glyph](examples/rs485.glyph) | [SVG](examples/rs485.svg) |
| CAN で、2 台が同時に送る | [can.glyph](examples/can.glyph) | [SVG](examples/can.svg) |
| 速い信号の揺れを抵抗で抑える | [damping.glyph](examples/damping.glyph) | [SVG](examples/damping.svg) |
| 端子 3 本で LED をいくつも光らせる | [shift-out.glyph](examples/shift-out.glyph) | [SVG](examples/shift-out.svg) |
| 端子 3 本でボタンをいくつも読む | [shift-in.glyph](examples/shift-in.glyph) | [SVG](examples/shift-in.svg) |
| 3.3 V と 5 V の I2C をつなぐ | [i2c-shift.glyph](examples/i2c-shift.glyph) | [SVG](examples/i2c-shift.svg) |
| 5 V の信号を 3.3 V で受ける | [level-down.glyph](examples/level-down.glyph) | [SVG](examples/level-down.svg) |
| 端子を高い電圧から守る | [zener.glyph](examples/zener.glyph) | [SVG](examples/zener.svg) |
| プラスにもマイナスにも振れる線を守る | [tvs.glyph](examples/tvs.glyph) | [SVG](examples/tvs.svg) |
| 24 V の信号を切り離して受ける | [optocoupler.glyph](examples/optocoupler.glyph) | [SVG](examples/optocoupler.svg) |
| LED の電流を一定に | [led-constant.glyph](examples/led-constant.glyph) | [SVG](examples/led-constant.svg) |
| 部品 1 つで LED の電流をそろえる | [jfet-constant.glyph](examples/jfet-constant.glyph) | [SVG](examples/jfet-constant.svg) |
| 1 つの端子で 2 つを入り切り | [two-switches.glyph](examples/two-switches.glyph) | [SVG](examples/two-switches.svg) |
| 赤外線リモコンの LED | [ir.glyph](examples/ir.glyph) | [SVG](examples/ir.svg) |
| リレー | [relay.glyph](examples/relay.glyph) | [SVG](examples/relay.svg) |
| リレーを IC で動かす | [relay-ic.glyph](examples/relay-ic.glyph) | [SVG](examples/relay-ic.svg) |
| 3.3 V の電源だけで、リレーを動かす | [relay-mos.glyph](examples/relay-mos.glyph) | [SVG](examples/relay-mos.svg) |
| 押した後も動き続けるリレー | [relay-hold.glyph](examples/relay-hold.glyph) | [SVG](examples/relay-hold.svg) |
| 12 V の部品を、3 本の線で 8 個まで入り切りする | [shift-sink.glyph](examples/shift-sink.glyph) | [SVG](examples/shift-sink.svg) |
| 交流のランプの明るさを変える | [triac.glyph](examples/triac.glyph) | [SVG](examples/triac.svg) |
| 高い電圧のヒーターを IGBT で入り切りする | [igbt.glyph](examples/igbt.glyph) | [SVG](examples/igbt.svg) |
| モーターが回り始める時の電流 | [motor-start.glyph](examples/motor-start.glyph) | [SVG](examples/motor-start.svg) |
| モーター | [motor.glyph](examples/motor.glyph) | [SVG](examples/motor.svg) |
| モーターを専用の IC で動かす | [motor-driver.glyph](examples/motor-driver.glyph) | [SVG](examples/motor-driver.svg) |
| 電圧を多く失うモーター用 IC（L298N） | [motor-bipolar.glyph](examples/motor-bipolar.glyph) | [SVG](examples/motor-bipolar.svg) |
| ステッピングモーターを A4988 で回す | [stepper.glyph](examples/stepper.glyph) | [SVG](examples/stepper.svg) |
| スピーカーを鳴らす | [speaker.glyph](examples/speaker.glyph) | [SVG](examples/speaker.svg) |
| スイッチでモーターの向きを選ぶ | [select.glyph](examples/select.glyph) | [SVG](examples/select.svg) |
| モーターの向きを変える H ブリッジ | [h-bridge.glyph](examples/h-bridge.glyph) | [SVG](examples/h-bridge.svg) |
| 12 V のモーターの H ブリッジ | [h-bridge-12v.glyph](examples/h-bridge-12v.glyph) | [SVG](examples/h-bridge-12v.svg) |
| H ブリッジの電流を測る | [h-bridge-sense.glyph](examples/h-bridge-sense.glyph) | [SVG](examples/h-bridge-sense.svg) |
| ゲートの抵抗とダイオード | [gate-diode.glyph](examples/gate-diode.glyph) | [SVG](examples/gate-diode.svg) |
| 電流を測る | [current-sense.glyph](examples/current-sense.glyph) | [SVG](examples/current-sense.svg) |
| 電源側の小さな抵抗で電流を測る | [current-amp.glyph](examples/current-amp.glyph) | [SVG](examples/current-amp.svg) |
| 電流を測る IC を I2C でつなぐ | [current-ic.glyph](examples/current-ic.glyph) | [SVG](examples/current-ic.svg) |
| つまみで LED の電流を決める | [current-set.glyph](examples/current-set.glyph) | [SVG](examples/current-set.svg) |
| 12 V の入り切り | [high-side.glyph](examples/high-side.glyph) | [SVG](examples/high-side.svg) |
| 電源のスイッチ | [power-switch.glyph](examples/power-switch.glyph) | [SVG](examples/power-switch.svg) |
| ボタンで入れ、自分で切る電源 | [soft-latch.glyph](examples/soft-latch.glyph) | [SVG](examples/soft-latch.svg) |
| USB と電池の切り替え | [power-or.glyph](examples/power-or.glyph) | [SVG](examples/power-or.svg) |
| 部品のそばのコンデンサー | [bypass.glyph](examples/bypass.glyph) | [SVG](examples/bypass.svg) |
| アナログの電源からノイズを除く | [bead.glyph](examples/bead.glyph) | [SVG](examples/bead.svg) |
| 交流から直流を作る | [rectifier.glyph](examples/rectifier.glyph) | [SVG](examples/rectifier.svg) |
| トランスとダイオード 4 本で直流を作る | [rectifier-bridge.glyph](examples/rectifier-bridge.glyph) | [SVG](examples/rectifier-bridge.svg) |
| 電圧が上がりすぎたら短絡して守る | [crowbar.glyph](examples/crowbar.glyph) | [SVG](examples/crowbar.svg) |
| 電源が揺れても変わらない電圧を作る | [reference.glyph](examples/reference.glyph) | [SVG](examples/reference.svg) |
| コイン電池で無線を使う | [coin-cell.glyph](examples/coin-cell.glyph) | [SVG](examples/coin-cell.svg) |
| 電源が切れてから止まるまで | [regulator.glyph](examples/regulator.glyph) | [SVG](examples/regulator.svg) |
| 眠っている間の電池は、レギュレーターが減らす | [sleep-regulator.glyph](examples/sleep-regulator.glyph) | [SVG](examples/sleep-regulator.svg) |
| 使わない時はレギュレーターごと切る | [ldo-enable.glyph](examples/ldo-enable.glyph) | [SVG](examples/ldo-enable.svg) |
| EN で電源をゆっくり入れる | [load-switch.glyph](examples/load-switch.glyph) | [SVG](examples/load-switch.svg) |
| 5 V から 3.3 V を作る | [buck.glyph](examples/buck.glyph) | [SVG](examples/buck.svg) |
| DC/DC コンバーターの IC で 12 V から 5 V を作る | [buck-ic.glyph](examples/buck-ic.glyph) | [SVG](examples/buck-ic.svg) |
| DC/DC コンバーターの IC で 5 V から 12 V を作る | [boost-ic.glyph](examples/boost-ic.glyph) | [SVG](examples/boost-ic.svg) |
| 絶縁した電源を作る | [flyback.glyph](examples/flyback.glyph) | [SVG](examples/flyback.svg) |
| コンデンサーで高い電圧を作る | [charge-pump.glyph](examples/charge-pump.glyph) | [SVG](examples/charge-pump.svg) |
| マイナスの電圧を作る | [inverter.glyph](examples/inverter.glyph) | [SVG](examples/inverter.svg) |
| USB Type-C の CC で、もらえる電流を知る | [usb-c.glyph](examples/usb-c.glyph) | [SVG](examples/usb-c.svg) |
| USB PD の充電器から 12 V をもらう | [usb-pd.glyph](examples/usb-pd.glyph) | [SVG](examples/usb-pd.svg) |
| リチウムイオン電池を充電する | [li-ion.glyph](examples/li-ion.glyph) | [SVG](examples/li-ion.svg) |
| 充電中と充電終わりを 2 つの LED で知らせる | [li-ion-leds.glyph](examples/li-ion-leds.glyph) | [SVG](examples/li-ion-leds.svg) |
| リチウムイオン電池を切り離して守る | [li-ion-guard.glyph](examples/li-ion-guard.glyph) | [SVG](examples/li-ion-guard.svg) |
| USB の差し込み口の電源を守る | [usb-port.glyph](examples/usb-port.glyph) | [SVG](examples/usb-port.svg) |
| USB を差した瞬間の高い電圧を抑える | [usb-plug.glyph](examples/usb-plug.glyph) | [SVG](examples/usb-plug.svg) |
| USB の信号線を静電気から守る | [usb-esd.glyph](examples/usb-esd.glyph) | [SVG](examples/usb-esd.svg) |
| 保護素子の容量で USB の信号がなまる | [usb-slow.glyph](examples/usb-slow.glyph) | [SVG](examples/usb-slow.svg) |
| 電源を逆につないでも壊れないようにする | [reverse.glyph](examples/reverse.glyph) | [SVG](examples/reverse.svg) |
| 高すぎる電圧から守って切り離す | [over-voltage.glyph](examples/over-voltage.glyph) | [SVG](examples/over-voltage.svg) |

どの例にも、同じ名前の `.html`（ページ）があります。[examples/index.html](examples/index.html) をブラウザーで開くと、図を見ながら選べます。ページの「この図の書き方」を開くと、図の元のテキストが出ます。

## 開発

```sh
npm test            # すべてのテスト
npm run examples    # examples/ の図とページを作り直す
npm run compare     # 例の計算を ngspice と比べる（ngspice が必要）
```

しくみと、例、言語、部品の種類の足し方は [WireGlyph の中身](docs/inside.ja.md) にあります。

ライセンスは [MIT](LICENSE) です。
