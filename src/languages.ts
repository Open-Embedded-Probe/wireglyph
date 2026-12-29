// Reads lang/*.json. Not for the browser: a page holds the languages it needs.
import { readdirSync, readFileSync } from "node:fs";
import { addLanguages } from "./words.ts";

const from = new URL("../../lang/", import.meta.url);
addLanguages(Object.fromEntries(readdirSync(from).filter((f) => f.endsWith(".json")).sort().map((f) => {
  try { return [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, from), "utf8"))]; } catch (e) { throw new Error(`lang/${f}: ${(e as Error).message}`); }
})));
