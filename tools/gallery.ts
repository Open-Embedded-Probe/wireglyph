// The page that the examples are chosen from: examples/index.html
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { draw } from "../src/index.ts";
import { parse } from "../src/parse.ts";
import { isLively } from "../src/sim.ts";
import { esc } from "../src/render.ts";
import { pageStyles } from "../src/theme.ts";
import "../src/languages.ts";

const LANGS = ["ja", "en"] as const;
type Words = Record<(typeof LANGS)[number], string>;
export const GROUPS: { title: Words; examples: string[] }[] = [
  { title: { ja: "はじめの一歩", en: "First steps" }, examples: ["minimal", "led", "led-low", "led-three", "button", "debounce-latch", "encoder", "keys-adc", "key-matrix", "key-ghost", "key-diode", "pot", "pot-range", "thermistor", "night-light", "diodes", "touch", "rc", "rc-two", "blink-two", "output-pin"] },
  { title: { ja: "部品と通信する", en: "Talking to other parts" }, examples: ["uart", "i2c-pullup", "i2c-bus", "i2c-two", "spi", "spi-two", "sensor-pins", "one-wire", "auto-reset"] },
  { title: { ja: "電圧の違う相手とつなぐ", en: "Joining different voltages" }, examples: ["divider", "level-down", "zener", "i2c-shift", "optocoupler"] },
  { title: { ja: "オペアンプと論理ゲートを使う", en: "Op-amps and logic gates" }, examples: ["follower", "amplify", "hysteresis", "clock", "interlock", "photodiode"] },
  { title: { ja: "波の形をした信号を扱う", en: "Signals that swing" }, examples: ["filter", "filter-op", "microphone", "pwm-make", "jfet-amplify", "push-pull", "push-pull-op"] },
  { title: { ja: "大きな電流を入り切りする", en: "Switching larger currents" }, examples: ["led-constant", "jfet-constant", "two-switches", "ir", "relay", "relay-hold", "motor-start", "motor", "speaker", "select", "h-bridge", "h-bridge-12v", "h-bridge-sense", "gate-diode", "current-sense", "current-set"] },
  { title: { ja: "電源を作る、切り替える", en: "Making and switching supplies" }, examples: ["bypass", "rectifier", "rectifier-bridge", "regulator", "coin-cell", "power-or", "power-switch", "soft-latch", "high-side", "buck", "flyback", "charge-pump"] },
];
const WORDS = {
  title: { ja: "回路の例", en: "Example circuits" },
  lead: { ja: "図を選ぶと、その回路のページが開きます。値を変えたり部品を外したりして、動きがどう変わるかを試せます。", en: "Choose a picture to open its page. There you can change values, take parts out and see what becomes of the circuit." },
  still: { ja: "図だけ", en: "Picture only" },
  language: { ja: "言語", en: "Language" },
} satisfies Record<string, Words>;

const CSS = `body{margin:0;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.6}main{max-width:1120px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;flex-wrap:wrap;gap:4px 24px;align-items:baseline;justify-content:space-between}h1{font-size:24px;line-height:1.3;margin:0}.lead{margin:6px 0 0;max-width:44em}
select{font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:2px 10px}
h2{font-size:18px;margin:36px 0 12px}ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:28px 24px}
li a{display:block;color:inherit;text-decoration:none}img{display:block;width:100%;height:200px;object-fit:contain;border:1px solid var(--line);border-radius:8px;box-sizing:border-box;padding:4px}
a:hover img,a:focus-visible img{border-color:var(--wire)}a:focus-visible{outline:2px solid var(--wire);outline-offset:4px;border-radius:8px}h3{font-size:15px;margin:8px 0 0}a:hover h3{text-decoration:underline}
li p{margin:2px 0 0;font-size:13px;color:var(--mute)}p,h3{word-break:auto-phrase;text-wrap:pretty}html[lang=ja] .en,html[lang=en] .ja{display:none}`;
// what suits the reader, or English; the pages opened from here are asked for in the same language
const SCRIPT = `const s=document.querySelector("select"),q=new URLSearchParams(location.search).get("lang"),known=["ja","en"];
function set(l){document.documentElement.lang=s.value=l;document.title=s.dataset[l];for(const a of document.querySelectorAll("a[data-page]"))a.href=a.dataset.page+"?lang="+l}
s.onchange=()=>set(s.value);set([q,...navigator.languages.map(l=>l.slice(0,2))].find(l=>known.includes(l))||"en")`;

const both = (tag: string, w: Words) => LANGS.map((k) => `<${tag} class="${k}" lang="${k}">${esc(w[k])}</${tag}>`).join("");
/** The first sentence of what is said about a circuit. */
export const first = (note: string): string => /^.*?(?:。|\.(?=\s|$))/.exec(note)?.[0] ?? note;

export function gallery(): string {
  const card = (name: string) => {
    const source = readFileSync(`examples/${name}.glyph`, "utf8"), docs = { ja: parse(source, "ja"), en: parse(source, "en") }, moves = isLively(docs.ja);
    const images = LANGS.map((k) => {
      const { svg } = draw(source, { lang: k });
      return `<img class="${k}" alt="" loading="lazy" src="data:image/svg+xml;base64,${Buffer.from(svg!).toString("base64")}">`;
    });
    const said = moves ? { ja: first(docs.ja.show.notes[0] ?? ""), en: first(docs.en.show.notes[0] ?? "") } : WORDS.still, title = { ja: docs.ja.title, en: docs.en.title };
    // a picture is one file for each language
    return moves ? `<li><a data-page="${name}.html" href="${name}.html">${images.join("")}${both("h3", title)}${both("p", said)}</a></li>`
      : `<li>${LANGS.map((k, i) => `<a class="${k}" href="${name}${k === "en" ? ".en" : ""}.svg">${images[i]}<h3 lang="${k}">${esc(title[k])}</h3><p lang="${k}">${esc(said[k])}</p></a>`).join("")}</li>`;
  };
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(WORDS.title.en)}</title>
<style>${pageStyles("auto", "en", LANGS)}${CSS}</style></head><body><main>
<header>${both("h1", WORDS.title)}<label>${both("span", WORDS.language)} <select ${LANGS.map((k) => `data-${k}="${esc(WORDS.title[k])}"`).join(" ")}><option value="ja">日本語</option><option value="en">English</option></select></label></header>
${both("p", WORDS.lead).replaceAll('<p class="', '<p class="lead ')}
${GROUPS.map((g) => `<section>${both("h2", g.title)}<ul>\n${g.examples.map(card).join("\n")}\n</ul></section>`).join("\n")}
</main><script>${SCRIPT}</script></body></html>
`;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) writeFileSync("examples/index.html", gallery());
