// Reads learn/*.json: what many circuits ask a reader to know, told once. Not for the browser: a page holds what it needs.
import { readdirSync, readFileSync } from "node:fs";
import type { Lang } from "./words.ts";

/** A thing to know: its name, what it is, and what is worked out with it. */
export type Known = { title: string; text: string; sum?: string };
const from = new URL("../../learn/", import.meta.url);
export const KNOWLEDGE: Record<Lang, Record<string, Known>> = Object.fromEntries(readdirSync(from).filter((f) => f.endsWith(".json")).sort().map((f) => {
  try { return [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, from), "utf8"))]; } catch (e) { throw new Error(`learn/${f}: ${(e as Error).message}`); }
}));
/** What there is of `keys` in a language, or else in English. */
export const knownIn = (lang: Lang, keys: string[]): Record<string, Known> => Object.fromEntries(keys.flatMap((k) => { const it = KNOWLEDGE[lang]?.[k] ?? KNOWLEDGE.en?.[k]; return it ? [[k, it]] : []; }));
