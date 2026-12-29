/**
 * Guard (DP-9): one frame draws every PDF. No other file reaches a PDF maker,
 * so a document can only give the frame its words, and no part of the frame
 * takes a look.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const FRAME = "lib/pdf/pdf-document.ts"
/** Draws a table for the frame. It is handed the page and makes no PDF. */
const TABLE = "lib/pdf/draw-score-table.ts"

/** Gives the frame its typeface. */
const FONTS = "lib/pdf/pdf-fonts.ts"

/** Every package that can make a PDF, by name. pdfjs-dist only reads them. */
const MAKES_PDFS = /pdf|puppeteer|playwright|chromium|wkhtml|weasyprint|docraptor|gotenberg|libreoffice/i
const READS_PDFS = /^pdfjs-dist(\/|$)/

/** The name in quotes after from, import( or require(. A storage bucket's .from( isn't one. */
function modulesNamed(source: string): string[] {
  return [...source.matchAll(/(?<!\.)\b(?:from|import|require)\s*\(?\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1]!)
}

/** Calls that only a PDF's page has. */
const DRAWS = /\.(fontSize|heightOfString|widthOfString|moveDown|addPage|switchToPage|bufferedPageRange|fillAndStroke)\(/

function pdfFaults(rel: string, source: string): string[] {
  if (rel === FRAME) return []
  const faults: string[] = []
  for (const name of modulesNamed(source)) {
    const ours = /^[@~.]?\.?\//.test(name)
    if (!ours && MAKES_PDFS.test(name) && !READS_PDFS.test(name)) {
      faults.push(`${rel}: makes a PDF itself with ${name}; use makePdf`)
    }
    if (ours && /(^|\/)pdf-fonts$/.test(name) && rel !== TABLE) {
      faults.push(`${rel}: chooses a PDF's typeface; the frame does`)
    }
    if (ours && /(^|\/)draw-score-table$/.test(name)) {
      faults.push(`${rel}: draws a table in a PDF itself; use pdf.table`)
    }
  }
  if (/["'`]pdfkit(\/[^"'`]*)?["'`]/.test(source)) faults.push(`${rel}: names the PDF maker; use makePdf`)
  if (rel !== TABLE && rel !== FONTS && (/\bPDFKit\.|\bnew\s+PDFDocument\b/.test(source) || DRAWS.test(source))) {
    faults.push(`${rel}: handles the page itself; use makePdf`)
  }
  if (/%PDF-\d/.test(source)) faults.push(`${rel}: writes a PDF by hand; use makePdf`)
  return faults
}

// Broken examples, planted: each must be caught.
const broken: Array<[string, string]> = [
  ["the PDF maker", `import PDFDocument from "pdfkit"`],
  ["loading it later", `const { default: P } = await import("pdfkit")`],
  ["require", `const P = require("pdfkit/js/pdfkit.standalone")`],
  ["passing it on", `export { default } from "pdfkit"`],
  ["its page, by type", `function draw(doc: PDFKit.PDFDocument) { doc.fontSize(8) }`],
  ["require made by hand", `createRequire(import.meta.url)("pdfkit")`],
  ["its page, with no type", `function draw(doc: any) { doc.fontSize(8) }`],
  ["an office converter", `import convert from "libreoffice-convert"`],
  ["another maker", `import { jsPDF } from "jspdf"`],
  ["another maker's part", `import { Document } from "@react-pdf/renderer"`],
  ["pdf-lib", `import { PDFDocument as P } from "pdf-lib"`],
  ["a browser that prints", `import puppeteer from "puppeteer-core"`],
  ["the table on its own", `import { drawScoreTable } from "@/lib/pdf/draw-score-table"`],
  ["the table, relative", `import { drawScoreTable } from "./draw-score-table"`],
  ["its own typeface", `import { BOLD } from "@/lib/pdf/pdf-fonts"`],
  ["by hand", "const pdf = Buffer.from(`%PDF-1.4 ...`)"],
]
for (const [name, source] of broken) {
  assert.ok(pdfFaults("lib/a.ts", source).length > 0, `${name} must be caught`)
}
assert.deepEqual(pdfFaults("lib/a.ts", `import { makePdf } from "@/lib/pdf/pdf-document"`), [])
assert.deepEqual(pdfFaults("lib/a.ts", `import * as p from "pdfjs-dist/legacy/build/pdf.mjs"`), [])

/** All that a part of the frame may be given: words, and what they are. */
const WORDS = new Set(["text", "words", "label", "value", "items", "empty", "number", "left", "right", "title", "table", "lines", "image", "options"])

/** The frame's own faults: a part that takes a look, or a page handed out. */
function frameFaults(source: string): string[] {
  const faults: string[] = []
  const parsed = parseSource(FRAME, source)
  visit(parsed.sf, (node) => {
    if (ts.isClassDeclaration(node)) {
      for (const member of node.members) {
        const name = member.name?.getText() ?? "constructor"
        const isPrivate = name.startsWith("#") || /^private\b/.test(member.getText())
        if (isPrivate || (ts.isMethodDeclaration(member) && name === "make")) continue
        if (!ts.isMethodDeclaration(member)) {
          faults.push(`${name}: hands out more than words`)
          continue
        }
        visit(member, (inner) => {
          if (member.body && inner.pos >= member.body.pos) return
          if (ts.isParameter(inner) && ts.isIdentifier(inner.name) && !WORDS.has(inner.name.text)) {
            faults.push(`${name}: takes "${inner.name.text}"`)
          }
          if (ts.isPropertySignature(inner) && !WORDS.has(inner.name.getText())) {
            faults.push(`${name}: takes "${inner.name.getText()}"`)
          }
          if (ts.isTypeReferenceNode(inner) && /Style|PDFKit/.test(inner.getText())) {
            faults.push(`${name}: takes a look`)
          }
        })
      }
    }
  })
  // The top of a document and a run of words are words too.
  const FIELDS: Record<string, Set<string>> = {
    PdfAbout: new Set(["title", "clientName", "dateOfBirth", "details", "banner", "top", "kind", "practiceName", "practice", "recipient", "date", "draft"]),
    PdfRun: new Set(["text", "bold"]),
    PdfDetail: new Set(["label", "value"]),
    PdfListItem: new Set(["text", "under"]),
  }
  visit(parsed.sf, (node) => {
    if (!ts.isTypeAliasDeclaration(node) || !FIELDS[node.name.text]) return
    visit(node, (inner) => {
      if (ts.isPropertySignature(inner) && !FIELDS[node.name.text]!.has(inner.name.getText())) {
        faults.push(`${node.name.text}: takes "${inner.name.getText()}"`)
      }
    })
  })
  const given = [...source.matchAll(/^export (?!type )(?:async )?\w+ (\w+)/gm)].map((match) => match[1])
  if (given.join() !== "makePdf") faults.push(`gives out ${given.join(", ")}`)
  return faults
}

const frame = readFileSync(join(REPO_ROOT, FRAME), "utf8")
const plant = (find: string, put: string) => {
  assert.ok(frame.includes(find), `the plant needs ${find}`)
  return frameFaults(frame.replace(find, put))
}
for (const [name, found] of [
  ["a size", plant("  heading(text: string) {", "  heading(text: string, size = 13) {")],
  ["a style", plant("  heading(text: string) {", "  heading(text: string, label?: Style) {")],
  ["a flag", plant("  heading(text: string) {", "  heading(text: string, options: { small?: boolean }) {")],
  ["a size on a document", plant("export type PdfAbout = {", "export type PdfAbout = {\n  textSize?: number")],
  ["the page itself", plant("  readonly #doc:", "  readonly doc:")],
  ["a second way in", plant("export type Pdf = PdfWriter", "export { PdfWriter }\nexport class Pdf {}")],
] as const) {
  assert.ok(found.length > 0, `${name} on the frame must be caught`)
}
assert.deepEqual(frameFaults(frame), [])

const faults = [...walkRepoFiles(["app", "lib", "components", "db", "scripts"])]
  .filter((rel) => !/\.selftest\.tsx?$/.test(rel))
  .flatMap((rel) => pdfFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
const packages = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as {
  dependencies: Record<string, string>
}
for (const name of Object.keys(packages.dependencies)) {
  if (name !== "pdfkit" && MAKES_PDFS.test(name) && !READS_PDFS.test(name)) {
    faults.push(`package.json: ${name} is a second PDF maker`)
  }
}
assert.deepEqual(faults, [])
console.log("pdf guard: ok")
