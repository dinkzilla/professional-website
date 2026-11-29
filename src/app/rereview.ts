/**
 * The title a re-review starts with, when another recording of the movie is already published:
 * "<movie> (Re-Review)", or "(Re-Review #2)", "#3" and so on, the first that no published version has taken.
 */
export function rereviewTitle(movieTitle: string, taken: string[]): string {
  const used = new Set(taken.map((t) => t.trim()));
  for (let n = 1; ; n++) {
    const title = `${movieTitle} (Re-Review${n > 1 ? ` #${n}` : ''})`;
    if (!used.has(title)) return title;
  }
}
