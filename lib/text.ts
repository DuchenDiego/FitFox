/** Lowercase, strip accents, collapse non-alphanumerics to single spaces. Client-safe. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** True if every word of the query appears (as a prefix of a word) in the text. */
export function matchesQuery(text: string, query: string): boolean {
  const q = norm(query);
  if (!q) return true;
  const words = ` ${norm(text)}`;
  return q.split(" ").every((w) => words.includes(` ${w}`));
}

/** Whole-word / whole-phrase keyword match on already-normalised text. */
export function hasKeyword(normText: string, keyword: string): boolean {
  const k = norm(keyword);
  return !!k && ` ${normText} `.includes(` ${k} `);
}
