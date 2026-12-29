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

export function registerFonts(doc: PDFKit.PDFDocument) {
  loaded ??= files()
  for (const [name, file] of Object.entries(loaded)) doc.registerFont(name, file)
}
