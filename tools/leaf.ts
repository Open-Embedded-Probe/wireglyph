// What the pages about all the examples share (the list, the order to learn in, the guide), and all of those but the list: examples/path.html, examples/ways.html and examples/guide.html
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { draw } from "../src/index.ts";
import { choose, chosen } from "../src/choice.ts";
import { KNOWLEDGE } from "../src/knowledge.ts";
import { esc } from "../src/render.ts";
import { pageStyles, THEMES } from "../src/theme.ts";
import { WORDS as FIXED } from "../src/words.ts";
import "../src/languages.ts";
import { entries, LANGS, LEVELS, stars, type Words } from "./catalog.ts";
import { CHAPTERS, GLOSSARY, type Piece } from "./guide.ts";
import { before, GOALS, namesIn, needsOf, newIn, STAGES, WAY, type Stage } from "./path.ts";
import { WAYS, waysOf } from "./ways.ts";

const HOME = "https://github.com/Open-Embedded-Probe/wireglyph";
export const PAGES = { index: { ja: "回路の一覧", en: "All circuits" }, path: { ja: "学ぶ順番", en: "The order to learn in" }, ways: { ja: "方式を比べる", en: "Ways compared" }, guide: { ja: "はじめてのガイド", en: "A guide for beginners" } } satisfies Record<string, Words>;
type Here = keyof typeof PAGES;

/** The same in both languages, of which a page shows the one it is read in. */
export const both = (tag: string, words: Words): string => LANGS.map((k) => `<${tag} class="${k}" lang="${k}">${esc(words[k])}</${tag}>`).join("");
/** The picture of a circuit in both languages, and in both kinds of symbols where that makes a difference. */
export function pictures(source: string): string {
  return LANGS.flatMap((lang) => {
    const [iec, ansi] = (["iec", "ansi"] as const).map((symbols) => draw(source, { lang, symbols }).svg!) as [string, string];
    // as text and not as base64, which is a third of the size once the page is packed on its way
    const image = (svg: string, of: string) => `<img class="${lang}${of}" alt="" loading="lazy" src='data:image/svg+xml,${svg.trim().replaceAll("%", "%25").replaceAll("#", "%23").replaceAll("'", "%27").replaceAll("\n", "%0A").replaceAll("&", "&amp;")}'>`;
    return iec === ansi ? [image(iec, "")] : [image(iec, " iec"), image(ansi, " ansi")];
  }).join("");
}
const pick = (id: string, word: "symbol" | "style" | "language", of: readonly string[]) => `<label>${both("span", { ja: FIXED.ja![word], en: FIXED.en![word] })} <select id="${id}">${of.map((v) => `<option value="${v}" data-word="${v}"></option>`).join("")}</select></label>`;
/** The top of a page: its title, what a reader may choose, and the way to the others. */
export const top = (here: Here, title: Words): string => `<header>${both("h1", title)}<div>${pick("symbols", "symbol", ["iec", "ansi"])}${pick("theme", "style", THEMES)}<label>${both("span", { ja: FIXED.ja!.language, en: FIXED.en!.language })} <select id="lang"><option value="ja">日本語</option><option value="en">English</option></select></label></div></header>
<nav class="pages">${(Object.keys(PAGES) as Here[]).map((k) => (k === here ? `<b>${both("span", PAGES[k])}</b>` : `<a href="${k}.html">${both("span", PAGES[k])}</a>`)).join("")}<a href="${HOME}">GitHub</a></nav>`;
export const LOOKS = Object.fromEntries(THEMES.map((t) => [t, pageStyles(t, "en", LANGS)]));
export const saysOf = (title: Words) => Object.fromEntries(LANGS.map((k) => [k, { title: title[k], ...Object.fromEntries((["iec", "ansi", ...THEMES] as const).map((v) => [v, FIXED[k]![v]])) }]));

/** The styles all of them have. */
export const BASE = `body{margin:0;background:var(--bg);color:var(--ink);font-size:15px;line-height:1.6}main{max-width:1120px;margin:0 auto;padding:20px 16px 48px}
header{display:flex;flex-wrap:wrap;gap:4px 24px;align-items:baseline;justify-content:space-between}h1{font-size:24px;line-height:1.3;margin:0}.lead{margin:6px 0 0;max-width:44em}header div{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center}
select,button,input{font:inherit;color:inherit;background:var(--box);border:1px solid var(--line);border-radius:6px;padding:2px 10px}
.pages{display:flex;flex-wrap:wrap;gap:4px 20px;margin:10px 0 14px;padding-bottom:8px;border-bottom:1px solid var(--line)}.pages a{color:var(--wire)}.pages b{border-bottom:2px solid var(--wire)}
p,h3,h4,li,td{word-break:auto-phrase;text-wrap:pretty}html[lang=ja] .en,html[lang=en] .ja,html[data-symbols=ansi] .iec,html:not([data-symbols=ansi]) .ansi{display:none}html[data-theme=print] img{filter:grayscale(1) contrast(1.4)}@media print{header div,.pages{display:none}}`;
/** What of the script all of them have: what was chosen on any of the pages, or what suits the reader, or English. */
export const SETS = `${chosen}${choose}
const root=document.documentElement,$=(id)=>document.getElementById(id),at=(list,...some)=>some.find((s)=>list.includes(s)),q=new URLSearchParams(location.search);
function look(){const c=chosen(),l=root.lang=$("lang").value=at(["ja","en"],q.get("lang"),c.lang,...navigator.languages.map((l)=>l.slice(0,2)))||"en",t=$("theme").value=at(Object.keys(LOOKS),c.theme)||"auto";root.dataset.symbols=$("symbols").value=at(["iec","ansi"],c.symbols)||"iec";
root.dataset.theme=t;$("look").textContent=LOOKS[t];document.title=SAYS[l].title;for(const o of document.querySelectorAll("option[data-word]"))o.textContent=SAYS[l][o.dataset.word];return l}
for(const id of ["lang","theme","symbols"])$(id).onchange=(e)=>{choose({[id]:e.target.value});if(id==="lang")q.delete("lang");set()};`;

const CSS = `${BASE}
a{color:var(--wire)}h2{font-size:20px;margin:44px 0 6px;padding-top:12px;border-top:1px solid var(--line)}h3{font-size:16px;margin:22px 0 2px}h4{font-size:15px;margin:0}p{margin:6px 0}section>p,section>ol:not(.walk),section>ul:not([class*=cards],.shapes),.why{max-width:46em}h2,h3,li[id],details{scroll-margin-top:12px}
.stars{font-size:12px;letter-spacing:.05em;white-space:nowrap}small,.after,.say{color:var(--mute);font-size:13px}a:focus-visible,summary:focus-visible,button:focus-visible{outline:2px solid var(--wire);outline-offset:2px}
.walk{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px 26px;counter-reset:s}.walk li{position:relative;counter-increment:s}.walk li:not(:last-child)::after{content:"→";position:absolute;right:-20px;top:7px;color:var(--mute)}.walk a{display:block;padding:6px 12px;border:1px solid var(--wire);border-radius:8px;text-decoration:none;font-weight:650}.walk a::before{content:counter(s) ". "}
.cards{list-style:none;margin:8px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,250px),1fr));gap:12px}.cards>li{border:1px solid var(--line);border-radius:10px;padding:10px 14px}.cards p{margin:2px 0;font-size:13px}.cards h4 a{font-size:15px}
.wide{grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))}.wide ol{margin:6px 0 0;padding-left:1.5em;font-size:14px}
.words{display:flex;flex-wrap:wrap;gap:4px 6px;margin:8px 0;align-items:baseline;font-size:13px}.words a{background:var(--box);border-radius:999px;padding:1px 10px;text-decoration:none}.words a:hover,.cards a:hover,.list a:hover{text-decoration:underline}
.list{list-style:none;margin:6px 0 0;padding:0}.list li{display:grid;grid-template-columns:auto 1fr auto;gap:0 10px;padding:4px 0;align-items:baseline;border-bottom:1px solid var(--line)}.list a{text-decoration:none;font-weight:650}.list .extra a{font-weight:400}.list input{margin:0;width:16px;height:16px;padding:0;align-self:center;accent-color:var(--wire)}.list label{display:flex;align-self:center;padding:3px}
.extra-says{margin:12px 0 0;color:var(--mute);font-size:13px}#far{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin:14px 0 0}progress{accent-color:var(--wire);width:180px}
table{border-collapse:collapse;margin:10px 0;max-width:62em}th,td{text-align:left;vertical-align:top;padding:6px 14px 6px 0;border-bottom:1px solid var(--line)}th{font-size:13px;color:var(--mute);font-weight:650}.scroll{overflow-x:auto}
.shapes{list-style:none;margin:10px 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,350px),1fr));gap:12px}.shapes li{display:grid;grid-template-columns:170px 1fr;gap:12px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:8px 12px}.shapes img{width:170px;height:120px;object-fit:contain}.shapes p{margin:0;font-size:13px}
figure{margin:14px 0}.spread{display:flex;flex-wrap:wrap;gap:10px 28px;margin-bottom:6px}.spread svg{width:min(100%,230px)}.spread rect{fill:var(--wire)}.spread text{font-size:10px;fill:currentColor}figure img{display:block;max-width:100%;max-height:260px}html[lang=ja] figure img.en,html[lang=en] figure img.ja,html[data-symbols=ansi] figure img.iec,html:not([data-symbols=ansi]) figure img.ansi{display:none}figcaption{max-width:46em;font-size:14px;color:var(--mute)}
section>:is(ol,ul):is(.ja,.en) li+li{margin-top:3px}details{border-bottom:1px solid var(--line);padding:6px 0}summary{cursor:pointer;font-weight:650}details p{margin:6px 0 6px 1.1em;max-width:46em}.sum{white-space:pre-wrap;font-size:14px}
.plain{list-style:none;margin:4px 0 0;padding:0;font-size:13px}.plain a{text-decoration:none}.ways{width:100%}.ways td:first-child{width:38%;min-width:180px}.ways td:nth-child(2){width:80px}.ways td:first-child a{text-decoration:none;font-weight:650}div[id]{scroll-margin-top:12px}
.toc{columns:2 260px;margin:8px 0;padding-left:1.4em}@media print{#far,.list label,#open{display:none}}`;

const page = (here: Here, title: Words, body: string, script: string): string => `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title.en)}</title>
<style id="look">${LOOKS.auto}</style><style>${CSS}</style></head><body><main>
${top(here, title)}
${body}
</main><script>const LOOKS=${JSON.stringify(LOOKS)},SAYS=${JSON.stringify(saysOf(title))};
${SETS}
${script}</script></body></html>
`;

const said = (words: Words, more: (s: string) => string) => LANGS.map((k) => ({ k, s: more(esc(words[k])) }));
/** `[word](place)`: a page, or a word of the glossary. */
const linked = (s: string) => s.replace(/\[([^\]]+)\]\(([\w.-]+)\)/g, (_, text: string, to: string) => `<a href="${/\.html$/.test(to) ? to : `#${to}`}">${text}</a>`);
const text = (tag: string, words: Words) => said(words, linked).map(({ k, s }) => `<${tag} class="${k}" lang="${k}">${s}</${tag}>`).join("");
const titleOf = (name: string): Words => { const e = entries().get(name); if (!e) throw new Error(`there is no example ${name}`); return e.titles; };
const levelOf = (name: string) => { const { level } = entries().get(name)!; return `<span class="stars" title="${level}/5">${stars(level)}</span>`; };
const wordOf = (key: string): Words => ({ ja: KNOWLEDGE.ja![key]!.title, en: KNOWLEDGE.en![key]!.title });
const num = (s: Stage) => (s.ground ? `${STAGES.indexOf(s) + 1}. ` : "");
const numbered = (s: Stage): Words => ({ ja: num(s) + s.title.ja, en: num(s) + s.title.en });

/** The order to learn in. */
export function path(): string {
  const ground = STAGES.filter((s) => s.ground), branches = STAGES.filter((s) => !s.ground), last = ground.at(-1)!;
  const after = (s: Stage) => (s.ground ? "" : `<p class="after">${both("span", { ja: "先に：", en: "First: " })}${s.after.map((id) => { const b = STAGES.find((x) => x.id === id)!; return `<a href="#s-${id}">${both("span", b === last ? { ja: "土台", en: "the ground" } : b.title)}</a>`; }).join(LANGS.map((k) => `<span class="${k}">${k === "ja" ? "、" : ", "}</span>`).join(""))}</p>`);
  const item = (name: string, core: boolean) => `<li id="${name}"><label><input type="checkbox" data-done="${name}"></label><span${core ? "" : ' class="extra"'}><a href="${name}.html">${both("span", titleOf(name))}</a></span>${levelOf(name)}</li>`;
  const stage = (s: Stage) => {
    const own = newIn(s), words = GLOSSARY.flatMap((g) => namesIn(g.keys)).filter((k) => own.includes(k));
    return `<section id="s-${s.id}">${both("h2", numbered(s))}${both("p", s.aim)}${after(s)}
${words.length ? `<p class="words">${both("span", { ja: "ここで初めて出てくる言葉：", en: "Words that are new here: " })}${words.map((k) => `<a href="guide.html#${k}">${both("span", wordOf(k))}</a>`).join("")}</p>` : ""}
${s.parts.map((p) => `${both("h3", p.title)}<div class="why">${both("p", p.why)}</div>${p.core ? `<ol class="list">${namesIn(p.core).map((n) => item(n, true)).join("")}</ol>` : ""}${p.more ? `${both("p", { ja: "もっと知りたい時に", en: "For more of it" }).replaceAll('<p class="', '<p class="extra-says ')}<ul class="list">${namesIn(p.more).map((n) => item(n, false)).join("")}</ul>` : ""}`).join("\n")}</section>`;
  };
  const main = (s: Stage[]) => WAY.filter((x) => x.core && s.includes(x.stage)).length;
  const body = `${both("p", { ja: `${WAY.length} 個の回路を、学びやすい順に並べました。初めての人は、「土台」の 5 つの段を上から進めてください。その後は、好きな系統を選べます。`, en: `All ${WAY.length} circuits in an order that is good to learn in. If you are new to this, go through the five steps of the ground from the top. After that, choose the branches you like.` }).replaceAll('<p class="', '<p class="lead ')}
<p>${LANGS.map((k) => `<span class="${k}" lang="${k}">${k === "ja" ? '回路図を見るのが初めてなら、先に<a href="guide.html">はじめてのガイド</a>を読んでください。' : 'If you have never read a schematic, begin with <a href="guide.html">the guide for beginners</a>.'}</span>`).join("")}</p>
<div id="far"><progress id="bar" max="${WAY.length}" value="0"></progress><span id="done"></span><button type="button" id="next"></button></div>
<p class="say">${both("span", { ja: "読み終えた回路に印を付けると、続きから始められます。印は、このブラウザーの中だけに残ります。", en: "Tick the circuits you are done with, and you can go on from there. The ticks stay in this browser only." })}</p>
<section id="map">${both("h2", { ja: "全体の地図", en: "The whole map" })}
${both("h3", { ja: `土台：みんな同じ順に（${main(ground)} 個から）`, en: `The ground: the same order for everyone (${main(ground)} circuits to begin with)` })}<ol class="walk">${ground.map((s) => `<li><a href="#s-${s.id}">${both("span", s.title)}</a></li>`).join("")}</ol>
${both("h3", { ja: "系統：好きなものから", en: "The branches: whichever you like" })}<ul class="cards">${branches.map((s) => `<li><h4><a href="#s-${s.id}">${both("span", s.title)}</a></h4>${both("p", s.aim)}${s.after[0] === last.id ? "" : after(s)}</li>`).join("")}</ul></section>
<section id="goals">${both("h2", { ja: "作りたいものから選ぶ", en: "Begin with what you want to make" })}${both("p", { ja: "目的に近い道を、順に進みます。土台を通った後がいちばん楽ですが、先にここから始めてもかまいません。分からない言葉が出たら、それぞれのページの下にある「もっと簡単な回路で、先に見る」から戻れます。", en: "Take the way closest to what you have in mind. It is easiest after the ground, but you may begin here. When you miss something, each page has at its foot the easier circuits where it is seen first." })}
<ul class="cards wide">${GOALS.map((g) => `<li>${both("h4", g.title)}${both("p", g.why)}<ol>${namesIn(g.way).map((n) => `<li><a href="${n}.html">${both("span", titleOf(n))}</a></li>`).join("")}</ol></li>`).join("")}</ul></section>
${STAGES.map(stage).join("\n")}`;
  return page("path", PAGES.path, body, `const DONE="wireglyph-done",WAY=${JSON.stringify(WAY.map((x) => [x.name, x.core ? 1 : 0]))},boxes=[...document.querySelectorAll("[data-done]")];
function done(){try{const d=JSON.parse(localStorage.getItem(DONE)||"[]");return Array.isArray(d)?d:[]}catch{return[]}}
let mine=done();function tell(){const l=root.lang,n=boxes.filter((b)=>b.checked=mine.includes(b.dataset.done)).length,next=(WAY.find(([k,c])=>c&&!mine.includes(k))||WAY.find(([k])=>!mine.includes(k))||[])[0];
for(const b of boxes)b.setAttribute("aria-label",(l==="ja"?"読み終えた：":"Done: ")+b.closest("li").querySelector("a ."+l).textContent);
$("bar").value=n;$("done").textContent=n+" / "+WAY.length;$("next").hidden=!next;if(next){$("next").textContent=(l==="ja"?(n?"続き：":"最初の回路："):(n?"Next: ":"The first: "))+document.getElementById(next).querySelector("a ."+l).textContent;$("next").onclick=()=>{location.href=next+".html"}}}
for(const b of boxes)b.onchange=()=>{mine=done().filter((k)=>k!==b.dataset.done);if(b.checked)mine.push(b.dataset.done);try{localStorage.setItem(DONE,JSON.stringify(mine))}catch{}tell()};
function set(){look();mine=done();tell()}addEventListener("pageshow",set);set();if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()`);
}

/** The circuits that do the same thing in different ways, side by side. */
export function ways(): string {
  const row = ({ name, says }: { name: string; says: Words }) => `<tr><td><a href="${name}.html">${both("span", titleOf(name))}</a></td><td>${levelOf(name)}</td><td>${both("span", says)}</td></tr>`;
  const body = `${both("p", { ja: "同じことをするのに、いくつもの方法がある時の選び方です。似た回路を並べて、それぞれが向いている所と、弱い所を書きました。", en: "How to choose when there are several ways to do the same thing. Similar circuits stand side by side, each with what it is good for and what it is not." }).replaceAll('<p class="', '<p class="lead ')}
<ul class="cards">${WAYS.map((g) => `<li><h4><a href="#${g.id}">${both("span", g.title)}</a></h4><ul class="plain">${g.ways.map((x) => `<li><a href="#${x.id}">${both("span", x.title)}</a></li>`).join("")}</ul></li>`).join("")}</ul>
${WAYS.map((g) => `<section id="${g.id}">${both("h2", g.title)}\n${g.ways.map((x) => `<div id="${x.id}">${both("h3", x.title)}<div class="scroll"><table class="ways">${x.rows.map(row).join("")}</table></div></div>`).join("\n")}</section>`).join("\n")}`;
  return page("ways", PAGES.ways, body, `function set(){look()}addEventListener("pageshow",set);set();if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()`);
}

/** What to know beforehand, and all the words. */
export function guide(): string {
  const piece = (p: Piece): string => {
    if ("p" in p) return text("p", p.p);
    if ("h" in p) return both("h3", p.h);
    if ("list" in p) { const tag = p.steps ? "ol" : "ul"; return LANGS.map((k) => `<${tag} class="${k}" lang="${k}">${p.list.map((x) => `<li>${linked(esc(x[k]))}</li>`).join("")}</${tag}>`).join(""); }
    if ("table" in p) return LANGS.map((k) => `<div class="scroll ${k}" lang="${k}"><table>${p.table.map((row, i) => `<tr>${row.map((c) => (i ? `<td>${linked(esc(c[k]))}</td>` : `<th>${esc(c[k])}</th>`)).join("")}</tr>`).join("")}</table></div>`).join("");
    if ("spread" in p) {
      const wide = 150, tall = 60, one = (s: (typeof p.spread)[number], k: "ja" | "en") => `<svg viewBox="0 0 ${wide} ${tall + 34}" role="img" aria-label="${esc(s.name[k])}">${s.shape.map((v, i) => (v ? `<rect x="${(i * wide) / s.shape.length + 0.5}" y="${8 + tall * (1 - v / 100)}" width="${wide / s.shape.length - 1}" height="${(tall * v) / 100}"/>` : "")).join("")}<path d="M0 ${tall + 8}H${wide}M${wide / 2} ${tall + 8}v4" fill="none" stroke="currentColor"/><text x="${wide / 2}" y="${tall + 28}" text-anchor="middle">${esc(s.name[k])}</text></svg>`;
      return `<figure>${LANGS.map((k) => `<div class="spread ${k}" lang="${k}">${p.spread.map((s) => one(s, k)).join("")}</div>`).join("")}<figcaption>${both("span", p.says)}</figcaption></figure>`;
    }
    if ("circuit" in p) return `<figure>${pictures(p.circuit)}<figcaption>${both("span", p.says)}</figcaption></figure>`;
    return `<ul class="shapes">${p.symbols.map((s) => `<li><div>${pictures(s.source)}</div><div>${s.key ? `<h4><a href="#${s.key}">${both("span", s.name)}</a></h4>` : both("h4", s.name)}${both("p", s.does)}</div></li>`).join("")}</ul>`;
  };
  // where a word is of use: the easy circuits first, and of those as easy the main ones, in the order of the way
  const uses = (key: string) => WAY.filter((x) => needsOf(x.name).includes(key)).sort((a, b) => entries().get(a.name)!.level - entries().get(b.name)!.level || +b.core - +a.core).slice(0, 4);
  const word = (key: string) => `<details id="${key}"><summary>${both("span", wordOf(key))}</summary>${both("p", { ja: KNOWLEDGE.ja![key]!.text, en: KNOWLEDGE.en![key]!.text })}${KNOWLEDGE.ja![key]!.sum ? both("p", { ja: KNOWLEDGE.ja![key]!.sum!, en: KNOWLEDGE.en![key]!.sum ?? KNOWLEDGE.ja![key]!.sum! }).replaceAll('<p class="', '<p class="sum ') : ""}<p class="say">${both("span", { ja: "使う回路：", en: "Used in: " })}${uses(key).map((x) => `<a href="${x.name}.html">${both("span", titleOf(x.name))}</a>`).join(LANGS.map((k) => `<span class="${k}">${k === "ja" ? "、" : "; "}</span>`).join(""))}</p></details>`;
  const chapters = [...CHAPTERS.map((c) => ({ id: c.id, title: c.title })), { id: "c-words", title: { ja: "用語集", en: "Glossary" } }];
  const body = `${both("p", { ja: "回路図を初めて見る人が、このサイトの回路を理解するために、先に知っておくとよいことをまとめました。全部を覚える必要はありません。", en: "What helps to know before the circuits on this site, for one who has never read a schematic. There is no need to remember all of it." }).replaceAll('<p class="', '<p class="lead ')}
<ol class="toc">${chapters.map((c) => `<li><a href="#${c.id}">${both("span", c.title)}</a></li>`).join("")}</ol>
${CHAPTERS.map((c) => `<section id="${c.id}">${both("h2", c.title)}\n${c.pieces.map(piece).join("\n")}\n${c.id === "c-before" ? `${both("h3", { ja: "難しさの星", en: "What the stars mean" })}<table>${LEVELS.map((l, i) => `<tr><td class="stars">${stars(i + 1)}</td><td>${both("span", l)}</td></tr>`).join("")}</table>` : ""}</section>`).join("\n")}
<section id="c-words">${both("h2", { ja: "用語集", en: "Glossary" })}${both("p", { ja: "初めて出てくる順に近い並びです。言葉を押すと、説明と、その言葉が出てくる回路が開きます。", en: "Roughly in the order you meet them. Press a word for what it means and for circuits that use it." })}<p><button type="button" id="open">${both("span", { ja: "すべて開く", en: "Open all" })}</button></p>
${GLOSSARY.map((g) => `${both("h3", g.title)}<div id="${g.id}">${namesIn(g.keys).map(word).join("")}</div>`).join("\n")}</section>`;
  return page("guide", PAGES.guide, body, `function to(){const d=location.hash&&document.getElementById(decodeURIComponent(location.hash.slice(1)));if(d){if(d.tagName==="DETAILS")d.open=true;d.scrollIntoView()}}
$("open").onclick=()=>{for(const d of document.querySelectorAll("details"))d.open=true};function set(){look()}addEventListener("pageshow",set);addEventListener("hashchange",to);set();to()`);
}

/** Under a circuit: where it stands in the order to learn in, and those before and after it. In English for all languages but Japanese. */
export function around(name: string): string {
  const k = WAY.findIndex((x) => x.name === name); if (k < 0) return "";
  const easier = [...before(name)].slice(-6), { stage, part } = WAY[k]!, near = (at: number, words: Words) => { const x = WAY[at]; return x && (x.stage === stage || (x.stage.ground && stage.ground)) ? `<p>${both("span", words)} <a href="${x.name}.html">${both("span", titleOf(x.name))}</a></p>` : ""; };
  return `<style>.around{margin:28px 0 0;padding:12px 16px;border:1px solid var(--line);border-radius:10px;font-size:14px}.around p{margin:3px 0}.around ul{margin:2px 0 6px;padding-left:1.4em}.around a{color:var(--wire)}html[lang=ja] .around .en,html:not([lang=ja]) .around .ja{display:none}@media print{.around{display:none}}</style>
<nav class="around"><p><a href="path.html#${name}">${both("span", PAGES.path)}</a>${LANGS.map((l) => `<span class="${l}" lang="${l}">${l === "ja" ? "：" : ": "}${esc(numbered(stage)[l])}${l === "ja" ? "　›　" : " › "}${esc(part.title[l])}</span>`).join("")}</p>${near(k - 1, { ja: "前の回路：", en: "Before this:" })}${near(k + 1, { ja: "次の回路：", en: "Next:" })}${waysOf(name).map((x) => `<p>${both("span", { ja: "ほかの方法と比べる：", en: "Compare the ways:" })} <a href="ways.html#${x.id}">${both("span", x.title)}</a></p>`).join("")}${easier.length ? `<p>${both("span", { ja: "もっと簡単な回路で、先に見る：", en: "Seen first in an easier circuit:" })}</p><ul>${easier.map(([to, keys]) => `<li>${keys.map((key) => both("span", wordOf(key))).join(LANGS.map((l) => `<span class="${l}">${l === "ja" ? "、" : ", "}</span>`).join(""))} → <a href="${to}.html">${both("span", titleOf(to))}</a></li>`).join("")}</ul>` : ""}<p><a href="guide.html">${both("span", PAGES.guide)}</a></p></nav>`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) { writeFileSync("examples/path.html", path()); writeFileSync("examples/ways.html", ways()); writeFileSync("examples/guide.html", guide()); }
