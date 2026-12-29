// The words that are not the author's, in each language. One more language is one more of these, and its name in WORDS.
const JA = {
  self: "日本語", language: "言語", assumed: (n: string) => (n ? `${n}（仮定）` : "仮定"),
  time: "時刻", all: "全体", look: "見る所", symbol: "抵抗の記号", zigzag: "ギザギザ", box: "長方形", reset: "値を戻す", on: "オン", off: "オフ", partly: "半分オン", over: "耐圧超え", fit: (n: string) => `${n} を付ける`, pull: "オン → 引く", free: "オフ → 離す", closed: "閉", open: "開",
  volts: (n: string) => `${n} の電圧`, amps: (n: string) => `${n} の電流`, read: (n: string) => `${n} の読み`, contact: (n: string) => `${n} の接点`, inside: (p: string, n: string) => `${p} の${/^[ -~]/.test(n) ? " " : ""}${n}`, signal: "中の信号", none: "ほぼ 0", never: "この間には起こらない",
  rise: (n: string) => `${n} の立ち上がり（30→70 %）`, low: (n: string) => `${n} のいちばん低い電圧`, high: (n: string) => `${n} のいちばん高い電圧`, falls: (n: string) => `${n} が Low と読まれた回数`, settle: (a: string, b: string) => `${a} を離してから、${b} の読みが落ち着くまで`, current: (n: string) => `${n} の電流の最大`, times: (n: number) => `${n} 回`,
  ok: { max: (v: string) => `○ ${v} 以内`, min: (v: string) => `○ ${v} 以上`, is: (v: string) => `○ ${v}` }, bad: { max: (v: string) => `× ${v} を超える`, min: (v: string) => `× ${v} に届かない`, is: (v: string) => `× ${v}ではない` },
  ghost: "細い破線は、はじめの値での波形です。", band: "灰色の帯（電源の 30〜70 %）は、High とも Low とも決まらない範囲です。入力の読みは、この中では前のまま変わりません。", assume: "仮定: ", ohms: (n: string, v: string) => `${n} の出力は ${v}`, sw: "閉じたスイッチは 1 Ω", input: "入力に流れる電流は 0", led: "LED は 10 mA で決まった電圧になる", q: (v: number) => `トランジスターは hFE の倍率で電流を流し、${v} V を超えると耐えられない`, bounce: "接点のはね返り方は 1 つの例", join: "。", stop: "。", failed: "計算できません: ", when: (t: string) => `回路図は、波形の縦の線（${t}）の時の様子です。`,
};
/** What every language says. */
export type Words = typeof JA;
const EN: Words = {
  self: "English", language: "Language", assumed: (n: string) => (n ? `${n} (assumed)` : "assumed"),
  time: "Time", all: "All", look: "View", symbol: "Resistors", zigzag: "Zigzag", box: "Box", reset: "Reset values", on: "on", off: "off", partly: "partly on", over: "gives way", fit: (n: string) => `${n} fitted`, pull: "on: pulls", free: "off: lets go", closed: "closed", open: "open",
  volts: (n: string) => `${n}, voltage`, amps: (n: string) => `${n}, current`, read: (n: string) => `${n} reads`, contact: (n: string) => `${n}, contact`, inside: (p: string, n: string) => `${p}, ${n}`, signal: "signal inside", none: "about 0", never: "not in this time",
  rise: (n: string) => `${n}, rise time (30→70 %)`, low: (n: string) => `${n}, lowest voltage`, high: (n: string) => `${n}, highest voltage`, falls: (n: string) => `Times ${n} was read going Low`, settle: (a: string, b: string) => `From letting go of ${a} until ${b} reads steady`, current: (n: string) => `${n}, highest current`, times: (n: number) => String(n),
  ok: { max: (v: string) => `○ within ${v}`, min: (v: string) => `○ at least ${v}`, is: (v: string) => `○ ${v}` }, bad: { max: (v: string) => `× over ${v}`, min: (v: string) => `× under ${v}`, is: (v: string) => `× not ${v}` },
  ghost: "The thin dashed line is the wave at the first values.", band: "In the grey band (30 to 70 % of the supply) a level is neither High nor Low; an input keeps its reading there.", assume: "Assumed: ", ohms: (n: string, v: string) => `${n} drives with ${v}`, sw: "a closed switch is 1 Ω", input: "inputs draw no current", led: "an LED has its set voltage at 10 mA", q: (v: number) => `the transistor carries hFE times its base current and gives way over ${v} V`, bounce: "the bouncing is one example", join: "; ", stop: ".", failed: "Cannot be worked out: ", when: (t: string) => `The circuit is shown as it is at the upright line in the waves (${t}).`,
};
export const WORDS = { ja: JA, en: EN } as const satisfies Record<string, Words>;
export type Lang = keyof typeof WORDS;
export const LANGS = Object.keys(WORDS) as Lang[];
