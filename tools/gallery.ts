// The page that the examples are chosen from: examples/index.html
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { draw } from "../src/index.ts";
import { parse } from "../src/parse.ts";
import { choose, chosen } from "../src/choice.ts";
import { esc } from "../src/render.ts";
import { pageStyles, THEMES } from "../src/theme.ts";
import { WORDS as FIXED } from "../src/words.ts";
import "../src/languages.ts";

const HOME = "https://github.com/Open-Embedded-Probe/wireglyph";
const LANGS = ["ja", "en"] as const;
type Words = Record<(typeof LANGS)[number], string>;
export const GROUPS: { title: Words; examples: string[] }[] = [
  { title: { ja: "はじめの一歩", en: "First steps" }, examples: ["led", "led-low", "led-three", "button", "debounce-latch", "toggle", "encoder", "keys-adc", "mux", "key-matrix", "key-ghost", "key-diode", "key-decoder", "key-expander", "led-matrix", "led-charlie", "led-digits", "led-matrix-shift", "segment-decoder", "pot", "pot-range", "analog-mux", "thermistor", "temperature", "temperature-i2c", "night-light", "phototransistor", "diodes", "touch", "rc", "rc-two", "blink-two", "output-pin", "minimal"] },
  { title: { ja: "部品と通信する", en: "Talking to other parts" }, examples: ["uart", "i2c-pullup", "i2c-bus", "i2c-two", "i2c-switch", "spi", "spi-two", "rs232", "adc-spi", "adc-i2c", "load-cell", "joystick", "light-sensor", "humidity", "air", "tilt", "thermocouple", "thermostat", "eeprom", "flash", "rtc", "dac-i2c", "dac-spi", "digital-pot", "servo", "servo-i2c", "ws2812", "max7219", "matrix-i2c", "lcd-i2c", "lcd", "io-expander", "io-expander-in", "io-expander-int", "io-expander-quasi", "reset-ic", "rs485", "can", "damping", "shift-out", "shift-in", "sensor-pins", "one-wire", "one-wire-sensor", "humidity-one", "distance", "ir-receive", "auto-reset"] },
  { title: { ja: "電圧の違う相手とつなぐ", en: "Joining different voltages" }, examples: ["divider", "level-down", "zener", "tvs", "i2c-shift", "i2c-shift-ic", "level-both", "optocoupler"] },
  { title: { ja: "オペアンプと論理ゲートを使う", en: "Op-amps and logic gates" }, examples: ["follower", "amplify", "hysteresis", "clock", "interlock", "timer-blink", "timer-once", "timer-reset", "watchdog", "counter", "divider-clock", "up-down", "photodiode", "sample-hold"] },
  { title: { ja: "波の形をした信号を扱う", en: "Signals that swing" }, examples: ["filter", "filter-op", "microphone", "pwm-make", "jfet-amplify", "push-pull", "push-pull-op"] },
  { title: { ja: "大きな電流を入り切りする", en: "Switching larger currents" }, examples: ["led-constant", "jfet-constant", "two-switches", "ir", "relay", "relay-ic", "relay-mos", "relay-hold", "shift-sink", "high-side-array", "triac", "igbt", "motor-start", "motor", "motor-driver", "motor-bipolar", "stepper", "stepper-direct", "speaker", "select", "h-bridge", "h-bridge-12v", "h-bridge-sense", "gate-diode", "gate-driver", "current-sense", "current-amp", "current-hall", "current-ic", "current-set"] },
  { title: { ja: "電源を作る、切り替える", en: "Making and switching supplies" }, examples: ["bypass", "bead", "rectifier", "rectifier-bridge", "regulator", "sleep-regulator", "ldo-enable", "reference", "crowbar", "coin-cell", "power-or", "power-switch", "load-switch", "soft-latch", "high-side", "buck", "buck-ic", "boost-ic", "flyback", "charge-pump", "inverter"] },
  { title: { ja: "USB と電源を守る", en: "USB, and guarding a supply" }, examples: ["usb-c", "usb-pd", "li-ion", "li-ion-leds", "li-ion-guard", "usb-port", "usb-plug", "usb-esd", "usb-slow", "usb-choke", "usb-switch", "reverse", "over-voltage"] },
];
const WORDS = {
  title: { ja: "回路の例", en: "Example circuits" },
  lead: { ja: "図を選ぶと、その回路のページが開きます。値を変えたり部品を外したりして、動きがどう変わるかを試せます。", en: "Choose a picture to open its page. There you can change values, take parts out and see what becomes of the circuit." },
  still: { ja: "図だけ", en: "Picture only" },
} satisfies Record<string, Words>;

const CSS = `body{margin:0;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.6}main{max-width:1120px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;flex-wrap:wrap;gap:4px 24px;align-items:baseline;justify-content:space-between}h1{font-size:24px;line-height:1.3;margin:0}.lead{margin:6px 0 0;max-width:44em}
select{font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:2px 10px}
h2{font-size:18px;margin:36px 0 12px}ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:28px 24px}
li a{display:block;color:inherit;text-decoration:none}img{display:block;width:100%;height:200px;object-fit:contain;border:1px solid var(--line);border-radius:8px;box-sizing:border-box;padding:4px}
a:hover img,a:focus-visible img{border-color:var(--wire)}a:focus-visible{outline:2px solid var(--wire);outline-offset:4px;border-radius:8px}h3{font-size:15px;margin:8px 0 0}a:hover h3{text-decoration:underline}
li p{margin:2px 0 0;font-size:13px;color:var(--mute)}p,h3{word-break:auto-phrase;text-wrap:pretty}html[lang=ja] .en,html[lang=en] .ja,html[data-symbols=ansi] .iec,html:not([data-symbols=ansi]) .ansi{display:none}html[data-theme=print] img{filter:grayscale(1) contrast(1.4)}header div{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}header a{color:var(--wire)}li{scroll-margin-top:16px}`;
// what was chosen on any of the pages, or what suits the reader, or English
const SCRIPT = `${chosen}${choose}
const root=document.documentElement,$=(id)=>document.getElementById(id),at=(list,...some)=>some.find((s)=>list.includes(s)),q=new URLSearchParams(location.search).get("lang");
function set(){const c=chosen(),l=root.lang=$("lang").value=at(["ja","en"],q,c.lang,...navigator.languages.map((l)=>l.slice(0,2)))||"en",t=$("theme").value=at(Object.keys(LOOKS),c.theme)||"auto",s=root.dataset.symbols=$("symbols").value=at(["iec","ansi"],c.symbols)||"iec";
root.dataset.theme=t;$("look").textContent=LOOKS[t];document.title=SAYS[l].title;for(const o of document.querySelectorAll("option[data-word]"))o.textContent=SAYS[l][o.dataset.word]}
for(const id of ["lang","theme","symbols"])$(id).onchange=(e)=>{choose({[id]:e.target.value});if(id==="lang"&&q)location.search="";else set()};
addEventListener("pageshow",set);set()`;

const both = (tag: string, w: Words) => LANGS.map((k) => `<${tag} class="${k}" lang="${k}">${esc(w[k])}</${tag}>`).join("");
/** The first sentence of what is said about a circuit. */
export const first = (note: string): string => /^.*?(?:。|\.(?=\s|$))/.exec(note)?.[0] ?? note;

export function gallery(): string {
  const card = (name: string) => {
    const source = readFileSync(`examples/${name}.glyph`, "utf8"), docs = { ja: parse(source, "ja"), en: parse(source, "en") };
    const images = LANGS.flatMap((lang) => {
      const [iec, ansi] = (["iec", "ansi"] as const).map((symbols) => draw(source, { lang, symbols }).svg!) as [string, string];
      const image = (svg: string, of: string) => `<img class="${lang}${of}" alt="" loading="lazy" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}">`;
      return iec === ansi ? [image(iec, "")] : [image(iec, " iec"), image(ansi, " ansi")];
    });
    const said = docs.ja.show.notes.length ? { ja: first(docs.ja.show.notes[0]!), en: first(docs.en.show.notes[0]!) } : WORDS.still, title = { ja: docs.ja.title, en: docs.en.title };
    return `<li id="${name}"><a href="${name}.html">${images.join("")}${both("h3", title)}${both("p", said)}</a></li>`;
  };
  const says = Object.fromEntries(LANGS.map((k) => [k, { title: WORDS.title[k], ...Object.fromEntries((["iec", "ansi", ...THEMES] as const).map((w) => [w, FIXED[k]![w]])) }]));
  const pick = (id: string, word: "symbol" | "style" | "language", of: readonly string[]) => `<label>${both("span", { ja: FIXED.ja![word], en: FIXED.en![word] })} <select id="${id}">${of.map((v) => `<option value="${v}" data-word="${v}"></option>`).join("")}</select></label>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(WORDS.title.en)}</title>
<style id="look">${pageStyles("auto", "en", LANGS)}</style><style>${CSS}</style></head><body><main>
<header>${both("h1", WORDS.title)}<div>${pick("symbols", "symbol", ["iec", "ansi"])}${pick("theme", "style", THEMES)}<label>${both("span", { ja: FIXED.ja!.language, en: FIXED.en!.language })} <select id="lang"><option value="ja">日本語</option><option value="en">English</option></select></label><a href="${HOME}">GitHub</a></div></header>
${both("p", WORDS.lead).replaceAll('<p class="', '<p class="lead ')}
${GROUPS.map((g) => `<section>${both("h2", g.title)}<ul>\n${g.examples.map(card).join("\n")}\n</ul></section>`).join("\n")}
</main><script>const LOOKS=${JSON.stringify(Object.fromEntries(THEMES.map((t) => [t, pageStyles(t, "en", LANGS)])))},SAYS=${JSON.stringify(says)};
${SCRIPT}</script></body></html>
`;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) writeFileSync("examples/index.html", gallery());
