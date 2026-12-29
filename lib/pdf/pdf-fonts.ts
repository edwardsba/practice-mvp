import { readFileSync } from "node:fs"
import { join } from "node:path"

/**
 * The typeface of every PDF (DP-9): Arimo, under the Open Font License. It is
 * kept in the app because a PDF's built-in typefaces have only the basic
 * Western letters, and print any other as a wrong character.
 */
export const REGULAR = "Regular"
export const BOLD = "Bold"
export const ITALIC = "Italic"

// Each path is written out, so the build can see which files to take with it.
const files = () => ({
  [REGULAR]: readFileSync(join(process.cwd(), "lib/pdf/fonts/Arimo-Regular.ttf")),
  [BOLD]: readFileSync(join(process.cwd(), "lib/pdf/fonts/Arimo-Bold.ttf")),
  [ITALIC]: readFileSync(join(process.cwd(), "lib/pdf/fonts/Arimo-Italic.ttf")),
})
let loaded: ReturnType<typeof files> | null = null

/** Signs that keep their meaning, in ones the typeface has. */
const SIGNS: Record<string, string> = Object.fromEntries(
  (
    [
      // The \uf0.. signs here are the ticks, crosses and boxes that Word inserts.
      ["√", "✓✔✅🗸\uf0fc"],
      ["[√]", "☑🗹\uf0fe"],
      ["[\u00a0]", "☐\uf0a8"],
      ["×", "✕✖✗✘❌\uf0fb"],
      ["[×]", "☒\uf0fd"],
      ["→", "⇒➔➜➡⟶"],
      ["←", "⇐⬅⟵"],
      ["↑", "⇑⬆"],
      ["↓", "⇓⬇"],
      ["!", "⚠❗"],
      ["?", "❓"],
      // The last three are Word's own bullets.
      ["•", "➢➤\uf0b7\uf0a7\uf0d8"],
    ] as const
  ).flatMap(([printed, typed]) => Array.from(typed, (sign) => [sign, printed]))
)
/** Stands for a character that can't print, until a run of them becomes one mark. */
const MISSING = "\ufffc"

/** What PDFKit keeps about the typeface in use. Its types leave this out. */
type FontInUse = { _font: { font: { hasGlyphForCodePoint(codePoint: number): boolean } } }

/**
 * Puts the typeface in a PDF, and gives back a way to make words printable. What
 * the typeface doesn't have becomes "[not shown]". Left to PDFKit, it would be an empty
 * box, which reads as a box nobody ticked, and would push the words after it off
 * the page.
 */
export function registerFonts(doc: PDFKit.PDFDocument): (text: string) => string {
  loaded ??= files()
  for (const [name, file] of Object.entries(loaded)) doc.registerFont(name, file)
  doc.font(REGULAR)
  const { font } = (doc as unknown as FontInUse)._font
  const has = (letter: string) => letter === "\n" || font.hasGlyphForCodePoint(letter.codePointAt(0)!)
  return (text) =>
    Array.from(text, (letter) => (has(letter) ? letter : (SIGNS[letter] ?? MISSING)))
      .join("")
      .replaceAll(new RegExp(`${MISSING}+`, "g"), "[not shown]")
}
