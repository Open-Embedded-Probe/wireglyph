// What the page of examples looks through as its reader types. These go into the page as they stand, so they use nothing
// from outside but each other.

/** What a circuit is found by. `words`: its title, tags and parts; `notes`: all that is said about it. Both are folded. */
export type Card = { name: string; group: string; level: number; tags: string[]; words: string; notes: string };
export type Wish = { find: string; group: string; levels: number[]; tags: string[] };

/** One spelling for what is written in several: ｌｅｄ and LED, もーたー, モーター and モータ, 74HC-595 and 74hc595. */
export function fold(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/(?<=[ァ-ヺ])ー(?![ァ-ヺ])|(?<=[ぁ-ゖ])ー(?![ぁ-ゖ])|[・‐-]/g, "").replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96));
}
/** The cards that a wish leaves: all the words typed, one of the levels, all of the tags. What is said about the circuits is gone by only where no title, tag or part has the words. */
export function wanted(cards: Card[], wish: Wish): { cards: Card[]; inNotes: boolean } {
  const words = wish.find.split(/[\s\u3000]+/).map(fold).filter(Boolean);
  const rest = cards.filter((c) => (!wish.group || c.group === wish.group) && (!wish.levels.length || wish.levels.includes(c.level)) && wish.tags.every((t) => c.tags.includes(t)));
  const named = rest.filter((c) => words.every((w) => c.words.includes(w)));
  return named.length ? { cards: named, inNotes: false } : { cards: rest.filter((c) => words.every((w) => (c.words + c.notes).includes(w))), inNotes: true };
}
