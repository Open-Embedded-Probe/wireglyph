/** What a reader chose on a page: it holds for all the pages of a site, until they choose otherwise. */
export type Choice = { lang?: string; theme?: string; symbols?: string };
// Both are put into the page of examples as they stand, so they use nothing from outside but each other. It is the storage
// of the browser and not a cookie: that works for a page opened as a file too, and is never sent anywhere.
export function chosen(): Choice {
  try { return { ...JSON.parse(localStorage.getItem("wireglyph") ?? "{}") }; } catch { return {}; } // a browser may keep nothing at all
}
export function choose(what: Choice): void {
  try { localStorage.setItem("wireglyph", JSON.stringify({ ...chosen(), ...what })); } catch { /* then it holds for this page alone */ }
}
