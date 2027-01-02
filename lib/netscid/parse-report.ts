/**
 * Reads the two NetSCID-5 reports the app takes: the Interview Data report that includes the
 * diagnoses, and the PD Report with every item. Pure: rows of text in, plain data out.
 */

import {
  type SageSrPositionedItem as Chunk,
  type SageSrTextRow as Row,
} from "@/lib/sage-sr/extract-pdf-text"
import type { NetscidDiagnosis, NetscidItem } from "@/lib/netscid/stored"

export type NetscidParsed = {
  kind: "interview" | "personality"
  /** yyyy-MM-dd */
  interviewDate: string | null
  /** With the code printed on the report. The importer puts the current one in its place. */
  diagnoses: (Omit<NetscidDiagnosis, "icd10Code"> & { printedCode: string | null })[]
  items: NetscidItem[]
  significantFeatures: string[]
  notes: string | null
}

export type NetscidReadResult =
  | { ok: true; report: NetscidParsed }
  | { ok: false; why: "not_netscid" | "no_diagnoses" | "no_items" | "unreadable" }

const REFERENCE = /^[A-Z]{1,3}\d+[a-z]?(?:_{1,2}\d+)*$/
const DIAGNOSIS = /^((?:[A-Z]\d{2}|V?\d{2,3})(?:\.[0-9A-Z]{1,4})?)\s+(.+)$/
/** Lines of one cell are about 11.6 points apart, and neighbouring rows 15 or more. */
const SAME_CELL = 13

/** Two columns can arrive as one run of text. Cut it where the next column starts. */
function splitAcross(chunk: Chunk, starts: readonly number[]): Chunk[] {
  const next = starts.find((x) => x > chunk.x + 5 && x < chunk.x + chunk.width - 5)
  if (next === undefined) return [chunk]
  const guess = ((next - chunk.x) / chunk.width) * chunk.str.length
  const spaces = [...chunk.str.matchAll(/ /g)].map((match) => match.index)
  if (spaces.length === 0) return [chunk]
  const at = spaces.reduce((best, here) => (Math.abs(here - guess) < Math.abs(best - guess) ? here : best))
  return [
    { x: chunk.x, width: next - chunk.x, str: chunk.str.slice(0, at) },
    ...splitAcross({ x: next, width: chunk.x + chunk.width - next, str: chunk.str.slice(at + 1) }, starts),
  ]
}

/** The left edges of Item Name, Section, Description and Response: every row starts there. */
function columnStarts(rows: readonly Row[]): number[] | null {
  const seen = new Map<number, number>()
  for (const row of rows) {
    if (!row.items.some((chunk) => REFERENCE.test(chunk.str.split(" ")[0]))) continue
    for (const chunk of row.items) {
      const x = Math.round(chunk.x)
      seen.set(x, (seen.get(x) ?? 0) + 1)
    }
  }
  const starts = [...seen.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([x]) => x)
    .sort((a, b) => a - b)
  return starts.length === 4 ? starts : null
}

type Cell = { column: number; page: number; lines: { y: number; str: string }[] }

function parseTable(rows: readonly Row[]): NetscidItem[] | null {
  const starts = columnStarts(rows)
  if (!starts) return null
  const cells: Cell[] = []
  for (const row of rows) {
    for (const chunk of row.items.flatMap((item) => splitAcross(item, starts))) {
      // Anything to the right of Response is the notes column.
      const column = chunk.x > starts[3] + 20 ? 4 : starts.findLastIndex((x) => chunk.x >= x - 3)
      if (column < 0) continue
      const above = cells.findLast((cell) => cell.column === column)
      const last = above?.lines.at(-1)
      if (above && last && above.page === row.page && last.y - row.y <= SAME_CELL && last.y !== row.y) {
        above.lines.push({ y: row.y, str: chunk.str })
      } else if (above && last && above.page === row.page && last.y === row.y) {
        last.str += ` ${chunk.str}`
      } else {
        cells.push({ column, page: row.page, lines: [{ y: row.y, str: chunk.str }] })
      }
    }
  }
  const middle = (cell: Cell) => (cell.lines[0].y + cell.lines.at(-1)!.y) / 2
  const names = cells.filter((cell) => cell.column === 0 && REFERENCE.test(cell.lines[0].str))
  const words = names.map(() => ["", "", "", "", ""])
  for (const cell of cells) {
    if (cell.column === 0) continue
    // Every cell is centred on its row.
    let best = -1
    names.forEach((name, index) => {
      if (name.page !== cell.page) return
      const distance = Math.abs(middle(name) - middle(cell))
      if (best < 0 || distance < Math.abs(middle(names[best]) - middle(cell))) best = index
    })
    if (best < 0 || Math.abs(middle(names[best]) - middle(cell)) > SAME_CELL / 2) return null
    // A word broken at its hyphen, such as "self-confidence", is joined again.
    words[best][cell.column] = cell.lines.map((line) => line.str).join(" ").replace(/(\w-) (?=[A-Za-z])/g, "$1")
  }
  return names.map((name, index) => ({
    // "A27__1" is A27 of the first past episode. The section says which one.
    reference: name.lines[0].str.replace(/__\d+$/, ""),
    section: words[index][1],
    question: words[index][2],
    rating: words[index][3],
    note: words[index][4] || null,
  }))
}

function parseDiagnoses(rows: readonly Row[]): NetscidParsed["diagnoses"] {
  const found: NetscidParsed["diagnoses"] = []
  let left: number | null = null
  let reading = false
  for (const row of rows) {
    if (/^Module [A-Z]:/.test(row.text)) {
      reading = true
      continue
    }
    if (/^(Absent Symptoms|Interview Notes:|Life Chart:|Absent Diagnoses)/.test(row.text)) break
    if (!reading) continue
    const match = DIAGNOSIS.exec(row.text)
    const last = found.at(-1)
    if (match) {
      left = row.items[0].x
      found.push({ label: match[2], printedCode: match[1], specifier: null })
    } else if (last && left !== null && row.items[0].x > left + 5) {
      last.specifier = [last.specifier, row.text].filter(Boolean).join(", ")
    } else if (last && last.specifier === null) {
      last.label += ` ${row.text}`
    } else {
      found.push({ label: row.text, printedCode: null, specifier: null })
    }
  }
  return found
}

/** "Avoidant (F60.6)  YES" and, below the threshold, whether its features are significant. */
function parsePersonalityGrid(rows: readonly Row[]) {
  const diagnoses: NetscidParsed["diagnoses"] = []
  const significantFeatures: string[] = []
  let disorders = 0
  for (const row of rows) {
    const match = /^\d{2} (.+?) \(([A-Z]\d{2}(?:\.\w+)?)\) (YES|NO)(?: (YES|NO|--))?/.exec(row.text)
    if (!match) continue
    disorders += 1
    const label = `${match[1]} Personality Disorder`
    if (match[3] === "YES") diagnoses.push({ label, printedCode: match[2], specifier: null })
    else if (match[4] === "YES") significantFeatures.push(label)
  }
  return { diagnoses, significantFeatures, disorders }
}

function parseDate(text: string): string | null {
  const match = /Interview Date: (?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4}))/.exec(text)
  if (!match) return null
  const [, year, month, day, usMonth, usDay, usYear] = match
  return year
    ? `${year}-${month}-${day}`
    : `${usYear}-${usMonth.padStart(2, "0")}-${usDay.padStart(2, "0")}`
}

function parseNotes(rows: readonly Row[]): string | null {
  const from = rows.findIndex((row) => row.text.startsWith("Interview Notes:"))
  if (from < 0) return null
  const lines: string[] = [rows[from].text.replace("Interview Notes:", "").trim()]
  for (const row of rows.slice(from + 1)) {
    if (/^Life Chart:/.test(row.text) || /\bItem\b.*\bItem\b|^Item( Name)?\b|^Section\b/.test(row.text)) break
    lines.push(row.text)
  }
  const words = lines.filter(Boolean).join("\n")
  return words === "" || words.startsWith("No notes were made") ? null : words
}

export function readNetscidReport(rows: readonly Row[]): NetscidReadResult {
  const text = rows.map((row) => row.text).join("\n")
  const title = /NetSCID-5(?:-\w+)? Diagnostic Report/.test(text)
  const header = rows.findIndex((row) => /^(?:Item Name )?(?:Section|Summary Heading) Description Response$/.test(row.text))
  if (!title) return { ok: false, why: header >= 0 ? "no_diagnoses" : "not_netscid" }
  if (header < 0) return { ok: false, why: "no_items" }

  const footer = rows.findIndex((row, index) => index > header && /^Interviewer:/.test(row.text))
  const table = rows.slice(header + 1, footer < 0 ? undefined : footer).filter((row) => !/^(Name )?Notes$/.test(row.text))
  const before = rows.slice(0, header)
  const grid = parsePersonalityGrid(before)
  const items = parseTable(table)
  // A table that can't be placed is refused whole: a rating on the wrong line is worse than none.
  if (!items || items.length === 0 || items.some((item) => !item.section || !item.question)) {
    return { ok: false, why: "unreadable" }
  }
  const personality = items.some((item) => item.reference.startsWith("PD"))
  if (personality && grid.disorders < 10) return { ok: false, why: "unreadable" }
  return {
    ok: true,
    report: {
      kind: personality ? "personality" : "interview",
      interviewDate: parseDate(text),
      diagnoses: personality ? grid.diagnoses : parseDiagnoses(before),
      items,
      significantFeatures: grid.significantFeatures,
      notes: parseNotes(rows),
    },
  }
}
