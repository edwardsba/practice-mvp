/**
 * Guard (MD.1.3, MD.1.4, GU-10): only the shared Undo clears a client decision,
 * only the shared Undo button is drawn, and a choice that saved a record
 * stores what to put back.
 * Reads repo files only. Broken examples are checked in this test.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  callUsesExport,
  localNamesForExport,
  parseSource,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"
const SHARED_UNDO = "lib/client-background/undo-client-decision.ts"
const SHARED_SAVE = "lib/client-background/save-client-decision.ts"
const SHARED_BUTTON = "components/client-background/client-answer-line.tsx"
const GUARD = "lib/ui/client-decision-undo-guard.selftest.ts"

function mutatesLinkedRecord(source: string) {
  return (
    /\.insert\(\s*(claims|clientMedicalContacts|clientHistoryIssues)\s*\)/.test(source) ||
    /\.update\(\s*(claims|clientMedicalContacts|clientHistoryIssues|clientBackgrounds)\s*\)/.test(source) ||
    /\.delete\(\s*(claims|clientMedicalContacts|clientHistoryIssues)\s*\)/.test(source)
  )
}

export function checkUndoSource(rel: string, source: string): string[] {
  const parsed = parseSource(rel, source)
  const sf = parsed.sf
  const hits: string[] = []
  const clearNames = localNamesForExport(parsed, "clearClientDecision")
  const savedNames = localNamesForExport(parsed, "setSavedClientDecision")
  const decisionNames = localNamesForExport(parsed, "setClientDecision")
  const visit = (node: ts.Node) => {
    if (
      rel !== SHARED_UNDO &&
      ts.isCallExpression(node) &&
      callUsesExport(node, clearNames, "clearClientDecision")
    ) {
      hits.push(`${rel}: clears a client decision outside the shared Undo`)
    }
    if (
      (rel !== SHARED_BUTTON && rel.startsWith("app/")) ||
      (rel !== SHARED_BUTTON && rel.startsWith("components/"))
    ) {
      if (ts.isJsxText(node) && node.text.trim() === "Undo") {
        hits.push(`${rel}: page draws its own Undo button`)
      }
      if (
        ts.isJsxExpression(node) &&
        node.expression &&
        ts.isStringLiteral(node.expression) &&
        node.expression.text === "Undo"
      ) {
        hits.push(`${rel}: page draws its own Undo button`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  if (rel !== SHARED_UNDO && !rel.endsWith(".selftest.ts")) {
    const checkFunction = (node: ts.Node) => {
      if (
        ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node) ||
        ts.isMethodDeclaration(node)
      ) {
        const text = node.getText(sf)
        if (mutatesLinkedRecord(text) || text.includes("createHistoryIssue")) {
          const usedWithoutRestore = (inner: ts.Node) => {
      if (
        ts.isCallExpression(inner) &&
        callUsesExport(inner, decisionNames, "setClientDecision") &&
        inner.arguments[2] &&
        ts.isStringLiteral(inner.arguments[2]) &&
        inner.arguments[2].text === "used"
      ) {
              hits.push(`${rel}: stores a decision without what to put back`)
            }
            ts.forEachChild(inner, usedWithoutRestore)
          }
          usedWithoutRestore(node)
        }
      }
      ts.forEachChild(node, checkFunction)
    }
    checkFunction(sf)
  }
  if (
    rel !== SHARED_SAVE &&
    rel !== "lib/client-background/interview-answers.ts" &&
    !rel.endsWith(".selftest.ts")
  ) {
    const handwritten = (node: ts.Node) => {
      if (ts.isPropertyAssignment(node)) {
        const name =
          ts.isIdentifier(node.name) || ts.isStringLiteral(node.name) ? node.name.text : null
        if (name === "clientDecisions" && ts.isObjectLiteralExpression(node.initializer)) {
          for (const prop of node.initializer.properties) {
            if (!ts.isPropertyAssignment(prop)) continue
            const computed = ts.isComputedPropertyName(prop.name)
            const value = prop.initializer
            const writesChoice =
              ts.isObjectLiteralExpression(value) &&
              value.properties.some((inner) => {
                if (ts.isShorthandPropertyAssignment(inner)) return inner.name.text === "choice"
                if (!ts.isPropertyAssignment(inner)) return false
                return (
                  (ts.isIdentifier(inner.name) && inner.name.text === "choice") ||
                  (ts.isStringLiteral(inner.name) && inner.name.text === "choice")
                )
              })
            if (computed && writesChoice) {
              hits.push(`${rel}: client decision written by hand`)
            }
          }
        }
      }
      ts.forEachChild(node, handwritten)
    }
    handwritten(sf)
  }
  if (
    rel !== SHARED_SAVE &&
    rel !== "lib/client-background/interview-answers.ts" &&
    !rel.endsWith(".selftest.ts")
  ) {
    const storesDecision = (node: ts.Node) => {
      if (ts.isCallExpression(node) && callUsesExport(node, savedNames, "setSavedClientDecision")) {
        hits.push(`${rel}: stores a client decision outside the shared save`)
      }
      if (
        ts.isCallExpression(node) &&
        callUsesExport(node, decisionNames, "setClientDecision") &&
        !(ts.isIdentifier(node.expression) && node.expression.text === "setClientDecision")
      ) {
        hits.push(`${rel}: stores a client decision outside the shared save`)
      }
      ts.forEachChild(node, storesDecision)
    }
    storesDecision(sf)
  }
  if (
    !rel.endsWith(".selftest.ts") &&
    !rel.endsWith(".selftest.tsx") &&
    !rel.startsWith("lib/testing/") &&
    (rel.startsWith("app/") || rel.startsWith("components/") || rel.startsWith("lib/"))
  ) {
    if (
      source.includes("@/lib/testing/") ||
      source.includes("lib/testing/") ||
      source.includes("@electric-sql/pglite") ||
      source.includes("jsdom")
    ) {
      hits.push(`${rel}: app code imports the test database`)
    }
  }
  return hits
}

const brokenClear = `
import { clearClientDecision } from "@/lib/client-background/interview-answers"
export function undo(answers: unknown) {
  return clearClientDecision(answers as never, "intake.x.gp")
}
`
const brokenAlias = `
import { clearClientDecision as wipeDecision } from "@/lib/client-background/interview-answers"
export function undo(answers: unknown) {
  return wipeDecision(answers as never, "intake.x.gp")
}
`
const brokenButton = `
export function Line() {
  return <button type="button">Undo</button>
}
`
const brokenBraces = `
export function Line() {
  return <button type="button">{"Undo"}</button>
}
`
const brokenSaved = `
import { setClientDecision } from "@/lib/client-background/interview-answers"
export async function link(tx: { insert: Function; update: Function }) {
  await tx.insert(claims).values({})
  return setClientDecision({} as never, "intake.instance.health_fund", "used", "now")
}
`
const brokenStore = `
import { setSavedClientDecision } from "@/lib/client-background/interview-answers"
export function save(answers: unknown) {
  return setSavedClientDecision(answers as never, "history.entry.x.0", "now", "issue", {
    kind: "history_entry",
    createdIssueId: "issue",
  })
}
`
const brokenTestImport = `
import { startTestDb } from "@/lib/testing/real-db"
export const db = startTestDb
`
const brokenDomImport = `
import { JSDOM } from "jsdom"
export const page = JSDOM
`
const brokenSavedAlias = `
import { setSavedClientDecision as z } from "@/lib/client-background/interview-answers"
export function save(answers: unknown) {
  return z(answers as never, "history.entry.x.0", "now", "issue", {
    kind: "history_entry",
    createdIssueId: "issue",
  })
}
`
const brokenStar = `
import * as answers from "@/lib/client-background/interview-answers"
export function save(value: unknown) {
  return answers.setClientDecision(value as never, "intake.x.gp", "kept", "now")
}
`
const brokenHandwritten = `
export function save(answers: { clientDecisions: Record<string, unknown> }, key: string, choice: string) {
  return {
    ...answers,
    clientDecisions: { ...answers.clientDecisions, [key]: { choice } },
  }
}
`
const correct = `
import { ClientAnswerUndoButton } from "@/components/client-background/client-answer-line"
export function Line() {
  return <ClientAnswerUndoButton disabled={false} onClick={() => {}} />
}
`

assert.ok(
  checkUndoSource("lib/actions/broken.ts", brokenClear).some((hit) => hit.includes("clears a client decision")),
  "clearing a decision outside the shared Undo must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-alias.ts", brokenAlias).some((hit) => hit.includes("clears a client decision")),
  "clearClientDecision imported under another name must be reported"
)
assert.ok(
  checkUndoSource("components/broken-undo.tsx", brokenButton).some((hit) => hit.includes("own Undo")),
  "a page Undo button must be reported"
)
assert.ok(
  checkUndoSource("components/broken-braces.tsx", brokenBraces).some((hit) => hit.includes("own Undo")),
  "Undo in braces must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-saved.ts", brokenSaved).some((hit) =>
    hit.includes("without what to put back")
  ),
  "a saved record stored without restore details must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-store.ts", brokenStore).some((hit) =>
    hit.includes("outside the shared save")
  ),
  "a client decision stored outside the shared save must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-test-db.ts", brokenTestImport).some((hit) =>
    hit.includes("test database")
  ),
  "app code importing the test database must be reported"
)
assert.ok(
  checkUndoSource("components/broken-dom.ts", brokenDomImport).some((hit) =>
    hit.includes("test database")
  ),
  "app code importing the page in memory must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-saved-alias.ts", brokenSavedAlias).some((hit) =>
    hit.includes("outside the shared save")
  ),
  "setSavedClientDecision imported under another name must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-star.ts", brokenStar).some((hit) =>
    hit.includes("outside the shared save")
  ),
  "setClientDecision through import * as must be reported"
)
assert.ok(
  checkUndoSource("lib/actions/broken-handwritten.ts", brokenHandwritten).some((hit) =>
    hit.includes("written by hand")
  ),
  "a client decision written by hand must be reported"
)
console.log("broken setSavedClientDecision alias:", checkUndoSource("lib/actions/broken-saved-alias.ts", brokenSavedAlias).join(" | "))
console.log("broken import * setClientDecision:", checkUndoSource("lib/actions/broken-star.ts", brokenStar).join(" | "))
console.log("broken handwritten client decision:", checkUndoSource("lib/actions/broken-handwritten.ts", brokenHandwritten).join(" | "))
assert.deepEqual(checkUndoSource("components/ok.tsx", correct), [])

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === GUARD) continue
  offenders.push(...checkUndoSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log("client-decision-undo-guard.selftest.ts: ok")
