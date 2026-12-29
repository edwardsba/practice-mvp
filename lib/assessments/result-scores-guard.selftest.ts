/**
 * Guard (AT-23, AS-11, DP-8): one results page with no layout of its own, one
 * way to write a score, and one function that draws a table in a PDF.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  collectImports,
  collectJsxElements,
  elementHasClassName,
  parseSource,
  REPO_ROOT,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const RESULTS_PAGE = "app/clients/[client_id]/results/[result_id]/page.tsx"
const RESULTS_LOADER = "lib/assessments/load-result-page.ts"
const SCORE_FUNCTION = "lib/assessments/format-score.ts"
const PDF_TABLE = "lib/pdf/draw-score-table.ts"

/** Everything the results page may draw. Each is a shared part, or the session note line. */
const RESULTS_PARTS = new Set([
  "AppShell",
  "PageBody",
  "ResultHeader",
  "ResultSummaryBox",
  "ResultInstructions",
  "AnswerSections",
  "CardEditLink",
  "Link",
  "p",
])

/** Sentences, not scores on their own: report prose, and the stored feedback words. */
const PROSE = new Set([
  "lib/assessment-summary/templates.ts",
  "lib/assessment-summary/btp-template.ts",
  "lib/assessments/psf.ts",
])

/** What tells one assessment from another. */
const IDENTITY = /\b(assessmentCode|template|nickname|formalName)\b/

function testsOneAssessment(rel: string, source: string): string[] {
  const faults: string[] = []
  visit(parseSource(rel, source).sf, (node) => {
    const compares =
      ts.isBinaryExpression(node) &&
      /^[!=]==?$/.test(node.operatorToken.getText()) &&
      IDENTITY.test(node.getText())
    const switches =
      ts.isSwitchStatement(node) && IDENTITY.test(node.expression.getText())
    const lists =
      ts.isCallExpression(node) &&
      /\.(includes|has|get|startsWith|endsWith|match|test)$/.test(
        node.expression.getText()
      ) &&
      IDENTITY.test(node.getText())
    const looksUp =
      ts.isElementAccessExpression(node) &&
      IDENTITY.test(node.argumentExpression.getText())
    // A copy under another name would hide a test from the rules above.
    const copies =
      ts.isVariableDeclaration(node) &&
      ((node.initializer !== undefined &&
        ts.isPropertyAccessExpression(node.initializer) &&
        IDENTITY.test(node.initializer.name.text)) ||
        (ts.isObjectBindingPattern(node.name) && IDENTITY.test(node.name.getText())))
    if (compares || switches || lists || looksUp || copies) {
      faults.push(`${rel}: tests one assessment (${node.getText().slice(0, 60)})`)
    }
  })
  return faults
}

/** The cards of a result, in the order every result shows them (AT-23, AT-28). */
const RESULT_CARDS = ["ResultHeader", "ResultSummaryBox", "ResultInstructions", "AnswerSections"]

function resultsPageFaults(source: string): string[] {
  const parsed = parseSource(RESULTS_PAGE, source)
  const faults = testsOneAssessment(RESULTS_PAGE, source)
  const cards = collectJsxElements(parsed)
    .map((element) => element.localName)
    .filter((name) => RESULT_CARDS.includes(name))
  if (cards.join() !== RESULT_CARDS.join()) {
    faults.push(`${RESULTS_PAGE}: cards must be ${RESULT_CARDS.join(", ")}, in that order`)
  }
  for (const element of collectJsxElements(parsed)) {
    if (!RESULTS_PARTS.has(element.localName)) {
      faults.push(`${RESULTS_PAGE}: draws <${element.localName}> itself`)
    }
    if (element.localName === "p" && elementHasClassName(element)) {
      faults.push(`${RESULTS_PAGE}: gives a line a look of its own`)
    }
  }
  for (const binding of collectImports(parsed)) {
    if (/\/(ui\/table|score-table|record-list|sage-sr)/.test(binding.specifier)) {
      faults.push(`${RESULTS_PAGE}: imports ${binding.specifier}`)
    }
  }
  return faults
}

const HAND_JOINED = [
  // `${score}/10`, `${score} / ${max}`, {score} / {max}
  /\{[^{}\n]*(?:score|feedback)[^{}\n]*\}\s*\/\s*(?:\$?\{|\d)/i,
  // ` / ${maxScore}`
  /[`>}"']\s*\/\s*\$?\{[^{}\n]*max/i,
  // score + "/" + max
  /(?:score|feedback)\w*\s*\+\s*["'`]\s*\/\s*/i,
  // [score, max].join(" / ")
  /\[[^\][]*(?:score|feedback)[^\][]*\]\s*\.join\(\s*["'`]\s*\/\s*["'`]\s*\)/i,
]

function scoreFaults(rel: string, source: string): string[] {
  if (rel === SCORE_FUNCTION || PROSE.has(rel)) return []
  // {" / "} on a line of its own reads the same as a plain slash.
  const text = source.replace(/\{\s*["'`]\s*\/\s*["'`]\s*\}/g, "/")
  return HAND_JOINED.flatMap((rule) => {
    const found = text.match(rule)
    return found
      ? [`${rel}: a score is joined to its maximum by hand: ${found[0].replace(/\s+/g, " ")}`]
      : []
  })
}

/** In a PDF with scores, a function that loops, writes cells of a set width and rules a line is a table. */
function pdfTableFaults(rel: string, source: string): string[] {
  if (rel === PDF_TABLE || !/pdfkit/i.test(source) || !/score/i.test(source)) return []
  const faults: string[] = []
  visit(parseSource(rel, source).sf, (node) => {
    if (!ts.isFunctionLike(node) || !("body" in node)) return
    const body = node.body?.getText() ?? ""
    const loops = /\bfor \(|\.(forEach|map)\(/.test(body)
    if (loops && /\bwidths?\b[^\n]*\[|\.width\b/.test(body) && /\.(lineTo|rect)\(/.test(body) && /\.text\(/.test(body)) {
      faults.push(`${rel}: draws its own table in a PDF`)
    }
  })
  return faults
}

// Broken examples, planted: each must be caught.
const page = readFileSync(join(REPO_ROOT, RESULTS_PAGE), "utf8")
const plant = (find: string, put: string) => {
  assert.ok(page.includes(find), `the plant needs ${find}`)
  return resultsPageFaults(page.replace(find, put))
}
const summary = "<ResultSummaryBox rows={result.summary} />"
const caught: Array<[string, string[]]> = [
  ["a branch on a code", plant(summary, `{result.assessmentCode === "PSF" ? ${summary} : null}`)],
  ["a branch on a template", plant(summary, `{result.template !== "imported" ? ${summary} : null}`)],
  ["a table", plant(summary, "<table />")],
  ["its own card", plant(summary, "<SectionCard />")],
  ["no Instructions card", plant("<ResultInstructions instructions={result.instructions} />", "")],
  ["cards out of order", plant(summary, `<ResultInstructions instructions={result.instructions} />${summary}`)],
  ["a branch in the loader", testsOneAssessment(RESULTS_LOADER, `if (result.assessmentCode === "PSF") load()`)],
  ["a copied code in the loader", testsOneAssessment(RESULTS_LOADER, `const code = result.assessmentCode; if (code === "PSF") load()`)],
  ["a look-up by template", testsOneAssessment(RESULTS_PAGE, `const View = layouts[result.template]`)],
  ["a test on the name", testsOneAssessment(RESULTS_PAGE, `if (result.nickname === "PSF") x()`)],
  ["a line with its own look", plant(summary, `<p className="grid border">x</p>`)],
  ["a score joined over three lines", scoreFaults("a.tsx", `<td>\n{r.score}\n{" / "}\n{r.maxScore}\n</td>`)],
  ["a score joined from a list", scoreFaults("a.tsx", `const x = [r.score, r.maxScore].join(" / ")`)],
  [
    "a PDF table in a function expression",
    pdfTableFaults(
      "lib/x/generate-pdf.ts",
      `const draw = function (doc: PDFKit.PDFDocument, scores) { scores.map((c) => doc.text(c.t, x, y, { width: widths[0] })); doc.rect(0, 1, 2, 1) }`
    ),
  ],
  ["a joined score", scoreFaults("a.tsx", "const x = `${row.score}/${row.maxScore}`")],
  ["a joined score with a number", scoreFaults("a.tsx", "const x = `${row.score} / 5`")],
  ["a joined score in JSX", scoreFaults("a.tsx", "<td>{row.score} / {row.maxScore}</td>")],
  ["a joined maximum", scoreFaults("a.tsx", '{row.maxScore != null ? ` / ${row.maxScore}` : ""}')],
  ["an added score", scoreFaults("a.tsx", 'const x = score + "/" + max')],
  [
    "a second PDF table",
    pdfTableFaults(
      "lib/x/generate-pdf.ts",
      `import PDFDocument from "pdfkit"
       function rows(doc, scores) { for (const c of scores) { doc.text(c.t, x, y, { width: c.width }) } doc.moveTo(0, 1).lineTo(2, 1) }`
    ),
  ],
]
for (const [name, faults] of caught) {
  assert.ok(faults.length > 0, `${name} must be caught`)
  console.log("planted fault caught:", name)
}

const faults = [
  ...resultsPageFaults(page),
  ...testsOneAssessment(
    RESULTS_LOADER,
    readFileSync(join(REPO_ROOT, RESULTS_LOADER), "utf8")
  ),
]
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel.includes(".selftest.")) continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  faults.push(...scoreFaults(rel, source), ...pdfTableFaults(rel, source))
}
assert.deepEqual(faults, [], `Results and scores guard failed:\n${faults.join("\n")}`)
console.log("result-scores-guard.selftest.ts: ok")
