/**
 * Guard (DP-13): what a document says is written once. A PDF never types a heading or
 * a label of its own, and a document's form and page never type one that its words
 * already hold. Every file is checked, with no page left out.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { CRISIS_PLAN_LINE, CRISIS_PLAN_WORDS } from "@/lib/crisis-plans/sections"
import { CONTACT_WORDS, DOCUMENT_WORDS } from "@/lib/documents/sections"
import { SAGE_SR_BACKGROUND, SAGE_SR_WORDS } from "@/lib/reports/sage-sr-sections"
import { REPORT_WORDS } from "@/lib/reports/sections"
import { SCORE_WORDS } from "@/lib/score-table/score-table"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { TREATMENT_PLAN_WORDS } from "@/lib/treatment-plans/sections"
import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const same = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase()
const HELD = new Set(
  [
    CONTACT_WORDS,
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
for (const word of ["client", "date", "name", "phone", "email", "role"]) HELD.delete(word)

/** Where a document is written, read and drawn. */
const DOCUMENT_FILES =
  /^(app|components|lib)\/(.*\/)?(crisis-plans?|treatment-plans?|session-notes?|reports?|agreement|score-table)\//
/** The PDF frame itself, whose words are arguments. */
const FRAME = "lib/pdf/pdf-document.ts"
const PDF_WORDS = /^(heading|subheading|detail)$/
const HEADING_PROPS = /^(title|heading|label)$/
const HEADING_TAGS = /^(h[1-6]|Label|legend|dt|th)$/
/** A file that uses a document's words is its form, its page or its PDF. */
const USES_WORDS = /from "@\/lib\/(crisis-plans|treatment-plans|session-notes|reports|documents)\/(sage-sr-)?sections"/
/** Cards round a document that aren't part of what it says. */
const NOT_THE_DOCUMENT = new Set(
  ["Status", "Report details", "SAGE-SR modules to include", "Appointments", "Date range"].map(same)
)

/** Every string typed in here: "x", {"x"}, `x`, a ? "x" : "y", "x" + y, <b>x</b>, or a constant that holds one. */
function typed(node: ts.Node | undefined, constants: Map<string, ts.Expression>): string[] {
  if (!node) return []
  const inside = (child: ts.Node | undefined) => typed(child, constants)
  if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) return node.text.trim() ? [node.text] : []
  if (ts.isTemplateExpression(node)) {
    return [node.head, ...node.templateSpans.map((span) => span.literal)].map((part) => part.text).filter((text) => /[a-z]/i.test(text))
  }
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return inside(node.expression)
  if (ts.isConditionalExpression(node)) return [...inside(node.whenTrue), ...inside(node.whenFalse)]
  if (ts.isBinaryExpression(node)) return [...inside(node.left), ...inside(node.right)]
  if (ts.isJsxElement(node) || ts.isJsxFragment(node)) return node.children.flatMap(inside)
  if (ts.isIdentifier(node)) {
    const held = constants.get(node.text)
    return held && (ts.isStringLiteralLike(held) || ts.isConditionalExpression(held)) ? inside(held) : []
  }
  return []
}

function wordFaults(rel: string, source: string): string[] {
  const { sf } = parseSource(rel, source)
  const faults: string[] = []
  const constants = new Map<string, ts.Expression>()
  visit(sf, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      constants.set(node.name.text, node.initializer)
    }
  })
  const makesPdf = rel !== FRAME && /\b(makePdf|drawSections)\b|\bPdf\b/.test(source)
  const isDocument = DOCUMENT_FILES.test(rel)
  const usesWords = USES_WORDS.test(source) && /\.tsx$/.test(rel)
  const held = (node: ts.Node | undefined) => {
    for (const text of typed(node, constants)) {
      if (HELD.has(same(text))) faults.push(`${rel}: types "${text.trim()}"; use the document's words`)
    }
  }
  /** In a document's own form or page, every heading comes from its words, new ones too. */
  const heading = (node: ts.Node | undefined) => {
    for (const text of typed(node, constants)) {
      if (!NOT_THE_DOCUMENT.has(same(text))) faults.push(`${rel}: types a heading, "${text.trim()}"; add it to the document's words`)
    }
  }
  visit(sf, (node) => {
    if (makesPdf) {
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        PDF_WORDS.test(node.expression.name.text) &&
        typed(node.arguments[0], constants).length > 0
      ) {
        faults.push(`${rel}: a PDF types its own ${node.expression.name.text}`)
      }
      if (
        ts.isPropertyAssignment(node) &&
        /^(label|title)$/.test(node.name.getText(sf)) &&
        typed(node.initializer, constants).length > 0
      ) {
        faults.push(`${rel}: a PDF types its own ${node.name.getText(sf)}`)
      }
    }
    if (isDocument) {
      if (ts.isJsxAttribute(node) && HEADING_PROPS.test(node.name.getText(sf))) held(node.initializer)
      if (ts.isJsxElement(node) && HEADING_TAGS.test(node.openingElement.tagName.getText(sf))) held(node)
      if (ts.isPropertyAssignment(node) && node.name.getText(sf) === "label") held(node.initializer)
    }
    if (isDocument && usesWords) {
      if (
        ts.isJsxAttribute(node) &&
        /^(title|heading)$/.test(node.name.getText(sf)) &&
        /Card|Group|Section/.test(node.parent.parent.tagName.getText(sf))
      ) {
        heading(node.initializer)
      }
      if (ts.isJsxElement(node) && /^(h[1-6]|legend)$/.test(node.openingElement.tagName.getText(sf))) heading(node)
    }
  })
  return faults
}

const PDF = "lib/sample/generate-pdf.ts"
const FORM = "components/treatment-plan/sample-form.tsx"
const PAGE = "app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx"
const pdf = (body: string) => `import { makePdf } from "@/lib/pdf/pdf-document"\nmakePdf(about, (pdf) => { ${body} })`
const uses = `import { CRISIS_PLAN_WORDS } from "@/lib/crisis-plans/sections"\n`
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
  ["a new heading on a page", PAGE, `${uses}const x = <SectionCard title="Safety notes">a</SectionCard>`],
  ["a heading a little different", PAGE, `${uses}const x = <SectionCard title="Risks">a</SectionCard>`],
  ["one of two headings", PAGE, `const x = <SectionCard title={a ? "Risk" : "Diagnosis"}>a</SectionCard>`],
  ["a heading held in a constant", PAGE, `const T = "Risk"\nconst x = <SectionCard title={T}>a</SectionCard>`],
  ["a heading inside something else", PAGE, `const x = <h3><span>Risk</span></h3>`],
  ["a group's own legend", FORM, `const x = <legend>Risk</legend>`],
  ["a field name in an object", FORM, `const field = { label: "Practitioner notes", value }`],
  ["a PDF's heading, one of two", PDF, pdf(`pdf.heading(a ? "Risk" : "Other")`)],
  ["a PDF's heading, added up", PDF, pdf(`pdf.heading("Risk " + index)`)],
  ["a PDF's heading, in a constant", PDF, pdf(`const T = "Risk"; pdf.heading(T)`)],
  ["a PDF under another name", PDF, `makePdf(about, (page) => { page.heading("Risk") })`],
  ["a PDF's own two lists", PDF, pdf(`pdf.sideBySide({ title: "Signs", items }, { title: "Actions", items })`)],
  ["a PDF's extra section", PDF, `drawSections(pdf, [...sections, { title: "Extra", blocks: [] }])`],
  ["a PDF's own name", PDF, `makePdf({ title: "Treatment plan" }, draw)`],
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
