// The words that are not the author's. They are in lang/*.json, one file for a language: a new file is a new language.
// {0} and {1} stand for what is put in. What a file lacks is said in English.
export type Lang = string;
export type Key = keyof typeof import("../lang/en.json", { with: { "resolution-mode": "import" } });
export type Words = Record<Key, string>;
export const WORDS: Record<Lang, Words> = {};
export const LANGS: Lang[] = [];
/** Makes languages known. English, which stands in for what is missing, comes with them or before them. */
export function addLanguages(files: Record<Lang, Partial<Words>>): void {
  const english = files.en ?? WORDS.en;
  for (const [lang, words] of Object.entries(files)) {
    WORDS[lang] = { ...english, ...words } as Words;
    if (!LANGS.includes(lang)) LANGS.push(lang);
  }
}

export type Say = (key: Key, ...values: (string | number)[]) => string;
/** The fixed words for a circuit: its own where it has some, else those of its language. */
export function wordsOf({ lang, words }: { lang: Lang; words: Partial<Words> }): Say {
  return (key, ...values) => (words[key] ?? WORDS[lang]![key]).replace(/(.?)\{(\d+)\}/gsu, (_, before: string, k: string) => {
    const value = String(values[Number(k)] ?? "");
    // Latin letters stand off from Japanese and Chinese ones
    return before + (/[\u3040-\u30ff\u4e00-\u9fff]/.test(before) && /^[!-~]/.test(value) ? " " : "") + value;
  });
}
/** The places in a text for what is put in, such as "0,1". */
export const placesIn = (text: string): string => [...new Set([...text.matchAll(/\{(\d+)\}/g)].map((m) => m[1]!))].sort().join(",");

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
