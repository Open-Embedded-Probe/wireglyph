# WireGlyph

[日本語](README.ja.md)

Write a circuit as text; get a schematic that is easy to read and a page where you can try how it behaves.

**[See the examples move](https://open-embedded-probe.github.io/wireglyph/examples/)** · [The order to learn in](https://open-embedded-probe.github.io/wireglyph/examples/path.html) · [Ways compared](https://open-embedded-probe.github.io/wireglyph/examples/ways.html) · [A guide for beginners](https://open-embedded-probe.github.io/wireglyph/examples/guide.html) · [GitHub](https://github.com/Open-Embedded-Probe/wireglyph)

WireGlyph is for cutting a small part out of the circuits around a microcontroller, looking into it and learning how it works. Mains electricity and plain AC circuits are in it too. It is not a tool for making circuit boards.

![Schematic of a button and its pull-up](examples/button.en.svg)

## Using it

Node.js 22 or later is needed.

```sh
npm install
npm run build
node build/src/cli.js examples/button.glyph -o button.svg     # a schematic
node build/src/cli.js examples/button.glyph -o button.html    # a page to try it on
```

A page is one file that needs nothing else, not even a network. Beside the name of each net, the schematic shows its voltage at the time you are looking at in the waves.

| Option | Meaning |
|---|---|
| `-o FILE.svg` / `-o FILE.html` | Where to write. Without it, the SVG goes to standard output |
| `--still` | A circuit that moves as one SVG: schematic, waves and measured values |
| `--theme auto\|light\|dark\|print` | Colours. `print` is grayscale, for paper |
| `--symbols iec\|ansi` | The standard of the symbols: IEC 60617, or ANSI. IEC if it is not given |
| `--source` | The page also shows the text it is made from. The pages of the examples are made with it |
| `--index URL` | The page has a link at its top, back to a list of circuits |
| `--lang en` | Language |

On a page the reader can choose the symbols, the style (light, dark, or grayscale for print) and the language. What is chosen stays in the browser (`localStorage`) and holds for the other pages of the same site.

“Copy the schematic” under the picture copies the schematic alone, without currents and voltages, as an image (PNG). It has the values set with the sliders and the symbols chosen. Its background is white if the style is “Auto” or “Light”. “Save as SVG” makes a file of the same picture. The same buttons under the graph take the waves alone, for the part of the time that is seen, without the line of the time and the values there.

For a sheet to print, use `--still --theme print`. A circuit without a `@drive` section, which says what moves, has curves in place of waves: how the voltages go with the value of a slider. On a page with more than one slider, the one the curves go along is chosen right above them.

## A first circuit

```glyph
title A button and its pull-up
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
```

The first six lines are the connections. `R1 VDD BTN 10k` reads "R1 is 10 kΩ between VDD and BTN". Lines (nets) with the same name are connected. You do not say where anything goes.

From the first line that begins with `@` on, the text is about what moves, what is shown and how it looks. A schematic needs none of it. `#` starts a comment, at the beginning of a line or after a space.

## Connections

| Line | Meaning |
|---|---|
| `title TEXT` | Title |
| `power VDD 3.3` | A supply and its voltage. One under 0 V, as in `power VEE -5`, is drawn at the foot, as GND is |
| `GND` (or `0`) | 0 V. It needs no line of its own |
| `port SIG` | A net that goes on outside the picture |
| `frame "TVS diode" D1 C1` | A dashed frame with a name round some elements. It is for what is really one part, or a cable, drawn as what goes on inside it. With another element among them there can be no frame, so write them one after the other |
| `R1 A B 10k` | Resistor |
| `C1 A B 100n` | Capacitor. `C1 A B 100u polar` is one with a + end, the first named |
| `L1 A B 100m 70` | Coil. The second value is the resistance of its wire |
| `FB1 A B 600` | Ferrite bead. The value is its resistance (impedance) at 100 MHz |
| `D1 A K` | Diode: anode, cathode. With a voltage from 1 V to 60 V, as in `D1 A K 5.1V`, it is a Zener diode, which lets a current through backwards at that voltage. `D1 A K schottky` is a Schottky diode |
| `TVS1 A B 15V` | TVS diode: over that voltage it lets a current through, either way. For one that does so one way only, use a Zener diode, `D1` |
| `VDR1 A B 270V` | Varistor: it carries 1 mA at the voltage given, from 10 V to 2 kV, either way, and suddenly far more beyond it. It takes short high voltages, such as those of lightning on the mains |
| `DIAC1 A B 32V` | Diac: it turns on at the voltage given, from 10 V to 60 V, either way. Then 5 V less is left across it, and it stays on until its current is nearly gone. In a dimmer it turns on a triac |
| `LED1 A K 2V 20mA` | LED: Vf (forward voltage) from its datasheet, and the current it is given at. Without a current, 20 mA |
| `VR1 A W B 10k 30%` | Potentiometer: one end, the wiper, the other end. The values are the resistance from end to end and where the wiper is: at 100 % it is at the end that is named first. Without a place it is at 50 %. `A`, `B` or `C` at the end is the taper, how the resistance goes with the angle: `A`, for volumes, has only 15 % half way, `C` is the same from the other end, and `B`, in proportion, is what it is if you write none |
| `SW1 A B` | Switch |
| `SPDT1 A COM B` | Changeover switch: one end, the moving contact, the other end. It is at the end named first, and at the other while it is on |
| `SW1 A B by L1 50mA` | A contact of a relay: it closes when the coil `L1` has that much current or more. One coil can move any number of them, and an `SPDT1` too |
| `SW1 A B by SEL 1.5V 70` | Analog switch: it closes when the net `SEL` is at that voltage or more. The last value is its resistance while it is closed; without it, 1 Ω. An `SPDT1` with the same is a multiplexer that picks one of two |
| `LOAD1 A B 10mA 3.3V` | A load: anything that takes a current, such as a sensor or a radio, whatever is in it. The values are its current and the voltage it takes it at. It is drawn as a box that says so |
| `MOT1 A B 6V 100mA 1A 50ms` | DC motor. The values are the voltage it is made for, the current it takes at that while it turns, the current it takes while it stands still, and about how long it takes to come up to speed: 50 ms if left out. While it turns it makes a voltage of its own, and its speed is shown in a circuit that moves |
| `LAMP1 A B 100mA 5V` | Lamp, with the values of a load. With a time, as in `LAMP1 A B 100mA 5V 50ms`, it has a filament: about 1/15 of its resistance while it is cold, and that long to come to its full glow. `BZ1` is a buzzer that makes its own tone |
| `SPK1 A B 8` | Speaker, by its resistance |
| `X1 A B 16MHz` | Crystal. It is only drawn: how it swings is not worked out, and no voltage or reading is shown for the nets on it |
| `Q1 C B E 100` | Transistor: collector, base, emitter. The value is hFE. Add `pnp` for a PNP |
| `Q1 C B E DTC143E` | A digital transistor: one with its resistors inside, `DTC123E`, `DTC143E`, `DTC114E`, `DTC124E`, `DTC144E`, `DTC123J`, `DTC143Z` or `DTC114Y`. With `DTA` in the place of `DTC` it is a PNP. Its ends are output, input and GND |
| `M1 D G S 1.5V 50m` | MOSFET: drain, gate, source. The values are the threshold and the resistance when on. Add `pmos` for a P-channel one. It can also stand between two nets, with its gate on a supply. A P-channel and an N-channel one with their drains joined are drawn one over the other |
| `J1 D G S -2V 5mA` | Junction FET (JFET): drain, gate, source. The values are the voltage of its gate at which the current stops, and the current with its gate at the voltage of its source. Add `pjf` for a P-channel one |
| `IGBT1 C G E 5V 1.7V 20A` | IGBT: collector, gate, emitter. The values are the voltage of its gate at which it begins, and what is left across it at that current (with 15 V at its gate). These are what it has if you leave them out |
| `SCR1 A G K 5mA 10mA` | Thyristor: anode, gate, cathode. The values are the current of its gate that turns it on and the one it needs to stay on; these are what it has if they are left out. `TRIAC1 T2 G T1 5mA` is a triac, which carries a current either way |
| `REF1 K R A 2.5V` | Shunt reference such as a TL431: cathode, reference, anode. The value is the voltage its reference terminal is held at. With two names, as in `REF1 K A`, the reference terminal is on the cathode |
| `OP1 OUT IN+ IN- 5V` | Op-amp: output, then its two inputs. The value is its supply, from 0 V up; write `±12V` or `-5V 5V` for one with a negative supply. Without it, the first supply in the text, and from the negative one up if there is one. `out 3.5V` is for one whose output does not come up to its supply, `slew 0.5V/us` for one whose output can change only that fast, and `short 20mA` for one whose output gives no more than that current. With the output on `IN-`, as in `OP1 OUT IN OUT`, it is a voltage follower |
| `CMP1 OUT IN+ IN- 5V` | Comparator. Add `open-drain` for one that only pulls down |
| `AMP1 OUT IN+ IN- 50 3.3V` | An amplifier with a fixed gain, such as a current-sense amplifier: its output is so many times the difference of its inputs. Its supply is written as that of an op-amp. In place of the number it may say which one it is, `INA180A1` to `INA180A4` (20, 50, 100 or 200 times). The `LM386` is for a speaker and amplifies 20 times; `AMP1 OUT IN GND LM386 100 9V` has it do up to 200 |
| `NAND1 OUT A B 3.3V` | Logic gate: output, then its inputs. `NOT` and `BUF` have one input; `AND`, `OR`, `NAND`, `NOR`, `XOR` and `XNOR` have two. Add `schmitt` for one with hysteresis at its inputs, `open-drain` for one that only pulls down |
| `DFF1 Q D CLK NQ 3.3V` | D flip-flop: output, D, clock, and the output that is the opposite. It keeps what D is at the moment its clock goes from Low to High. The opposite output may be left out |
| `TMR1 OUT TRIG THR DIS 5V` | 555 timer: output, trigger, threshold, discharge. It goes High when `TRIG` is under a third of its supply, and Low when `THR` is over two thirds. While it is Low, `DIS` is pulled to GND. `DIS` may be left out. With `NE555` or `LMC555` its output is more like that of the one named. To use `RESET` and `CONT` too, draw it as under "555 timers" below |
| `REG1 OUT IN 3.3V drop 0.3V` | Regulator: output, input. The values are the voltage it gives and how much higher its input has to be. With a name, as in `REG1 OUT IN 3.3V AMS1117`, how much higher that is, the most it gives and what it uses itself are those of that IC. There are `LM1117` (`AMS1117`, `AZ1117` and `LD1117` are the same), the 78 series such as `7805`, `NJU7223`, `LP2950` and `MCP1703`. Its third end is on GND. `REG1 OUT IN ADJ LM317` is one whose voltage two resistors at `ADJ` set: it keeps `OUT` 1.25 V above `ADJ`. An `NJM317`, and those with `ADJ` in their name such as an `LM1117-ADJ`, are written in the same way |
| `TS1 OUT IN MCP9700 25C` | Temperature sensor IC: output, supply. The values are which one it is and how warm it is; it gives a voltage for that. There are `MCP9700`, `MCP9701`, `LM35`, `LM61` and `TMP36`; 25 °C where none is written. Its third end is on GND |
| `ID1 OUT IN CH213` | Ideal diode IC: output, input. It lets a current through one way only, with hardly any voltage lost, and holds back too much of it. It guards against a supply connected the wrong way round. Its third end is on GND |
| `PC1 A K C E 50%` | Optocoupler: anode and cathode of its LED, collector and emitter of its transistor. The value is the CTR, how much of the current in the LED the transistor carries. Without it, 100 % |
| `SSR1 A K C D 5mA zero` | A solid state relay (SSR) or a phototriac: anode and cathode of its LED, then the two ends it switches. The value is the current of the LED that turns it on. With `zero` it turns on only near 0 V, with 20 V or less across it. It may also say what it needs to stay on, as in `5mA 10mA`; without it, 1 mA. With the resistance it has when on, as in `SSR1 A K C D 3mA 50m`, it is one with MOSFETs (a photoMOS relay, an SSR for DC), which switches DC off too |
| `T1 A B C D 10:1 1m` | Transformer: both ends of its first coil, then both ends of its second. `A` and `C` are the ends that go the same way, and have a dot in the picture. The values are the ratio of turns and the inductance of the first coil, which can be left out |
| `CMC1 A B C D 2uH` | Common-mode choke, which two lines go through: `A` goes on to `C`, and `B` to `D`. The value is the inductance of each of its coils. Where only its impedance at 100 MHz is given, 90 Ω comes to about 140 nH |
| `V1 A B 5V` | Voltage source, + first. For what is no supply of the whole circuit, or is to be changed by a slider |
| `V1 A B 1.65V ±1V 1kHz` | A sine wave: the voltage in the middle, how far it goes to either side, how often. Without the first it goes around 0 V. A resistance inside can follow, as in `V1 A B ±9V 50Hz 1`. With an angle, as in `±141V 50Hz -120deg`, the wave is that much ahead, or late where it is negative; three of these make three-phase AC |
| `V1 A B 0V..5V 1kHz square 30%` | A square wave: its lower and its higher voltage, how often, and for what share of the time it is at the higher one. Without that, 50 %. With `triangle`, a triangle wave. `±1V 1kHz square` is understood too |
| `BAT1 A B 3V 10` | Battery, + first: its voltage and the resistance inside |
| `I1 A B 1mA` | Current source: the current goes through it from the first net to the second. It takes a sine wave too, as in `I1 A B 2mA ±1mA 1kHz` |
| `NTC1 A B 10k 25C B3950` | Thermistor: its resistance at 25 °C, how warm it is, and its B constant. Without the last two, 25 °C and 3950 |
| `LDR1 A B 10k 100lx` | Light sensor (CdS cell): its resistance at 10 lx, and the light on it. Without the last, 10 lx |
| `PT1 C E 30uA 300lx` | Phototransistor: collector, emitter. The values are its current at 100 lx, and the light on it. Without the last, 100 lx |
| `PV1 A B 6V 100mA 50%` | Solar cell or panel, + first: its voltage with nothing connected, its current into a short, and how much of the full sun there is (100 % if not given) |
| `PTC1 A B 500mA` | Resettable fuse (PolySwitch). The value is the current it lets through for ever. With too much its own heat raises its resistance, and it comes back once it is cool |
| `E1 A B C D 10` | Voltage source that goes by a voltage elsewhere: it gives 10 times that between C and D. The order is that of SPICE |
| `G1 A B C D 40mS` | Current source that goes by a voltage elsewhere: for each volt between C and D it sends 40 mA from A to B |
| `H1 A B R1 1k`, `F1 A B R1 100` | A voltage and a current source that go by the current through the resistor R1, from its first net to its second: H1 gives 1 V for each mA, F1 carries 100 times as much. Without the name of a resistor `F1` is a fuse |
| `TL1 A B 50 5ns` | Long line (transmission line): its characteristic impedance, and how long a signal takes from end to end, about 5 ns for each metre. Its other wire is GND |
| `PD1 A K 1uA 300lx` | Photodiode: anode, cathode. Its values are the same, and its current goes against its arrow |
| `F1 A B 500mA` | Fuse, and the current it is made for |
| `pin MCU.IN NET input` | A pin of a part |
| `part MCU 3.3V` | The supply voltage of a part with pins. It is shown beside its name |

Three things can follow on the line of an element:

- `"text"`: a short note beside the symbol.
- `max 30mA`: a maximum rating, with its unit: current (A), voltage across it (V) or heat (W). There can be more than one.
- `assumed`: not a component you placed but something you assume, such as the capacitance of the wiring. It is drawn dashed.

Values are written like `4.7k`, `4k7`, `100n` or `100nF`. `m` is milli and `M` is mega.

### Pins

| Kind | What it does |
|---|---|
| `input` | Only reads. It draws no current |
| `output` | Drives High or Low |
| `open-drain` | Pulls to GND or lets go |
| `analog` | Reads a voltage as a number: with `pin MCU.ADC NET analog 12bit`, 0 at 0 V and 4095 at the supply of its part. Without the bits, 12 |
| `power` | Where a part takes its supply or its GND. The current it takes is not worked out |

The voltage of a `part` sets the High of its `output` pins and the levels its High and Low are read by. To change it for one pin, put a voltage on the `pin` line, as in `pin SENSOR.OUT SIG output 50 5V`, where 50 is the resistance of the output. An `open-drain` can be given its resistance when it pulls.

An `input`, an `analog` or a `power` pin can be directly on a supply or GND, as in `pin SENSOR.AD0 GND input` or `pin SENSOR.VDD VDD power`.

### Logic ICs

With the name of one of these on its `part` line, what is inside a part is worked out too: its `output` pins go by the High and Low at its `input` pins.

```text
part SR1  3.3V 74HC595
pin SR1.SER    DATA   input
pin SR1.SRCLK  CLK    input
pin SR1.RCLK   LATCH  input
pin SR1.QA     QA     output
```

| Name | What it does | Inputs | Outputs |
|---|---|---|---|
| `74HC595` | Takes in bits one after the other and shows them all at once | `SER` `SRCLK` `RCLK` (`OE` `SRCLR`) | `QA` to `QH`, `QH'` |
| `TPIC6B595` | The same, with outputs that only pull to GND (`open-drain`), for larger currents | `SER` `SRCK` `RCK` (`G` `SRCLR`) | `DRAIN0` to `DRAIN7`, `SEROUT` |
| `74HC4094` | Takes in bits one after the other and shows them while `STROBE` is High. `QS1` and `QS2` hand them on | `DATA` `CP` (`STROBE` `OE`) | `Q0` to `Q7`, `QS1` `QS2` |
| `74HC165` | Takes in bits all at once and hands them on one after the other | `SH/LD` `CLK` (`INH` `SER` `A` to `H`) | `QH` `QH'` |
| `CD4021` | The same, taking them in while `PL` is High | `PL` `CP` (`DS` `D0` to `D7`) | `Q5` `Q6` `Q7` |
| `74HC138` | Makes one of eight Low, by three bits | `A` `B` `C` (`G1` `G2A` `G2B`) | `Y0` to `Y7` |
| `74HC238` | Makes one of eight High, by three bits | `A` `B` `C` (`G1` `G2A` `G2B`) | `Y0` to `Y7` |
| `CD4017` | Makes one of ten High, the next with each clock | `CLK` (`INH` `CLR`) | `Q0` to `Q9`, `CO` |
| `74HC42` | Makes one of ten Low, by a number of four bits | `A0` to `A3` | `Y0` to `Y9` |
| `74HC148` | Gives the highest number of the inputs that are Low, itself with High and Low turned over | `I0` to `I7` (`EI`) | `A0` `A1` `A2` `GS` `EO` |
| `74HC147` | The same for nine inputs, with 0 where all are High | `A1` to `A9` | `Y0` to `Y3` |
| `74HC00` `74HC02` `74HC08` `74HC32` `74HC86` | Four gates: NAND, NOR, AND, OR, XOR | `1A` `1B` to `4A` `4B` | `1Y` to `4Y` |
| `74HC03` `74HC7266` | Four gates: a NAND that only pulls to GND (its outputs are `open-drain`), and XNOR | The same | The same |
| `74HC10` `74HC11` `74HC27` | Three gates with three inputs: NAND, AND, NOR | `1A` `1B` `1C` to `3A` `3B` `3C` | `1Y` to `3Y` |
| `74HC4075` | Three ORs with three inputs | The same | The same |
| `74HC20` `74HC21` | Two gates with four inputs: NAND, AND | `1A` to `1D`, `2A` to `2D` | `1Y` `2Y` |
| `CD4072` `74HC4002` | Two gates with four inputs: OR, NOR | The same | The same |
| `74HC30` | NAND with eight inputs | `A` to `H` | `Y` |
| `74HC132` | Four NAND gates with two thresholds | `1A` `1B` to `4A` `4B` | `1Y` to `4Y` |
| `74HC04` `74HC14` | Six inverters. Those of the `74HC14` have two thresholds | `1A` to `6A` | `1Y` to `6Y` |
| `74HC05` `74HC07` | Six that only pull to GND (`open-drain`): with a High in a `74HC05`, with a Low in a `74HC07` | The same | The same |
| `74HC4050` | Passes on six lines | The same | The same |
| `74HC125` `74HC126` | Four lines that are let go of with `OE` High, or with it Low in a `74HC126` | `1A` to `4A` (`1OE` to `4OE`) | `1Y` to `4Y` |
| `74HC540` `74HC541` | Passes on eight lines, turned over in a `74HC540` | `A1` to `A8` (`OE1` `OE2`) | `Y1` to `Y8` |
| `74HC240` `74HC244` | Passes on two times four lines, turned over in a `74HC240` | `1A1` to `1A4`, `2A1` to `2A4` (`1OE` `2OE`) | `1Y1` to `1Y4`, `2Y1` to `2Y4` |
| `74HC245` | Passes on eight lines either way: from `A` to `B` with `DIR` High | `DIR` (`OE`) | `A1` to `A8`, `B1` to `B8` |
| `74HC573` `74HC574` | Holds eight bits: while `LE` is Low, or from when `CLK` goes up | `LE` or `CLK` (`OE` `D1` to `D8`) | `Q1` to `Q8` |
| `74HC373` `74HC374` | Work as the `74HC573` and the `74HC574`, with their legs in another order | The same | The same |
| `74HC273` `74HC174` | Holds the eight or six bits there are when `CLK` goes up. A Low at `CLR` makes them 0 at once | `CLK` (`CLR` `D1` to `D8`, or to `D6`) | `Q1` to `Q8`, or to `Q6` |
| `74HC175` | The same for four bits, with each turned over as well | `CLK` (`CLR` `1D` to `4D`) | `1Q` `1Q'` to `4Q` `4Q'` |
| `74HC173` | Four bits, held only with both `E1` and `E2` Low, and there only with both `OE1` and `OE2` Low. A High at `MR` makes them 0 | `CP` `D0` to `D3` (`MR` `E1` `E2` `OE1` `OE2`) | `Q0` to `Q3` |
| `74HC74` | Two flip-flops | `1D` `1CLK` `2D` `2CLK` (`1PRE` `1CLR` `2PRE` `2CLR`) | `1Q` `1Q'` `2Q` `2Q'` |
| `CD4013` | The same, but `SET` and `RESET` act with a High | `D1` `CLOCK1` `D2` `CLOCK2` (`SET1` `RESET1` `SET2` `RESET2`) | `Q1` `Q1'` `Q2` `Q2'` |
| `CD4027` | Two JK flip-flops that change as `CLOCK` goes up. `SET` and `RESET` act with a High | `J1` `K1` `CLOCK1` (`SET1` `RESET1`), and those with a 2 | `Q1` `Q1'` `Q2` `Q2'` |
| `74HC112` `74HC73` | Two flip-flops with J and K, which change as `CLK` goes down | `1J` `1K` `1CLK` `2J` `2K` `2CLK` (`1CLR` `2CLR`, and `1PRE` `2PRE` in a `74HC112`) | `1Q` `1Q'` `2Q` `2Q'` |
| `74HC259` | Has the one that `S0` to `S2` choose take over `D` | `S0` `S1` `S2` `D` (`G` `CLR`) | `Q0` to `Q7` |
| `74HC164` | Takes in bits one after the other and shows each at once | `A` `CLK` (`B` `CLR`) | `QA` to `QH` |
| `74HC194` | Shifts four bits either way: from `QA` to `QD` with `S0` alone High, back with `S1` alone. With both it takes them in at once | `CLK` `S0` `S1` (`CLR` `SR` `SL` `A` to `D`) | `QA` to `QD` |
| `74HC161` `74HC163` | Counts to 15. `CLR` acts at once, or with the clock in a `74HC163` | `CLK` (`CLR` `LOAD` `ENP` `ENT` `A` to `D`) | `QA` to `QD`, `RCO` |
| `74HC160` `74HC162` | The same, up to 9 | The same | The same |
| `74HC191` `74HC190` | Counts to 15, or to 9; down with `D/U` High | `CLK` (`D/U` `CTEN` `LOAD` `A` to `D`) | `QA` to `QD`, `MAX/MIN` `RCO` |
| `74HC193` | Counts to 15: one more as `UP` goes up, one less as `DOWN` does | (`UP` `DOWN` `CLR` `LOAD` `A` to `D`) | `QA` to `QD`, `CO` `BO` |
| `74HC393` | Two that count to 15 | `1CLK` `2CLK` (`1CLR` `2CLR`) | `1QA` to `1QD`, `2QA` to `2QD` |
| `CD4518` `CD4520` | Two that count to 9, or to 15. They go on as `CLOCK` goes up with `ENABLE` High, or as `ENABLE` goes down with `CLOCK` Low | `CLOCKA` `ENABLEA` `CLOCKB` `ENABLEB` (`RESETA` `RESETB`) | `Q1A` to `Q4A`, `Q1B` to `Q4B` |
| `74HC4024` | Counts to 127. A High at `MR` makes it 0 | `CP` (`MR`) | `Q1` to `Q7` |
| `74HC4020` | Counts to 16383. Its second and third stage have no pins | `CLK` (`CLR`) | `QA`, `QD` to `QN` |
| `74HC4040` | Counts to 4095 | `CLK` (`CLR`) | `QA` to `QL` |
| `74HC4060` | Counts to 16383. With `CLKO`, and `CLKO'` which is turned over, a resistor and a capacitor make it an oscillator | `CLKI` (`CLR`) | `CLKO` `CLKO'`, `QD` to `QJ`, `QL` `QM` `QN` |
| `74HC4538` `74HC123` | Two that give one pulse of a set length when asked: as `A` goes up or `B` goes down in a `74HC4538`, the other way round in a `74HC123` | (`1A` `1B` `1CLR` `2A` `2B` `2CLR`) | `1Q` `1Q'` `2Q` `2Q'`, and `1RCEXT` `2RCEXT` |
| `74HC139` | Makes one of four Low, twice | `1A` `1B` `2A` `2B` (`1G` `2G`) | `1Y0` to `1Y3`, `2Y0` to `2Y3` |
| `74HC151` | Passes on one of eight | `A` `B` `C` (`G` `D0` to `D7`) | `Y`, and `W` turned over |
| `74HC153` | Passes on one of four, twice | `A` `B` (`1G` `2G` `1C0` to `1C3` `2C0` to `2C3`) | `1Y` `2Y` |
| `74HC251` `74HC253` | As a `74HC151` and a `74HC153`, but with `G` High they let go of their outputs | The same | The same |
| `74HC157` | Passes on one of two, four times: `B` with `A/B` High | `A/B` `1A` `1B` to `4A` `4B` (`G`) | `1Y` to `4Y` |
| `74HC158` `74HC257` | The same, turned over in a `74HC158`; a `74HC257` lets go with `G` High | The same | The same |
| `74HC283` | Adds two numbers of four bits | `A1` to `A4`, `B1` to `B4` (`C0`) | `S1` to `S4`, `C4` |
| `74HC85` | Compares two numbers of four bits | `A0` to `A3`, `B0` to `B3` (`IA<B` `IA=B` `IA>B`) | `QA<B` `QA=B` `QA>B` |
| `74HC688` | Gives a Low where eight bits are the same | `P0` to `P7`, `Q0` to `Q7` (`OE`) | `P=Q` |
| `CD4511` | Shows a digit on seven segments that light with a High | `A` to `D` (`LT` `BI` `LE`) | `a` to `g` |
| `74LS47` | Shows a digit on seven segments that light with a Low. Its outputs only pull to GND (`open-drain`) | `A` to `D` (`LT` `BI` `RBI`) | `a` to `g` |
| `74LVC1G00` `74LVC1G02` `74LVC1G08` `74LVC1G32` `74LVC1G86` | One gate alone: NAND, NOR, AND, OR, XOR | `A` `B` | `Y` |
| `74LVC1G04` `74LVC1G14` `74LVC1G06` | One inverter, with two thresholds in a `74LVC1G14`; a `74LVC1G06` only pulls to GND (`open-drain`) | `A` | `Y` |
| `74LVC1G34` `74LVC1G17` `74LVC1G07` | The same without turning it over | `A` | `Y` |
| `74LVC1G125` `74LVC1G126` | Passes on one line, and lets go with `OE` High, or with it Low in a `74LVC1G126` | `A` (`OE`) | `Y` |
| `74LVC1G79` | One flip-flop | `D` `CLK` | `Q` |

The pins in brackets can be left out: they then count as what lets the part work, and data as Low. So can outputs that are not used. The lines of a `74HC245` are written as `input` or `output`, as `DIR` has them. `RCEXT` of a `74HC4538` or a `74HC123` is an `open-drain`, with a resistor to the supply and a capacitor to GND. A pulse lasts 0.7 × R × C in the first, and 0.45 × R × C in the second.

With a `T` in the middle, as in `74HCT125`, and in the `74LS` series, an input goes by 0.8 V and 2 V in place of half the supply. So an MCU of 3.3 V can talk to a part of 5 V. Other letters make no difference.

The gates of the 4000 series do as well, such as `CD4001` (NOR), `CD4011` (NAND), `CD4069` (inverters), `CD4070` (XOR), `CD4071` (OR), `CD4081` (AND), and with two thresholds `CD4093` (NAND) and `CD40106` (inverters). `TC4011` and `HEF4011` are the same. Their pins have the names of the `74HC` that does the same: `1A`, `1B`, `1Y` and so on. Those of a single gate such as `TC7S08` are as on a `74LVC1G08`, and those of two or three in one part, such as `74LVC2G14` or `TC7W14`, as on a `74HC14`.

### 555 timers

To use all of its pins, a 555 can be drawn as a `part` too. It is an `NE555` (an `NJM555` or `LM555` is the same) or an `LMC555`.

```text
part U1   5V NE555
pin U1.TRIG   CAP   input
pin U1.THRES  CAP   input
pin U1.RESET  EN    input
pin U1.DISCH  DIS   open-drain
pin U1.CONT   CONT  analog
pin U1.OUT    OUT   output
```

`RESET` acts under 0.7 V; where it is left out, it counts as being on the supply. `TRIG` goes over at half the voltage of `CONT`, and `THRES` at that voltage. With nothing on `CONT` that is two thirds of the supply.

### Converter ICs

An `MCP3208`, `MCP3204`, `MCP3008` or `MCP3004` reads the input it is asked for over `CLK`, `DIN` and `CS`, and answers with the number on `DOUT`, one bit at a time. Its inputs, from `CH0` on, are `analog`, and `DOUT` is `output`. With `VREF` as a `power` pin on a supply it reads up to that voltage, and up to that of its `part` where it is left out.

An `MCP3002` has two inputs and ten bits. It has no `VREF`, and reads up to the voltage of its `part`. It is asked in a shorter way, too: only three bits after the start, for alone or against the other, which input, and whether the highest bit first is all that is wanted.

An `MCP3202` has two inputs and twelve bits, and is asked in the same way as an `MCP3002`. An `MCP3201` has only one pair, `IN+` and `IN-` (both `analog`), and is asked nothing: it answers as soon as `CLK` moves. Its `VREF` is a `power` pin. As the MCU has nothing to send, write `-` for that line, as in `MCU.CK - MCU.CS spi 1u 1MHz 0 0`.

An `HX711` reads very small differences, such as those of the strain gauges in scales, with 24 bits. It takes the voltage between `INA+` and `INA-` (`analog`) 128 or 64 times, or that between `INB+` and `INB-` 32 times, up to half of `AVDD` (`power`) either way. It goes on measuring by itself, 80 times a second with `RATE` High and 10 times with it Low. Once it is done `DOUT` goes Low, and is read by `PD_SCK` going up and down 25 to 27 times. How often says what is measured next: 25 for A times 128, 26 for B times 32, 27 for A times 64. With `PD_SCK` High for more than 60 µs it sleeps.

A `MAX31855` makes a temperature of the voltage of a thermocouple (type K). From the voltage between `T+` and `T-` (`analog`) it works out how much warmer the tip is, and adds its own temperature, written as in `part U1 3.3V MAX31855 25C`. Pull `CS` Low and move `SCK` 32 times, and it comes out of `SO`. Write the thermocouple as a voltage source, such as `V1 TP TM 4.1mV "thermocouple"`.

### ICs that switch analog voltages

A `74HC4051` joins one of eight pins to another, a `74HC4052` does so twice with one of four, and a `74HC4053` three times with one of two. A `74HC4067` does so with one of sixteen.

```text
part U1   3.3V 74HC4051
pin U1.A   A    input
pin U1.B   B    input
pin U1.C   GND  input
pin U1.X0  IN0  input
pin U1.X1  IN1  input
pin U1.X   ADC  output
```

| Name | What chooses | Pins |
|---|---|---|
| `74HC4051` | `A` `B` `C` | `X0` to `X7`, and `X` |
| `74HC4067` | `S0` to `S3` | `I0` to `I15`, and `COM`; `E` High cuts all of them off |
| `74HC4052` | `A` `B`, for both | `X0` to `X3` and `X`, `Y0` to `Y3` and `Y` |
| `74HC4053` | `A` for `X`, `B` for `Y`, `C` for `Z` | `X0` `X1` and `X`, `Y0` `Y1` and `Y`, `Z0` `Z1` and `Z` |
| `74HC4066` | `1C` to `4C`, each for a pair of its own | `1A` and `1B` to `4A` and `4B` |
| `74LVC1G66` | `C` | `A` and `B` |
| `CH440` | `IN` (`EN#`) | `S1A` `S2A` and `DA`, and the same with `B`, `C` and `D` |
| `CH442` | `IN` (`EN#`) | `S1B` `S2B` and `DB`, `S1C` `S2C` and `DC` |
| `CH443` | `SEL` | `CH0` `CH1` and `COM` |
| `CH444` | `IN0` `IN1` (`EN#`) | `S1A` to `S4A` and `YA`, `S1B` to `S4B` and `YB` |

Other makers have other names for these pins. Write `X` as `output` and those it is joined to as `input`, or the other way round; a current goes either way. With `INH` (or `EN#`) High nothing is joined, and where it is left out it counts as being on GND. `VEE` is taken to be GND.

### ICs between lines of different voltages

```text
part U1   3.3V TXS0102
pin U1.A1    TX   input
pin U1.B1    TX5  output
pin U1.VCCA  VDD  power
pin U1.VCCB  VCC  power
```

| Name | What it does | Pins |
|---|---|---|
| `TXS0102` `TXS0104E` `TXS0108E` | Joins two, four or eight lines, whichever way they go, with pull-ups inside on both sides | `A1` and `B1` and so on (`OE`), `VCCA` `VCCB` |
| `PCA9306` | Joins the two lines of I2C. The pull-ups are up to you | `SDA1` and `SDA2`, `SCL1` and `SCL2` (`EN`), `VREF1` `VREF2` |
| `74LVC1T45` `74LVC2T45` | Passes on one line or two, from `A` to `B` with `DIR` High, and back with it Low | `A` `B`, or `A1` `A2` `B1` `B2`, `DIR`, `VCCA` `VCCB` |
| `74LVC8T245` | The same for eight, which it lets go of with `OE` High | `A1` to `A8`, `B1` to `B8`, `DIR` (`OE`), `VCCA` `VCCB` |

Side `A` goes by the voltage at `VCCA`, and side `B` by that at `VCCB`. Both are `power` pins on a supply. On a `TXS` and a `PCA9306`, `VCCA` (or `VREF1`) is the lower of the two. Of two pins that are joined, write one as `input` and the other as `output`; that need not be the way the signal goes. With `OE` (or `EN`) Low they are cut apart; left out, it counts as High. On a `74LVC` write `input` and `output` as `DIR` has them.

### LEDs that are told their colour

A `WS2812B` (or `WS2811` to `WS2813`, or `SK6812`) takes a colour over one line, and hands on what comes after it to the next.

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

The colour it shows is drawn at `DIN`. That input is High only over 70 % of its supply and Low under 30 %, as in its datasheet.

### Lighting LEDs in turn

A `MAX7219` lights eight seven-segment digits, or eight by eight LEDs, as it is told over SPI.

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

Its pins are `SEGA` to `SEGG` and `SEGDP` for the segments, `DIG0` to `DIG7` for the digits, and `DOUT` for the next one of its kind. Write only those that are used. It needs a resistor between `ISET` and `V+`, which sets the current. As `LOAD` goes High it takes the 16 bits before that, as an address and what goes there.

| Address | What goes there |
|---|---|
| `0x01` to `0x08` | What digits 0 to 7 show |
| `0x09` | For each digit, whether that is read as a number (1) or goes to the segments bit by bit (0; from the top DP, A, B, … G) |
| `0x0A` | How bright, from `0x00` to `0x0F` |
| `0x0B` | How many digits there are, less one |
| `0x0C` | `0x01` lights them. At first they are off |
| `0x0F` | `0x01` lights everything, as a test |

The LEDs are drawn in a grid, as the keys of a matrix are. So are LEDs or keys that go straight to the pins of an MCU, with a resistor in each column too.

An `HT16K33` lights 16 rows by 8 digits of LEDs as it is told over I2C. `ROW0` to `ROW15` and `COM0` to `COM7` are `output`, and `VDD` is a `power` pin. Its address is `0x70`.

| Byte | What it does |
|---|---|
| `0x20` `0x21` | Stops its clock, or lets it run. It stands still at first |
| `0x80` `0x81` | Turns the display off, or on; `0x83`, `0x85` and `0x87` let it blink twice a second, once, and once in two seconds |
| `0xE0` to `0xEF` | How bright it is, which is as bright as can be at first |
| `0x00` to `0x0F` | Where to begin; what goes there follows. Each digit has two bytes, first `ROW0` to `ROW7` and then `ROW8` to `ROW15` |

### ICs that make a voltage of a number

An `MCP4725` makes a voltage at `VOUT`, an `output`, from a number between 0 and 4095. Its supply counts as 4096. Write the number as two bytes, as in `write 0x60 0x04 0x00` for 1024. With `A0` High its address is `0x61`. It begins with 2048, which is what a new one has in its memory.

A `PCM5102` is a DAC for audio, which makes two voltages of the numbers that come over I2S. `BCK`, `LRCK` and `DIN` are `input`, `OUTL` and `OUTR` `output`. They go around 0 V, by some ±3 V (2.1 V RMS) with the largest numbers. With `XSMT` Low there is silence. A `PCM5100` and a `PCM5101` are taken for the same. The numbers are sent by an `i2s` line in `@drive`.

These take 16 bits over SPI, at `SCK`, `SDI` and `CS`. The upper four are settings: which output, one that is left out, the gain (0 for twice), and on. The number follows, its highest bit first. The output changes as `CS` goes High, or with `LDAC` where that is drawn.

| Name | Outputs | Full scale |
|---|---|---|
| `MCP4901` `MCP4911` `MCP4921` (8, 10 and 12 bits) | `VOUT` | The voltage at `VREF`, a `power` pin on a supply |
| `MCP4902` `MCP4912` `MCP4922` | `VOUTA` `VOUTB` | That at `VREFA` and `VREFB` |
| `MCP4801` `MCP4811` `MCP4821` | `VOUT`, off with `SHDN` Low | 2.048 V, from inside |
| `MCP4802` `MCP4812` `MCP4822` | `VOUTA` `VOUTB` | 2.048 V, from inside |

An `MCP4131` is a potentiometer that is moved over SPI. Its pins are `SCK`, `SDI` and `CS`, its ends `P0A` and `P0B`, and its wiper `P0W`. Write the ends as an `input` and the wiper as an `output`. The end of its name says how large it is: `-502` is 5 kΩ, `-103` 10 kΩ, `-503` 50 kΩ and `-104` 100 kΩ. `0x00` and a number from 0 to 128 choose a place, `0x04` goes one step up and `0x08` one down. It begins in the middle. An `MCP4151` has 256 steps.

### More pins over I2C

An `MCP23017` sets its sixteen pins as it is told over I2C, and answers with what is at them.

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

Write each of `GPA0` to `GPA7` and `GPB0` to `GPB7` as the `output` or `input` it is used as. As in the real IC, all of them are inputs at first. Even one written as `output` does nothing until a 0 is sent for it to `IODIRA` (0x00) or `IODIRB` (0x01). One written as `input` never drives its line, whatever is sent. In newer datasheets `GPA7` and `GPB7` are outputs only.

`A0`, `A1` and `A2` choose the address. Those left out count as being on GND, and with none of them it is `0x20`. `RESET` counts as being on the supply where it is left out. There is no `INTA` or `INTB`.

An `MCP23008` is the same with eight pins, `GP0` to `GP7`. Its registers have other numbers: which way they go is in `0x00` (`IODIR`), pull-ups in `0x06` (`GPPU`), and what is there in `0x09` (`GPIO`).

An `MCP23S17` and an `MCP23S08` are the same over SPI, with `SCK`, `SI`, `SO` and `CS`. The first byte is `0x40` to write and `0x41` to read. The number of a register and what goes into it follow, as in `0x40 0x00 0xFE`. `A0` to `A2` count only once `HAEN` in `IOCON` is set.

A `TCA9534` has eight pins, `P0` to `P7`, all inputs at first. Its registers are `0` for what is there, `1` for the outputs, `2` to turn inputs over and `3` for which way they go, where a 1 is an input. `INT`, an `open-drain`, goes Low once an input is not as it was when last read. The address is `0x20`, or `0x38` for a `TCA9534A`, plus `A0` to `A2`. A `PCA9554` and a `PCA9554A` are the same with pull-ups. A `TCA9535`, without pull-ups, and a `TCA9555`, with them, have sixteen pins, `P00` to `P07` and `P10` to `P17`, and their registers come in pairs.

The pins `P0` to `P7` of a `PCF8574` have no direction to be set. One with a 0 written to it pulls to GND, and one with a 1 is let go of and can be read, as in `write 0x20 0xFE` and `read 0x20 1`. At first all of them have a 1. `INT` is an `open-drain` that is Low while an input is not as it was when last read. The address is `0x20`, or `0x38` for a `PCF8574A`, plus `A0` to `A2`.

A `PCF8575` is the same with sixteen pins, `P00` to `P07` and `P10` to `P17`. It is always written and read two bytes at a time.

### PWM that goes on by itself

A `PCA9685` gives PWM at `LED0` to `LED15`, which are `output`, as it is told over I2C. Its address is `0x40` plus `A0` to `A5`. It sleeps at first, so write how often its PWM comes to `0xFE`, then wake it up through `0x00`, and then write to the registers from `0x06` on, four for each output. There is no `EXTCLK`, and nothing answers at the address for all of them at once.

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

### Memories

A `24LC64`, `24LC256` or `24LC512` keeps what is written to it over I2C. After its address, `0x50` plus `A0` to `A2`, two bytes say where, and what goes there follows, as in `write 0x50 0x00 0x10 0x41`. To read, write where and go on with `read`, as in `write 0x50 0x00 0x10 read 0x50 1`. For 5 ms after being written it does not answer. With `WP` High it answers, but keeps what it has. Only the first 128 bytes are there, all `0xFF` at first. A `24LC02` or a `24LC16`, which may be written as `AT24C02` and so on, takes one byte that says where. A real `24LC16` has 2048 bytes, the rest under other addresses; those are left out.

A `W25Q16` is a flash memory over SPI, with `CLK`, `DI`, `DO` and `CS`, and `WP` and `HOLD` where they are used. `0x06` allows it to be written, `0x02` with three bytes for the place and then what goes there writes, and `0x03` with a place reads. `0x05` gives its status and `0x9F` the number of its kind, and `0x20` wipes 4 KB. There are a `W25Q80`, `W25Q32`, `W25Q64` and `W25Q128` too.

### Battery chargers

An `MCP73831` charges a lithium-ion battery up to 4.2 V. The resistor from `PROG` to GND says with how much: 1000 ÷ its ohms, in amperes. `STAT` is Low while it charges and High in the end. That of an `MCP73832` lets go in the end, and is written as `open-drain`.

```text
part U2  MCP73831
pin U2.VDD   VCC   power
pin U2.STAT  STAT  output
pin U2.PROG  PROG  analog
pin U2.VBAT  VB    output
R21   PROG GND 5k
BAT2  VB   GND 3.7V 0.2
```

A `TP4056` charges with 1200 ÷ the ohms, in amperes, and at most with 1 A. Its pins are `VCC` (`power`), `CE` (`input`, High to charge), `PROG` (`analog`), `BAT` (`output`), and `CHRG` and `STDBY` (`open-drain`). `CHRG` pulls to Low while it charges, and `STDBY` once it is done.

### Guarding a battery

A `DW01A` watches one lithium-ion cell, and turns off N-channel MOSFETs beside it when the cell is used up too far, charged too far, or gives too much.

| Pin | Written as | What it does |
| --- | --- | --- |
| `VCC` | `power` | The voltage of the battery, through 470 Ω and 0.1 µF |
| `CS` | `analog` | The voltage left over both MOSFETs, through 1 kΩ from the minus side of the load |
| `OD` | `output` | The gate of the MOSFET that cuts what flows out |
| `OC` | `output` | The gate of the MOSFET that cuts what flows in |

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

The load goes between `PP` and `PM`.

### Reset ICs

An `MCP100` holds an MCU in reset with a Low at `RESET` until its supply has been high enough for a while. An `MCP101` does so with a High. The number behind the name is for the voltage: `270` `300` `315` `450` `460` `475` or `485`.

```text
part U1  3V MCP100-270
pin U1.VDD    VDD  power
pin U1.RESET  RST  output
```

### Sensors, converters and clocks on I2C

Over I2C an `ADT7410`, an `LM75B`, a `TMP102` and an `MCP9808` give a temperature, an `SHT31` and an `AHT20` a temperature and a humidity, a `BME280` both of these and the pressure of the air, an `MCP3425` the voltage between its two inputs, an `ADS1115` the voltages of its four, a `BH1750` how much light there is, and a `DS3231` the time.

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

- The temperature of an `ADT7410` goes on the line of its `part`, and a `slider` can change it. Without one it is 25 °C. `A0` and `A1` choose its address, `0x48` where they are left out. There is no `INT` or `CT`.
- That of an `LM75B` is written the same way. `A0` to `A2` choose its address, `0x48` where they are left out. Its `OS` (`open-drain`) pulls Low once the temperature is over the one in register 3, 80 °C at first, and lets go below the one in register 2, 75 °C at first.
- That of a `TMP102` as well, in steps of 0.0625 °C. Its address is `0x48` with `ADD0` Low, and `0x49` with it High. Its `ALERT` (`open-drain`) works as `OS` does on an `LM75B`.
- That of an `MCP9808` too. `A0` to `A2` choose its address, `0x18` where they are left out. The temperature is in register 5, in steps of 0.0625 °C. With an upper (register 2), a lower (3) and a critical limit (4) written, and `0x0008` in the one for how it works (1), its `ALERT` (`open-drain`) pulls Low outside of them.
- Write the temperature and the humidity of an `SHT31` as in `part U1 3.3V SHT31 25C 50%`. Without them it is 25 °C and 50 %, and a `slider` can change the temperature. Its address is `0x44` with `ADDR` Low and `0x45` with it High. It takes only the commands to measure that begin with `0x24`, and does not answer when it is asked before it is done. An `SHT30` and an `SHT35` do the same.
- Those of an `AHT20` are written as for an `SHT31`. Its address is `0x38`, and `0xAC 0x33 0x00` has it measure. That takes 80 ms, during which the first byte it gives is `0x88`. An `AHT21`, an `AHT25` and a `DHT20` do the same.
- Write a `BME280` as in `part U1 3.3V BME280 25C 50% 1013hPa`. Those are its values where they are left out, and a `slider` can change the temperature. Its address is `0x76` with `SDO` Low, and `0x77` with it High. Write to `0xF2` and `0xF4` how often and in which way it measures, and read eight bytes from `0xF7` on. The formulas in its datasheet, with the correction values kept inside, make the real values of them. A `BMP280` has no humidity.
- The address of a `DS3231` is `0x68`. It has the time, two alarms, a temperature, and what comes out of its `INT/SQW`, from 1 Hz to 8.192 kHz. That pin is an `open-drain`.
- The address of an `MCP3425` is `0x68`. Without its `VIN-` that counts as being on GND. The one byte that is written to it says how many bits it gives (12, 14 or 16) and its gain (1, 2, 4 or 8).
- The address of an `ADS1115` is `0x48` with `ADDR` Low, and `0x49` with it High. Write those of `AIN0` to `AIN3` that are used, as `analog`. The two bytes sent to register 1 say what it measures, in which range and how fast, and whether it does so once or on and on. An `ADS1015` is used the same way: it gives 12 bits, with four zeros behind them, and is faster.
- Write the light on a `BH1750` as in `part U1 3.3V BH1750 300lx`; a `slider` can change it. Without it there are 300 lux. Its address is `0x23` with `ADDR` Low, and `0x5C` with it High. One byte asks it to measure, and some 120 ms later (16 ms for a rough one) what it found can be read.
- A `TCA9548A` splits an I2C bus into eight branches, `SD0` and `SC0` to `SD7` and `SC7`, written as `output`. `A0` to `A2` choose its address, `0x70` where they are left out. The branches whose bit is 1 in the byte sent to it are joined. A `TCA9546A` has four branches. A `PCA9548A` and a `PCA9546A` do the same.

### A thermometer on a single line

A `DS18B20` gives its temperature over 1-Wire, which takes a single line.

```text
part U1   3.3V DS18B20 25C
pin U1.VDD  VDD  power
pin U1.DQ   DQ   open-drain
R7  VDD DQ  4.7k

@drive
  MCU.DQ 1wire 100u 0xCC 0x44
  MCU.DQ 1wire 800m 0xCC 0xBE read 2
```

- `0x44` has it measure, which takes 750 ms with 12 bits and 93.75 ms with 9. After `0xBE` up to nine bytes can be read. Until it is done they hold the value from before, at first 85 °C. `0x4E` writes the temperatures to warn of and the resolution.
- The number of every `DS18B20` is `28 01 00 00 00 00 00` and a byte to check it by. `0x33` reads it, and `0x55` calls the one with that number. Put only one of them on a line.
- Its pins are `DQ` and `VDD`. Taking the supply from the line, with `VDD` on GND, is left out.

### Parts for distances, for damp air, and a servo

An `HC-SR04` measures a distance by sound. Write how far away something is as in `part U1 5V HC-SR04 20cm`, from 2 to 400 cm; a `slider` can change it, and without it, it is 20 cm. Once `TRIG`, an `input`, was High for 10 µs or more and is Low again, `ECHO`, an `output`, is High for as long as the distance says.

A `DHT22`, which is an `AM2302` too, and a `DHT11` give a temperature and a humidity over a single line. Write them as in `part U1 3.3V DHT22 25C 50%`. `DATA` is an `open-drain`, and the line needs a pull-up. To read one, write `MCU.DQ dht 1m 1.1m`, where the last value is how long the MCU holds the line Low: 1 ms or more for a `DHT22`, and 18 ms or more for a `DHT11`.

An `SG90` is a servo that turns to where the length of the pulses at `PWM`, an `input`, says. On a page its angle stands beside that pin.

An `ADXL345` is an accelerometer that measures how far something at rest leans. Write that as in `part U1 3.3V ADXL345 30deg`, from -180 to 180 degrees; a `slider` such as `slider U1 -90deg..90deg` can change it, and without it, it is 0. It is told and read over I2C at the address `0x53`, or `0x1D` with `SDO` High. `0x08` written to `0x2D` has it measure, `0x2C` says how often and `0x31` in which range, and X, Y and Z are read from `0x32` on.

An `MPU6050` is an accelerometer with a gyroscope. How it leans is written as for an `ADXL345`, and since it is taken to be at rest the gyroscope gives 0. Its address is `0x68`, or `0x69` with `AD0` High. It begins asleep: write `0x00` to `0x6B` to wake it. `0x1C` sets the range, `0x19` and `0x1A` how often it measures. From `0x3B` on follow X, Y and Z, the temperature, and X, Y and Z of the gyroscope, the higher eight bits of each first.

A `TSOP38238` receives the infrared light of a remote control. Write the LED whose light it gets, as in `part U1 3.3V TSOP38238 LED1`. While that LED flashes at 38 kHz, `OUT`, an `output`, is Low. The end of its name says at which pace: there are 30, 33, 36, 38, 40 and 56 kHz. An `OSRB38C9AA` and a `VS1838B` are taken for a `TSOP38238`.

### Displays for letters

An `SC1602`, with an HD44780 in it, shows two lines with 16 letters each. An `LCD1602` and an `HD44780` are the same. An `AQM0802` with 8 letters in each of two lines and an `AQM1602` with 16 are told over I2C, at the address `0x3E`. What they show is seen in the box, letter by letter as it is sent.

- An `SC1602` has `RS`, `E` and `DB0` to `DB7`, all of them `input`. For four lines write `DB4` to `DB7` alone. `RW` is taken to be on GND if it is not written. An `lcd` line under `@drive` sends to it over four.
- To an `AQM0802` the byte after the address says what follows: `0x00` instructions, `0x40` letters. Nothing is seen until its contrast (`0x39` `0x70` `0x56`) and its supply (`0x6C`) are set and it is turned on (`0x0C`).
- The instructions the two have in common are these.

| Byte | What it does |
|---|---|
| `0x01` | Clears everything and goes back to the beginning |
| `0x02` | Goes back to the beginning |
| `0x04` to `0x07` | Which way it goes on after a letter; `0x06` is to the right |
| `0x08` to `0x0F` | Off, or from `0x0C` on, on |
| `0x10` to `0x1F` | Moves the place for the next letter, or all that is shown |
| `0x20` to `0x3F` | Four lines or eight, one line of letters or two; `0x28` is four and two |
| `0x80` to `0xE7` | Where the next letter goes: the first line begins at `0x80`, the second at `0xC0` |

An `SSD1306` lights 128 × 64 dots of an OLED display. It is told over I2C, at the address `0x3C`, or `0x3D` with `SA0` High.

- The byte after the address is `0x00` for instructions and `0x40` for dots. Nothing is seen until `0x8D 0x14` (make the voltage for the dots inside) and `0xAF` (on) have come.
- A byte of dots is eight of them, one above the other, with the lowest bit at the top. There are eight such lines, called pages, from the top down.
- `0x20` says which way it goes on, `0x21` and `0x22` from where to where. `0xB0` to `0xB7` and `0x00` to `0x1F` choose one place.
- After `0xA1` `0xC8` it stands upright, as on the usual boards.

### ICs that send over a pair of lines

A `MAX485` is for RS-485, and an `MCP2561` for CAN. Both send by the voltage between two lines, and go by that when they receive.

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

- Write both pins of the pair (`A` and `B`, or `CANH` and `CANL`) as `output` where the IC ever sends, and both as `input` where it only receives. One written as `output` lets go of its lines and receives while it is not sending.
- A `MAX485` sends while `DE` is High, and gives what it receives at `RO` while `RE#` is Low. With `DI` High, `A` is the higher one, and with `DI` Low it is `B`.
- An `MCP2561` drives its lines apart only while `TXD` is Low. Meanwhile `RXD` is Low at every IC on the lines. `STBY` counts as being on GND where it is left out.
- An `SN65HVD230` is for CAN at 3.3 V. Its pins are `D` (what it sends), `R` (what it receives), `RS`, `CANH` and `CANL`. With `RS` High it does not send any more, but goes on receiving. An `SN65HVD231` and an `SN65HVD232` are taken for the same.
- A `MAX3232` is for RS-232. It sends from `T1IN` to `T1OUT` and receives from `R1IN` to `R1OUT`, with a second one of each, and turns all of them over. `T1OUT` has some ±5.5 V. An `SP3232` and an `ADM3202` are taken for the same. The capacitors it needs to make its voltages can be left out.
- A `TLIN1029` is for LIN, which sends over a single line. While `TXD` is Low it pulls `LIN` to GND. With `LIN` under 40 % of its supply `RXD` is Low, and over 60 % it is let go of. `LIN` and `RXD` are `open-drain`, and each needs a pull-up. `EN` counts as High where it is left out. A `TJA1020`, `TJA1021`, `MCP2003`, `MCP2004` and `SN65HVDA195` are taken for the same.
- Names such as `LTC485` and `MAX3485` are taken for a `MAX485`, and `MCP2551` and `MCP2562` for an `MCP2561`.

### Driver ICs

With the name of an IC that drives motors or relays, its outputs are worked out too.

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

| Name | What it does | Inputs | Outputs | Supply |
|---|---|---|---|---|
| `TB6612FNG` | Turns two motors either way | `AIN1` `AIN2` `PWMA` `BIN1` `BIN2` `PWMB` `STBY` | `AO1` `AO2` `BO1` `BO2` | `VM` |
| `DRV8835` | The same; with `MODE` High, `AIN1` is the direction and `AIN2` turns it on | `AIN1` `AIN2` `BIN1` `BIN2` (`MODE`) | `AOUT1` `AOUT2` `BOUT1` `BOUT2` | `VM` |
| `DRV8833` | The same, and holds the current to what the resistors at `AISEN` and `BISEN` say | `AIN1` `AIN2` `BIN1` `BIN2` `nSLEEP` | `AOUT1` `AOUT2` `BOUT1` `BOUT2` (`nFAULT`) | `VM` |
| `TB67H450` | Turns one motor either way | `IN1` `IN2` | `OUT1` `OUT2` | `VM` |
| `L298N` | Turns two motors either way, with bipolar transistors and no diodes | `IN1` `IN2` `ENA` `IN3` `IN4` `ENB` | `OUT1` to `OUT4` | `VS` |
| `L293D` | Turns two motors either way, or moves four lines on their own, with bipolar transistors and diodes. An `L293` has no diodes | `1,2EN` `1A` `2A` `3,4EN` `3A` `4A` | `1Y` to `4Y` | `VCC2` |
| `SN754410` | Does what an `L293D` does, with the same pins, for up to 1 A | `1,2EN` `1A` `2A` `3,4EN` `3A` `4A` | `1Y` to `4Y` | `VCC2` |
| `A4988` | Turns a stepper motor by a step each time `STEP` goes up | `STEP` `DIR` `SLEEP` `RESET` (`MS1` `MS2` `MS3` `ENABLE`) | `OUT1A` `OUT1B` `OUT2A` `OUT2B` | `VBB` |
| `DRV8825` | The same, with steps as fine as 1/32 | `STEP` `DIR` `nSLEEP` `nRESET` (`MODE0` `MODE1` `MODE2` `nENBL`) | `AOUT1` `AOUT2` `BOUT1` `BOUT2` | `VMA` |
| `ULN2003` | Pulls seven lines to GND; its outputs are written as `open-drain` | `1B` to `7B` | `1C` to `7C` | (`COM`) |
| `ULN2803` | The same, eight times | `1B` to `8B` | `1C` to `8C` | (`COM`) |
| `TBD62083` | Pulls eight lines to GND, with MOSFETs; `open-drain` as well | `I1` to `I8` | `O1` to `O8` | (`COMMON`) |
| `TBD62783` | Joins eight lines to its supply, with MOSFETs; its outputs are written as `output` | `I1` to `I8` | `O1` to `O8` | `VCC` |
| `TC4427` | Drives the gates of two MOSFETs. A `TC4426` turns both over, a `TC4428` only `A` | `INA` `INB` | `OUTA` `OUTB` | `VDD` |

Only the inputs that the outputs in use go by are needed. `VM` is a `power` pin: the High of the outputs comes from there. `COM` of a `ULN2003`, or `COMMON` of a `TBD62083`, is where its diodes lead what a coil makes as it is switched off.

An `L298N` may have `VSS` too, a `power` pin for the 5 V of its logic. Resistors to measure a current go to `SENSEA` and `SENSEB`, which are `analog`; left out, they are taken to be at GND. Put diodes beside it for a motor or a coil.

A `DRV8833` also needs its `AISEN` and `BISEN`, which are `analog` and measure the current. With a resistor from each to GND, the most is 0.2 V ÷ that resistance. Where nothing has to be held back, they go straight to GND.

An `A4988` also needs its `REF`, which sets the current, and its `SENSE1` and `SENSE2`, which measure it. All of them are `analog` pins, and a resistor of some 0.1 Ω goes from each `SENSE` to GND. On a `DRV8825` they are `AVREF` and `BVREF`, and `ISENA` and `ISENB`. Write a winding of the motor as a coil with a resistance, such as `L1 A1 B1 2.8m 1.5`.

### DC/DC converter ICs

With a coil, an `MC34063` (an `NJM2360` is the same) makes a voltage lower or higher than its supply.

```text
part U1   MC34063A
pin U1.SWC  IPK  power
pin U1.SWE  SW   output
pin U1.CT   CT   analog
pin U1.VCC  VIN  power
pin U1.IPK  IPK  input
pin U1.FB   FB   input
```

| Pin | What it does |
|---|---|
| `SWC` `SWE` | Both ends of its switch (collector and emitter). Written as above it is a switch between a supply and a line. For one that pulls a line to GND, write `SWC` as `open-drain` and leave `SWE` out |
| `CT` | Where the capacitor goes that sets how fast it is |
| `FB` | The input it compares with 1.25 V |
| `IPK` | The input that watches the current. At 0.3 V under `VCC` it ends that turn early. Where it is left out, nothing holds the current back |

The last one, `DRC` (the collector of its driver), counts as joined to `SWC`.

### An IC that makes a voltage below zero

A `TJ7660` (an `ICL7660` or `NJU7660` is the same) turns its supply into about the same voltage below zero with two capacitors.

```text
C8    CP   CM    10u
C9    GND  VNEG  10u
part U1  TJ7660
pin U1.V+    VCC   power
pin U1.CAP+  CP    output
pin U1.CAP-  CM    open-drain
pin U1.VOUT  VNEG  output
```

All four pins are needed. There is no `LV` or `OSC`. Say in `@drive` how long to look at it, as in `time 5m`.

### An IC that asks for a voltage over USB PD

A `CH224K` asks a USB PD charger for 9 V, 12 V and so on.

```text
R20   CFG  GND   24k
part U1  CH224K
pin U1.VBUS  VBUS  output
pin U1.CFG1  CFG   analog
pin U1.PG    PG    open-drain
```

The IC is taken as one with its charger, so `VBUS` is written as an `output`. The resistor from `CFG1` to GND asks for 9 V with 6.8 kΩ, 12 V with 24 kΩ and 15 V with 56 kΩ; with none it is 20 V. Once the voltage is there, `PG` pulls to GND. Choosing it with `CFG2` and `CFG3`, and the pins `VDD` and those for CC, are left out.

### Supplies turned on and off by EN

`TCK106AF`, `TCK107AF` and `TCK108AF` are load switches, which turn a supply on and off. `MIC5219`, `RT9080` and `AP2112` are regulators that can be turned off. `MAX40200` is an ideal diode that can be turned off, with its input at `VDD` and its output at `OUT`. With its `EN` left out it is on.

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

- They are on while `CONTROL` or `EN` is High, but for the `TCK108AF`, which is on while it is Low.
- The pins of the `MIC5219` are called `IN`, `OUT` and `EN`.
- What a regulator gives is read from its name, from the `-3.3` or `-33` in it. Where the name does not say, write it as in `part U2 3.3V RT9080`.

### Switches for the supply of USB

A `CH217` turns the supply of a USB port on and off, and keeps too much from flowing.

```text
part U1   CH217K
pin U1.VIN    V5    power
pin U1.VOUT   VBUS  output
pin U1.EN#    EN    input
pin U1.FLAG#  OVC   open-drain
pin U1.ISET   SET   analog
R7  SET GND  56k
```

It joins `VIN` to `VOUT` while `EN#` is Low. How much may flow is set by the resistor from `ISET` to GND: 60000 ÷ its resistance, which counts as no less than 22 kΩ. When it has held the current back for 8 ms, it makes `FLAG#` Low. `FLAG#` may be left out.

A `TPS2553` does the same. Its pins are `IN`, `OUT`, `EN`, `ILIM` and `FAULT#`, and it is on while `EN` is High. It lets through 25900 ÷ the resistor (15 kΩ or more), also with its output on GND. After it has held the current back for 7.5 ms, `FAULT#` goes Low. A `TPS2552` is on while its `EN#` is Low.

### ICs that measure a current

An `INA219` measures the voltage between `VIN+` and `VIN-`, and that of `VIN-`. Both are `analog` pins, and in a circuit that moves the values it reads stand beside them. `SDA` is `open-drain`; `SCL`, `A0` and `A1` are `input`. What is said over I2C is left out.

An `INA226` goes the same way. Its two pins are `IN+` and `IN-`, and it measures the voltage at a pin of its own, `VBUS`.

An `ACS712` measures the magnetic field of a current. The current goes in at `IP+` (`input`) and out at `IP-` (`output`), and `VIOUT` (`output`) goes up and down from half the supply. For each ampere that is 0.185 V with `05` in the name, 0.1 V with `20` and 0.066 V with `30`. Write its supply as in `part U1 5V ACS712ELCTR-05B`.

```text
part CS1  3.3V INA219
pin CS1.VIN+  VCC   analog
pin CS1.VIN-  LOAD  analog
R5  VCC LOAD  0.1
R6  LOAD GND  10
```

### Maximum ratings

A `max` on a part is shown in the drawing. In a circuit that moves, the part gets a red mark from the moment it goes over, and a sentence says what is over and by how much. `part MCU 3.3V max 3.6V 30mA` gives the most voltage and current for each of its pins. Where the current out of a pin (High) and into it (Low) have different limits, write `max High 10mA Low 20mA`.

A voltage is told even if it is over for an instant. A current or heat is not told if it is over for less than 0.5 % of the time in all.

## What moves: `@drive`

| Line | Meaning |
|---|---|
| `time 60m` | How long to look. On its own it lets a circuit go that moves by itself, such as an oscillator. Without this line, sine waves alone go round four times |
| `SW1 on 5m..25m 30m..40m` | On during these times only |
| `MCU.SCL on 3u..4u every 2u times 10` | Repeated |
| `MCU.SCL on 20u..520u` and `MCU.SCL on 1.6m..1.61m every 75u times 8` | More lines for the same name add up, as long as their times do not overlap |
| `SW1 on 5m..25m bounce` | The contacts bounce (switches only) |
| `FLASH.DO free 0..10u` | When an `output` lets go of its line. It goes on a line of its own, apart from `on` |
| `MCU.TX uart 20u 115200 "A"` | Sends over UART: when it starts, how fast, and what. That is `"TEXT"`, or numbers from 0 to 255, such as `65`, `0x41` or `0b01000001` |
| `MCU.SCK MCU.MOSI spi 2u 1MHz 0x9F 0x00` | Sends over SPI (mode 0), with the pins for the clock and the data in that order. A third one is CS, which is Low while it sends. For an IC that is only read, write `-` in place of the pin for the data |
| `MCU.BCK MCU.LRCK MCU.DOUT i2s 5u 16kHz 12000 -12000` | Sends sound as numbers over I2S: the pins for the clock, for left or right and for the data, when it starts, how many pairs a second, then the numbers for the left and the right in turn. They go from -32768 to 32767, and there can be 256 |
| `MCU.D6 ws2812 5u 0xFF4000 0x0040FF` | Sends colours to a row of `WS2812B`: when it starts, and one for each LED, with two digits each for red, green and blue |
| `MCU.DQ 1wire 100u 0xCC 0xBE read 2` | Sends over 1-Wire: when it starts, the bytes to send, and after `read` how many to read. The call at the beginning, a Low of 0.48 ms, is sent each time too |
| `MCU.DQ dht 1m 1.1m` | Asks a `DHT22` or a `DHT11`: when it starts, and how long the line is held Low. The bytes that come back stand over the wave |
| `MCU.IR nec 1m 0x00 0x45` | Sends what a remote control does (as NEC has it, at 38 kHz): when it starts, the number of the device, and that of the button. Each is followed by the same turned over. The LED is lit while an `output` is High, or while an `open-drain` pulls |
| `MCU.RS MCU.E MCU.D4 MCU.D5 MCU.D6 MCU.D7 lcd 50u init 0x28 0x0C 0x01 "Hello"` | Sends to a display for letters over four lines: the pins in this order, when it starts, and instructions and letters in quotes. `init` first changes it over to four lines, as is needed after power-up. It waits after each until the display is done |
| `MCU.SCL MCU.SDA i2c 5u 100kHz write 0x20 0x12 0x01` | Writes over I2C. After `write` come the address, of 7 bits, and what is sent |
| `MCU.SCL MCU.SDA i2c 5u 100kHz write 0x20 0x13 read 0x20 1` | Goes on to read. After `read` come the address and how many bytes to take. The address alone only asks whether there is an answer. It starts again without a stop in between |

The bytes that these send stand in frames over the wave of their line. They are read from the voltages that were worked out, so what an IC answers is there too, and so is the harm done by a wave that is too bad to be read. What comes back over SPI is read at an `input` of the sending part with `MISO`, `DOUT` or `SDO` in its name or in that of its line.

"On" means closed for a switch, over at its last named end for a changeover switch, pulling to GND for an `open-drain`, and High for an `output` or a `port`. Where two outputs drive one net High and Low at the same time, a warning says so.

## What is shown: `@show`

| Line | Meaning |
|---|---|
| `slider R1 1k..100k` | A slider for a value. `slider R1 R2 1k..100k` moves both together. For a potentiometer it is the place of the wiper, as in `slider VR1 0%..100%`, for an optocoupler its CTR, for a regulator its voltage. For a voltage source it is the voltage, as in `slider V1 0V..5V` or `slider V1 -5V..5V`, or, for a sine wave, how far it goes or how often, as in `slider V1 100Hz..10kHz`. A square wave can also have its share of time changed, as in `slider V1 10%..90%`. A thermistor or a temperature sensor goes by its temperature, as in `slider NTC1 0C..60C`, and a light sensor by its light, as in `slider LDR1 1lx..1000lx` |
| `slider MCU.PWM 10%..90%` | A slider for what share of the time a pin with an `every` is on (its duty cycle) |
| `slider MCU.PWM 1m..9m` | A slider for when a pin with an `every` first goes on. How long it is on stays the same |
| `toggle C1` | Takes a component out and puts it back |
| `wave BTN R1 MCU.SDA` | Waves: the voltage from a net to GND, the current of an element, the High and Low an `input` or `open-drain` pin reads, the current of an `output`. Without this line, all nets; with no pin named, the readings of all inputs |
| `wave SWING OUT together` | Two to four waves in one frame: voltages with voltages, or currents with currents |
| `response V1 OUT 10Hz..1MHz` | A graph over frequency: how many times as large as the sine wave of `V1` the one at `OUT` is, and how far behind or ahead, over the range given. It takes any number of nets. It holds for small waves |
| `xy SWING OUT 2m..4m` | An X-Y graph, with the first across and the second up: the voltage of a net or the current of an element, for the time given, or for all of it without. For the loop of a hysteresis, the curve of a part, or a shift in phase |
| `zoom 4m..8m "pressed" "TEXT"` | A part of the time to look at closer. It is marked, with its name, over the waves. The text tells what there is to see in it, and is shown in the page next to a button that opens it. It can be left out |
| `at 26m "let go"` | The time shown first. With the name of a `zoom`, a `--still` picture shows that part larger |
| `note "TEXT"` | A paragraph of explanation. Here and in `why`, `care` and `more`, `[words](led.html)` or `[words](https://…)` makes a link |

`measure` measures a value. With `max`, `min` or `is` and a value, it also shows ○ or × for whether that holds. A `"caption"` can come last.

| Line | What is measured |
|---|---|
| `measure rise SDA max 300n` | Rise time (30 → 70 %) |
| `measure low SDA max 0.4` | Lowest voltage |
| `measure high COIL max 40` | Highest voltage |
| `measure swing OUT 6m..8m max 0.15` | Swing: highest minus lowest voltage. Without a time range, over all of it |
| `measure current L1 min 50m` | Highest current; of an `output` or `open-drain` pin too |
| `measure falls MCU.IN is 1` | How many times the pin was read going Low |
| `measure settle SW1 MCU.IN max 20m` | Time from letting go of SW1 until the pin reads steady |

## What helps to understand it: `@learn`

On a page that moves, these stand below the sliders: why it is made this way, what to take care of, what to know first, what happens step by step, sums to work out, and what else is good to know.

```text
@learn
  need pull-up rc-time
  why "Why R2 is there" "While SW1 is open, nothing else sets the voltage of BTN."
  care "Every button bounces differently" "Let the program check as well that the value stays the same."
  more "Not only buttons bounce" "The contacts of relays and tilt switches do so too."
  step 26m "SW1 lets go, and C1 charges through R2. BTN is at {V(BTN)}, and {I(R2)} flow through R2."
  step 26m R2=1k "With a smaller R2 more current flows, and BTN rises faster."
  calc τ = R2 * C1 s "How long it takes to get to 63 %."
  calc 5 * τ s "How long until it is almost all the way up."
```

| Line | Meaning |
|---|---|
| `need ohm led` | What to know first: names of entries in [learn/en.json](learn/en.json) |
| `need "Title" "Text"` | Something that is not there, in your own words |
| `why "Title" "Text"` | A box of its own: why the circuit has this shape or these values |
| `care "Title" "Text"` | A box in another colour: what to take care of with real parts, such as how they vary, their ratings and wrong connections |
| `more "Title" "Text"` | A box at the very end: what else is good to know, such as how a similar part differs, where a name comes from or how it used to be done |
| `step 26m "Text"` | What happens at that time. On the page the time is a button that takes the circuit and the waves there. In a circuit that does not change with time, leave the time out |
| `step 26m R2=1k C1=off "Text"` | The button also sets what has a `slider`, and leaves out what has a `toggle` |
| `calc τ = R2 * C1 s "Text"` | A sum: its name, the sum, the unit of the answer and what it is for. The name may be left out; with one, later sums can use it. The page shows the sum in letters, with the values put in, and the answer, and all of it goes with the sliders |

`{V(BTN)}` in the text of a step becomes the voltage that the simulation has at that time. `{V(A,B)}` is the difference between two nets, `{I(R2)}` the size of a current, `{P(R2)}` the heat, `{V(BTN)@5m}` the value at another time and `{τ}` the answer of a `calc`. They are worked out as the page is made, so the text cannot disagree with the picture.

A sum can hold `+ - * / ^` and brackets, `sqrt` `ln` `log10` `exp` `atan` (in degrees) `abs` `min` `max` `floor` `round`, `par(R1, R2)` for two in parallel, `pi`, and numbers with a unit such as `0.65V` or `10mA`. The name of a part stands for its value: of an LED its Vf, of a Zener diode its Vz, of a transistor its hFE, of a MOSFET its Vth, of a potentiometer the share it is turned to. There are also `M1.ohms` (a resistance), `VR1.share` (the share with its taper taken into account), `V1.hz` (a frequency), `V1.duty`, `MCU.PWM` (the share of the time it is on), `MCU.PWM.period`, and `VDD` or `MCU` for a supply. With `I(R2)@26m`, what was worked out by hand can be held against what the circuit does.

## How it looks: `@style` and `@layout`

```text
@style
  lang en            # the language of this text
  symbols ansi       # iec if it is not given
  theme auto         # or light, dark, print

@layout
  SENSOR left        # puts a part on the left or the right
  R1 shift 2,0       # moves it 2 to the right and 0 down (1 is 10 px)
  R1.label shift 0,1 # moves only the words
```

Everything is placed for you. Where a line parts, the way that goes on longest runs straight to the right and the others go down to lines of their own. What does not fit into these rows, as in a ring or a line back from an output, is joined by a line round what is there. Only where there is no way for one, or it would have to go across more than three others, do both ends carry the name of the net instead: lines of the same name are joined, and a page that moves says so. `@layout` is for the odd spot you want to change. Where something cannot be moved, a warning says so and the line is passed over.

## Other languages: `@text`

A page follows the language of the reader's browser, and falls back to English. `?lang=ja` at the end of the address asks for a language.

Fixed words, such as "voltage", come in English, Japanese, German, French, Spanish, Portuguese, Korean and Chinese (simplified and traditional). Apart from English and Japanese, they have not been checked by native speakers.

For your own words, put translations after the circuit:

```text
@text ja
  title ボタンとプルアップ
  C1 "配線の容量"
  MCU.SDA "データ"
  zoom "押した所"
  note "ボタンは、接点が何度もはね返ります。"
```

Translations of `zoom`, `note`, `measure`, `frame`, `step`, `calc`, `why`, `care`, `more` and your own `need "Title" "Text"` go in the same order as the originals.

One circuit can also say the fixed words its own way. The keys are in [lang/en.json](lang/en.json).

```text
@text en
  word closed "pressed"
  word open "let go"
```

## What the calculation assumes

Components are worked out with simple models, so expect differences from real ones. The assumptions used are also listed on the page and under a `--still` picture.

- Resistors, capacitors and coils must have values in a circuit that moves. The rest have defaults: 50 Ω for an `output` or `open-drain`, 2 V at 20 mA for an LED, the middle for a potentiometer, hFE 100, for a MOSFET a threshold of 1.5 V and 0.1 Ω when on, for a JFET 2 V to stop it and 5 mA with its gate at the voltage of its source, and 10 H for a transformer.
- A common-mode choke loses nothing either, and its two coils are fully coupled. In a real one a little is not, which slows the signal slightly too.
- A resettable fuse of 500 mA has 0.6 Ω while cold, takes about 0.15 s at 8 A, and gives off some 0.5 W once tripped. Those for other currents go in proportion. These are typical values with 25 °C around it; that its resistance stays a little higher after it has tripped once is left out.
- A long line (`TL1`) loses nothing and leaks nothing into others. The current drawn in either half of it is that at its own end.
- A closed switch is 1 Ω. A changeover switch never touches both of its ends at once. With `bounce` it is on its way for 1 ms, touching neither, and bounces only where it arrives. The contact of a relay goes over at once when its coil has the current given, and back at 30 % of it; the time that takes and its bouncing are left out.
- An analog switch closes at once at the voltage given, and opens under 90 % of it. It passes any voltage; a real one passes only what lies within its own supply.
- A ferrite bead is worked out as a coil with a resistor beside it that come to its value at 100 MHz. That it does less with a large steady current through it is left out.
- A Schottky diode has a Vf of about 0.3 V at 10 mA.
- The speed of a motor is 100 % with nothing to move. It makes a voltage that goes with its speed, and the more it has to move, the slower it is and the more current it takes. A motor drawn as a `LOAD1` or an `L1` has none of that voltage. A lamp and a buzzer always have the same resistance, so the large current of a lamp just switched on is left out.
- A voltage source with no resistance given has 0.01 Ω. A current source gives its current up to 200 V. A sine or a triangle wave begins in its middle, going up; a square one at its foot, about to go up.
- The graph of `response` is worked out for very small waves around the voltages and currents that the circuit has with no wave. It does not fit a wave so large that an output comes to its supply or a transistor goes off.
- A circuit that oscillates is moved a little at the start, so that it does not stay in balance: each capacitor by about 1 mV, each coil by 0.1 % of the current. In a real one the noise of its parts and the supply coming on do that.
- A light sensor has a fifth of its resistance with ten times the light (γ = 0.7). The current of a phototransistor or a photodiode goes evenly with the light. How long they take to respond is left out.
- A fuse takes 0.1 V at the current it is made for. In a circuit that moves, it blows from about 1.6 times that current on, once it is hot enough, and is marked with × instead of getting a warning: after some 0.25 s at 2.75 times, and 16 ms at ten times. That is within what datasheets of quick 5 × 20 mm fuses give. In a circuit that stands still it only gets its red mark.
- The voltage of a Zener diode is the one at 5 mA backwards. With a tenth of the current it is about 0.2 V less. The same goes for a TVS diode.
- An input reads High at 70 % and Low at 30 % of what its net is at when High. In between it keeps its last reading. That voltage is the one given with the pin, else the supply of the pull-up, else that of the output, else the first supply in the text.
- Transistors, MOSFETs and JFETs give way and conduct above 40 V.
- An IGBT keeps about 0.8 V across it while it is on, and more as its current goes up. It carries nothing backwards and stands 600 V. The capacitance of its gate, and the current that goes on for a moment after it is turned off, are left out.
- A thyristor or a triac that is on has about 0.9 V left across it, and it stands 600 V. That a fast change of voltage can turn it on, and that it takes time to recover, is left out.
- A shunt reference never has less than about 1.9 V across it. The least current it needs to work, about 1 mA for a TL431, is left out, so choose its resistor with that in mind.
- An op-amp amplifies the difference of its inputs up to 100,000 times. The higher the frequency, the less it does, and at 1 MHz it no longer amplifies. Its output has 10 Ω and goes all the way to its supply if no `out` is given. Its inputs draw no current. How fast its output changes is limited only where `slew` says so, and the current it gives only where `short` does. Offset voltage is left out. An amplifier with a fixed gain (`AMP1`) follows up to 1 MHz, and works with inputs above its supply.
- A logic gate goes over at half its supply. With `schmitt` it does so at 60 % on the way up and at 35 % on the way down. Its output has 50 Ω.
- The output of a flip-flop is Low at first. In a real one nothing is certain just after the supply comes on. Its clock is High over half the supply. A 555 timer goes all the way to its supply, as a CMOS one does, and pulls `DIS` down with 10 Ω. The outputs of both have 50 Ω, and their delays are left out.
- The High of an `NE555` is 1.3 V under its supply at 1 mA and 1.6 V at 100 mA. Its Low has 20 Ω and its `DISCH` 19 Ω. An `LMC555` has 150 Ω when High, 38 Ω when Low and 15 Ω at its `DISCH`. These follow the typical values at 5 V in their datasheets. The current of their inputs, and their delays, are left out.
- An input of a logic IC is High over half its supply. That of a `74HC14` goes over at 60 % on the way up and at 35 % on the way down, and that of a `74HCT` or a `74LS` at 2 V and at 0.8 V. `CLKI` of a `74HC4060` goes by exactly half. All it remembers is Low at first. Its outputs have 50 Ω, or 100 Ω where they only pull to GND. Its delays, and what supply it can take, are left out. A `74HC4538` and a `74HC123` empty the capacitor through 30 Ω. Their datasheets do not give that, nor between which voltages a `74HC123` works, so these are chosen such that a pulse is as long as it says. The High of a real `74LS` is over 1 V under its supply; here it is the supply.
- The resistances and diodes of driver ICs are the typical ones of their datasheets. One output has 0.25 Ω in a `TB6612FNG`, about 0.15 Ω in a `DRV8835` and 0.3 Ω in a `TB67H450`, and a diode leaves 1 V at 1 A. A `ULN2003` leaves about 0.9 V at 100 mA. That they stop when they are too hot or carry too much, and that a `TB67H450` can limit its current, is left out.
- A `DRV8833` has 0.18 Ω to either side, the average of the two in its datasheet. Once the current is at its limit it joins both ends of the winding to GND, and turns it on again at the next beat of 20 µs. It does not look at the current for 3.75 µs after that. `nFAULT` never pulls.
- At 0.6 A, High of an `L293D` is some 1.4 V under `VCC2`, and Low some 1.2 V over ground; for an `L293` that is so at 1 A. Its datasheet has only this one point, so at other currents it is a rough guide.
- What an `SN754410` loses is as typical in its datasheet at 0.5 A and 1 A: 1.1 V and 1.4 V for High, 1 V and 1.2 V for Low. The diodes inside have 1.4 V at 0.5 A, those to ground too.
- The outputs of a `TC4427` have 7 Ω. Its inputs are High from 2.4 V on and Low under 0.8 V. Its delay of some 0.04 µs is left out.
- An `HX711` gives the value of the moment it is done. Noise, errors, its own supply (`VSUP` `BASE` `VFB`) and a clock from outside (`XI`) are left out. With an input over AVDD − 1.3 V or under 1.2 V a real one does not measure right, which is not looked at here.
- An `HT16K33` has 1.056 ms for each digit and nine such times in a round, the last of which is for reading keys, with nothing lit. Keys and `INT` are left out. A `ROW` gives 30 mA with 3 V left to the supply, and 25 mA with 2 V. Its address is the one with `A0` to `A2` not wired.
- An `INA219` reads the difference in steps of 10 µV up to ±320 mV, and the voltage in steps of 4 mV up to 26 V. Its errors, and the time it takes, are left out.
- An `INA226` reads the difference in steps of 2.5 µV up to ±81.92 mV, and the voltage in steps of 1.25 mV up to 36 V. The rest is as for an `INA219`.
- The output of an `LM386` rests at half its supply while there is no sound, and comes to about 0.8 V from the supply and from 0 V. The 50 kΩ at its input, how much current it can give, and the 4 mA that it takes itself are left out.
- An `INA180` follows up to the frequency typical in its datasheet, from 350 kHz for the A1 to 105 kHz for the A4. The 0.02 V that it stays under its supply, and its offset, are left out.
- An `ACS712` has 1.2 mΩ in the way of the current, and follows up to 80 kHz. Its noise (some 20 mV in the version for 5 A), its errors and `FILTER` are left out.
- How far the resistance of an `MCP4131` and those like it is off (±20 %), how that of its wiper changes, and its capacitance, are left out. The wiper has 75 Ω.
- The outputs of a `MAX3232` count as ±5.5 V through 55 Ω, which is some ±5.4 V at 3 kΩ. Its receivers have 5 kΩ to ground, and give a Low over 1.5 V and a High under 1.2 V, the typical values at 3.3 V.
- Of a `W25Q16` and those like it there are only the first 128 bytes, all `0xFF` at first. Writing takes 0.4 ms and wiping 4 KB 45 ms, as is typical. It does not answer to instructions that are not named here.
- The delay of `INT` of a `TCA9534` and those like it, and the short, strong pull of a `PCF8575` just after a 1 was written, are left out.
- A converter IC makes a number of the voltage there is at the one moment its clock says. The time it needs to take that in, and its errors, are left out.
- An `SHT31` gives what there was when it was told to measure. That takes as long as its datasheet says at the most (15 ms, 6 ms or 4 ms), and its errors are left out. So are the commands that begin with `0x2C`, with which it holds SCL until it is done, those to measure again and again, its heater, and `ALERT`.
- An `AHT20` and an `ADS1115` too give what there was when they were told to measure: that of an `ADS1115` is no average over the time it measures. When it measures on and on, it gives the value of the moment it is read. What becomes of an input over its supply is left out, and so are `ALERT` and `ADDR` on `SDA` or `SCL`.
- A `BME280` too gives what there was when it was told to measure, after the time typical in its datasheet. While it goes on by itself, it gives what there is when it is read. The correction values are always the same: those of the example in the datasheet of the `BMP280`, and common ones for the humidity. Averages, the filter that evens out changes, the time between two measurements, and SPI are left out.
- A `DS18B20` gives the temperature of the moment it was told to measure, after the longest time in its datasheet. It answers a call 30 µs later with a Low of 120 µs, and looks at the line 30 µs after each Low began. The commands to search for all sensors (`0xF0`), or for those that warn, are left out.
- An `HC-SR04` holds `ECHO` High from 200 µs after `TRIG` has gone Low again, for 58 µs per cm. Sound that does not come back, how its speed goes with the temperature, and errors are left out.
- A `DHT22` and a `DHT11` give what there is as they are asked. A real one gives what it measured the time before, and has to be left alone for 2 seconds in between. The High of a 0 is 27 µs long and that of a 1 70 µs.
- An `SG90` turns to −90° with 1 ms, to the middle with 1.5 ms and to 90° with 2 ms, and takes 0.1 s for 60°. It is taken to begin in the middle. The current of its motor and what it has to move are left out. `PWM` counts as High from 2 V on, which its datasheet does not say.
- To a `TSOP38238` and those like it an LED is lit once more than 1 mA goes through it. `OUT` goes Low after 10 flashes, and is let go of as long after the last as 11 of them take. 30 kΩ inside then holds it High. How far away it is, which way it looks, the light in the room, and that it gets less sensitive while flashes go on for long, are left out.
- An `MPU6050` leans about its Y axis only, as an `ADXL345` does. It gives 0 until 4 ms and one sample have gone by since it was woken. Its temperature is always 25 °C. Being moved or turned, noise, errors, `INT`, its memory for many samples, the pins for further sensors and measuring only now and then are left out.
- An `ADXL345` leans about its Y axis only: X is the sine of the pull of the earth and Z the cosine. The first value is there 1.1 ms and one more sample after it began to measure. Being moved, noise, errors, taps, its memory for many samples, sleep, SPI and its INT pins are left out.
- An `SC1602` takes 37 µs for each instruction or letter and 1.52 ms to clear all, an `AQM0802` 26.3 µs and 1.08 ms; what comes meanwhile is lost. Letters of your own, the cursor, reading from it, how dark it is by `VO`, and the waits after power-up are left out. The letters are those for Japan, with kana from `0xA1` to `0xDF`.
- All the dots of an `SSD1306` are taken to be off at first, which is not promised for a real one. How bright it is, scrolling, the settings that shift its lines, and reading from it are left out.
- The resistance of a filament goes with its absolute temperature to the power of 1.2, and the heat it sends out with the 4th. It is taken to have 2800 K while it glows and 300 K while it is cold.
- A `MAX31855` always takes 1 °C to be 41.276 µV. Its `T-` is taken to go to GND inside, over 1 kΩ. It gives the value from just before `CS` goes Low. The 0.1 s or so that it takes to measure is left out, and the bits that tell of a broken or shorted thermocouple are always 0.
- An `LM75B` gives the temperature of the moment it is read, while a real one measures every 100 ms. `OS` can be turned over. Its use for interrupts, the count of how often in a row it was too warm, and its sleep are left out.
- So does a `TMP102`. It cannot be asked to measure just once, and `ADD0` cannot go to `SDA` or `SCL`. The rest is as for an `LM75B`.
- So does an `MCP9808`. Its use for interrupts, its sleep and its locks are left out.
- A `BH1750` gives the light of the moment its measuring ends. How long that takes is the typical time in its datasheet. The colour of the light, where it comes from, and its errors are left out.
- A switch in a `TCA9548A` has 12 Ω. It lets a voltage through up to 1.9 V with a supply of 3.3 V, and up to 3.6 V with one of 5 V. Above that, the pull-ups of the branch take the line up.
- A `DS3231` is taken to be at midnight of 1 January 2000 at first, and to count exactly. There is no `VBAT`, `32kHz` or `RST`.
- An `ADT7410` and an `MCP3425` give the value of the moment they are read. The time they take to measure is left out, and so are their errors. That time is 240 ms for an `ADT7410`, and for an `MCP3425` some 4 ms with 12 bits and 67 ms with 16.
- A `WS2812B` reads a High of more than 0.6 µs as 1 and a shorter one as 0. It changes its colour once nothing has come for 50 µs; newer ones wait for 280 µs. The current it takes, its delay, and what supply it needs are left out. `@drive` sends a 1 as 0.85 µs of High and a 0 as 0.4 µs, with 1.25 µs for each bit.
- An `MCP4725` has 1 Ω at its output, and 1 kΩ, 100 kΩ or 500 kΩ to GND while it is off. It changes as soon as the number has come, where a real one takes some 6 µs. What it writes into its memory for good, and its errors, are left out.
- A `PCM5102` has 1 Ω at its outputs, which change as soon as the numbers for both sides have come. The filter that smooths the steps, and its delay, are left out. Only the upper 16 bits of each number count, and pins that set it up, such as `SCK` and `FMT`, do nothing.
- An `MCP4921` and those like it also have 1 Ω at their outputs, which is an assumption, and 500 kΩ to GND while they are off. A real one takes some 4.5 µs to settle. No output goes over the supply.
- A pin of a `PCF8574` that is let go of has a pull-up of 33 kΩ, which gives 0.1 mA at 3.3 V. The datasheet only says that it is between 0.03 and 0.3 mA. The short, strong pull just after a 1 was written, and the delay of `INT`, are left out.
- A `PCA9685` has a clock of 25 MHz sharp, which has counted from the beginning. A real one is off by some percent and begins to count as it wakes up. Its outputs have 50 Ω, and change over with the stop on I2C.
- An `MCP100` acts at the typical voltage of its datasheet, as at 2.625 V for a `270`, lets go 0.05 V over that, and waits for 350 ms. Real ones wait for 150 to 700 ms. That it needs some 10 µs to notice, and 1 V to work, is left out.
- The most current an `A4988` lets through is the voltage at `REF` ÷ (8 × the resistor it is measured by). One output has 0.32 Ω, and a diode leaves 1.2 V at 1.5 A. The current is off for 30 µs at a time, and is not looked at for 1 µs after it is on again. `ROSC` is taken to be at VDD. How the shaft turns, the voltage a turning motor makes, the 1 ms it needs to wake up, and that it stops when it is too hot or carries too much are left out.
- The most current a `DRV8825` lets through is the voltage at `AVREF` or `BVREF` ÷ (5 × the resistor it is measured by). The current is turned on again every 33 µs (30 kHz), and is not looked at for 3.75 µs after that. So with a high voltage and a winding of little inductance it can go over what is set. One output has 0.2 Ω, as at 25 °C. `DECAY` is taken to be left open. The voltage of its diodes is not in the datasheet: it is taken as 1 V at 1 A.
- An output of a `TBD62083` has 2 Ω, and its diodes leave 2 V, the most in its datasheet. Its inputs are High from 2.5 V on and Low under 0.6 V, and take nothing, where a real one takes up to 0.1 mA.
- One of a `TBD62783` has 1.6 Ω, and its diodes leave 2 V as well. Its inputs are High from 2 V on and Low under 0.6 V, and take nothing, where a real one takes up to 0.1 mA.
- An output of a `TPIC6B595` has 4.2 Ω, and one that is let go of is held at 50 V at most. Its inputs are High from 85 % of the supply on and Low under 15 %. That it holds a current back at some 0.5 A is left out. All that is in it is taken to be 0 at first.
- At 1 A, High of an `L298N` is some 1.35 V under `VS`, and Low some 1.2 V over ground. Its inputs are High from 2.3 V on and Low under 1.5 V. What it takes for itself (some tens of mA), and that it stops when it is too hot, are left out. Without diodes beside it a real one breaks. Here a coil is taken to stop at 50 V.
- A memory takes the whole 5 ms that its datasheet allows for keeping what was written. Many are done sooner.
- An `MCP73831` is the one with `-2AC` in its name, with the typical values. It works from 3.45 V on. What it takes for itself (about 0.5 mA), and that it gives less when it is too hot, are left out. The battery does not fill up: its voltage is the one that is written.
- A `TP4056` has the typical values too. It works with a supply over 3.8 V that is 0.1 V over the battery. The 1200 it goes by is 1000 or 1100 for some, by maker and by year. `TEMP` is taken to be at GND, so that it does not look at how warm the battery is, and cannot be written.
- A `MAX7219` has the typical values. Each digit has 1/6400 s, the first 1/32 of which is dark. The current of a segment comes from the resistor by a formula that goes with the table in the datasheet for LEDs of 2 V; under 9.53 kΩ it is no more. It is less once there is less than about 1 V between the pin and the supply. As the datasheet has it, an input is High over 3.5 V and Low under 0.8 V. The digits are taken to be all 0 at first. What the IC takes for itself is left out.
- A `DW01A` has the typical values. It cuts off 80 ms after the battery is over 4.3 V, 40 ms after it is under 2.4 V, 10 ms after `CS` is over 0.15 V, and 5 µs after that is over 1.35 V. To see that the load is gone after too much has flowed, it is taken to pull `CS` to GND with 20 kΩ inside. The datasheet does not give that: it is made up to go with what it says, that a load of more than some 500 kΩ counts as none. Left out are that it does not charge a cell that is all but empty, and the 3 µA it takes for itself.
- A `MAX485` drives each line through 30 Ω, and has 15 kΩ from each to GND. It reads High once `A` is 10 mV over `B` and Low once it is 10 mV under, and keeps its last reading in between. Its datasheet promises that only from ±200 mV on. An `MCP2561` drives each through 45 Ω, which is 2 V over 60 Ω, and has 30 kΩ from each to half its supply. Its `RXD` goes Low with more than 0.75 V between the lines, and High under 0.65 V. An `SN65HVD230` drives each through 20 Ω, and has 35 kΩ from each to 0.7 times its supply. A resistor at `RS` to make its edges slower does nothing here. A `TLIN1029` pulls to GND through 50 Ω; the 30 kΩ up inside it, and that it makes its edges slower, are left out. Their delays, the voltages they stand, what stops one that sends for too long, and reflections at the ends of a line are left out.
- At 1 A the switch of an `MC34063` leaves about 1.05 V between a line and GND, and about 1.5 V between a supply and a line. How long it is on follows the formula in its datasheet, the capacitor at `CT` ÷ 40 µF, in seconds. Emptying that takes a sixth of the time. Its delays, and the current it uses itself, are left out.
- A `74HC4051`, `74HC4052` or `74HC4053` joins the pins that are chosen through 80 Ω, the typical value with a supply of 4.5 V. That it has more with a lower supply, takes a moment to change over, and has a capacitance inside, is left out. For a `74HC4066` it is 50 Ω, for a `74LVC1G66` 6 Ω, and for a `CH440` to `CH444` 5 Ω, which holds for signals up to 2 V with a supply of 5 V. That it is some 13 Ω with 3.3 V is left out. A `CD4066` counts as 50 Ω too, though a real one has some hundreds at 5 V.
- A switch in a `TXS0108E` has 400 Ω, and its pull-ups 4 kΩ while High and 40 kΩ while Low. The pull-ups of a `TXS0102` and a `TXS0104E` have 10 kΩ, and a switch of a `PCA9306` 5 Ω. The datasheet of the `TXS0102` does not give its switch, which is taken to have 100 Ω. All of them let a voltage through up to 0.25 V under the lower supply, which is assumed. That a `TXS` drives an edge hard for a moment, to make it faster, is left out.
- A `TJ7660` changes its four switches over at 5 kHz. Each has 7 Ω, such that with capacitors of 10 µF its output has the 60 Ω that are typical in its datasheet. It takes 100 µA for itself. How all of that goes with the supply is left out.
- The charger of a `CH224K` is taken to give 5 V at first, and after 100 ms to go to what it is asked for at 30 mV each microsecond. How long it takes in fact depends on the charger. It has 0.1 Ω and no limit to its current, and always gives what it is asked for. The resistor at `CFG1` counts as the closest of the three in the datasheet.
- `TCK106AF`, `TCK107AF` and `TCK108AF` have 63 mΩ while on, which is their value with a supply of 5 V. Some 85 µs after being turned on, their output begins to go up, and takes some 160 µs for that. Those are the times at 3.3 V; how they go with the supply is left out. Even while off, a current flows back through a diode inside where the output is higher than the input. While they are off, `TCK107AF` and `TCK108AF` put 100 Ω from the output to GND.
- A `MIC5219` needs its input 0.1 V + 0.5 Ω × its current over its output, gives no more than 0.7 A, and takes 80 µA for itself. For an `RT9080` that is 0.52 Ω × its current, 1.1 A and 2 µA, and it puts 80 Ω from its output to GND while it is off. All of these are the typical values in the datasheets. That they stop when they are too hot is left out.
- For an `AP2112` it is 0.42 Ω × its current (0.25 V at 600 mA), 0.6 A and 55 µA, with 60 Ω to GND while it is off. Its datasheet promises at least that 0.6 A. That it goes back to 50 mA into a short is left out.
- A `CH217` has 70 mΩ while on. It holds the current to what was set with its output at 5 V, to 60 % of that at 0 V, and evenly between. It begins to work with 2.2 V at its supply and stops under 2.0 V. A `CH213` has 160 mΩ and holds the current to 1.3 A, or to 0.25 A with its output under 0.95 V. That they stop when they are too hot, take a moment to turn on, or discharge their output once off, is left out.
- A `MAX40200` lets a current through one way only while it is on, and nothing either way while it is off. It loses 15 mV and what 165 mΩ take, which comes to its datasheet for the SOT23 case at 3.3 V: 32 mV at 100 mA and 97 mV at 500 mA. It turns on within some 65 µs. It does not hold the current back, and that it stops when it is too hot is left out.
- A digital transistor is an ordinary one with an hFE of 100 and its two resistors, which are taken to be exactly what the datasheet has as typical; real ones are up to 30 % off.
- A `TPS2553` has 85 mΩ while on, and works from 2.35 V at its supply. With the same resistor, real ones differ by some 6 % (with 20 kΩ, at 25 °C). That it stops when a current comes back from its output, takes a moment to turn on, or stops when it is too hot, is left out.
- A regulator with a name follows the typical values of its datasheet. The most a `NJU7223` gives is its absolute maximum of 0.7 A, and for an `MCP1703` it is the 0.4 A it gives into a short. That one uses more itself the more it gives (an `LP2950` about 8 mA at 100 mA), and stops when it is too hot, is left out.
- In a part of the circuit that is not joined to GND, as before a transformer or behind an SSR, voltages are counted from the net named second at its first source of voltage.
- A regulator without a name uses no current of its own and has no limit to what it gives. The LED in an optocoupler or an SSR has a Vf of about 1.2 V, and how long these take to switch is left out.
- A transformer has no losses, and its two coils are perfectly coupled. It passes no direct current. Its core does not saturate, so the current in a coil can grow without end.
- A MOSFET begins to carry a little current just before its threshold, within about 0.1 V.
- Supplies keep their voltage however much current is drawn.
- How warm the parts are, except a thermistor, and component tolerances are left out.

The arithmetic is checked against the circuit simulator ngspice. With the same component models, the voltages and currents of the examples that move come out almost the same. Differences stand out where the gate of a MOSFET is close to its threshold, because of the early start described above, and in the voltage of a net that is left floating, as between a transistor that is off and an LED: a tiny leakage alone decides it, so it is not to be relied on. Where a coil and a capacitor go on swinging many tens of times, the size of the swings agrees but their timing drifts a little. This checks the calculation, not how close the models are to real components.

## What cannot be drawn yet

For a circuit it cannot draw, WireGlyph gives an error with the reason rather than a wrong picture.

- A transistor with nothing on its emitter or source

Before a picture is given out, the connections are read back from the lines as drawn and compared with the text.

## Examples

The difficulty goes from 1 to 5. ★1 has a few parts and a single thing to see, ★3 uses the basics of transistors, op-amps or a bus, and in ★5 several things are at work at once, to be followed step by step.

### First steps

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| MCU and ADC on a single wire | ★☆☆☆☆ | [wire-only.glyph](examples/wire-only.glyph) | [SVG](examples/wire-only.en.svg) |
| An LED on the wire from MCU to ADC | ★☆☆☆☆ | [wire-led.glyph](examples/wire-led.glyph) | [SVG](examples/wire-led.en.svg) |
| Even a direct wire from MCU to ADC blunts a signal | ★☆☆☆☆ | [wire-direct.glyph](examples/wire-direct.glyph) | [SVG](examples/wire-direct.en.svg) |
| A resistor between MCU and ADC blunts it more | ★☆☆☆☆ | [wire-resistor.glyph](examples/wire-resistor.glyph) | [SVG](examples/wire-resistor.en.svg) |
| A wire with a pull-up: slow to fill, quick to empty | ★☆☆☆☆ | [wire-pullup.glyph](examples/wire-pullup.glyph) | [SVG](examples/wire-pullup.en.svg) |
| LED | ★☆☆☆☆ | [led.glyph](examples/led.glyph) | [SVG](examples/led.en.svg) |
| Why an LED needs a resistor: 5 V straight on it destroys it | ★☆☆☆☆ | [led-bare.glyph](examples/led-bare.glyph) | [SVG](examples/led-bare.en.svg) |
| LED lit with Low | ★☆☆☆☆ | [led-low.glyph](examples/led-low.glyph) | [SVG](examples/led-low.en.svg) |
| Lighting an LED with a switch | ★☆☆☆☆ | [led-switch.glyph](examples/led-switch.glyph) | [SVG](examples/led-switch.en.svg) |
| The order of a resistor and an LED: what happens when the wire touches something | ★☆☆☆☆ | [led-order.glyph](examples/led-order.glyph) | [SVG](examples/led-order.en.svg) |
| Choosing the resistors for LEDs of different colours | ★☆☆☆☆ | [led-colors.glyph](examples/led-colors.glyph) | [SVG](examples/led-colors.en.svg) |
| Three LEDs on one pin: in parallel | ★☆☆☆☆ | [led-three.glyph](examples/led-three.glyph) | [SVG](examples/led-three.en.svg) |
| Three LEDs on one pin: one resistor does not share evenly | ★☆☆☆☆ | [led-share.glyph](examples/led-share.glyph) | [SVG](examples/led-share.en.svg) |
| Changing the brightness of an LED: by a resistor or by PWM | ★☆☆☆☆ | [led-pwm.glyph](examples/led-pwm.glyph) | [SVG](examples/led-pwm.en.svg) |
| Button and pull-up | ★☆☆☆☆ | [button.glyph](examples/button.glyph) | [SVG](examples/button.en.svg) |
| A button that gives High when pressed (pull-down) | ★☆☆☆☆ | [button-high.glyph](examples/button-high.glyph) | [SVG](examples/button-high.en.svg) |
| Position of a knob | ★☆☆☆☆ | [pot.glyph](examples/pot.glyph) | [SVG](examples/pot.en.svg) |
| A potentiometer used as a plain variable resistor | ★☆☆☆☆ | [pot-rheostat.glyph](examples/pot-rheostat.glyph) | [SVG](examples/pot-rheostat.en.svg) |
| The tapers of a potentiometer: A, B and C | ★☆☆☆☆ | [pot-taper.glyph](examples/pot-taper.glyph) | [SVG](examples/pot-taper.en.svg) |
| Voltage divider | ★☆☆☆☆ | [divider.glyph](examples/divider.glyph) | [SVG](examples/divider.en.svg) |
| Two ways to connect resistors: in series and in parallel | ★☆☆☆☆ | [resistors.glyph](examples/resistors.glyph) | [SVG](examples/resistors.en.svg) |
| Two ways to connect batteries: in series and in parallel | ★☆☆☆☆ | [batteries.glyph](examples/batteries.glyph) | [SVG](examples/batteries.en.svg) |
| A diode lets current through one way only | ★☆☆☆☆ | [diode-one-way.glyph](examples/diode-one-way.glyph) | [SVG](examples/diode-one-way.en.svg) |
| The forward voltage of three kinds of diode | ★☆☆☆☆ | [diodes.glyph](examples/diodes.glyph) | [SVG](examples/diodes.en.svg) |
| The heat of a resistor and its rating: how large it has to be | ★★☆☆☆ | [resistor-power.glyph](examples/resistor-power.glyph) | [SVG](examples/resistor-power.en.svg) |
| A resistor array: the resistors of four LEDs in one part | ★★☆☆☆ | [resistor-array.glyph](examples/resistor-array.glyph) | [SVG](examples/resistor-array.en.svg) |
| How far the tolerance of the resistors puts a divider off | ★★☆☆☆ | [divider-tolerance.glyph](examples/divider-tolerance.glyph) | [SVG](examples/divider-tolerance.en.svg) |
| Lighting an LED with a digital transistor | ★★☆☆☆ | [digital-switch.glyph](examples/digital-switch.glyph) | [SVG](examples/digital-switch.en.svg) |
| Lighting an LED with a single transistor | ★★☆☆☆ | [transistor-switch.glyph](examples/transistor-switch.glyph) | [SVG](examples/transistor-switch.en.svg) |
| Inside a digital transistor: two resistors and a transistor | ★★☆☆☆ | [digital-inside.glyph](examples/digital-inside.glyph) | [SVG](examples/digital-inside.en.svg) |
| Three LEDs on one pin: leaving it to a transistor | ★★☆☆☆ | [led-transistor.glyph](examples/led-transistor.glyph) | [SVG](examples/led-transistor.en.svg) |
| Lighting a lamp with a single MOSFET | ★★☆☆☆ | [mosfet-switch.glyph](examples/mosfet-switch.glyph) | [SVG](examples/mosfet-switch.en.svg) |
| Three LEDs on one pin: in series | ★★☆☆☆ | [led-series.glyph](examples/led-series.glyph) | [SVG](examples/led-series.en.svg) |
| A supply and its resistors stand for one battery and one resistor | ★★☆☆☆ | [thevenin.glyph](examples/thevenin.glyph) | [SVG](examples/thevenin.en.svg) |
| What two supplies do can be worked out one by one and added | ★★☆☆☆ | [superposition.glyph](examples/superposition.glyph) | [SVG](examples/superposition.en.svg) |
| RC filter that smooths PWM | ★★☆☆☆ | [rc.glyph](examples/rc.glyph) | [SVG](examples/rc.en.svg) |
| Smoothing PWM twice | ★★☆☆☆ | [rc-two.glyph](examples/rc-two.glyph) | [SVG](examples/rc-two.en.svg) |
| Holding back what stands still, letting through what swings | ★★☆☆☆ | [highpass.glyph](examples/highpass.glyph) | [SVG](examples/highpass.en.svg) |
| The current in a coil cannot change at once | ★★☆☆☆ | [coil-current.glyph](examples/coil-current.glyph) | [SVG](examples/coil-current.en.svg) |
| Inside an output pin | ★★☆☆☆ | [output-pin.glyph](examples/output-pin.glyph) | [SVG](examples/output-pin.en.svg) |
| What an MCU needs to run | ★★☆☆☆ | [minimal.glyph](examples/minimal.glyph) | [SVG](examples/minimal.en.svg) |

### Buttons and knobs

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Rotary encoder | ★★☆☆☆ | [encoder.glyph](examples/encoder.glyph) | [SVG](examples/encoder.en.svg) |
| Three buttons on one pin | ★★☆☆☆ | [keys-adc.glyph](examples/keys-adc.glyph) | [SVG](examples/keys-adc.en.svg) |
| Reading two voltages with one pin | ★★☆☆☆ | [mux.glyph](examples/mux.glyph) | [SVG](examples/mux.en.svg) |
| Narrowing the range of a knob | ★★☆☆☆ | [pot-range.glyph](examples/pot-range.glyph) | [SVG](examples/pot-range.en.svg) |
| A matrix of keys | ★★☆☆☆ | [key-matrix.glyph](examples/key-matrix.glyph) | [SVG](examples/key-matrix.en.svg) |
| Telling an open door by a magnet | ★★☆☆☆ | [reed.glyph](examples/reed.glyph) | [SVG](examples/reed.en.svg) |
| Counting turns with a Hall switch | ★★☆☆☆ | [hall-switch.glyph](examples/hall-switch.glyph) | [SVG](examples/hall-switch.en.svg) |
| A transistor on a pin that is looked at while starting | ★★★☆☆ | [strap-pin.glyph](examples/strap-pin.glyph) | [SVG](examples/strap-pin.en.svg) |
| A button that turns a light on and off by turns | ★★★☆☆ | [toggle.glyph](examples/toggle.glyph) | [SVG](examples/toggle.en.svg) |
| A changeover switch without bouncing | ★★★☆☆ | [debounce-latch.glyph](examples/debounce-latch.glyph) | [SVG](examples/debounce-latch.en.svg) |
| Reading many voltages with one converter pin | ★★★☆☆ | [analog-mux.glyph](examples/analog-mux.glyph) | [SVG](examples/analog-mux.en.svg) |
| Keys that look pressed and are not | ★★★☆☆ | [key-ghost.glyph](examples/key-ghost.glyph) | [SVG](examples/key-ghost.en.svg) |
| A diode for each key | ★★★☆☆ | [key-diode.glyph](examples/key-diode.glyph) | [SVG](examples/key-diode.en.svg) |
| Reading many buttons on three pins | ★★★☆☆ | [shift-in.glyph](examples/shift-in.glyph) | [SVG](examples/shift-in.en.svg) |
| Reading a joystick with a converter over I2C | ★★★☆☆ | [joystick.glyph](examples/joystick.glyph) | [SVG](examples/joystick.en.svg) |
| Telling a touch | ★★★☆☆ | [touch.glyph](examples/touch.glyph) | [SVG](examples/touch.en.svg) |
| Reading a temperature with a pin that has no A/D converter | ★★★☆☆ | [rc-timing.glyph](examples/rc-timing.glyph) | [SVG](examples/rc-timing.en.svg) |
| Reading where a resistive touch panel is touched | ★★★★☆ | [touch-panel.glyph](examples/touch-panel.glyph) | [SVG](examples/touch-panel.en.svg) |
| Fewer pins for a matrix of keys, with a 74HC138 | ★★★★☆ | [key-decoder.glyph](examples/key-decoder.glyph) | [SVG](examples/key-decoder.en.svg) |
| Reading a matrix of keys over the two lines of I2C | ★★★★☆ | [key-expander.glyph](examples/key-expander.glyph) | [SVG](examples/key-expander.en.svg) |

### Finding faults, and what you measure with

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| When an LED stays dark: measure a voltage to find out why | ★☆☆☆☆ | [fault-led.glyph](examples/fault-led.glyph) | [SVG](examples/fault-led.en.svg) |
| Measure step by step from the supply to find where it is broken | ★★☆☆☆ | [fault-trace.glyph](examples/fault-trace.glyph) | [SVG](examples/fault-trace.en.svg) |
| With two supplies, join their GNDs | ★★☆☆☆ | [fault-gnd.glyph](examples/fault-gnd.glyph) | [SVG](examples/fault-gnd.en.svg) |
| A pin without its pull-up reads the noise of the room | ★★☆☆☆ | [floating-pin.glyph](examples/floating-pin.glyph) | [SVG](examples/floating-pin.en.svg) |
| Two outputs joined together fight, and break | ★★☆☆☆ | [pin-fight.glyph](examples/pin-fight.glyph) | [SVG](examples/pin-fight.en.svg) |
| Inside a voltmeter: just joining it can lower the voltage | ★★☆☆☆ | [meter-volts.glyph](examples/meter-volts.glyph) | [SVG](examples/meter-volts.en.svg) |
| Inside an ohmmeter: it reads wrong while the part is on the board | ★★☆☆☆ | [meter-ohms.glyph](examples/meter-ohms.glyph) | [SVG](examples/meter-ohms.en.svg) |
| Inside an ammeter: put it in the line, or its fuse blows | ★★☆☆☆ | [meter-amps.glyph](examples/meter-amps.glyph) | [SVG](examples/meter-amps.en.svg) |
| It runs with its supply off: a current through the signal line | ★★★☆☆ | [back-power.glyph](examples/back-power.glyph) | [SVG](examples/back-power.en.svg) |
| What a logic analyzer does not show | ★★★☆☆ | [logic-analyzer.glyph](examples/logic-analyzer.glyph) | [SVG](examples/logic-analyzer.en.svg) |

### Showing things with LEDs and displays

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Constant current for LEDs | ★★★☆☆ | [led-constant.glyph](examples/led-constant.glyph) | [SVG](examples/led-constant.en.svg) |
| A matrix of LEDs: nine LEDs on six pins | ★★★☆☆ | [led-matrix.glyph](examples/led-matrix.glyph) | [SVG](examples/led-matrix.en.svg) |
| Six LEDs on three pins (charlieplexing) | ★★★☆☆ | [led-charlie.glyph](examples/led-charlie.glyph) | [SVG](examples/led-charlie.en.svg) |
| Two seven-segment digits lit in turn by an MCU | ★★★☆☆ | [led-digits.glyph](examples/led-digits.glyph) | [SVG](examples/led-digits.en.svg) |
| Lighting seven-segment displays with common anodes | ★★★☆☆ | [led-digits-anode.glyph](examples/led-digits-anode.glyph) | [SVG](examples/led-digits-anode.en.svg) |
| Showing a digit on seven segments over four lines | ★★★☆☆ | [segment-decoder.glyph](examples/segment-decoder.glyph) | [SVG](examples/segment-decoder.en.svg) |
| Lighting many LEDs from three pins | ★★★☆☆ | [shift-out.glyph](examples/shift-out.glyph) | [SVG](examples/shift-out.en.svg) |
| Telling LEDs their colours over one line | ★★★☆☆ | [ws2812.glyph](examples/ws2812.glyph) | [SVG](examples/ws2812.en.svg) |
| Lighting a matrix of LEDs over three lines | ★★★★☆ | [led-matrix-shift.glyph](examples/led-matrix-shift.glyph) | [SVG](examples/led-matrix-shift.en.svg) |
| Counting from 0 to 9 on seven segments | ★★★★☆ | [digit-counter.glyph](examples/digit-counter.glyph) | [SVG](examples/digit-counter.en.svg) |
| Lighting a seven-segment display digit by digit | ★★★★☆ | [max7219.glyph](examples/max7219.glyph) | [SVG](examples/max7219.en.svg) |
| Lighting many LEDs over the two lines of I2C | ★★★★☆ | [matrix-i2c.glyph](examples/matrix-i2c.glyph) | [SVG](examples/matrix-i2c.en.svg) |
| Writing on a small display over I2C | ★★★★☆ | [lcd-i2c.glyph](examples/lcd-i2c.glyph) | [SVG](examples/lcd-i2c.en.svg) |
| Drawing with dots on a small OLED display | ★★★★☆ | [oled.glyph](examples/oled.glyph) | [SVG](examples/oled.en.svg) |
| Driving a display of two lines with 16 letters over six wires | ★★★★☆ | [lcd.glyph](examples/lcd.glyph) | [SVG](examples/lcd.en.svg) |

### Measuring with sensors

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Temperature with a thermistor | ★☆☆☆☆ | [thermistor.glyph](examples/thermistor.glyph) | [SVG](examples/thermistor.en.svg) |
| A temperature from a sensor IC | ★☆☆☆☆ | [temperature.glyph](examples/temperature.glyph) | [SVG](examples/temperature.en.svg) |
| Reading how bright it is with a phototransistor | ★☆☆☆☆ | [phototransistor.glyph](examples/phototransistor.glyph) | [SVG](examples/phototransistor.en.svg) |
| Reading how bright it is with a CdS cell | ★☆☆☆☆ | [light-cds.glyph](examples/light-cds.glyph) | [SVG](examples/light-cds.en.svg) |
| A light that comes on in the dark | ★★☆☆☆ | [night-light.glyph](examples/night-light.glyph) | [SVG](examples/night-light.en.svg) |
| Reading how wet soil is with two rods | ★★☆☆☆ | [soil.glyph](examples/soil.glyph) | [SVG](examples/soil.en.svg) |
| A light that comes on for a while when someone is near | ★★☆☆☆ | [pir.glyph](examples/pir.glyph) | [SVG](examples/pir.en.svg) |
| Telling white from black by the light that comes back | ★★☆☆☆ | [line-sensor.glyph](examples/line-sensor.glyph) | [SVG](examples/line-sensor.en.svg) |
| Reading light with a photodiode and one resistor | ★★☆☆☆ | [photodiode-one.glyph](examples/photodiode-one.glyph) | [SVG](examples/photodiode-one.en.svg) |
| Measuring a distance by how long a sound takes to come back | ★★☆☆☆ | [distance.glyph](examples/distance.glyph) | [SVG](examples/distance.en.svg) |
| Reading how hard something is pressed | ★★☆☆☆ | [fsr.glyph](examples/fsr.glyph) | [SVG](examples/fsr.en.svg) |
| Every pin of a sensor | ★★☆☆☆ | [sensor-pins.glyph](examples/sensor-pins.glyph) | [SVG](examples/sensor-pins.en.svg) |
| Reading a temperature over I2C | ★★★☆☆ | [temperature-i2c.glyph](examples/temperature-i2c.glyph) | [SVG](examples/temperature-i2c.en.svg) |
| Measuring light with an LED | ★★★☆☆ | [led-light.glyph](examples/led-light.glyph) | [SVG](examples/led-light.en.svg) |
| Dividing the voltage of a battery only while it is read | ★★★☆☆ | [battery-sense.glyph](examples/battery-sense.glyph) | [SVG](examples/battery-sense.en.svg) |
| Reading a voltage behind a large resistance | ★★★☆☆ | [adc-source.glyph](examples/adc-source.glyph) | [SVG](examples/adc-source.en.svg) |
| A GND wire shared with a motor puts the reading off | ★★★☆☆ | [ground-shift.glyph](examples/ground-shift.glyph) | [SVG](examples/ground-shift.en.svg) |
| Read too seldom, a fast wave looks like a slow one | ★★★☆☆ | [aliasing.glyph](examples/aliasing.glyph) | [SVG](examples/aliasing.en.svg) |
| Measuring how much light there is | ★★★☆☆ | [light-sensor.glyph](examples/light-sensor.glyph) | [SVG](examples/light-sensor.en.svg) |
| Reading a gas sensor: a heater and a resistance that changes | ★★★☆☆ | [gas.glyph](examples/gas.glyph) | [SVG](examples/gas.en.svg) |
| The small current of light, as a voltage | ★★★☆☆ | [photodiode.glyph](examples/photodiode.glyph) | [SVG](examples/photodiode.en.svg) |
| Reading temperature and humidity once they have been measured | ★★★☆☆ | [humidity.glyph](examples/humidity.glyph) | [SVG](examples/humidity.en.svg) |
| Reading temperature and humidity from a DHT22 over one line | ★★★☆☆ | [humidity-one.glyph](examples/humidity-one.glyph) | [SVG](examples/humidity-one.en.svg) |
| Having a DS18B20 measure, and reading the temperature | ★★★☆☆ | [one-wire-sensor.glyph](examples/one-wire-sensor.glyph) | [SVG](examples/one-wire-sensor.en.svg) |
| A fan that runs above a set temperature | ★★★☆☆ | [thermostat.glyph](examples/thermostat.glyph) | [SVG](examples/thermostat.en.svg) |
| Measuring how far something leans with an accelerometer | ★★★☆☆ | [tilt.glyph](examples/tilt.glyph) | [SVG](examples/tilt.en.svg) |
| An MPU6050 woken up, and how far it leans | ★★★☆☆ | [gyro.glyph](examples/gyro.glyph) | [SVG](examples/gyro.en.svg) |
| Wheatstone bridge: reading a small change of a resistance | ★★★☆☆ | [wheatstone.glyph](examples/wheatstone.glyph) | [SVG](examples/wheatstone.en.svg) |
| Measuring with four wires: keeping the resistance of the wires out | ★★★☆☆ | [four-wire.glyph](examples/four-wire.glyph) | [SVG](examples/four-wire.en.svg) |
| A piezo element: too little resistance behind it, and slow vibrations are lost | ★★★☆☆ | [piezo.glyph](examples/piezo.glyph) | [SVG](examples/piezo.en.svg) |
| The probe of an oscilloscope changes the wave it shows | ★★★★☆ | [probe.glyph](examples/probe.glyph) | [SVG](examples/probe.en.svg) |
| Measuring the pulse with light through a fingertip | ★★★★☆ | [pulse.glyph](examples/pulse.glyph) | [SVG](examples/pulse.en.svg) |
| Measuring temperature, humidity and air pressure with a BME280 | ★★★★☆ | [air.glyph](examples/air.glyph) | [SVG](examples/air.en.svg) |
| Turning the small voltage of a thermocouple into a temperature with a MAX31855 | ★★★★☆ | [thermocouple.glyph](examples/thermocouple.glyph) | [SVG](examples/thermocouple.en.svg) |
| Reading the small voltage of strain gauges with an HX711 | ★★★★☆ | [load-cell.glyph](examples/load-cell.glyph) | [SVG](examples/load-cell.en.svg) |

### Talking to other parts

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| UART | ★★☆☆☆ | [uart.glyph](examples/uart.glyph) | [SVG](examples/uart.en.svg) |
| Pull-up of I2C | ★★☆☆☆ | [i2c-pullup.glyph](examples/i2c-pullup.glyph) | [SVG](examples/i2c-pullup.en.svg) |
| One interrupt line for several parts | ★★☆☆☆ | [interrupt.glyph](examples/interrupt.glyph) | [SVG](examples/interrupt.en.svg) |
| I2C traffic | ★★☆☆☆ | [i2c-bus.glyph](examples/i2c-bus.glyph) | [SVG](examples/i2c-bus.en.svg) |
| Two parts on one I2C bus | ★★★☆☆ | [i2c-two.glyph](examples/i2c-two.glyph) | [SVG](examples/i2c-two.en.svg) |
| SPI | ★★★☆☆ | [spi.glyph](examples/spi.glyph) | [SVG](examples/spi.en.svg) |
| The modes of SPI: at which edge data are read | ★★★☆☆ | [spi-modes.glyph](examples/spi-modes.glyph) | [SVG](examples/spi-modes.en.svg) |
| Two parts on one SPI bus | ★★★☆☆ | [spi-two.glyph](examples/spi-two.glyph) | [SVG](examples/spi-two.en.svg) |
| 1-Wire | ★★★☆☆ | [one-wire.glyph](examples/one-wire.glyph) | [SVG](examples/one-wire.en.svg) |
| Joining an RS-232 device, with its voltages put right | ★★★☆☆ | [rs232.glyph](examples/rs232.glyph) | [SVG](examples/rs232.en.svg) |
| Receiving MIDI | ★★★☆☆ | [midi.glyph](examples/midi.glyph) | [SVG](examples/midi.en.svg) |
| On a long line a signal arrives late | ★★★☆☆ | [cable.glyph](examples/cable.glyph) | [SVG](examples/cable.en.svg) |
| Crosstalk: the signal of the wire next to it gets in | ★★★☆☆ | [crosstalk.glyph](examples/crosstalk.glyph) | [SVG](examples/crosstalk.en.svg) |
| Receiving the signal of a remote control, and reading it | ★★★☆☆ | [ir-receive.glyph](examples/ir-receive.glyph) | [SVG](examples/ir-receive.en.svg) |
| More analog inputs with an IC on SPI | ★★★☆☆ | [adc-spi.glyph](examples/adc-spi.glyph) | [SVG](examples/adc-spi.en.svg) |
| Reading a small difference with a converter IC on I2C | ★★★☆☆ | [adc-i2c.glyph](examples/adc-i2c.glyph) | [SVG](examples/adc-i2c.en.svg) |
| Making any voltage over I2C | ★★★☆☆ | [dac-i2c.glyph](examples/dac-i2c.glyph) | [SVG](examples/dac-i2c.en.svg) |
| A D/A converter of resistors alone, the R-2R ladder | ★★★☆☆ | [dac-r2r.glyph](examples/dac-r2r.glyph) | [SVG](examples/dac-r2r.en.svg) |
| Making a wave with a DAC on SPI | ★★★☆☆ | [dac-spi.glyph](examples/dac-spi.glyph) | [SVG](examples/dac-spi.en.svg) |
| Sending sound as numbers: I2S and a DAC for audio | ★★★☆☆ | [i2s.glyph](examples/i2s.glyph) | [SVG](examples/i2s.en.svg) |
| Turning a potentiometer from an MCU | ★★★☆☆ | [digital-pot.glyph](examples/digital-pot.glyph) | [SVG](examples/digital-pot.en.svg) |
| A memory on I2C that lasts without a supply | ★★★☆☆ | [eeprom.glyph](examples/eeprom.glyph) | [SVG](examples/eeprom.en.svg) |
| A tick every second from a clock IC | ★★★☆☆ | [rtc.glyph](examples/rtc.glyph) | [SVG](examples/rtc.en.svg) |
| More output pins, with an IC on I2C | ★★★☆☆ | [io-expander.glyph](examples/io-expander.glyph) | [SVG](examples/io-expander.en.svg) |
| More input pins, with an IC on I2C | ★★★☆☆ | [io-expander-in.glyph](examples/io-expander-in.glyph) | [SVG](examples/io-expander-in.en.svg) |
| More pins over I2C that go either way | ★★★☆☆ | [io-expander-quasi.glyph](examples/io-expander-quasi.glyph) | [SVG](examples/io-expander-quasi.en.svg) |
| Two sensors that have the same address | ★★★★☆ | [i2c-switch.glyph](examples/i2c-switch.glyph) | [SVG](examples/i2c-switch.en.svg) |
| RS-485, past a source of noise | ★★★★☆ | [rs485.glyph](examples/rs485.glyph) | [SVG](examples/rs485.en.svg) |
| CAN, with two that send at once | ★★★★☆ | [can.glyph](examples/can.glyph) | [SVG](examples/can.en.svg) |
| LIN, as used in cars: sending over a single wire | ★★★★☆ | [lin.glyph](examples/lin.glyph) | [SVG](examples/lin.en.svg) |
| Calming the ringing of a fast signal | ★★★★☆ | [damping.glyph](examples/damping.glyph) | [SVG](examples/damping.en.svg) |
| The resistor that stops ringing goes to the side that sends | ★★★★☆ | [damper-side.glyph](examples/damper-side.glyph) | [SVG](examples/damper-side.en.svg) |
| Stopping the reflections of a long line with a resistor | ★★★★☆ | [reflection.glyph](examples/reflection.glyph) | [SVG](examples/reflection.en.svg) |
| Three ways to stop reflections: in series, in parallel, with a capacitor | ★★★★☆ | [termination-kinds.glyph](examples/termination-kinds.glyph) | [SVG](examples/termination-kinds.en.svg) |
| Starting in download mode from USB | ★★★★☆ | [auto-reset.glyph](examples/auto-reset.glyph) | [SVG](examples/auto-reset.en.svg) |
| Writing to a flash memory over SPI, and reading it | ★★★★☆ | [flash.glyph](examples/flash.glyph) | [SVG](examples/flash.en.svg) |
| An IC that calls the MCU only when a button is pressed | ★★★★☆ | [io-expander-int.glyph](examples/io-expander-int.glyph) | [SVG](examples/io-expander-int.en.svg) |

### Joining different voltages

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| 5 V signal into 3.3 V | ★★☆☆☆ | [level-down.glyph](examples/level-down.glyph) | [SVG](examples/level-down.en.svg) |
| Protecting a pin from a high voltage | ★★☆☆☆ | [zener.glyph](examples/zener.glyph) | [SVG](examples/zener.en.svg) |
| Cutting off the top at a fixed height | ★★☆☆☆ | [clip.glyph](examples/clip.glyph) | [SVG](examples/clip.en.svg) |
| Protecting a line that goes both above and below ground | ★★★☆☆ | [tvs.glyph](examples/tvs.glyph) | [SVG](examples/tvs.en.svg) |
| Changing the voltage of signals that go either way | ★★★☆☆ | [level-both.glyph](examples/level-both.glyph) | [SVG](examples/level-both.en.svg) |
| Taking in a 24 V signal, kept apart | ★★★☆☆ | [optocoupler.glyph](examples/optocoupler.glyph) | [SVG](examples/optocoupler.en.svg) |
| Taking in, isolated, a signal that only pulls to GND (NPN output) | ★★★☆☆ | [optocoupler-npn.glyph](examples/optocoupler-npn.glyph) | [SVG](examples/optocoupler-npn.en.svg) |
| Joining 3.3 V and 5 V I2C | ★★★★☆ | [i2c-shift.glyph](examples/i2c-shift.glyph) | [SVG](examples/i2c-shift.en.svg) |
| Joining I2C at 3.3 V and at 5 V with an IC | ★★★★☆ | [i2c-shift-ic.glyph](examples/i2c-shift-ic.glyph) | [SVG](examples/i2c-shift-ic.en.svg) |

### Op-amps

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Voltage follower | ★★☆☆☆ | [follower.glyph](examples/follower.glyph) | [SVG](examples/follower.en.svg) |
| Inverting amplifier: so many times the input, upside down | ★★☆☆☆ | [amp-invert.glyph](examples/amp-invert.glyph) | [SVG](examples/amp-invert.en.svg) |
| Making a small voltage larger to read it | ★★★☆☆ | [amplify.glyph](examples/amplify.glyph) | [SVG](examples/amplify.en.svg) |
| Adding signals together | ★★★☆☆ | [amp-sum.glyph](examples/amp-sum.glyph) | [SVG](examples/amp-sum.en.svg) |
| Difference amplifier: only what two lines differ by | ★★★☆☆ | [amp-difference.glyph](examples/amp-difference.glyph) | [SVG](examples/amp-difference.en.svg) |
| The offset of an op-amp: the smaller the voltage, the more it matters | ★★★☆☆ | [offset.glyph](examples/offset.glyph) | [SVG](examples/offset.en.svg) |
| The output of an op-amp cannot change at once | ★★★☆☆ | [slew.glyph](examples/slew.glyph) | [SVG](examples/slew.en.svg) |
| The output of an op-amp only gives so much current | ★★★☆☆ | [op-limit.glyph](examples/op-limit.glyph) | [SVG](examples/op-limit.en.svg) |
| Integrator: adding up all that comes in | ★★★☆☆ | [integrator.glyph](examples/integrator.glyph) | [SVG](examples/integrator.en.svg) |
| Differentiator: how fast it changes, as a voltage | ★★★☆☆ | [differentiator.glyph](examples/differentiator.glyph) | [SVG](examples/differentiator.en.svg) |
| Remembering the highest point | ★★★☆☆ | [peak-hold.glyph](examples/peak-hold.glyph) | [SVG](examples/peak-hold.en.svg) |
| Holding a moving voltage while it is read | ★★★☆☆ | [sample-hold.glyph](examples/sample-hold.glyph) | [SVG](examples/sample-hold.en.svg) |
| No wavering at the threshold | ★★★☆☆ | [hysteresis.glyph](examples/hysteresis.glyph) | [SVG](examples/hysteresis.en.svg) |
| Hysteresis, seen as a loop of input and output | ★★★☆☆ | [hysteresis-loop.glyph](examples/hysteresis-loop.glyph) | [SVG](examples/hysteresis-loop.en.svg) |
| Telling whether it is within a range | ★★★☆☆ | [window.glyph](examples/window.glyph) | [SVG](examples/window.en.svg) |
| Comparators side by side turn a voltage into a number at once | ★★★☆☆ | [adc-flash.glyph](examples/adc-flash.glyph) | [SVG](examples/adc-flash.en.svg) |
| Successive approximation: halving the range until it is a number | ★★★☆☆ | [adc-sar.glyph](examples/adc-sar.glyph) | [SVG](examples/adc-sar.en.svg) |
| Instrumentation amplifier: a tiny difference, leaving the sensor alone | ★★★★☆ | [amp-instrument.glyph](examples/amp-instrument.glyph) | [SVG](examples/amp-instrument.en.svg) |
| An op-amp with a capacitance at its output rings | ★★★★☆ | [cap-load.glyph](examples/cap-load.glyph) | [SVG](examples/cap-load.en.svg) |
| A signal that goes both ways, from a single supply | ★★★★☆ | [virtual-ground.glyph](examples/virtual-ground.glyph) | [SVG](examples/virtual-ground.en.svg) |
| Logarithmic amplifier: very different sizes in one range | ★★★★☆ | [amp-log.glyph](examples/amp-log.glyph) | [SVG](examples/amp-log.en.svg) |
| Rectifying a small signal in spite of the diode's voltage | ★★★★☆ | [rectifier-precise.glyph](examples/rectifier-precise.glyph) | [SVG](examples/rectifier-precise.en.svg) |
| The absolute value: folding the negative half up | ★★★★☆ | [rectifier-full.glyph](examples/rectifier-full.glyph) | [SVG](examples/rectifier-full.en.svg) |
| Keeping to a target: proportional and integral (PI control) | ★★★★☆ | [pi-control.glyph](examples/pi-control.glyph) | [SVG](examples/pi-control.en.svg) |
| A voltage measured as a time, against one that climbs | ★★★★☆ | [adc-slope.glyph](examples/adc-slope.glyph) | [SVG](examples/adc-slope.en.svg) |
| What is in an op-amp, as a circuit of three stages | ★★★★★ | [op-amp-model.glyph](examples/op-amp-model.glyph) | [SVG](examples/op-amp-model.en.svg) |
| Phase margin: telling beforehand whether it will ring | ★★★★★ | [phase-margin.glyph](examples/phase-margin.glyph) | [SVG](examples/phase-margin.en.svg) |
| A voltage as the share of High: delta-sigma conversion | ★★★★★ | [adc-sigma.glyph](examples/adc-sigma.glyph) | [SVG](examples/adc-sigma.en.svg) |

### Basics of transistors and MOSFETs

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Drawing the curve of a diode with an oscilloscope | ★★☆☆☆ | [curve-tracer.glyph](examples/curve-tracer.glyph) | [SVG](examples/curve-tracer.en.svg) |
| Emitter follower: the same voltage, only more current | ★★☆☆☆ | [emitter-follower.glyph](examples/emitter-follower.glyph) | [SVG](examples/emitter-follower.en.svg) |
| Three ways to set where a transistor rests | ★★★☆☆ | [bias.glyph](examples/bias.glyph) | [SVG](examples/bias.en.svg) |
| What a transistor does: the current hardly depends on the voltage | ★★★☆☆ | [curves.glyph](examples/curves.glyph) | [SVG](examples/curves.en.svg) |
| What a MOSFET does: a resistor at first, a set current then | ★★★☆☆ | [curves-mos.glyph](examples/curves-mos.glyph) | [SVG](examples/curves-mos.en.svg) |
| Two signals from one, one of them upside down | ★★★☆☆ | [phase-split.glyph](examples/phase-split.glyph) | [SVG](examples/phase-split.en.svg) |
| A weak signal and a JFET | ★★★☆☆ | [jfet-amplify.glyph](examples/jfet-amplify.glyph) | [SVG](examples/jfet-amplify.en.svg) |
| Darlington pair: a large current moved by a tiny one | ★★★☆☆ | [darlington.glyph](examples/darlington.glyph) | [SVG](examples/darlington.en.svg) |
| Current mirror: the current of one side copied to the other | ★★★☆☆ | [mirror.glyph](examples/mirror.glyph) | [SVG](examples/mirror.en.svg) |
| A large current from a small one | ★★★☆☆ | [push-pull.glyph](examples/push-pull.glyph) | [SVG](examples/push-pull.en.svg) |
| CMOS inverter: inside a logic IC | ★★★☆☆ | [cmos-inverter.glyph](examples/cmos-inverter.glyph) | [SVG](examples/cmos-inverter.en.svg) |
| A CMOS NAND: logic made of four MOSFETs | ★★★☆☆ | [cmos-nand.glyph](examples/cmos-nand.glyph) | [SVG](examples/cmos-nand.en.svg) |
| Two MOSFETs as a switch that passes signals both ways | ★★★☆☆ | [switch-cmos.glyph](examples/switch-cmos.glyph) | [SVG](examples/switch-cmos.en.svg) |
| Two transistors that remember one bit | ★★★☆☆ | [flip-flop.glyph](examples/flip-flop.glyph) | [SVG](examples/flip-flop.en.svg) |
| Common emitter: amplifying a voltage with one transistor | ★★★★☆ | [amp-emitter.glyph](examples/amp-emitter.glyph) | [SVG](examples/amp-emitter.en.svg) |
| Common base: taking in a current and giving out a voltage | ★★★★☆ | [amp-base.glyph](examples/amp-base.glyph) | [SVG](examples/amp-base.en.svg) |
| The small-signal model: a transistor as a circuit of what swings | ★★★★☆ | [small-signal.glyph](examples/small-signal.glyph) | [SVG](examples/small-signal.en.svg) |
| Why an emitter follower is a light load | ★★★★☆ | [follower-model.glyph](examples/follower-model.glyph) | [SVG](examples/follower-model.en.svg) |
| Common source: amplifying a voltage with one MOSFET | ★★★★☆ | [amp-source.glyph](examples/amp-source.glyph) | [SVG](examples/amp-source.en.svg) |
| Differential pair: the way into an op-amp | ★★★★☆ | [diff-pair.glyph](examples/diff-pair.glyph) | [SVG](examples/diff-pair.en.svg) |
| Class AB: a small current all the time, and no gap | ★★★★☆ | [push-pull-ab.glyph](examples/push-pull-ab.glyph) | [SVG](examples/push-pull-ab.en.svg) |
| A large current without distortion | ★★★★☆ | [push-pull-op.glyph](examples/push-pull-op.glyph) | [SVG](examples/push-pull-op.en.svg) |
| A switch with two thresholds: inside a Schmitt trigger | ★★★★☆ | [trigger-two.glyph](examples/trigger-two.glyph) | [SVG](examples/trigger-two.en.svg) |
| A press gives a pulse of a fixed length | ★★★★☆ | [one-shot.glyph](examples/one-shot.glyph) | [SVG](examples/one-shot.en.svg) |
| Cascode: amplifying fast signals too | ★★★★★ | [cascode.glyph](examples/cascode.glyph) | [SVG](examples/cascode.en.svg) |

### Audio

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Joining audio: at least 10 times the resistance at the input | ★★☆☆☆ | [line-in.glyph](examples/line-in.glyph) | [SVG](examples/line-in.en.svg) |
| Weakening by a fixed ratio: an attenuator, and dB | ★★★☆☆ | [attenuator.glyph](examples/attenuator.glyph) | [SVG](examples/attenuator.en.svg) |
| Joining headphones: with a small capacitor the bass is lost | ★★★☆☆ | [headphone.glyph](examples/headphone.glyph) | [SVG](examples/headphone.en.svg) |
| High and low sounds to two speakers: a crossover | ★★★☆☆ | [crossover.glyph](examples/crossover.glyph) | [SVG](examples/crossover.en.svg) |
| An electret microphone gets its supply through one resistor | ★★★☆☆ | [mic-electret.glyph](examples/mic-electret.glyph) | [SVG](examples/mic-electret.en.svg) |
| Hum: a transformer takes out the difference between two GNDs | ★★★☆☆ | [ground-loop.glyph](examples/ground-loop.glyph) | [SVG](examples/ground-loop.en.svg) |
| Come up slowly to get rid of the thump at power-up | ★★★☆☆ | [pop-noise.glyph](examples/pop-noise.glyph) | [SVG](examples/pop-noise.en.svg) |
| Sound from an MCU over a speaker with an LM386 | ★★★☆☆ | [amp-386.glyph](examples/amp-386.glyph) | [SVG](examples/amp-386.en.svg) |
| BTL: driving a speaker from both sides | ★★★☆☆ | [amp-bridge.glyph](examples/amp-bridge.glyph) | [SVG](examples/amp-bridge.en.svg) |
| The small signal of a microphone | ★★★★☆ | [microphone.glyph](examples/microphone.glyph) | [SVG](examples/microphone.en.svg) |
| What an electric guitar is joined to changes its sound | ★★★★☆ | [guitar.glyph](examples/guitar.glyph) | [SVG](examples/guitar.en.svg) |
| A bass knob: one potentiometer to make it stronger or weaker | ★★★★☆ | [tone.glyph](examples/tone.glyph) | [SVG](examples/tone.en.svg) |
| Sound from an MCU, made loud enough for a speaker | ★★★★★ | [amp-audio.glyph](examples/amp-audio.glyph) | [SVG](examples/amp-audio.en.svg) |
| Power straight from PWM: a class D amplifier | ★★★★★ | [amp-switching.glyph](examples/amp-switching.glyph) | [SVG](examples/amp-switching.en.svg) |

### Filters and waves

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| An RC filter and the frequency | ★★☆☆☆ | [filter.glyph](examples/filter.glyph) | [SVG](examples/filter.en.svg) |
| Moving a wave up without changing its shape | ★★☆☆☆ | [clamp.glyph](examples/clamp.glyph) | [SVG](examples/clamp.en.svg) |
| Pass on voltage or power: three loads on the same source | ★★☆☆☆ | [load-match.glyph](examples/load-match.glyph) | [SVG](examples/load-match.en.svg) |
| Reading a shift in phase from X and Y: a Lissajous figure | ★★★☆☆ | [lissajous.glyph](examples/lissajous.glyph) | [SVG](examples/lissajous.en.svg) |
| A filter of the second order with an op-amp | ★★★☆☆ | [filter-op.glyph](examples/filter-op.glyph) | [SVG](examples/filter-op.en.svg) |
| A high-pass filter of the second order, steep towards slow signals | ★★★☆☆ | [filter-high.glyph](examples/filter-high.glyph) | [SVG](examples/filter-high.en.svg) |
| Taking out fast swings with a coil and a capacitor, at no loss | ★★★☆☆ | [filter-lc.glyph](examples/filter-lc.glyph) | [SVG](examples/filter-lc.en.svg) |
| Resonance: one frequency gets through best | ★★★☆☆ | [resonance.glyph](examples/resonance.glyph) | [SVG](examples/resonance.en.svg) |
| Parallel resonance: only one frequency is left | ★★★☆☆ | [resonance-parallel.glyph](examples/resonance-parallel.glyph) | [SVG](examples/resonance-parallel.en.svg) |
| Getting the most power across with a transformer | ★★★☆☆ | [matching.glyph](examples/matching.glyph) | [SVG](examples/matching.en.svg) |
| Taking only the size out of a fast wave | ★★★☆☆ | [envelope.glyph](examples/envelope.glyph) | [SVG](examples/envelope.en.svg) |
| Letting through only a tone of one height | ★★★★☆ | [filter-band.glyph](examples/filter-band.glyph) | [SVG](examples/filter-band.en.svg) |
| Taking out just the 50 Hz of the mains | ★★★★☆ | [filter-notch.glyph](examples/filter-notch.glyph) | [SVG](examples/filter-notch.en.svg) |
| Match 50 Ω to 5 Ω with a coil and a capacitor | ★★★★☆ | [l-match.glyph](examples/l-match.glyph) | [SVG](examples/l-match.en.svg) |

### Oscillators, timers and counters

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| A clock from a Schmitt trigger | ★★☆☆☆ | [clock.glyph](examples/clock.glyph) | [SVG](examples/clock.en.svg) |
| An AND gate: lit only while both are pressed | ★★☆☆☆ | [gate-and.glyph](examples/gate-and.glyph) | [SVG](examples/gate-and.en.svg) |
| A condition to stop, added in the circuit | ★★☆☆☆ | [interlock.glyph](examples/interlock.glyph) | [SVG](examples/interlock.en.svg) |
| OR and AND made of diodes alone | ★★☆☆☆ | [diode-logic.glyph](examples/diode-logic.glyph) | [SVG](examples/diode-logic.en.svg) |
| A D flip-flop remembers what it sees at the clock | ★★☆☆☆ | [flip-flop-one.glyph](examples/flip-flop-one.glyph) | [SVG](examples/flip-flop-one.en.svg) |
| Two NANDs that remember a press | ★★☆☆☆ | [latch.glyph](examples/latch.glyph) | [SVG](examples/latch.en.svg) |
| Two LEDs that take turns | ★★★☆☆ | [blink-two.glyph](examples/blink-two.glyph) | [SVG](examples/blink-two.en.svg) |
| An odd number of NOTs in a ring oscillates | ★★★☆☆ | [ring.glyph](examples/ring.glyph) | [SVG](examples/ring.en.svg) |
| Blinking with a 555 timer | ★★★☆☆ | [timer-blink.glyph](examples/timer-blink.glyph) | [SVG](examples/timer-blink.en.svg) |
| Lighting LEDs in turn with a 555 and a CD4017 | ★★★☆☆ | [chaser.glyph](examples/chaser.glyph) | [SVG](examples/chaser.en.svg) |
| A light that goes off some time after a press | ★★★☆☆ | [timer-once.glyph](examples/timer-once.glyph) | [SVG](examples/timer-once.en.svg) |
| A tone from a 555, stopped by an MCU | ★★★☆☆ | [timer-reset.glyph](examples/timer-reset.glyph) | [SVG](examples/timer-reset.en.svg) |
| Telling when a signal stops | ★★★☆☆ | [watchdog.glyph](examples/watchdog.glyph) | [SVG](examples/watchdog.en.svg) |
| PWM from a triangle wave | ★★★☆☆ | [pwm-make.glyph](examples/pwm-make.glyph) | [SVG](examples/pwm-make.en.svg) |
| Counting pulses with flip-flops | ★★★☆☆ | [counter.glyph](examples/counter.glyph) | [SVG](examples/counter.en.svg) |
| Passes while it is open and remembers once it is closed | ★★★☆☆ | [d-latch.glyph](examples/d-latch.glyph) | [SVG](examples/d-latch.en.svg) |
| Adding with one bit | ★★★☆☆ | [adder.glyph](examples/adder.glyph) | [SVG](examples/adder.en.svg) |
| A short pulse at the moment something changes | ★★★☆☆ | [edge-pulse.glyph](examples/edge-pulse.glyph) | [SVG](examples/edge-pulse.en.svg) |
| Flip-flops in a row pass a bit along | ★★★☆☆ | [shift-chain.glyph](examples/shift-chain.glyph) | [SVG](examples/shift-chain.en.svg) |
| A counter that feeds back the opposite | ★★★☆☆ | [johnson.glyph](examples/johnson.glyph) | [SVG](examples/johnson.en.svg) |
| A 555 and a knob that set how bright an LED is | ★★★★☆ | [timer-pwm.glyph](examples/timer-pwm.glyph) | [SVG](examples/timer-pwm.en.svg) |
| A voltage sets the pitch: an alarm from a 555 | ★★★★☆ | [siren.glyph](examples/siren.glyph) | [SVG](examples/siren.en.svg) |
| Making a triangle and a square wave | ★★★★☆ | [wave-triangle.glyph](examples/wave-triangle.glyph) | [SVG](examples/wave-triangle.en.svg) |
| Oscillating by adding up shifts | ★★★★☆ | [wave-shift.glyph](examples/wave-shift.glyph) | [SVG](examples/wave-shift.en.svg) |
| Counting something fast to blink slowly | ★★★★☆ | [divider-clock.glyph](examples/divider-clock.glyph) | [SVG](examples/divider-clock.en.svg) |
| Two buttons count up and down | ★★★★☆ | [up-down.glyph](examples/up-down.glyph) | [SVG](examples/up-down.en.svg) |
| Making a sine wave: the Wien bridge oscillator | ★★★★★ | [wave-sine.glyph](examples/wave-sine.glyph) | [SVG](examples/wave-sine.en.svg) |
| Colpitts oscillator: a high frequency from a coil and capacitors | ★★★★★ | [colpitts.glyph](examples/colpitts.glyph) | [SVG](examples/colpitts.en.svg) |
| Hartley oscillator: a coil with a tap keeps it swinging | ★★★★★ | [hartley.glyph](examples/hartley.glyph) | [SVG](examples/hartley.en.svg) |

### Motors and larger currents

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Two loads switched by one pin | ★★☆☆☆ | [two-switches.glyph](examples/two-switches.glyph) | [SVG](examples/two-switches.en.svg) |
| LED of a remote control | ★★☆☆☆ | [ir.glyph](examples/ir.glyph) | [SVG](examples/ir.en.svg) |
| Sounding a speaker | ★★☆☆☆ | [speaker.glyph](examples/speaker.glyph) | [SVG](examples/speaker.en.svg) |
| Two kinds of buzzers: one needs only a voltage, one has to be driven | ★★☆☆☆ | [buzzer.glyph](examples/buzzer.glyph) | [SVG](examples/buzzer.en.svg) |
| Relay | ★★☆☆☆ | [relay.glyph](examples/relay.glyph) | [SVG](examples/relay.en.svg) |
| The three terminals of a relay: COM, NO and NC | ★★☆☆☆ | [relay-contacts.glyph](examples/relay-contacts.glyph) | [SVG](examples/relay-contacts.en.svg) |
| A relay driven by an IC | ★★☆☆☆ | [relay-ic.glyph](examples/relay-ic.glyph) | [SVG](examples/relay-ic.en.svg) |
| Driving a relay from 3.3 V alone | ★★☆☆☆ | [relay-mos.glyph](examples/relay-mos.glyph) | [SVG](examples/relay-mos.en.svg) |
| Moving a solenoid with an MCU | ★★☆☆☆ | [solenoid.glyph](examples/solenoid.glyph) | [SVG](examples/solenoid.en.svg) |
| A lamp takes many times its current as it is switched on | ★★☆☆☆ | [lamp-inrush.glyph](examples/lamp-inrush.glyph) | [SVG](examples/lamp-inrush.en.svg) |
| Switching a 12 V supply apart with a photoMOS relay | ★★☆☆☆ | [ssr-dc.glyph](examples/ssr-dc.glyph) | [SVG](examples/ssr-dc.en.svg) |
| Turning a motor with a switch | ★★☆☆☆ | [motor-one.glyph](examples/motor-one.glyph) | [SVG](examples/motor-one.en.svg) |
| Stopping a motor quickly | ★★☆☆☆ | [motor-brake.glyph](examples/motor-brake.glyph) | [SVG](examples/motor-brake.en.svg) |
| Turning a servo by how long its pulses are | ★★☆☆☆ | [servo.glyph](examples/servo.glyph) | [SVG](examples/servo.en.svg) |
| Choosing which way a motor turns | ★★☆☆☆ | [select.glyph](examples/select.glyph) | [SVG](examples/select.en.svg) |
| The same current with a single part | ★★☆☆☆ | [jfet-constant.glyph](examples/jfet-constant.glyph) | [SVG](examples/jfet-constant.en.svg) |
| Turning a motor by hand to make electricity | ★★☆☆☆ | [dynamo.glyph](examples/dynamo.glyph) | [SVG](examples/dynamo.en.svg) |
| Measuring a current | ★★☆☆☆ | [current-sense.glyph](examples/current-sense.glyph) | [SVG](examples/current-sense.en.svg) |
| Measuring a current by its magnetic field with an ACS712 | ★★☆☆☆ | [current-hall.glyph](examples/current-hall.glyph) | [SVG](examples/current-hall.en.svg) |
| A Peltier element: too much current, and it no longer cools | ★★★☆☆ | [peltier.glyph](examples/peltier.glyph) | [SVG](examples/peltier.en.svg) |
| Switching parts at 12 V on the side of the supply | ★★★☆☆ | [high-side-array.glyph](examples/high-side-array.glyph) | [SVG](examples/high-side-array.en.svg) |
| Switching a relay off fast: a Zener added to the diode | ★★★☆☆ | [relay-fast.glyph](examples/relay-fast.glyph) | [SVG](examples/relay-fast.en.svg) |
| A relay that keeps itself on | ★★★☆☆ | [relay-hold.glyph](examples/relay-hold.glyph) | [SVG](examples/relay-hold.en.svg) |
| A thyristor, once on, stays on | ★★★☆☆ | [thyristor.glyph](examples/thyristor.glyph) | [SVG](examples/thyristor.en.svg) |
| Motor | ★★★☆☆ | [motor.glyph](examples/motor.glyph) | [SVG](examples/motor.en.svg) |
| The current of a motor as it starts | ★★★☆☆ | [motor-start.glyph](examples/motor-start.glyph) | [SVG](examples/motor-start.en.svg) |
| Moving many servos over I2C | ★★★☆☆ | [servo-i2c.glyph](examples/servo-i2c.glyph) | [SVG](examples/servo-i2c.en.svg) |
| A motor driven by an IC made for it | ★★★☆☆ | [motor-driver.glyph](examples/motor-driver.glyph) | [SVG](examples/motor-driver.en.svg) |
| Turning a stepper motor with five wires by a ULN2003 | ★★★☆☆ | [stepper-unipolar.glyph](examples/stepper-unipolar.glyph) | [SVG](examples/stepper-unipolar.en.svg) |
| Half steps: one coil, then two, in turn | ★★★☆☆ | [stepper-half.glyph](examples/stepper-half.glyph) | [SVG](examples/stepper-half.en.svg) |
| H-bridge that turns a motor either way | ★★★☆☆ | [h-bridge.glyph](examples/h-bridge.glyph) | [SVG](examples/h-bridge.en.svg) |
| A voltage sent far away as a current, 4–20 mA | ★★★☆☆ | [current-loop.glyph](examples/current-loop.glyph) | [SVG](examples/current-loop.en.svg) |
| A current by a small resistor at the supply | ★★★☆☆ | [current-amp.glyph](examples/current-amp.glyph) | [SVG](examples/current-amp.en.svg) |
| Where to put a shunt resistor: low side and high side | ★★★☆☆ | [side-shunt.glyph](examples/side-shunt.glyph) | [SVG](examples/side-shunt.en.svg) |
| Low side and high side: on which side of a load to switch | ★★★☆☆ | [side-switch.glyph](examples/side-switch.glyph) | [SVG](examples/side-switch.en.svg) |
| Switching up to eight parts at 12 V over three lines | ★★★★☆ | [shift-sink.glyph](examples/shift-sink.glyph) | [SVG](examples/shift-sink.en.svg) |
| Switching a heater on a high voltage with an IGBT | ★★★★☆ | [igbt.glyph](examples/igbt.glyph) | [SVG](examples/igbt.en.svg) |
| A motor driver that takes much of the voltage (L298N) | ★★★★☆ | [motor-bipolar.glyph](examples/motor-bipolar.glyph) | [SVG](examples/motor-bipolar.en.svg) |
| Turning a stepper motor with an A4988 | ★★★★☆ | [stepper.glyph](examples/stepper.glyph) | [SVG](examples/stepper.en.svg) |
| Driving the windings of a stepper motor with a DRV8833 | ★★★★☆ | [stepper-direct.glyph](examples/stepper-direct.glyph) | [SVG](examples/stepper-direct.en.svg) |
| Current of an H-bridge | ★★★★☆ | [h-bridge-sense.glyph](examples/h-bridge-sense.glyph) | [SVG](examples/h-bridge-sense.en.svg) |
| Current through three windings in turn: a brushless motor | ★★★★☆ | [bldc.glyph](examples/bldc.glyph) | [SVG](examples/bldc.en.svg) |
| Gate resistor and diode | ★★★★☆ | [gate-diode.glyph](examples/gate-diode.glyph) | [SVG](examples/gate-diode.en.svg) |
| Driving the gate of a MOSFET with an IC made for it | ★★★★☆ | [gate-driver.glyph](examples/gate-driver.glyph) | [SVG](examples/gate-driver.en.svg) |
| Both MOSFETs are on at once | ★★★★☆ | [dead-time.glyph](examples/dead-time.glyph) | [SVG](examples/dead-time.en.svg) |
| Setting the current of an LED with a knob | ★★★★☆ | [current-set.glyph](examples/current-set.glyph) | [SVG](examples/current-set.en.svg) |
| A set current into something that has one end at GND | ★★★★☆ | [current-ground.glyph](examples/current-ground.glyph) | [SVG](examples/current-ground.en.svg) |
| Too much current held back by two transistors | ★★★★☆ | [current-limit.glyph](examples/current-limit.glyph) | [SVG](examples/current-limit.en.svg) |
| Measuring a current that flows either way | ★★★★☆ | [current-both.glyph](examples/current-both.glyph) | [SVG](examples/current-both.en.svg) |
| A current monitor over I2C | ★★★★☆ | [current-ic.glyph](examples/current-ic.glyph) | [SVG](examples/current-ic.en.svg) |
| H-bridge for a 12 V motor | ★★★★★ | [h-bridge-12v.glyph](examples/h-bridge-12v.glyph) | [SVG](examples/h-bridge-12v.en.svg) |
| Only N channel MOSFETs, also on the side of the supply | ★★★★★ | [bootstrap.glyph](examples/bootstrap.glyph) | [SVG](examples/bootstrap.en.svg) |
| Holding the current back even more once it is shorted | ★★★★★ | [foldback.glyph](examples/foldback.glyph) | [SVG](examples/foldback.en.svg) |

### Working with AC

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| AC is electricity that changes its direction | ★☆☆☆☆ | [ac-slow.glyph](examples/ac-slow.glyph) | [SVG](examples/ac-slow.en.svg) |
| AC and DC that light a lamp just as brightly | ★★☆☆☆ | [ac-lamp.glyph](examples/ac-lamp.glyph) | [SVG](examples/ac-lamp.en.svg) |
| A capacitor on AC | ★★☆☆☆ | [ac-capacitor.glyph](examples/ac-capacitor.glyph) | [SVG](examples/ac-capacitor.en.svg) |
| A coil on AC | ★★☆☆☆ | [ac-coil.glyph](examples/ac-coil.glyph) | [SVG](examples/ac-coil.en.svg) |
| A transformer changes a voltage | ★★☆☆☆ | [transformer.glyph](examples/transformer.glyph) | [SVG](examples/transformer.en.svg) |
| Switching a lamp on AC with a relay | ★★☆☆☆ | [relay-ac.glyph](examples/relay-ac.glyph) | [SVG](examples/relay-ac.en.svg) |
| Switching a lamp on AC with a solid state relay | ★★☆☆☆ | [ssr.glyph](examples/ssr.glyph) | [SVG](examples/ssr.en.svg) |
| A coil and a resistor share an AC voltage | ★★★☆☆ | [ac-series.glyph](examples/ac-series.glyph) | [SVG](examples/ac-series.en.svg) |
| Power factor, and a capacitor that mends it | ★★★☆☆ | [power-factor.glyph](examples/power-factor.glyph) | [SVG](examples/power-factor.en.svg) |
| A transformer gives less voltage the more you take | ★★★☆☆ | [transformer-load.glyph](examples/transformer-load.glyph) | [SVG](examples/transformer-load.en.svg) |
| Setting a heater by the number of waves | ★★★☆☆ | [ssr-cycles.glyph](examples/ssr-cycles.glyph) | [SVG](examples/ssr-cycles.en.svg) |
| Telling when the mains goes through 0 V | ★★★☆☆ | [zero-cross.glyph](examples/zero-cross.glyph) | [SVG](examples/zero-cross.en.svg) |
| Is there AC? Finding out without joining it | ★★★☆☆ | [mains-present.glyph](examples/mains-present.glyph) | [SVG](examples/mains-present.en.svg) |
| Measuring an AC current with a current transformer | ★★★☆☆ | [current-transformer.glyph](examples/current-transformer.glyph) | [SVG](examples/current-transformer.en.svg) |
| Measuring an AC voltage with a microcontroller | ★★★☆☆ | [ac-voltage.glyph](examples/ac-voltage.glyph) | [SVG](examples/ac-voltage.en.svg) |
| Three-phase AC: the three always add up to 0 | ★★★☆☆ | [three-phase.glyph](examples/three-phase.glyph) | [SVG](examples/three-phase.en.svg) |
| Dimming a lamp on alternating current | ★★★★☆ | [triac.glyph](examples/triac.glyph) | [SVG](examples/triac.en.svg) |
| A phototriac turning on a larger triac | ★★★★☆ | [optotriac.glyph](examples/optotriac.glyph) | [SVG](examples/optotriac.en.svg) |

### Mains electricity (for reading only)

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| Sockets are in parallel: turn one off, and the others stay on | ★★☆☆☆ | [lamps-ac.glyph](examples/lamps-ac.glyph) | [SVG](examples/lamps-ac.en.svg) |
| A light on the stairs, switched from above and from below | ★★☆☆☆ | [stairs.glyph](examples/stairs.glyph) | [SVG](examples/stairs.en.svg) |
| Too much on one power strip: the cord and the socket get hot | ★★☆☆☆ | [power-strip.glyph](examples/power-strip.glyph) | [SVG](examples/power-strip.en.svg) |
| Half the heat with one diode | ★★☆☆☆ | [half-power.glyph](examples/half-power.glyph) | [SVG](examples/half-power.en.svg) |
| An LED on AC: a lamp that shows there is power | ★★☆☆☆ | [pilot-ac.glyph](examples/pilot-ac.glyph) | [SVG](examples/pilot-ac.en.svg) |
| An earth wire takes the leak in your place | ★★☆☆☆ | [earth.glyph](examples/earth.glyph) | [SVG](examples/earth.en.svg) |
| A breaker that finds a leak: what goes out against what comes back | ★★★☆☆ | [rcd.glyph](examples/rcd.glyph) | [SVG](examples/rcd.en.svg) |
| Three wires into a home: 100 V twice, and 200 V | ★★★☆☆ | [three-wire.glyph](examples/three-wire.glyph) | [SVG](examples/three-wire.en.svg) |
| Against lightning on the mains: a varistor | ★★★☆☆ | [varistor.glyph](examples/varistor.glyph) | [SVG](examples/varistor.en.svg) |
| A dimmer with a knob: a triac and a diac | ★★★★☆ | [dimmer.glyph](examples/dimmer.glyph) | [SVG](examples/dimmer.en.svg) |
| 5 V without a transformer: a capacitor takes the voltage | ★★★★☆ | [dropper.glyph](examples/dropper.glyph) | [SVG](examples/dropper.en.svg) |
| Where an adapter begins: AC straight to 140 V DC | ★★★★☆ | [adapter-in.glyph](examples/adapter-in.glyph) | [SVG](examples/adapter-in.en.svg) |
| The motor of a fan: a capacitor makes it go round | ★★★★☆ | [motor-ac.glyph](examples/motor-ac.glyph) | [SVG](examples/motor-ac.en.svg) |

### Making and switching supplies

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| From the supply going off to the stop | ★★☆☆☆ | [regulator.glyph](examples/regulator.glyph) | [SVG](examples/regulator.en.svg) |
| The LM317, whose voltage two resistors set | ★★☆☆☆ | [lm317.glyph](examples/lm317.glyph) | [SVG](examples/lm317.en.svg) |
| What drains a battery while the MCU sleeps | ★★☆☆☆ | [sleep-regulator.glyph](examples/sleep-regulator.glyph) | [SVG](examples/sleep-regulator.en.svg) |
| A voltage that stays when the supply does not | ★★☆☆☆ | [reference.glyph](examples/reference.glyph) | [SVG](examples/reference.en.svg) |
| A constant voltage from a Zener diode | ★★☆☆☆ | [supply-zener.glyph](examples/supply-zener.glyph) | [SVG](examples/supply-zener.en.svg) |
| Rectified only, the voltage still falls to 0 V | ★★☆☆☆ | [rectifier-bare.glyph](examples/rectifier-bare.glyph) | [SVG](examples/rectifier-bare.en.svg) |
| A supercapacitor that keeps a clock going while the power is out | ★★☆☆☆ | [supercap.glyph](examples/supercap.glyph) | [SVG](examples/supercap.en.svg) |
| A solar cell: how much power it gives depends on what is connected | ★★☆☆☆ | [solar.glyph](examples/solar.glyph) | [SVG](examples/solar.en.svg) |
| The sun fills a battery by day, and the battery feeds it by night | ★★☆☆☆ | [solar-charge.glyph](examples/solar-charge.glyph) | [SVG](examples/solar-charge.en.svg) |
| Switching a supply | ★★☆☆☆ | [power-switch.glyph](examples/power-switch.glyph) | [SVG](examples/power-switch.en.svg) |
| Find the resistance inside a supply from how far its voltage drops | ★★☆☆☆ | [source-ohms.glyph](examples/source-ohms.glyph) | [SVG](examples/source-ohms.en.svg) |
| Bypass capacitors: 0.1 µF close to a part | ★★★☆☆ | [bypass.glyph](examples/bypass.glyph) | [SVG](examples/bypass.en.svg) |
| Keeping noise out of an analog supply | ★★★☆☆ | [bead.glyph](examples/bead.glyph) | [SVG](examples/bead.en.svg) |
| Turning off a regulator while it is not in use | ★★★☆☆ | [ldo-enable.glyph](examples/ldo-enable.glyph) | [SVG](examples/ldo-enable.en.svg) |
| Turning on supplies in order | ★★★☆☆ | [power-sequence.glyph](examples/power-sequence.glyph) | [SVG](examples/power-sequence.en.svg) |
| A supply from a Zener diode and a transistor | ★★★☆☆ | [supply-transistor.glyph](examples/supply-transistor.glyph) | [SVG](examples/supply-transistor.en.svg) |
| Finding how hot a part gets with Ohm's law | ★★★☆☆ | [heat.glyph](examples/heat.glyph) | [SVG](examples/heat.en.svg) |
| Direct current of alternating current | ★★★☆☆ | [rectifier.glyph](examples/rectifier.glyph) | [SVG](examples/rectifier.en.svg) |
| A transformer and four diodes | ★★★☆☆ | [rectifier-bridge.glyph](examples/rectifier-bridge.glyph) | [SVG](examples/rectifier-bridge.en.svg) |
| Direct current from a transformer with a centre tap and two diodes | ★★★☆☆ | [rectifier-center.glyph](examples/rectifier-center.glyph) | [SVG](examples/rectifier-center.en.svg) |
| Plus and minus supplies from one AC | ★★★☆☆ | [supply-dual.glyph](examples/supply-dual.glyph) | [SVG](examples/supply-dual.en.svg) |
| A 5 V supply from the mains | ★★★☆☆ | [ac-supply.glyph](examples/ac-supply.glyph) | [SVG](examples/ac-supply.en.svg) |
| A direct voltage twice as high, from an alternating one | ★★★☆☆ | [doubler.glyph](examples/doubler.glyph) | [SVG](examples/doubler.en.svg) |
| A higher voltage with capacitors | ★★★☆☆ | [charge-pump.glyph](examples/charge-pump.glyph) | [SVG](examples/charge-pump.en.svg) |
| Making a voltage below zero | ★★★☆☆ | [inverter.glyph](examples/inverter.glyph) | [SVG](examples/inverter.en.svg) |
| A radio on a coin cell | ★★★☆☆ | [coin-cell.glyph](examples/coin-cell.glyph) | [SVG](examples/coin-cell.en.svg) |
| Changing between USB and a battery | ★★★☆☆ | [power-or.glyph](examples/power-or.glyph) | [SVG](examples/power-or.en.svg) |
| Changing over without losing voltage: a MOSFET on the side of the battery | ★★★☆☆ | [power-or-mos.glyph](examples/power-or-mos.glyph) | [SVG](examples/power-or-mos.en.svg) |
| Turning a supply on slowly by EN | ★★★☆☆ | [load-switch.glyph](examples/load-switch.glyph) | [SVG](examples/load-switch.en.svg) |
| Switching a 5 V supply with two digital transistors | ★★★☆☆ | [digital-high.glyph](examples/digital-high.glyph) | [SVG](examples/digital-high.en.svg) |
| Switching 12 V | ★★★☆☆ | [high-side.glyph](examples/high-side.glyph) | [SVG](examples/high-side.en.svg) |
| The supply dips as an SD card goes in | ★★★☆☆ | [sd-insert.glyph](examples/sd-insert.glyph) | [SVG](examples/sd-insert.en.svg) |
| The distance of a bypass capacitor: 5 mm and 5 cm | ★★★★☆ | [bypass-distance.glyph](examples/bypass-distance.glyph) | [SVG](examples/bypass-distance.en.svg) |
| The size of a bypass capacitor: what 0.1 µF and 47 µF do | ★★★★☆ | [bypass-bulk.glyph](examples/bypass-bulk.glyph) | [SVG](examples/bypass-bulk.en.svg) |
| A capacitor marked 10 µF that is not 10 µF | ★★★★☆ | [cap-shrink.glyph](examples/cap-shrink.glyph) | [SVG](examples/cap-shrink.en.svg) |
| Diodes and capacitors stacked up to four times the voltage | ★★★★☆ | [multiplier.glyph](examples/multiplier.glyph) | [SVG](examples/multiplier.en.svg) |
| Making 3.3 V from 5 V | ★★★★☆ | [buck.glyph](examples/buck.glyph) | [SVG](examples/buck.en.svg) |
| A coil makes a voltage higher than the supply | ★★★★☆ | [boost.glyph](examples/boost.glyph) | [SVG](examples/boost.en.svg) |
| A coil makes a voltage below zero | ★★★★☆ | [buck-boost.glyph](examples/buck-boost.glyph) | [SVG](examples/buck-boost.en.svg) |
| Holding back the rush of current when the supply comes on | ★★★★☆ | [inrush.glyph](examples/inrush.glyph) | [SVG](examples/inrush.en.svg) |
| On by a button, off by the MCU itself | ★★★★☆ | [soft-latch.glyph](examples/soft-latch.glyph) | [SVG](examples/soft-latch.en.svg) |
| The output impedance of a supply over the frequency | ★★★★☆ | [supply-impedance.glyph](examples/supply-impedance.glyph) | [SVG](examples/supply-impedance.en.svg) |
| Power for a coil that is not joined (wireless power) | ★★★★☆ | [wireless-power.glyph](examples/wireless-power.glyph) | [SVG](examples/wireless-power.en.svg) |
| A steady current for bright LEDs, by a coil | ★★★★☆ | [led-buck.glyph](examples/led-buck.glyph) | [SVG](examples/led-buck.en.svg) |
| The same voltage from a battery that is higher or lower: SEPIC | ★★★★★ | [sepic.glyph](examples/sepic.glyph) | [SVG](examples/sepic.en.svg) |
| 5 V from 12 V with a DC/DC converter IC | ★★★★★ | [buck-ic.glyph](examples/buck-ic.glyph) | [SVG](examples/buck-ic.en.svg) |
| 12 V from 5 V with a DC/DC converter IC | ★★★★★ | [boost-ic.glyph](examples/boost-ic.glyph) | [SVG](examples/boost-ic.en.svg) |
| An isolated supply | ★★★★★ | [flyback.glyph](examples/flyback.glyph) | [SVG](examples/flyback.en.svg) |
| Drawing current in the shape of the mains wave (PFC) | ★★★★★ | [pfc.glyph](examples/pfc.glyph) | [SVG](examples/pfc.en.svg) |
| Lighting an LED from one battery that is nearly empty | ★★★★★ | [joule-thief.glyph](examples/joule-thief.glyph) | [SVG](examples/joule-thief.en.svg) |

### USB, and guarding a supply

| Circuit | Difficulty | Text | Picture |
|---|---|---|---|
| What the CC line of USB Type-C says about the current | ★★☆☆☆ | [usb-c.glyph](examples/usb-c.glyph) | [SVG](examples/usb-c.en.svg) |
| The capacitance of what guards USB slows its signal | ★★☆☆☆ | [usb-slow.glyph](examples/usb-slow.glyph) | [SVG](examples/usb-slow.en.svg) |
| A fuse gives way before something burns | ★★☆☆☆ | [fuse.glyph](examples/fuse.glyph) | [SVG](examples/fuse.en.svg) |
| A resettable fuse: trips when hot, comes back when cool | ★★☆☆☆ | [polyfuse.glyph](examples/polyfuse.glyph) | [SVG](examples/polyfuse.en.svg) |
| An ideal diode: one that loses hardly any voltage | ★★☆☆☆ | [ideal-diode.glyph](examples/ideal-diode.glyph) | [SVG](examples/ideal-diode.en.svg) |
| Getting 12 V from a USB PD charger | ★★★☆☆ | [usb-pd.glyph](examples/usb-pd.glyph) | [SVG](examples/usb-pd.en.svg) |
| Guarding the supply of a USB port | ★★★☆☆ | [usb-port.glyph](examples/usb-port.glyph) | [SVG](examples/usb-port.en.svg) |
| Holding down the voltage as USB is plugged in | ★★★☆☆ | [usb-plug.glyph](examples/usb-plug.glyph) | [SVG](examples/usb-plug.en.svg) |
| Guarding a data line of USB against static electricity | ★★★☆☆ | [usb-esd.glyph](examples/usb-esd.glyph) | [SVG](examples/usb-esd.en.svg) |
| A choke stops the noise that two lines pick up alike | ★★★☆☆ | [usb-choke.glyph](examples/usb-choke.glyph) | [SVG](examples/usb-choke.en.svg) |
| One USB port for two parts in turn | ★★★☆☆ | [usb-switch.glyph](examples/usb-switch.glyph) | [SVG](examples/usb-switch.en.svg) |
| Charging a lithium-ion battery | ★★★☆☆ | [li-ion.glyph](examples/li-ion.glyph) | [SVG](examples/li-ion.en.svg) |
| Two LEDs that tell charging from done | ★★★☆☆ | [li-ion-leds.glyph](examples/li-ion-leds.glyph) | [SVG](examples/li-ion-leds.en.svg) |
| Charging batteries in series evenly | ★★★☆☆ | [balance.glyph](examples/balance.glyph) | [SVG](examples/balance.en.svg) |
| Surviving a supply connected the wrong way round | ★★★☆☆ | [reverse.glyph](examples/reverse.glyph) | [SVG](examples/reverse.en.svg) |
| Inside an ideal diode: a MOSFET and something that compares voltages | ★★★☆☆ | [ideal-inside.glyph](examples/ideal-inside.glyph) | [SVG](examples/ideal-inside.en.svg) |
| An ideal diode with EN: turned off, nothing goes either way | ★★★☆☆ | [ideal-enable.glyph](examples/ideal-enable.glyph) | [SVG](examples/ideal-enable.en.svg) |
| Stopping an MCU when its supply goes down | ★★★☆☆ | [reset-ic.glyph](examples/reset-ic.glyph) | [SVG](examples/reset-ic.en.svg) |
| Cutting off a lithium-ion battery to guard it | ★★★★☆ | [li-ion-guard.glyph](examples/li-ion-guard.glyph) | [SVG](examples/li-ion-guard.en.svg) |
| Cutting off a voltage that is too high | ★★★★☆ | [over-voltage.glyph](examples/over-voltage.glyph) | [SVG](examples/over-voltage.en.svg) |
| Shorting the supply when its voltage gets too high | ★★★★☆ | [crowbar.glyph](examples/crowbar.glyph) | [SVG](examples/crowbar.en.svg) |

Each has a page of the same name, `.html`. Open [examples/index.html](examples/index.html) in a browser to choose from pictures. There you can narrow them down by words, difficulty, category and tags. On a page, "How this picture is written" shows the text it is made from.

## Development

```sh
npm test            # all tests
npm run examples    # makes the pictures and pages in examples/ again
npm run compare     # compares the examples with ngspice (which it needs)
```

How it works, and how to add an example, a language or a kind of element, is told in [Inside WireGlyph](docs/inside.md).

The license is [MIT](LICENSE).
