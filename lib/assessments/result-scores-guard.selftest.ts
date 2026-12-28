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

function testsOneAssessment(rel: string, source: string): string[] {
  const faults: string[] = []
  visit(parseSource(rel, source).sf, (node) => {
    const compares =
      ts.isBinaryExpression(node) &&
      /^[!=]==?$/.test(node.operatorToken.getText()) &&
      /assessmentCode|template/i.test(node.getText())
    const switches =
      ts.isSwitchStatement(node) &&
      /assessmentCode|template/i.test(node.expression.getText())
    const lists =
      ts.isCallExpression(node) &&
      /\.(includes|has)$/.test(node.expression.getText()) &&
      /assessmentCode|template/i.test(node.arguments[0]?.getText() ?? "")
    if (compares || switches || lists) {
      faults.push(`${rel}: tests one assessment (${node.getText().slice(0, 60)})`)
    }
  })
  return faults
}

function resultsPageFaults(source: string): string[] {
  const parsed = parseSource(RESULTS_PAGE, source)
  const faults = testsOneAssessment(RESULTS_PAGE, source)
  for (const element of collectJsxElements(parsed)) {
    if (!RESULTS_PARTS.has(element.localName)) {
      faults.push(`${RESULTS_PAGE}: draws <${element.localName}> itself`)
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
]

function scoreFaults(rel: string, source: string): string[] {
  if (rel === SCORE_FUNCTION || PROSE.has(rel)) return []
  return source
    .split("\n")
    .filter((line) => HAND_JOINED.some((rule) => rule.test(line)))
    .map((line) => `${rel}: a score is joined to its maximum by hand: ${line.trim()}`)
}

/** In a PDF with scores, a function that loops, writes cells of a set width and rules a line is a table. */
function pdfTableFaults(rel: string, source: string): string[] {
  if (rel === PDF_TABLE || !/pdfkit/i.test(source) || !/score/i.test(source)) return []
  const faults: string[] = []
  visit(parseSource(rel, source).sf, (node) => {
    if (!ts.isFunctionDeclaration(node) && !ts.isArrowFunction(node)) return
    const body = node.body?.getText() ?? ""
    const loops = /\bfor \(|\.forEach\(/.test(body)
    if (loops && /\bwidths?\b[^\n]*\[|\.width\b/.test(body) && /\.lineTo\(/.test(body) && /\.text\(/.test(body)) {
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
  ["a branch in the loader", testsOneAssessment(RESULTS_LOADER, `if (result.assessmentCode === "PSF") load()`)],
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
