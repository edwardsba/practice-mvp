/**
 * Guard (DP-13): what a document says is written once. A PDF never types a heading or
 * a label of its own, and a document's form and page never type one that its words
 * already hold. Every file is checked, with no page left out.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { CRISIS_PLAN_LINE, CRISIS_PLAN_WORDS } from "@/lib/crisis-plans/sections"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import { SAGE_SR_BACKGROUND, SAGE_SR_WORDS } from "@/lib/reports/sage-sr-sections"
import { REPORT_WORDS } from "@/lib/reports/sections"
import { SCORE_WORDS } from "@/lib/score-table/score-table"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { TREATMENT_PLAN_WORDS } from "@/lib/treatment-plans/sections"
import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const same = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase()
const HELD = new Set(
  [
    CRISIS_PLAN_LINE,
    CRISIS_PLAN_WORDS,
    DOCUMENT_WORDS,
    REPORT_WORDS,
    SAGE_SR_BACKGROUND,
    SAGE_SR_WORDS,
    SCORE_WORDS,
    SESSION_NOTE_WORDS,
    TREATMENT_PLAN_WORDS,
  ].flatMap((words) => Object.values(words).map(same))
)
// Everyday words that lists of anything use too. A PDF still can't type them.
for (const word of ["client", "date"]) HELD.delete(word)

/** Where a document is written, read and drawn. */
const DOCUMENT_FILES =
  /^(app|components|lib)\/(.*\/)?(crisis-plans?|treatment-plans?|session-notes?|reports?|agreement|score-table)\//
/** The PDF frame itself, whose words are arguments. */
const FRAME = "lib/pdf/pdf-document.ts"
const PDF_WORDS = /^(heading|subheading|detail)$/
const HEADING_PROPS = /^(title|heading|label)$/
const HEADING_TAGS = /^(h[1-6]|Label|dt|th)$/

/** The words themselves, however they are wrapped: "x", {"x"}, `x`. */
function typed(node: ts.Node | undefined): string | null {
  if (!node) return null
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isTemplateExpression(node)) return node.head.text
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node)) return typed(node.expression)
  return null
}

function wordFaults(rel: string, source: string): string[] {
  const { sf } = parseSource(rel, source)
  const faults: string[] = []
  const makesPdf = rel !== FRAME && /\b(makePdf|drawSections)\b|\bPdf\b/.test(source)
  const held = (text: string | null) => {
    if (text && HELD.has(same(text))) faults.push(`${rel}: types "${text.trim()}"; use the document's words`)
  }
  visit(sf, (node) => {
    if (makesPdf) {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        PDF_WORDS.test(node.expression.name.text) &&
        node.expression.expression.getText(sf) === "pdf" &&
        typed(node.arguments[0]) !== null
      ) {
        faults.push(`${rel}: a PDF types its own ${node.expression.name.text}`)
      }
      if (ts.isPropertyAssignment(node) && node.name.getText(sf) === "label" && typed(node.initializer) !== null) {
        faults.push(`${rel}: a PDF types its own label`)
      }
    }
    if (!DOCUMENT_FILES.test(rel)) return
    if (ts.isJsxAttribute(node) && HEADING_PROPS.test(node.name.getText(sf))) held(typed(node.initializer))
    if (ts.isJsxElement(node) && HEADING_TAGS.test(node.openingElement.tagName.getText(sf))) {
      held(node.children.map((child) => (ts.isJsxText(child) ? child.text : (typed(child) ?? ""))).join(" "))
    }
    // A column of a list or a table.
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(sf) === "label" &&
      ts.isObjectLiteralExpression(node.parent) &&
      node.parent.properties.some((prop) => /^(part|share)$/.test(prop.name?.getText(sf) ?? ""))
    ) {
      held(typed(node.initializer))
    }
  })
  return faults
}

const PDF = "lib/sample/generate-pdf.ts"
const FORM = "components/treatment-plan/sample-form.tsx"
const PAGE = "app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx"
const pdf = (body: string) => `import { makePdf } from "@/lib/pdf/pdf-document"\nmakePdf(about, (pdf) => { ${body} })`
const broken: [string, string, string][] = [
  ["a PDF's own heading", PDF, pdf(`pdf.heading("Something new")`)],
  ["a PDF's own heading, in backticks", PDF, pdf("pdf.heading(`Risk`)")],
  ["a PDF's own subheading", PDF, pdf(`pdf.subheading("Crisis plan")`)],
  ["a PDF's own line", PDF, pdf(`pdf.detail("Report date", value)`)],
  ["a PDF's own label", PDF, `const about = { details: [{ label: "Version", value }] }\nmakePdf(about, draw)`],
  ["a form's own heading", FORM, `const x = <SectionCard title="Risk">a</SectionCard>`],
  ["a form's own heading, in braces", FORM, `const x = <SectionCard title={"Therapeutic target and goals"}>a</SectionCard>`],
  ["a form's own field name", FORM, `const x = <TextField id="a" label="Therapeutic target" />`],
  ["a form's own small label", FORM, `const x = <Label>Medication supervision</Label>`],
  ["a page's own heading", PAGE, `const x = <h3>\n  Signs that I am doing well\n</h3>`],
  ["the same words in other capitals", PAGE, `const x = <SectionCard title="Emergency Contacts">a</SectionCard>`],
  ["a list's own column", "components/session-notes/sample.tsx", `const columns = [{ id: "s", label: "Severity", part: "fact" }]`],
]
for (const [name, rel, source] of broken) {
  assert.ok(wordFaults(rel, source).length > 0, `broken example missed: ${name}`)
}
for (const [rel, source] of [
  [PDF, pdf(`pdf.heading(words.risk)`)],
  [FORM, `const x = <SectionCard title={words.risk}><Label>{words.attempts}</Label></SectionCard>`],
  ["components/clients/sample.tsx", `const x = <SectionCard title="Background">a</SectionCard>`],
] as const) {
  assert.deepEqual(wordFaults(rel, source), [])
}

const files = [...walkRepoFiles(["app", "lib", "components"])].filter(
  (rel) => !/\.selftest\.tsx?$/.test(rel) && !rel.startsWith("lib/testing/")
)
assert.ok(files.includes(FRAME), "the PDF frame has moved; update this guard")
assert.deepEqual(
  files.flatMap((rel) => wordFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))),
  []
)
console.log(`document-words-guard.selftest.ts: ok, ${broken.length} broken examples caught`)
