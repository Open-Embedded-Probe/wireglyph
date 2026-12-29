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
const ZH_HANS: Words = {
  self: "简体中文", language: "语言", assumed: (n) => (n ? `${n}（假定）` : "假定"),
  time: "时刻", all: "全部", look: "查看", symbol: "电阻符号", zigzag: "折线", box: "长方形", reset: "恢复数值", on: "导通", off: "截止", partly: "部分导通", over: "超过耐压", fit: (n) => `接上 ${n}`, pull: "导通 → 拉低", free: "截止 → 放开", closed: "闭合", open: "断开",
  volts: (n) => `${n} 的电压`, amps: (n) => `${n} 的电流`, read: (n) => `${n} 的读数`, contact: (n) => `${n} 的触点`, inside: (p, n) => `${p}：${n}`, signal: "内部信号", none: "约 0", never: "这段时间内没有发生",
  rise: (n) => `${n} 的上升时间（30→70 %）`, low: (n) => `${n} 的最低电压`, high: (n) => `${n} 的最高电压`, falls: (n) => `${n} 被读到变为 Low 的次数`, settle: (a, b) => `从松开 ${a} 到 ${b} 的读数稳定`, current: (n) => `${n} 的最大电流`, times: (n) => `${n} 次`,
  ok: { max: (v) => `○ 不超过 ${v}`, min: (v) => `○ 不低于 ${v}`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× 超过 ${v}`, min: (v) => `× 低于 ${v}`, is: (v) => `× 不是 ${v}` },
  ghost: "细虚线是最初数值时的波形。", band: "灰色带（电源的 30～70 %）既不算 High 也不算 Low，输入在其中保持原来的读数。", assume: "假定：", ohms: (n, v) => `${n} 的输出电阻为 ${v}`, sw: "闭合的开关为 1 Ω", input: "输入不吸取电流", led: "LED 在 10 mA 时为给定电压", q: (v) => `晶体管的电流为基极电流的 hFE 倍，超过 ${v} V 就会击穿`, bounce: "触点的抖动只是一个例子", join: "；", stop: "。", failed: "无法计算：", when: (t) => `电路图显示的是波形中竖线（${t}）时刻的状态。`,
};
const ZH_HANT: Words = {
  self: "繁體中文", language: "語言", assumed: (n) => (n ? `${n}（假定）` : "假定"),
  time: "時刻", all: "全部", look: "檢視", symbol: "電阻符號", zigzag: "折線", box: "長方形", reset: "恢復數值", on: "導通", off: "截止", partly: "部分導通", over: "超過耐壓", fit: (n) => `接上 ${n}`, pull: "導通 → 拉低", free: "截止 → 放開", closed: "閉合", open: "斷開",
  volts: (n) => `${n} 的電壓`, amps: (n) => `${n} 的電流`, read: (n) => `${n} 的讀數`, contact: (n) => `${n} 的接點`, inside: (p, n) => `${p}：${n}`, signal: "內部訊號", none: "約 0", never: "這段時間內沒有發生",
  rise: (n) => `${n} 的上升時間（30→70 %）`, low: (n) => `${n} 的最低電壓`, high: (n) => `${n} 的最高電壓`, falls: (n) => `${n} 被讀到變為 Low 的次數`, settle: (a, b) => `從放開 ${a} 到 ${b} 的讀數穩定`, current: (n) => `${n} 的最大電流`, times: (n) => `${n} 次`,
  ok: { max: (v) => `○ 不超過 ${v}`, min: (v) => `○ 不低於 ${v}`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× 超過 ${v}`, min: (v) => `× 低於 ${v}`, is: (v) => `× 不是 ${v}` },
  ghost: "細虛線是最初數值時的波形。", band: "灰色帶（電源的 30～70 %）既不算 High 也不算 Low，輸入在其中保持原來的讀數。", assume: "假定：", ohms: (n, v) => `${n} 的輸出電阻為 ${v}`, sw: "閉合的開關為 1 Ω", input: "輸入不吸取電流", led: "LED 在 10 mA 時為給定電壓", q: (v) => `電晶體的電流為基極電流的 hFE 倍，超過 ${v} V 就會崩潰`, bounce: "接點的彈跳只是一個例子", join: "；", stop: "。", failed: "無法計算：", when: (t) => `電路圖顯示的是波形中直線（${t}）時刻的狀態。`,
};
const KO: Words = {
  self: "한국어", language: "언어", assumed: (n) => (n ? `${n} (가정)` : "가정"),
  time: "시각", all: "전체", look: "보기", symbol: "저항 기호", zigzag: "지그재그", box: "직사각형", reset: "값 되돌리기", on: "켜짐", off: "꺼짐", partly: "일부 켜짐", over: "내압 초과", fit: (n) => `${n} 연결`, pull: "켜짐 → 당김", free: "꺼짐 → 놓음", closed: "닫힘", open: "열림",
  volts: (n) => `${n} 전압`, amps: (n) => `${n} 전류`, read: (n) => `${n} 읽은 값`, contact: (n) => `${n} 접점`, inside: (p, n) => `${p}: ${n}`, signal: "내부 신호", none: "약 0", never: "이 시간 안에는 없음",
  rise: (n) => `${n} 상승 시간 (30→70 %)`, low: (n) => `${n} 최저 전압`, high: (n) => `${n} 최고 전압`, falls: (n) => `${n}: Low로 바뀐 것으로 읽힌 횟수`, settle: (a, b) => `${a}: 놓은 뒤 ${b} 값이 안정될 때까지`, current: (n) => `${n} 최대 전류`, times: (n) => `${n}회`,
  ok: { max: (v) => `○ ${v} 이하`, min: (v) => `○ ${v} 이상`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× ${v} 초과`, min: (v) => `× ${v} 미만`, is: (v) => `× ${v} 아님` },
  ghost: "가는 점선은 처음 값일 때의 파형입니다.", band: "회색 띠(전원의 30~70 %)는 High도 Low도 아닌 범위이며, 입력은 그 안에서 이전에 읽은 값을 유지합니다.", assume: "가정: ", ohms: (n, v) => `${n} 출력 저항 ${v}`, sw: "닫힌 스위치는 1 Ω", input: "입력에는 전류가 흐르지 않음", led: "LED는 10 mA에서 정해진 전압이 됨", q: (v) => `트랜지스터는 베이스 전류의 hFE배를 흘리며 ${v} V를 넘으면 견디지 못함`, bounce: "접점의 튐은 하나의 예", join: "; ", stop: ".", failed: "계산할 수 없습니다: ", when: (t) => `회로도는 파형의 세로선(${t}) 시점의 상태입니다.`,
};
const ES: Words = {
  self: "Español", language: "Idioma", assumed: (n) => (n ? `${n} (supuesto)` : "supuesto"),
  time: "Tiempo", all: "Todo", look: "Vista", symbol: "Resistencias", zigzag: "Zigzag", box: "Rectángulo", reset: "Restablecer", on: "ON", off: "OFF", partly: "ON a medias", over: "ruptura", fit: (n) => `${n} conectado`, pull: "ON: tira", free: "OFF: suelta", closed: "cerrado", open: "abierto",
  volts: (n) => `${n}, tensión`, amps: (n) => `${n}, corriente`, read: (n) => `${n}, lectura`, contact: (n) => `${n}, contacto`, inside: (p, n) => `${p}, ${n}`, signal: "señal interna", none: "casi 0", never: "no en este tiempo",
  rise: (n) => `${n}, tiempo de subida (30→70 %)`, low: (n) => `${n}, tensión mínima`, high: (n) => `${n}, tensión máxima`, falls: (n) => `Veces que ${n} se leyó pasar a Low`, settle: (a, b) => `Desde soltar ${a} hasta que ${b} se lee estable`, current: (n) => `${n}, corriente máxima`, times: (n) => String(n),
  ok: { max: (v) => `○ hasta ${v}`, min: (v) => `○ al menos ${v}`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× más de ${v}`, min: (v) => `× menos de ${v}`, is: (v) => `× no ${v}` },
  ghost: "La línea fina discontinua es la onda con los valores iniciales.", band: "En la banda gris (del 30 al 70 % de la alimentación) un nivel no es ni High ni Low; una entrada conserva allí su lectura.", assume: "Se supone: ", ohms: (n, v) => `${n} tiene una salida de ${v}`, sw: "un interruptor cerrado es de 1 Ω", input: "las entradas no consumen corriente", led: "un LED tiene su tensión indicada a 10 mA", q: (v) => `el transistor conduce hFE veces su corriente de base y se rompe por encima de ${v} V`, bounce: "los rebotes son un ejemplo", join: "; ", stop: ".", failed: "No se puede calcular: ", when: (t) => `El circuito se muestra en el instante de la línea vertical de las ondas (${t}).`,
};
const FR: Words = {
  self: "Français", language: "Langue", assumed: (n) => (n ? `${n} (supposé)` : "supposé"),
  time: "Temps", all: "Tout", look: "Vue", symbol: "Résistances", zigzag: "Zigzag", box: "Rectangle", reset: "Réinitialiser", on: "ON", off: "OFF", partly: "ON partiel", over: "claquage", fit: (n) => `${n} en place`, pull: "ON : tire", free: "OFF : relâche", closed: "fermé", open: "ouvert",
  volts: (n) => `${n}, tension`, amps: (n) => `${n}, courant`, read: (n) => `${n}, lecture`, contact: (n) => `${n}, contact`, inside: (p, n) => `${p}, ${n}`, signal: "signal interne", none: "env. 0", never: "pas dans ce temps",
  rise: (n) => `${n}, temps de montée (30→70 %)`, low: (n) => `${n}, tension minimale`, high: (n) => `${n}, tension maximale`, falls: (n) => `Nombre de passages à Low lus sur ${n}`, settle: (a, b) => `Du relâchement de ${a} à une lecture stable de ${b}`, current: (n) => `${n}, courant maximal`, times: (n) => String(n),
  ok: { max: (v) => `○ au plus ${v}`, min: (v) => `○ au moins ${v}`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× plus de ${v}`, min: (v) => `× moins de ${v}`, is: (v) => `× pas ${v}` },
  ghost: "Le trait fin en pointillé est l'onde avec les valeurs de départ.", band: "Dans la bande grise (30 à 70 % de l'alimentation), un niveau n'est ni High ni Low ; une entrée y garde sa lecture.", assume: "Hypothèses : ", ohms: (n, v) => `${n} a une sortie de ${v}`, sw: "un interrupteur fermé fait 1 Ω", input: "les entrées ne consomment pas de courant", led: "une LED a sa tension indiquée à 10 mA", q: (v) => `le transistor conduit hFE fois son courant de base et claque au-delà de ${v} V`, bounce: "les rebonds sont un exemple", join: " ; ", stop: ".", failed: "Calcul impossible : ", when: (t) => `Le circuit est montré à l'instant du trait vertical des ondes (${t}).`,
};
const DE: Words = {
  self: "Deutsch", language: "Sprache", assumed: (n) => (n ? `${n} (angenommen)` : "angenommen"),
  time: "Zeit", all: "Alles", look: "Ansicht", symbol: "Widerstände", zigzag: "Zickzack", box: "Rechteck", reset: "Werte zurücksetzen", on: "an", off: "aus", partly: "teilweise an", over: "Durchbruch", fit: (n) => `${n} eingebaut`, pull: "an: zieht", free: "aus: lässt los", closed: "zu", open: "offen",
  volts: (n) => `${n}, Spannung`, amps: (n) => `${n}, Strom`, read: (n) => `${n} liest`, contact: (n) => `${n}, Kontakt`, inside: (p, n) => `${p}, ${n}`, signal: "inneres Signal", none: "etwa 0", never: "nicht in dieser Zeit",
  rise: (n) => `${n}, Anstiegszeit (30→70 %)`, low: (n) => `${n}, niedrigste Spannung`, high: (n) => `${n}, höchste Spannung`, falls: (n) => `Wie oft ${n} einen Wechsel auf Low las`, settle: (a, b) => `Vom Loslassen von ${a}, bis ${b} stabil liest`, current: (n) => `${n}, höchster Strom`, times: (n) => String(n),
  ok: { max: (v) => `○ höchstens ${v}`, min: (v) => `○ mindestens ${v}`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× über ${v}`, min: (v) => `× unter ${v}`, is: (v) => `× nicht ${v}` },
  ghost: "Die dünne gestrichelte Linie ist der Verlauf mit den Anfangswerten.", band: "Im grauen Band (30 bis 70 % der Versorgung) ist ein Pegel weder High noch Low; ein Eingang behält dort seinen gelesenen Wert.", assume: "Angenommen: ", ohms: (n, v) => `${n} hat einen Ausgang mit ${v}`, sw: "ein geschlossener Schalter hat 1 Ω", input: "Eingänge ziehen keinen Strom", led: "eine LED hat ihre angegebene Spannung bei 10 mA", q: (v) => `der Transistor führt das hFE-Fache seines Basisstroms und bricht über ${v} V durch`, bounce: "das Prellen ist ein Beispiel", join: "; ", stop: ".", failed: "Nicht berechenbar: ", when: (t) => `Die Schaltung ist zum Zeitpunkt der senkrechten Linie im Verlauf (${t}) gezeigt.`,
};
const PT: Words = {
  self: "Português", language: "Idioma", assumed: (n) => (n ? `${n} (suposto)` : "suposto"),
  time: "Tempo", all: "Tudo", look: "Vista", symbol: "Resistores", zigzag: "Zigue-zague", box: "Retângulo", reset: "Restaurar valores", on: "ON", off: "OFF", partly: "ON parcial", over: "ruptura", fit: (n) => `${n} conectado`, pull: "ON: puxa", free: "OFF: solta", closed: "fechado", open: "aberto",
  volts: (n) => `${n}, tensão`, amps: (n) => `${n}, corrente`, read: (n) => `${n}, leitura`, contact: (n) => `${n}, contato`, inside: (p, n) => `${p}, ${n}`, signal: "sinal interno", none: "quase 0", never: "não neste tempo",
  rise: (n) => `${n}, tempo de subida (30→70 %)`, low: (n) => `${n}, tensão mínima`, high: (n) => `${n}, tensão máxima`, falls: (n) => `Vezes em que ${n} foi lido indo a Low`, settle: (a, b) => `De soltar ${a} até ${b} ter leitura estável`, current: (n) => `${n}, corrente máxima`, times: (n) => String(n),
  ok: { max: (v) => `○ até ${v}`, min: (v) => `○ pelo menos ${v}`, is: (v) => `○ ${v}` }, bad: { max: (v) => `× acima de ${v}`, min: (v) => `× abaixo de ${v}`, is: (v) => `× não ${v}` },
  ghost: "A linha fina tracejada é a onda com os valores iniciais.", band: "Na faixa cinza (30 a 70 % da alimentação) um nível não é High nem Low; uma entrada mantém ali a sua leitura.", assume: "Supõe-se: ", ohms: (n, v) => `${n} tem uma saída de ${v}`, sw: "um interruptor fechado tem 1 Ω", input: "as entradas não consomem corrente", led: "um LED tem a tensão indicada a 10 mA", q: (v) => `o transistor conduz hFE vezes a sua corrente de base e rompe acima de ${v} V`, bounce: "os repiques são um exemplo", join: "; ", stop: ".", failed: "Não é possível calcular: ", when: (t) => `O circuito é mostrado no instante da linha vertical das ondas (${t}).`,
};
export const WORDS = { ja: JA, en: EN, "zh-Hans": ZH_HANS, "zh-Hant": ZH_HANT, ko: KO, es: ES, fr: FR, de: DE, pt: PT } as const satisfies Record<string, Words>;
export type Lang = keyof typeof WORDS;
export const LANGS = Object.keys(WORDS) as Lang[];

// a language and its script: zh-TW is zh in Hant, pt-BR is pt in Latn
const known = (tag: string): Intl.Locale | null => { try { return new Intl.Locale(tag).maximize(); } catch { return null; } };
/** The one of `of` that a language tag such as zh-TW or pt-BR means. */
export function langOf(tag: string, of: readonly Lang[] = LANGS): Lang | undefined {
  const t = known(tag);
  return t ? of.find((k) => { const m = known(k)!; return m.language === t.language && m.script === t.script; }) : undefined;
}
/** What a reader gets: the first of their languages there is, in another script if need be; else English; else what the text is written in. */
export function langFor(reader: readonly string[], of: readonly Lang[], own: Lang): Lang {
  for (const tag of reader) {
    const found = langOf(tag, of) ?? of.find((k) => known(k)!.language === known(tag)?.language);
    if (found) return found;
  }
  return of.includes("en") ? "en" : own;
}
