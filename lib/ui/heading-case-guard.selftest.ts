/**
 * Guard (TX-5): every title is shown in capitals by `titleWords`, and no page writes its
 * own. So the app's words stay in sentence case in the code, every heading goes through
 * `titleWords`, and a typed name reaches a title only through `asTyped`.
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

/** Parts that draw a title, and the property that holds it. */
const TITLED = new Set(["PageHeader", "SidePanel", "SectionCard", "FoldingCard", "CardGroup", "FullSizeView", "RelationshipPanelShell"])

function titleFaults(rel: string, source: string): string[] {
  const { sf } = parseSource(rel, source)
  const faults: string[] = []
  visit(sf, (node) => {
    if (ts.isJsxElement(node) && HEADING_TAGS.has(node.openingElement.tagName.getText())) {
      // A heading holds its title, or a part that does (the folding card's button).
      const inside = node.children.map((child) => child.getText()).join("")
      if (!/\btitle(Words|Shown)\(/.test(inside) && !/^\s*<button/.test(inside)) faults.push(`${rel}: a heading not written by titleWords`)
    }
    if (ts.isJsxAttribute(node) && node.name.getText() === "title" && TITLED.has(node.parent.parent.tagName.getText())) {
      const value = node.initializer && ts.isJsxExpression(node.initializer) ? node.initializer.expression : undefined
      if (value && !ts.isJsxElement(value) && /[a-z]Name\b|\.name\b|\bname\b/.test(value.getText()) && !/\basTyped\(/.test(value.getText())) {
        faults.push(`${rel}: a typed name in a title; use asTyped`)
      }
      if (value && ts.isJsxFragment(value)) faults.push(`${rel}: a title wrapped so titleWords can't read it`)
    }
    if (ts.isCallExpression(node) && node.expression.getText() === "asTyped" && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
      faults.push(`${rel}: the app's own words marked as typed`)
    }
  })
  return faults
}

const brokenTitles: Array<[string, string]> = [
  ["a heading of its own", `const a = <h2 className="x">{section.title}</h2>`],
  ["a name", `const a = <PageHeader page="x" title={clientName} />`],
  ["a record's name", `const a = <SidePanel title={type.name} />`],
  ["a wrapped title", `const a = <SectionCard title={<>{title}</>} />`],
  ["own words as typed", `const a = <PageHeader page="x" title={asTyped("Treatment plan")} />`],
]
for (const [name, source] of brokenTitles) assert.equal(titleFaults("app/broken.tsx", source).length, 1, `not caught: ${name}`)
for (const fine of [`const a = <h2>{titleWords(section.title)}</h2>`, `const a = <PageHeader page="x" title={asTyped(clientName)} />`, `const a = <SectionCard title={section.title} />`]) {
  assert.deepEqual(titleFaults("app/ok.tsx", fine), [])
}

const files = [...walkRepoFiles(["app", "components", "lib"])].filter((rel) => /\.tsx?$/.test(rel) && !rel.includes(".selftest."))
assert.ok(files.length > 500, "the whole app is read")
const faults = files.flatMap((rel) => headingFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
assert.deepEqual(faults, [])
assert.deepEqual(files.flatMap((rel) => titleFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))), [])

console.log(`heading-case-guard.selftest.ts: ok, ${broken.length + brokenTitles.length} plants caught`)
