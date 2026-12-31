# Inside WireGlyph

[日本語](inside.ja.md)

This is for those who want to change how WireGlyph works, or to add an example or a language. To write circuits, the [README](../README.md) is all you need.

## From text to picture

```text
text ─ parse ─→ Doc ─ layout ─→ Layout ─ render ─→ SVG (the circuit)
                 │                 │
                 └── simulate ─→ Run ┴─ momentOf, wavesOf ─→ the page that moves, the picture of --still
```

| File | What it does |
|---|---|
| [src/parse.ts](../src/parse.ts) | Turns the text into a `Doc`: components, pins, supplies, what happens and what is shown. Mistakes are told with the number of their line |
| [src/bus.ts](../src/bus.ts) | Turns the lines of `@drive` for I2C, UART, SPI, 1-Wire, a DHT22, remote controls and WS2812B into the times at which the wires are High and Low |
| [src/decode.ts](../src/decode.ts) | Reads the bytes on a wire back from the voltages that were worked out |
| [src/value.ts](../src/value.ts) | Reads and writes values such as `4.7k` |
| [src/layout.ts](../src/layout.ts) | Decides where the symbols, the lines and the words of a `Doc` go |
| [src/blocks.ts](../src/blocks.ts) | Gets chips, such as op-amps, gates and optocouplers, ready for their row |
| [src/join.ts](../src/join.ts) | Leads lines round what is there, between the ends that the layout could only join by name |
| [src/check.ts](../src/check.ts) | Reads the connections back from the lines and compares them with the text |
| [src/render.ts](../src/render.ts) | Turns a `Layout` into SVG; the shapes of the symbols are here |
| [src/theme.ts](../src/theme.ts) | Colours and line widths |
| [src/sim.ts](../src/sim.ts) | Works out the voltages and currents |
| [src/logic.ts](../src/logic.ts) | What goes on inside the logic ICs and drivers, and how a current monitor reads |
| [src/response.ts](../src/response.ts) | Works out for each frequency how small waves get through, and makes that the graph of `response` |
| [src/xy.ts](../src/xy.ts) | Draws one voltage or current over another, for `xy` |
| [src/measure.ts](../src/measure.ts) | Takes from those the values of `measure`, what the inputs read, and where a maximum rating is exceeded |
| [src/moving.ts](../src/moving.ts) | Draws the waves, and what lies over the circuit at a moment: currents, values, on and off |
| [src/page.ts](../src/page.ts), [src/player.ts](../src/player.ts) | The page in one file, and the program that runs in it |
| [src/learn.ts](../src/learn.ts), [src/facts.ts](../src/facts.ts), [src/knowledge.ts](../src/knowledge.ts) | What stands under `@learn`: reading and working out its sums, the values of the circuit that go into its texts, and what many circuits ask to know, from [learn/](../learn/) |
| [src/written.ts](../src/written.ts) | The text of a picture as the pages of the examples show it, with the words of the language it is read in |
| [src/choice.ts](../src/choice.ts) | Keeps the symbols, the style and the language a reader chose, for all pages |
| [src/still.ts](../src/still.ts) | The circuit, its waves and what was measured in one SVG |
| [src/words.ts](../src/words.ts), [src/languages.ts](../src/languages.ts) | The fixed words in [lang/](../lang/), and which language is chosen |
| [src/cli.ts](../src/cli.ts), [src/index.ts](../src/index.ts) | The command, and the way in for other programs |

Nothing else is needed to run it. A page holds `player.ts` and all it uses, made into one by esbuild. The same `parse`, `layout` and `simulate` run in the page, so a slider works the circuit out again on the spot.

## Laying a circuit out

[layout.ts](../src/layout.ts) does not try to place any circuit there is. It knows the shapes that readers of circuit diagrams are used to and fits the circuit into them. What does not fit is refused with a reason rather than drawn in a way that is hard to read.

1. **Rows.** Signal nets joined by elements in series, from left to right, are a row. What goes to a supply stands on it, and what goes to GND hangs from it. Parts with pins, such as an MCU, are at its ends.
2. **Transistors.** One stands at the right end of the row that its base or gate is on, with what is on its collector or drain piled on top. With its emitter on a supply (PNP, P channel) the same is drawn upside down. Two that share a drain stand one over the other, and two such pairs side by side are an H-bridge.
3. **Lines that part.** Where a row cannot hold everything, the element, pin or transistor in the way is taken off (a `Cut`) and it all begins again. What was taken off becomes a row of its own underneath.
4. **Lines joined by name.** Where that does not do either, as in a ring or with transistors that drive each other, the end of an element or a pin is taken away from its net (a `Parting`) and gets a line of its own with the same name on it. `Layout.aka` says which nets this was done to. If there is nothing to take away, the first reason is the error. Which ends are taken away first is a matter of chance, so other choices are tried after that, and the one with the fewest names is kept (`TRIES`).
5. **Matrices.** Switches or LEDs between some lines and others are not made into rows but into a `Grid`. A resistor between a line down and its pin stands on the way to that pin (`leads`).
6. **Rows on top of each other.** Each row has its size worked out, and is then moved up as far as it goes without touching what is already there.
7. **Nothing over anything else.** Once all is in place, a name that a line down goes through is moved to where there is room on its own line (`slideNames`). Where a line down or the box of a part still lies over something, it is joined by name as in 4. None of this is done to a drawing that `@layout` shifts something in: there the author has the say.
8. **Lines in place of names.** What 4 took apart is joined again by lines in the finished drawing (`join` in [join.ts](../src/join.ts)). It looks for the best way on a grid: short, with few corners, across three lines at the most, and never over a symbol, a word or a box, nor along another line. The circle at the end and all names of the net but one go, and that one is moved if it is in the way. The net is in `Layout.joined` then, no longer in `aka`, and its currents go along the lines as they are drawn (`spread` in `moving.ts`). A net in more than six pieces, or without such a way, keeps its names. Where a part is in more than one box after that, other ends are tried apart: with a line to them it may be in one box (`easeOf` says which drawing is the easier to follow).
9. **Frames.** What `frame` goes round is found once all is in place: the rectangle that holds its symbols and words (`framed`). It does not change where anything is. With another element among them there is no frame, but a warning.

**Chips.** To the rows, an op-amp, a gate, a regulator or an optocoupler is an element of two ends: the input that a signal comes to, and the output. [blocks.ts](../src/blocks.ts) chooses that input and says what becomes of each other end (`Side`): it loops round to the output, goes to a supply, has what leads back from the output drawn around the chip, or carries the name of its net. `chipOf` in `layout.ts` then draws all of that as one piece. Where a chip cannot be drawn like that, it stands on its own with names at all its ends.

Coordinates are multiples of 10 px. With `live`, room is kept for the values and states that a page that moves writes in.

### Checking the connections

[check.ts](../src/check.ts) uses nothing of what the layout knew, only where the finished lines are. Lines whose ends touch are joined, lines that merely cross are not, lines that the layout joined by name are joined where their names are the same, and what comes of that is compared with the text. If the two differ, no picture is given out. That way a mistake in the layout never becomes a wrong circuit diagram in someone's hands.

## Working the circuit out

[sim.ts](../src/sim.ts) solves a set of equations at each point in time. The unknowns are the voltages of the nets (nodal analysis), but for those of the supplies, which are given.

- Time goes on by the backward Euler method. For the length of a step, a capacitor or a coil is taken to be a resistance and a source of current.
- One step is compared with two half steps, and made shorter where they differ too much. Where they are close, a better value is estimated from the two.
- The bent curves of diodes and transistors are matched by Newton's method. Where all goes over at once, as with transistors that drive each other, no small changes lead there. Then the nets are held lightly to the voltages they have, and let go bit by bit until they come to rest (`slide`).
- There is always a stop where a switch or a pin changes. That time is in the results twice, with the values before and after.
- The contact of a relay goes over where the current in its coil passes a limit. When that will be is not known beforehand, so a step that would pass it is tried again shorter, and there is a stop at that time (`relays`). The times are in `Run.drives`, like those of a switch. An analog switch goes by the voltage of a net in the same way.
- A thyristor or a triac is a voltage with a resistance while it is on, and nothing while it is off (`latches`). The current of its gate and its own are looked at after each step (`fired`), and there is a stop at the time it changes, as with a relay.
- What a flip-flop or a 555 timer has kept is not an unknown but a state (`machines`). After each step the levels at its inputs are looked at, and there is a stop where it goes over. All of them look at the same step before any of them changes, so that a row of flip-flops on one clock passes its values on one by one. A timer that never comes to rest begins with its capacitors empty.
- A logic IC is drawn as a part with its pins; only what goes on inside is written down, in [logic.ts](../src/logic.ts) (`insides`). There is a stop where the level of an input changes, and there the High and Low of its outputs are settled anew. A driver IC (`power`) works the same way, but its outputs are resistances and diodes to its supply and to GND. For a switch of a supply (`guard`, `feed`) and an ideal diode, a formula says how much goes from one net to the other (`passes`), and is solved together with the transistors. An IC with switches from one pin to others has a `passes` of its own, with their resistance, the pin each comes from and the highest voltage they let through. For an IC with two supplies, `sides` says which of its pins goes by which. For a current monitor the pins only say how they read (`reads`).
- A 555 with all of its pins (`timer`) and a DC/DC converter IC (`switcher`) are logic ICs as well, with comparators inside. Where in a step one of them goes over is estimated from the voltages at both ends of the step (`share` in `moved`), and the step is tried again up to just there, not a quarter at a time. The switch of the converter IC keeps a voltage and a resistance while it is on.
- An IC that answers over I2C is made by `onBus`, from how its address comes about and what it does as it is written to and read. A pin that pulls and is looked at as well, as SDA, goes in `both`, and pins that are inputs or outputs as they are set go in `ports`. What has been set is kept as in any other logic IC, as a row of bits. What it measures is said by `warm`, `damp`, `press`, `lit` (how much light there is), `far` (how far away something is) and `tilt` (how far it leans); the values on the line of its `part` come as `share("°C")`, `share("%RH")` and `share("hPa")`.
- One that answers over SPI is made by `onSpi`, from what it does with each byte that has come (`take`), what it sends next (`give`), and what it does as `CS` goes High again (`done`). While there is nothing to send, its output is let go of.
- Where some pins of an IC tell High from Low at voltages of their own, those go in `trips`, and outputs that go under ground in `swings`. A resistor with a tap inside goes in `tap`, and is worked out as three resistors between its three pins.
- An IC with a clock of its own (the PCA9685 making PWM, one that counts a while before it lets go of a reset, an EEPROM that takes time to write) says in `wakes` when it goes on next. There is a stop at that time too, and its outputs are settled anew. For one that reads a line by how long it was Low, as a `DS18B20` does over 1-Wire, `share("since")` is the time since its inputs last changed.
- For the IC of a stepper motor, `chops` has the pins that measure its currents, and what their voltage is held against. That changes as time goes on: the current that is set while it is on, and nothing while it is driven back. An IC with no pin for that voltage (`DRV8833`) has it in `own`, in place of `refs`.
- A pin that gives a voltage, as on a D/A converter, goes in `gives`, with its resistance, the time it takes to settle, and how its voltage comes from what is kept. For a battery charger, `charge` says how its current and its voltage are set.
- For an IC that acts at fixed voltages, `sees` has a name for each: the pin it looks at, and the voltages under which it goes back and over which it goes. `at` of that name says whether it is over. What guards a battery (`watch`) looks at the battery and its current this way. An output whose Low is not GND has, in `sinks`, the pin that its Low is the voltage of.
- For an IC that lights LEDs in a grid one row after the other, `grid` has the pins that give a current, those that pull to GND in turn, how that current comes from a resistor, and their resistances. Which are lit and when is in `next`, `out` and `wakes`. Where keys or LEDs are joined as a grid, `gridsOf` in src/layout.ts finds that, and they are drawn as one. An IC with no resistor for its current (`HT16K33`) leaves out `set`, and its `amps` is always the same.
- What a display shows is told by `screen`: how many letters a line has, and `lines`, which makes them out of what is kept. `simulate` puts each change in `Run.screens`, and moving.ts puts the letters in the box.
- Outputs made of bipolar transistors, as those of an `L298`, have in `bare` of `power` what is left over the one to the supply and the one to ground. Where a plain output is among those for large currents, its name goes in `plain`.
- A linear regulator goes by its name to what is known of it, in [value.ts](../src/value.ts) (`REGULATORS`): how much higher its input has to be, how much it can give, and what it takes for itself. The last one is in `Run.i` as `REF/G`, and all that goes into its input as `REF/I`.
- Sources that give a sine wave are taken as they are at the time a step ends (`now` in `solve`). A step is at most a sixtieth of the time a wave takes to go round, as the waves are drawn with straight lines between the steps.
- The output of an op-amp, a comparator or a gate is an unknown of its own, `REF/out`. Its speed goes by the difference of the inputs, and it stops at either end of its range (`zones`). A balance that the least push would upset, as in an oscillator, does not count as a state to begin from (`holdsStill`): such a circuit begins with its capacitors empty. Where it is in balance even so, its capacitors and coils are moved a little at the start (`calm`, `MODEL.noiseVolts`, `MODEL.noiseAmps`). While the wave is small the steps are finer, so that the error of the calculation does not wear it away.
- For a transformer, the current in its second coil is an unknown too (`REF/turns`), and the ratio of the two voltages is an equation. A coil of the given inductance lies beside the first one. The steps are as fine as the side with the lower voltage needs. A common-mode choke is worked out as a transformer of 1:1, with a coil in each of the two lines.
- A motor is solved as one branch: the coil of its winding, the resistance of the winding, and a capacitor with a resistor beside it that stand for its turning (`back`). That capacitor comes to several mF. Between nets of its own, what leaks would be lost beside it in the sums as soon as a transistor lets the motor go.
- For the graph of `response` the equations are made straight lines at the state the circuit begins from. Capacitors and coils become complex resistances that go with the frequency, and all is solved once for each frequency (`respond` in [response.ts](../src/response.ts)). The straight lines are those of the last step of Newton's method, so no part has to be described twice.
- A source that goes by a voltage or a current elsewhere (`E1`, `G1`, `H1`, `F1`) only adds a factor of that voltage to the equations. One that goes by the current of a resistor goes by the voltage across that / its resistance. A voltage source has a very small resistance, as the others have.
- At each of its ends a long line (`TL1`) is a resistor of its characteristic impedance with a voltage source behind it. That gives what the voltage at the other end + the current there × the impedance were as long ago as a signal takes. This is read from what has been worked out so far, so no step is longer than that time. From where a signal jumps, the times at which its reflections arrive are worked out beforehand, and steps end there.
- How much hotter than what is around it a resettable fuse (`PTC1`) is, is solved for like the voltage of a net. The power in it gathers as heat and leaks away, and its resistance rises steeply once it is some 95 degrees hotter.
- A circuit without `@drive` is solved only once. If it has a slider, its range is solved point by point for the curve (`sweep`).

The numbers the models use are together in `MODEL`. If you change them, change “What the calculation assumes” in the README too. The assumptions at the foot of a page (`assumedOf`) come from the same numbers.

## Checking a change

```sh
npm test            # all tests
npm run examples    # makes the pictures and pages in examples/ again
npm run compare     # compares the arithmetic with ngspice
```

`npm test` looks at:

- **The examples.** Each is drawn without a warning and is the same, to the letter, as the SVG in `examples/`. After changing how things are drawn, run `npm run examples` and look at the `git diff` before you commit.
- **Random circuits.** [test/random.ts](../test/random.ts) makes a circuit from a number, always the same one from the same number. No words, lines or symbols may lie over each other ([test/clash.ts](../test/clash.ts)), and moving things with `@layout` must not change what is connected. When a new shape can be drawn, add it here too, with a stream of random numbers of its own so that the other circuits stay as they were. `tangle` puts anything on any net: nearly all of that has to be drawn, and rightly.
- **The arithmetic**, against circuits whose answer is known from a formula.
- **The READMEs.** Every line in their tables is understood without a warning, and every example is listed.

`npm run compare` works the examples out with ngspice too and tells how far apart the two are. It needs [ngspice](https://ngspice.sourceforge.io/), so it is not one of the tests. Examples can be picked: `npm run compare -- rc buck`. Examples in which nothing changes with time are left as they are for 1 ms.

Most differences are a few percent at the most. These are large, for reasons that are known:

| Compared | Why they differ |
|---|---|
| `motor, most` | The threshold is raised to 3.2 V, so a gate at 3.3 V is only just above it. A MOSFET of WireGlyph starts a little before its threshold and carries that much more |
| `blink-two` | The LEDs leak a tiny bit differently, which moves the first turn by about 5 ms. The period of the blinking is the same |
| `clock`, `hartley`, `ring`, `wave-shift`, `wave-sine`, `wave-triangle` | When the wave begins to grow, and the slightest difference of its period over tens of rounds, all count as a difference. How far it swings agrees within 1 % |
| `colpitts`, `joule-thief` | The time shifts here too. For `colpitts` less is looked at than the 0.5 ms that the voltage of the base takes to settle, so how it begins still tells by about 10 % in how far it swings |
| `amp-source` | Its gate is just over the threshold, and what flows from a little under that on makes some 7 % of difference in how much it amplifies |
| `peak-hold` | What it has kept goes away through the tiny leakage of a diode alone |
| `latch` | Until the first press nothing decides which of `Q` and `N` is High. In WireGlyph `Q` begins Low |
| `cmos-nand` | Nothing decides the voltage of `X`, between two MOSFETs, while both are off |
| `photodiode, least` | It is all but dark, and the output is 1.8 mV against 1.1 mV. What the output of an op-amp does right at 0 V differs a little |
| `adc-sigma, least` | The 100 pF added to get ngspice through are at the source V2 too, and only the current at the moments its clock changes differs |
| `timer-blink, least` | It goes round some 80 times a second. The timing of the two drifts apart a little, and between High and Low that counts as all |
| `boost-ic` | With its values as written ngspice finds no way on where the current of the coil is cut off. With its sliders at either end the two agree |
| `boost, most`, `bootstrap, most`, `buck-boost, least`, `sepic, most` | The same: ngspice gets no further. With their other values the two are within 2 % |
| `bypass, no C1` | The coil of the wiring and the capacitance inside the part swing more than 100 times. The size of the swings is the same, their timing drifts a little |
| `rectifier` | Just after it is switched on, the current of the regulator drops at once when the capacitor after it is full. The times of that differ a little |
| `relay-hold` | While the stop button is pressed, nothing decides the voltage of `RUN`, which has only open contacts around it |
| `key-matrix` | Some rows are held by nothing, and leakage alone decides their voltage |
| `load-switch, least` | In ngspice the current goes some 5 % too far at the corner where the voltage has come up |
| `reflection` | The steps of ngspice are too coarse for the corners of 0.25 ns on the reflections. E comes to 6.28 V by the formula and here, and to 6.55 V in ngspice |
| `io-expander`, `io-expander-in`, `key-expander` | Until the IC has been set up, nothing decides the voltage of `LED`, `BTN` and the columns, nor ever that of a row that is not chosen |

## Adding an example

1. Write `examples/NAME.glyph`, its texts in Japanese and their English translations under `@text en`.
2. Add a line to `GROUPS` in [tools/catalog.ts](../tools/catalog.ts): its name, how hard it is (1 to 5, by `LEVELS`) and its tags. Tags that its parts tell, such as LEDs or transistors, come by themselves and are left out.
3. In `STAGES` of [tools/path.ts](../tools/path.ts), choose its place in the order to learn in: under `core` if nobody should miss it, under `more` if it is for those who want more. Each example stands in one place only.
4. Run `node build/tools/list.js`, which puts it into the tables of both READMEs.
5. Run `npm run examples`, which makes its pictures, its page and the page of all examples, and look at them in a browser.
6. Run `npm test` and `npm run compare -- NAME`.

Every example has a `@learn` part as well. It is for someone new to electronics, who should be able to say afterwards what each part is there for and to work out its value. `why` tells the reasons for a shape or a value, and `care` what to watch with real parts, such as how they vary and their ratings, each under a title of its own. Examples of one to three stars need at least one `why` and two `care`. `need` holds only the knowledge that is called for, in the order to learn it; `step` goes from a change to what follows, in the order it happens; `calc` has the sums that set the values of the parts. Voltages and currents of the circuit are never typed in but taken from it, as with `{V(OUT)}`.

Four pages go with the examples. [tools/gallery.ts](../tools/gallery.ts) makes the list (`index.html`), and [tools/leaf.ts](../tools/leaf.ts) the order to learn in (`path.html`), the ways compared (`ways.html`) and the guide for beginners (`guide.html`). What the order has in it is in `path.ts`, and the circuits that do the same thing in different ways are in [tools/ways.ts](../tools/ways.ts); the text of the guide and the order of its glossary are in [tools/guide.ts](../tools/guide.ts). The words themselves are those of [learn/](../learn/): give a new one a place in `GLOSSARY` too. “Words that are new here” and “Used in” follow from the `need` lines of the examples.

The search on the page of all examples is in [tools/search.ts](../tools/search.ts). It looks through titles, tags, categories and names of parts, and through the notes only where none of those fits. It makes no difference between hiragana and katakana, wide and narrow letters, or with and without a long mark at the end.

A good example shows one thing only. What it is about is happening at the moment first shown, and moving a slider tells why a value is what it is. Its notes give reasons and what changes with other values, not what the picture says already.

## Adding a language

Copy [lang/en.json](../lang/en.json) to `lang/xx.json` and translate it. `xx` is the tag of the language, such as `fr` or `zh-Hant`. No code changes. Names and values are put in for `{0}` and `{1}`: they may change places but not be left out. Keys that are missing are said in English. What many circuits ask to know, in [learn/en.json](../learn/en.json), can be translated to `learn/xx.json` in the same way.

## Adding a kind of element

These need to change:

1. `parse.ts`: `Kind`, how its values are read, and what to refuse
2. `value.ts`: its unit, and how its value is shown
3. `render.ts`: its symbol, for both `ansi` and `iec`
4. `layout.ts`: where its words go (`labelsOf`, `liveOf`) and how much room it takes (`bodyOf`, `reach`). For a chip, also `roomOf` and `arranged` in `blocks.ts`
5. `sim.ts`: the equation of its current. `moving.ts`: how its current is drawn
6. `test/compare.ts`: the same element for ngspice
7. The tables in the READMEs, `test/random.ts`, and an example

A logic IC needs only an entry in the table of [logic.ts](../src/logic.ts): the names of its pins, what those left out count as, how many bits it remembers, what it remembers next, and its outputs. One that moves large currents also has the values of its resistances and diodes in `power`, and a switch of a supply its resistance and what sets its most in `guard`. Nothing changes in how it is drawn. Then add it to the tables in the READMEs and to `test/logic.test.ts`.
