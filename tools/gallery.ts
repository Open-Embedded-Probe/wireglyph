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
import { entries, GROUPS, LANGS, LEVELS, stars, TAGS, type Entry, type Words } from "./catalog.ts";
import { fold, wanted, type Card } from "./search.ts";

const HOME = "https://github.com/Open-Embedded-Probe/wireglyph";
const WORDS = {
  title: { ja: "回路の例", en: "Example circuits" },
  lead: { ja: "図を選ぶと、その回路のページが開きます。値を変えたり部品を外したりして、動きがどう変わるかを試せます。", en: "Choose a picture to open its page. There you can change values, take parts out and see what becomes of the circuit." },
  still: { ja: "図だけ", en: "Picture only" },
  find: { ja: "探す", en: "Search" },
  hint: { ja: "例：モーター　I2C　74HC595", en: "such as: motor, I2C, 74HC595" },
  level: { ja: "難しさ", en: "Difficulty" },
  group: { ja: "分類", en: "Category" },
  all: { ja: "すべて", en: "All" },
  tags: { ja: "タグ", en: "Tags" },
  clear: { ja: "条件を消す", en: "Clear" },
  none: { ja: "当てはまる回路はありません。言葉を短くするか、条件を減らしてください。", en: "No circuit fits. Try a shorter word or fewer conditions." },
  notes: { ja: "題名とタグにはないので、説明の文から探しました。", en: "No title or tag has this, so these were found by their notes." },
} satisfies Record<string, Words>;
// what a kind of element is called, for one who types it
const KINDS: Record<string, string> = { R: "抵抗 resistor", C: "コンデンサー capacitor", L: "コイル インダクター inductor", D: "ダイオード diode", Q: "トランジスター transistor bjt", M: "mosfet fet トランジスター", J: "jfet", T: "トランス transformer", SW: "スイッチ ボタン switch", OP: "オペアンプ opamp", AMP: "アンプ amplifier", TMR: "555 タイマー timer", GATE: "ゲート gate", FF: "フリップフロップ flipflop", REG: "レギュレーター ldo regulator", REF: "tl431 基準電圧 reference", PC: "フォトカプラ optocoupler", F: "ヒューズ fuse", FB: "フェライトビーズ ferrite bead", NTC: "サーミスター thermistor", X: "水晶 crystal", VR: "ボリューム 可変抵抗 potentiometer", LDR: "cds", ID: "理想ダイオード ideal diode", CMC: "コモンモードチョーク choke" };
const FORMS: Record<string, string> = { relay: "リレー relay", scr: "サイリスター thyristor scr", triac: "トライアック triac", igbt: "igbt", tvs: "tvs", schottky: "ショットキー schottky", lamp: "電球 lamp", buzzer: "ブザー buzzer", speaker: "スピーカー speaker" };

const CSS = `body{margin:0;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.6}main{max-width:1120px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;flex-wrap:wrap;gap:4px 24px;align-items:baseline;justify-content:space-between}h1{font-size:24px;line-height:1.3;margin:0}.lead{margin:6px 0 0;max-width:44em}
select,button,input{font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:2px 10px}
#search{margin:18px 0 0;padding:14px 16px;border:1px solid var(--line);border-radius:10px;display:grid;grid-template-columns:max-content 1fr;gap:10px 14px;align-items:baseline}#search[hidden]{display:none}#search>.name{color:var(--mute);font-size:13px}
#find{width:100%;max-width:28em;box-sizing:border-box;padding:6px 12px;border-color:var(--mute)}.chips{display:flex;flex-wrap:wrap;gap:6px}.chips button{border-radius:999px;font-size:13px;padding:2px 11px}.chips button[aria-pressed=true]{background:var(--wire);border-color:var(--wire);color:var(--bg);font-weight:650}.chips button:disabled{opacity:.35}
#levels small{flex-basis:100%;color:var(--mute);font-size:13px}#levels small:empty{display:none}#count{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:0}#count b{font-size:17px}
#tags{grid-column:1/-1}summary{cursor:pointer;color:var(--mute);font-size:13px}details>.chips{margin-top:8px}
h2{font-size:18px;margin:36px 0 12px}h2 small{font-weight:400;color:var(--mute);font-size:13px;margin-left:.4em}ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));gap:28px 24px}
li>a{display:block;color:inherit;text-decoration:none}img{display:block;width:100%;height:200px;object-fit:contain;border:1px solid var(--line);border-radius:8px;box-sizing:border-box;padding:4px}
a:hover img,a:focus-visible img{border-color:var(--wire)}a:focus-visible,button:focus-visible{outline:2px solid var(--wire);outline-offset:2px}li>a:focus-visible{outline-offset:4px;border-radius:8px}h3{font-size:15px;margin:8px 0 0}a:hover h3{text-decoration:underline}
li p{margin:2px 0 0;font-size:13px;color:var(--mute)}li .about{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:4px;font-size:12px}.about a{color:var(--wire);text-decoration:none}.about a:hover{text-decoration:underline}.about .stars{letter-spacing:.05em;color:var(--ink)}
p,h3{word-break:auto-phrase;text-wrap:pretty}html[lang=ja] .en,html[lang=en] .ja,html[data-symbols=ansi] .iec,html:not([data-symbols=ansi]) .ansi,li[hidden],section[hidden]{display:none}html[data-theme=print] img{filter:grayscale(1) contrast(1.4)}header div{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}header a{color:var(--wire)}li{scroll-margin-top:16px}
@media(max-width:600px){#search{grid-template-columns:1fr;gap:4px}#search>.name:not(:first-child){margin-top:8px}.groups{flex-wrap:nowrap;overflow-x:auto;padding-bottom:6px}.groups button{flex:none}}@media print{#search{display:none}}`;
// what was chosen on any of the pages, or what suits the reader, or English
const SCRIPT = `${chosen}${choose}${fold}${wanted}
const root=document.documentElement,$=(id)=>document.getElementById(id),at=(list,...some)=>some.find((s)=>list.includes(s)),q=new URLSearchParams(location.search);
function set(){const c=chosen(),l=root.lang=$("lang").value=at(["ja","en"],q.get("lang"),c.lang,...navigator.languages.map((l)=>l.slice(0,2)))||"en",t=$("theme").value=at(Object.keys(LOOKS),c.theme)||"auto",s=root.dataset.symbols=$("symbols").value=at(["iec","ansi"],c.symbols)||"iec";
root.dataset.theme=t;$("look").textContent=LOOKS[t];document.title=SAYS[l].title;$("find").placeholder=SAYS[l].hint;for(const o of document.querySelectorAll("option[data-word]"))o.textContent=SAYS[l][o.dataset.word];show()}
for(const id of ["lang","theme","symbols"])$(id).onchange=(e)=>{choose({[id]:e.target.value});if(id==="lang")q.delete("lang");set()};
// What is looked for stands in the address, so that it can be passed on and the way back from a circuit leads to it. The link back on the page of a circuit has no more than the name of the circuit: then what was looked for last is taken up again, if that circuit is in it.
const KEEP="wireglyph-search",wish={find:"",group:"",levels:[],tags:[]};
function read(p){wish.find=p.get("find")||"";wish.group=at(CARDS.map((c)=>c.group),p.get("group"))||"";wish.levels=(p.get("level")||"").split(",").map(Number).filter((n)=>n>=1&&n<=5);wish.tags=(p.get("tag")||"").split(",").filter((t)=>CARDS.some((c)=>c.tags.includes(t)));$("find").value=wish.find}
read(q);if(location.hash&&![...q.keys()].some((k)=>k!=="lang")){let last="";try{last=sessionStorage.getItem(KEEP)||""}catch{}read(new URLSearchParams(last));if(!wanted(CARDS,wish).cards.some((c)=>"#"+c.name===location.hash))read(new URLSearchParams())}
const flip=(list,v)=>list.includes(v)?list.filter((x)=>x!==v):[...list,v];
function show(){const {cards,inNotes}=wanted(CARDS,wish),names=new Set(cards.map((c)=>c.name)),any=wish.find.trim()||wish.group||wish.levels.length||wish.tags.length;
for(const s of document.querySelectorAll("section")){let n=0;for(const li of s.querySelectorAll("li"))if(!(li.hidden=!names.has(li.id)))n++;s.hidden=!n;for(const o of s.querySelectorAll("small"))o.textContent=n}
for(const b of document.querySelectorAll("#search [data-group],#search [data-level],#search [data-tag]")){const {group,level,tag}=b.dataset,on=group!==undefined?group===wish.group:level?wish.levels.includes(+level):wish.tags.includes(tag);b.setAttribute("aria-pressed",on);
b.disabled=!on&&!wanted(CARDS,{...wish,...(group!==undefined?{group}:level?{levels:[+level]}:{tags:[...wish.tags,tag]})}).cards.length}
$("says").textContent=wish.levels.length===1?LEVELS[wish.levels[0]-1][root.lang]:"";$("number").textContent=cards.length;$("clear").hidden=!any;$("none").hidden=!!cards.length;$("notes").hidden=!(cards.length&&inNotes&&wish.find.trim());
const p=new URLSearchParams();if(q.get("lang"))p.set("lang",q.get("lang"));if(wish.find.trim())p.set("find",wish.find.trim());if(wish.group)p.set("group",wish.group);if(wish.levels.length)p.set("level",[...wish.levels].sort().join());if(wish.tags.length)p.set("tag",wish.tags.join());
const to=String(p).replaceAll("%2C",",");try{history.replaceState(null,"",(to?"?"+to:location.pathname)+location.hash);sessionStorage.setItem(KEEP,to)}catch{}}
$("find").oninput=(e)=>{wish.find=e.target.value;show()};$("clear").onclick=()=>{read(new URLSearchParams());show();$("find").focus()};
$("search").addEventListener("click",(e)=>{const b=e.target.closest("button");if(!b)return;const {group,level,tag}=b.dataset;if(group!==undefined)wish.group=group;else if(level)wish.levels=flip(wish.levels,+level);else if(tag)wish.tags=flip(wish.tags,tag);else return;show()});
document.querySelector("main").addEventListener("click",(e)=>{const a=e.target.closest(".about a");if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;e.preventDefault();history.replaceState(null,"",location.pathname+location.search);const p=new URLSearchParams(a.search);read(p);$("tags").open=true;show();scrollTo(0,0)});
$("search").hidden=false;$("tags").open=innerWidth>700||wish.tags.length>0;
addEventListener("pageshow",set);set();if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()`;

const both = (tag: string, w: Words) => LANGS.map((k) => `<${tag} class="${k}" lang="${k}">${esc(w[k])}</${tag}>`).join("");
/** The first sentence of what is said about a circuit. */
export const first = (note: string): string => /^.*?(?:。|\.(?=\s|$))/.exec(note)?.[0] ?? note;
/** How hard a circuit is and its tags, each leading to the circuits that share it. */
export const about = (e: Entry): string => `<p class="about"><a class="stars" href="index.html?level=${e.level}">${LANGS.map((k) => `<span class="${k}" lang="${k}" title="${esc(`${WORDS.level[k]} ${e.level}/5: ${LEVELS[e.level - 1]![k]}`)}">${stars(e.level)}</span>`).join("")}</a>${e.tags.map((t) => `<a href="index.html?tag=${t}">${both("span", TAGS[t]!)}</a>`).join("")}</p>`;

export function gallery(): string {
  const cards: Card[] = [];
  const card = (e: Entry) => {
    const { name } = e, source = readFileSync(`examples/${name}.glyph`, "utf8"), docs = { ja: parse(source, "ja"), en: parse(source, "en") };
    const images = LANGS.flatMap((lang) => {
      const [iec, ansi] = (["iec", "ansi"] as const).map((symbols) => draw(source, { lang, symbols }).svg!) as [string, string];
      // as text and not as base64, which is a third of the size once the page is packed on its way
      const image = (svg: string, of: string) => `<img class="${lang}${of}" alt="" loading="lazy" src='data:image/svg+xml,${svg.trim().replaceAll("%", "%25").replaceAll("#", "%23").replaceAll("'", "%27").replaceAll("\n", "%0A").replaceAll("&", "&amp;")}'>`;
      return iec === ansi ? [image(iec, "")] : [image(iec, " iec"), image(ansi, " ansi")];
    });
    const said = docs.ja.show.notes.length ? { ja: first(docs.ja.show.notes[0]!), en: first(docs.en.show.notes[0]!) } : WORDS.still, group = GROUPS.find((g) => g.id === e.group)!, told = LANGS.map((k) => docs[k]);
    const kinds = [...new Set(docs.ja.elements.flatMap((x) => [KINDS[x.kind] ?? x.kind, FORMS[x.form ?? ""] ?? ""]))], parts = [...docs.ja.parts].flatMap(([ref, p]) => [ref, p.type ?? ""]);
    cards.push({ name, group: e.group, level: e.level, tags: e.tags, words: fold([name, ...told.map((d) => d.title), said.ja, said.en, ...LANGS.flatMap((k) => [group.title[k], ...e.tags.map((t) => TAGS[t]![k])]), ...kinds, ...parts, ...told.flatMap((d) => [...d.elements.map((x) => x.note), ...d.pins.map((x) => x.note)])].filter(Boolean).join("\n")), notes: fold("\n" + told.flatMap((d) => d.show.notes).join("\n")) });
    return `<li id="${name}"><a href="${name}.html">${images.join("")}${both("h3", e.titles)}${both("p", said)}</a>${about(e)}</li>`;
  };
  const sections = GROUPS.map((g) => `<section>${LANGS.map((k) => `<h2 class="${k}" lang="${k}">${esc(g.title[k])} <small></small></h2>`).join("")}<ul>\n${[...entries().values()].filter((e) => e.group === g.id).map(card).join("\n")}\n</ul></section>`).join("\n");
  const says = Object.fromEntries(LANGS.map((k) => [k, { title: WORDS.title[k], hint: WORDS.hint[k], ...Object.fromEntries((["iec", "ansi", ...THEMES] as const).map((w) => [w, FIXED[k]![w]])) }]));
  const pick = (id: string, word: "symbol" | "style" | "language", of: readonly string[]) => `<label>${both("span", { ja: FIXED.ja![word], en: FIXED.en![word] })} <select id="${id}">${of.map((v) => `<option value="${v}" data-word="${v}"></option>`).join("")}</select></label>`;
  const chip = (of: "group" | "level" | "tag", value: string, w: Words) => `<button type="button" data-${of}="${value}" aria-pressed="false">${w.ja === w.en ? w.ja : both("span", w)}</button>`, name = (w: Words) => `<span class="name">${both("span", w)}</span>`;
  const search = `<div id="search" role="search" hidden>
${name(WORDS.find)}<input id="find" type="search" autocomplete="off" aria-label="${WORDS.find.ja} / ${WORDS.find.en}">
${name(WORDS.level)}<div id="levels" class="chips">${LEVELS.map((w, i) => chip("level", `${i + 1}`, { ja: "★".repeat(i + 1), en: "★".repeat(i + 1) }).replace("<button", `<button title="${esc(`${w.ja} / ${w.en}`)}" aria-label="${i + 1}/5"`)).join("")}<small id="says"></small></div>
${name(WORDS.group)}<div class="chips groups">${chip("group", "", WORDS.all)}${GROUPS.map((g) => chip("group", g.id, g.title)).join("")}</div>
<details id="tags"><summary>${both("span", WORDS.tags)}</summary><div class="chips">${Object.entries(TAGS).map(([id, w]) => chip("tag", id, w)).join("")}</div></details>
<p id="count" aria-live="polite"><span><b id="number"></b> <span class="ja">件</span><span class="en">circuits</span></span><button type="button" id="clear" hidden>${both("span", WORDS.clear)}</button><span id="notes" hidden>${both("span", WORDS.notes)}</span><span id="none" hidden>${both("span", WORDS.none)}</span></p>
</div>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(WORDS.title.en)}</title>
<style id="look">${pageStyles("auto", "en", LANGS)}</style><style>${CSS}</style></head><body><main>
<header>${both("h1", WORDS.title)}<div>${pick("symbols", "symbol", ["iec", "ansi"])}${pick("theme", "style", THEMES)}<label>${both("span", { ja: FIXED.ja!.language, en: FIXED.en!.language })} <select id="lang"><option value="ja">日本語</option><option value="en">English</option></select></label><a href="${HOME}">GitHub</a></div></header>
${both("p", WORDS.lead).replaceAll('<p class="', '<p class="lead ')}
${search}
${sections}
</main><script>const LOOKS=${JSON.stringify(Object.fromEntries(THEMES.map((t) => [t, pageStyles(t, "en", LANGS)])))},SAYS=${JSON.stringify(says)},LEVELS=${JSON.stringify(LEVELS)},CARDS=${JSON.stringify(cards).replaceAll("<", "\\u003c")};
${SCRIPT}</script></body></html>
`;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) writeFileSync("examples/index.html", gallery());
