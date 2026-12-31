// tell.mjs LOG...: what went wrong, out of these logs, as annotations of the run, which can be read without signing in
import { existsSync, readFileSync } from "node:fs";

const MOST = 3500, NOTES = 9; // characters in one of them, and how many GitHub shows of a step
const plain = (text) => text.replace(/\x1b\[[0-9;]*m/g, "").replace(/\r/g, "");
/** The part of a log that tells it: the tests that failed, as either reporter of Node writes them, or else its end. */
function failures(text) {
  const lines = text.split("\n"), spec = lines.findIndex((l) => /failing tests:/.test(l));
  if (spec >= 0) return lines.slice(spec + 1).join("\n").split(/\n(?=test at )/).map((t) => t.trim()).filter(Boolean);
  const tap = lines.flatMap((l, k) => { if (!/^\s*not ok /.test(l)) return []; const end = lines.findIndex((x, n) => n > k && /^\s*\.\.\.$/.test(x)); return [lines.slice(k, end < 0 ? k + 30 : end).filter((x) => !/^\s*(---|duration_ms|type:)/.test(x)).join("\n")]; });
  return tap.length ? tap : [lines.slice(-60).join("\n").trim()];
}
const escaped = (text) => text.replace(/%/g, "%25").replace(/\n/g, "%0A");
const all = process.argv.slice(2).filter((f) => existsSync(f)).flatMap((f) => failures(plain(readFileSync(f, "utf8")))).filter(Boolean);
for (const one of all.slice(0, NOTES)) console.log(`::error title=Node ${process.versions.node.split(".")[0]}::${escaped(one.length > MOST ? `${one.slice(0, MOST)}\n…` : one)}`);
if (all.length > NOTES) console.log(`::error::and ${all.length - NOTES} more`);
