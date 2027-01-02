/**
 * The NetSCID-5 reader, on PDFs made here with made-up words in the real reports' layout:
 * centred cells, lines that wrap, columns that run together, and a second page.
 */

import assert from "node:assert/strict"
import PDFDocument from "pdfkit"

import { countCriteria } from "@/lib/netscid/criteria-counts"
import { readNetscidReport } from "@/lib/netscid/parse-report"
import { extractSageSrPdfText } from "@/lib/sage-sr/extract-pdf-text"

type Text = [x: number, yFromTop: number, words: string]

async function pdf(pages: Text[][]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false })
  const done = new Promise<Buffer>((resolve) => {
    const chunks: Buffer[] = []
    doc.on("data", (chunk: Buffer) => chunks.push(chunk))
    doc.on("end", () => resolve(Buffer.concat(chunks)))
  })
  for (const page of pages) {
    doc.addPage()
    doc.fontSize(8)
    for (const [x, y, words] of page) doc.text(words, x, y, { lineBreak: false })
  }
  doc.end()
  return done
}

const read = async (pages: Text[][]) => readNetscidReport((await extractSageSrPdfText(await pdf(pages))).rows)

const row = (y: number, [name, section, question, rating]: string[], x = [31, 73, 212, 498]): Text[] => [
  [x[0], y, name], [x[1], y, section], [x[2], y, question], [x[3], y, rating],
]
const interviewHeader = (y: number): Text[] => [
  [41, y, "Item"], [562, y, "Item"], [127, y + 6, "Section"], [331, y + 6, "Description"], [506, y + 6, "Response"],
  [39, y + 11, "Name"], [560, y + 11, "Notes"],
]
const footer = (y: number, date: string): Text[] => [
  [28, y, `Interviewer: someone | Project: Made up | Participant ID: TEST01 | Timepoint: Baseline | Interview Date: ${date}`],
]
const title: Text = [198, 60, "NetSCID-5-RV Diagnostic Report"]
const firstPage: Text[] = [
  title,
  [28, 100, "Module F: Made-up Disorders"],
  [51, 130, "300.01 Condition One"],
  [74, 142, "Current In Past Month"],
  [51, 154, "300.23 Condition Two"],
  [51, 166, "Absent Symptoms"],
  [74, 178, "Made-up sign"],
  [28, 200, "Interview Notes:"],
  [28, 212, "Made-up note."],
  [28, 224, "Life Chart:"],
  [28, 236, "Life Chart not used."],
]
const table: Text[] = [
  ...interviewHeader(60),
  ...row(86, ["F2__1", "Condition One", "Made-up first question", "Threshold"]),
  ...row(101, ["F3__1", "Condition One", "Made-up second question", "Subthreshold"]),
  // A question on three lines, centred on its row, and a section on two.
  [212, 116, "Made-up long question that"], [212, 128, "goes on"], [212, 140, "to a third line"],
  [31, 128, "F4_1__2"], [73, 122, "Condition"], [73, 134, "Two"], [498, 128, "Absent"],
  // A note beside an answer with no rating.
  [31, 155, "F5"], [73, 155, "Condition Two"], [212, 155, "Made-up count"], [552, 155, "See file"],
]

async function main() {
  const good = await read([firstPage, [...table, ...footer(200, "2027-01-05")]])
  assert.ok(good.ok)
  assert.deepEqual(good.report, {
    kind: "interview",
    interviewDate: "2027-01-05",
    diagnoses: [
      { label: "Condition One", printedCode: "300.01", specifier: "Current In Past Month" },
      { label: "Condition Two", printedCode: "300.23", specifier: null },
    ],
    items: [
      { reference: "F2", section: "Condition One", question: "Made-up first question", rating: "Threshold", note: null },
      { reference: "F3", section: "Condition One", question: "Made-up second question", rating: "Subthreshold", note: null },
      { reference: "F4_1", section: "Condition Two", question: "Made-up long question that goes on to a third line", rating: "Absent", note: null },
      { reference: "F5", section: "Condition Two", question: "Made-up count", rating: "", note: "See file" },
    ],
    significantFeatures: [],
    notes: "Made-up note.",
  })
  console.log("ok — the interview, with wrapped lines and a note")

  const names = ["Avoidant", "Dependent", "Obsessive-Compulsive", "Paranoid", "Schizotypal", "Schizoid", "Histrionic", "Narcissistic", "Borderline", "Antisocial"]
  const grid: Text[] = names.flatMap((name, index): Text[] => [
    [13, 130 + index * 30, String(index + 1).padStart(2, "0")],
    [36, 130 + index * 30, `${name} (F60.${index})`],
    [160, 130 + index * 30, index === 0 ? "YES" : "NO"],
    ...(index === 0 ? [] : [[243, 130 + index * 30, index === 5 ? "YES" : "NO"] as Text]),
  ])
  const x = [13, 60, 203, 510]
  const personality = await read([
    [[209, 60, "NetSCID-5 Diagnostic Report"], ...grid, ...footer(500, "1/5/2027 |")],
    [
      [567, 60, "Item"], [8, 66, "Item Name"], [89, 66, "Summary Heading"], [327, 66, "Description"], [514, 66, "Response"], [564, 72, "Notes"],
      ...row(92, ["PD1", "Avoidant Personality Disorder", "Made-up question", "Threshold"], x),
      ...row(118, ["PD2", "Avoidant Personality Disorder", "Another made-up question", "Absent"], x),
    ],
  ])
  assert.ok(personality.ok)
  assert.equal(personality.report.kind, "personality")
  assert.equal(personality.report.interviewDate, "2027-01-05")
  assert.deepEqual(personality.report.diagnoses, [{ label: "Avoidant Personality Disorder", printedCode: "F60.0", specifier: null }])
  assert.deepEqual(personality.report.significantFeatures, ["Schizoid Personality Disorder"])
  assert.deepEqual(personality.report.items.map((item) => item.rating), ["Threshold", "Absent"])
  console.log("ok — the personality interview")

  const why = async (pages: Text[][]) => {
    const result = await read(pages)
    return result.ok ? "read" : result.why
  }
  assert.equal(await why([[[50, 50, "A letter about something else"]]]), "not_netscid")
  assert.equal(await why([firstPage]), "no_items")
  assert.equal(await why([table]), "no_diagnoses")
  // Words that belong to no row: the whole report is refused, never read a line out.
  assert.equal(await why([firstPage, [...table, [212, 300, "A stray line"]]]), "unreadable")
  console.log("ok — every other PDF is refused, with its reason")

  const rated = (references: string[], rating: string) => references.map((reference) => ({ reference, rating }))
  assert.deepEqual(
    countCriteria([...rated(["F114", "F115", "F116"], "Threshold"), ...rated(["F117", "F118", "F119"], "Subthreshold")]),
    { met: 3, total: 6, needed: 3 }
  )
  assert.equal(countCriteria(rated(["F114", "F115"], "Threshold")), null, "an interview that stopped early has no count")
  assert.equal(countCriteria(rated(["F68"], "Threshold")), null, "no rule, no count")
  console.log("ok — counts only what was asked")
}

main().then(() => console.log("parse-report.selftest.ts: ok"))
