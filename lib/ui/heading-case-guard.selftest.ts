/**
 * Guard (TX-5): headings, column names and menu names are in sentence case, on the
 * screen and in PDFs. A name keeps its capitals only from the list here.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

/** Words that are always written this way. */
const NAMES = new Set(["Medicare", "Australia", "English", "WorkCover", "Torres", "Strait", "Islander"])
/** Parts whose title, heading or label is a heading of the app's own. */
const HEADED = new Set(["SectionCard", "FoldingCard", "FundingFoldingCard", "CardGroup", "DetailLine", "PageHeader", "SidePanel", "FullSizeView", "Notice", "SelectField", "TextField", "LongTextField"])
const HEADING_PROPS = new Set(["title", "heading", "kicker", "label"])
const HEADING_TAGS = new Set(["h1", "h2", "h3", "h4"])
/** What makes an object a column of a list, a column of a table, or a menu entry. */
const LABELLED = new Set(["part", "share", "href"])

function strayCapital(text: string): boolean {
  // Each side of a slash or dash starts again: "Doing well / Staying well".
  return text.split(/\s+[/·—]\s+|: /).some((piece) =>
    piece
      .trim()
      .split(/\s+/)
      .slice(1)
      .some((word) => /^["“(]?[A-Z][a-z]/.test(word) && !NAMES.has(word.replace(/[^A-Za-z]/g, "")))
  )
}

const literal = (node: ts.Node | undefined): string | null =>
  node && ts.isJsxExpression(node)
    ? literal(node.expression)
    : node && ts.isStringLiteralLike(node)
      ? node.text
      : null

function headingFaults(rel: string, source: string): string[] {
  const parsed = parseSource(rel, source)
  const faults: string[] = []
  const check = (text: string | null) => {
    if (text && strayCapital(text)) faults.push(`${rel}: "${text}"`)
  }
  visit(parsed.sf, (node) => {
    if (ts.isJsxAttribute(node) && HEADING_PROPS.has(node.name.getText()) && HEADED.has(node.parent.parent.tagName.getText())) {
      check(literal(node.initializer))
    }
    if (ts.isJsxElement(node) && HEADING_TAGS.has(node.openingElement.tagName.getText())) {
      check(node.children.map((child) => (ts.isJsxText(child) ? child.text : "")).join(" ").replace(/\s+/g, " ").trim())
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && /^(sub)?heading$|^numberedHeading$/.test(node.expression.name.text)) {
      for (const argument of node.arguments) check(literal(argument))
    }
    // A document's words, kept once for its form, page and PDF (DP-13).
    if (ts.isVariableDeclaration(node) && /_WORDS$/.test(node.name.getText()) && node.initializer) {
      visit(node.initializer, (part) => {
        if (ts.isPropertyAssignment(part)) check(literal(part.initializer))
      })
    }
    if (ts.isObjectLiteralExpression(node)) {
      const props = new Map(node.properties.filter(ts.isPropertyAssignment).map((item) => [item.name.getText(), item.initializer]))
      if ([...LABELLED].some((name) => props.has(name))) check(literal(props.get("label")))
      const names = node.properties.map((item) => item.name?.getText())
      if (names.includes("top") && names.includes("clientName")) check(literal(props.get("title")))
    }
  })
  return faults
}

const broken: Array<[string, string]> = [
  ["a card", `const a = <SectionCard title="Treatment Model" />`],
  ["a card, in braces", `const a = <SectionCard title={"Treatment Model"} />`],
  ["a heading", `const a = <h3 className="x">Calendar Settings</h3>`],
  ["a PDF heading", `pdf.heading("Mood Assessment")`],
  ["a PDF title", `makePdf({ title: "Crisis Plan", clientName, top }, write)`],
  ["a column", `const c = [{ id: "a", label: "Start Date", part: "fact" }]`],
  ["a menu", `const m = [{ href: "/x", label: "All Reports" }]`],
  ["the second side of a slash", `pdf.heading("Doing well / Staying Well")`],
]
for (const [name, source] of broken) assert.equal(headingFaults("app/broken.tsx", source).length, 1, `not caught: ${name}`)
for (const fine of ["Doing well / Staying well", "SMART goals", "SAGE-SR report", "Medicare details", "Mental status examination"]) {
  assert.deepEqual(headingFaults("app/ok.tsx", `const a = <SectionCard title="${fine}" />`), [])
}

const files = [...walkRepoFiles(["app", "components", "lib"])].filter((rel) => /\.tsx?$/.test(rel) && !rel.includes(".selftest."))
assert.ok(files.length > 500, "the whole app is read")
const faults = files.flatMap((rel) => headingFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
assert.deepEqual(faults, [])

console.log(`heading-case-guard.selftest.ts: ok, ${broken.length} plants caught`)
