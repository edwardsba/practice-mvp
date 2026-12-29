/**
 * Guard (DP-9): one frame draws every PDF. No other file reaches a PDF maker,
 * so a document can only give the frame its words. Fails by default.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, walkRepoFiles } from "@/lib/ui/guard-tools"

const FRAME = "lib/pdf/pdf-document.ts"
/** Draws a table for the frame. It is handed the page and makes no PDF. */
const TABLE = "lib/pdf/draw-score-table.ts"

/** Every package that can make a PDF, by name. pdfjs-dist only reads them. */
const MAKES_PDFS = /pdf|puppeteer|playwright|chromium|wkhtml|weasyprint|docraptor|gotenberg/i
const READS_PDFS = /^pdfjs-dist(\/|$)/

/** The name in quotes after from, import( or require(. A storage bucket's .from( isn't one. */
function modulesNamed(source: string): string[] {
  return [...source.matchAll(/(?<!\.)\b(?:from|import|require)\s*\(?\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1]!)
}

function pdfFaults(rel: string, source: string): string[] {
  if (rel === FRAME) return []
  const faults: string[] = []
  for (const name of modulesNamed(source)) {
    const ours = /^[@~.]?\.?\//.test(name)
    if (!ours && MAKES_PDFS.test(name) && !READS_PDFS.test(name)) {
      faults.push(`${rel}: makes a PDF itself with ${name}; use makePdf`)
    }
    if (ours && /(^|\/)draw-score-table$/.test(name)) {
      faults.push(`${rel}: draws a table in a PDF itself; use pdf.table`)
    }
  }
  if (rel !== TABLE && /\bPDFKit\.|\bnew\s+PDFDocument\b/.test(source)) {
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
  ["another maker", `import { jsPDF } from "jspdf"`],
  ["another maker's part", `import { Document } from "@react-pdf/renderer"`],
  ["pdf-lib", `import { PDFDocument as P } from "pdf-lib"`],
  ["a browser that prints", `import puppeteer from "puppeteer-core"`],
  ["the table on its own", `import { drawScoreTable } from "@/lib/pdf/draw-score-table"`],
  ["the table, relative", `import { drawScoreTable } from "./draw-score-table"`],
  ["by hand", "const pdf = Buffer.from(`%PDF-1.4 ...`)"],
]
for (const [name, source] of broken) {
  assert.ok(pdfFaults("lib/a.ts", source).length > 0, `${name} must be caught`)
}
assert.deepEqual(pdfFaults("lib/a.ts", `import { makePdf } from "@/lib/pdf/pdf-document"`), [])
assert.deepEqual(pdfFaults("lib/a.ts", `import * as p from "pdfjs-dist/legacy/build/pdf.mjs"`), [])

// The frame hands out a writer with words only, never the page.
const frame = readFileSync(join(REPO_ROOT, FRAME), "utf8")
assert.match(frame, /readonly #doc: PDFKit\.PDFDocument/)
assert.match(frame, /write: \(pdf: Pdf\) => void/)
assert.deepEqual(
  [...frame.matchAll(/^export (?:async )?(?:function|class|const) (\w+)/gm)].map((match) => match[1]),
  ["makePdf"],
  "the frame gives out one function"
)
const writer = frame.slice(frame.indexOf("class PdfWriter"), frame.indexOf("export type Pdf = "))
const LOOKS = /^ {2}(?!#|constructor|open|close)(\w+)\([^)]*\b(size|font|colour|color|style|width|align|x|y|gap|bold)\??:/gm
assert.deepEqual([...writer.matchAll(LOOKS)].map((match) => match[1]), [], "no part takes a look")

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
