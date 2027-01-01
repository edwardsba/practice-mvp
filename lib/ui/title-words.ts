/**
 * TX-5: how every title is written, on screen and in PDFs. The app's own words are kept in
 * sentence case, as they read in a sentence or on a button. The part that draws a title
 * calls `titleWords`, so a page never writes its own capitals.
 */

/** A name someone typed, or wording that is fixed, such as an agreed agreement. */
export type AsTyped = { asTyped: string }
export type Title = string | AsTyped

/** Shown in a title exactly as it was typed: "Alexandra van der Berg". */
export const asTyped = (words: string): AsTyped => ({ asTyped: words })

/** Small words stay lower case, unless they come first or last. */
const SMALL = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into", "nor", "of", "on", "or", "per", "the", "to", "via", "vs", "with"])
const raise = (word: string) =>
  word.replace(/^([^\p{L}\d]*)(\p{Ll})/u, (_all, before: string, letter: string) => before + letter.toUpperCase())

const bare = (word: string) => word.replace(/[^\p{L}\d]/gu, "").toLowerCase()

/** One run of words, between marks such as · or /. */
function titlePiece(piece: string): string {
  const words = piece.split(" ")
  const real = words.map((word, index) => (bare(word) ? index : -1)).filter((index) => index >= 0)
  const first = real[0]
  const last = real.at(-1)
  return words
    .map((word, index) => {
      if (/^[ap]m$/.test(bare(word)) && /\d$/.test(words[index - 1] ?? "")) return word
      // "iPhone" and "pH" are written as they are.
      if (/\p{Ll}\p{Lu}/u.test(word)) return word
      if (SMALL.has(bare(word)) && index !== first && index !== last) return word
      return word
        .split("-")
        .map((part, place) => (place > 0 && SMALL.has(bare(part)) ? part : raise(part)))
        .join("-")
    })
    .join(" ")
}

/** A title as it is shown. A question or a sentence isn't a title, and stays as it is. */
export function titleWords(title: Title): string {
  if (typeof title !== "string") return title.asTyped
  if (/[?.!…]$/.test(title.trim())) return title
  return title
    .split(/(\s+[/·—–]\s+|: )/)
    .map((piece, index) => (index % 2 === 0 ? titlePiece(piece) : piece))
    .join("")
}

/** For a part whose title may also be drawn, such as a name that is a link. */
export function titleShown<T>(title: T): T | string {
  if (typeof title === "string") return titleWords(title)
  if (title && typeof title === "object" && "asTyped" in title) return titleWords(title as unknown as AsTyped)
  return title
}
