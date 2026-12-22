/**
 * Guard (MD.1.3, MD.1.4, GU-10): only the shared Undo clears a client decision,
 * only the shared Undo button is drawn, and a choice that saved a record
 * stores what to put back.
 * Reads repo files only. Broken examples are checked in this test.
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import ts from "typescript"

const REPO_ROOT = join(import.meta.dirname, "../..")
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
  const sf = ts.createSourceFile(
    rel,
    source,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const hits: string[] = []
  const clearNames = new Set<string>()
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && node.importClause?.namedBindings && ts.isNamedImports(node.importClause.namedBindings)) {
      for (const spec of node.importClause.namedBindings.elements) {
        const imported = spec.propertyName?.text ?? spec.name.text
        if (imported === "clearClientDecision") clearNames.add(spec.name.text)
      }
    }
    if (
      rel !== SHARED_UNDO &&
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      clearNames.has(node.expression.text)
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
              ts.isIdentifier(inner.expression) &&
              inner.expression.text === "setClientDecision" &&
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
    const storesDecision = (node: ts.Node) => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "setSavedClientDecision"
      ) {
        hits.push(`${rel}: stores a client decision outside the shared save`)
      }
      ts.forEachChild(node, storesDecision)
    }
    storesDecision(sf)
  }
  if (
    !rel.endsWith(".selftest.ts") &&
    !rel.startsWith("lib/testing/") &&
    (rel.startsWith("app/") || rel.startsWith("components/") || rel.startsWith("lib/"))
  ) {
    if (
      source.includes("@/lib/testing/") ||
      source.includes("lib/testing/") ||
      source.includes("@electric-sql/pglite")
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
assert.deepEqual(checkUndoSource("components/ok.tsx", correct), [])

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public" || name === ".git") continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) walk(full, out)
    else if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

const offenders: string[] = []
for (const file of [
  ...walk(join(REPO_ROOT, "app")),
  ...walk(join(REPO_ROOT, "components")),
  ...walk(join(REPO_ROOT, "lib")),
]) {
  const rel = relative(REPO_ROOT, file).replaceAll("\\", "/")
  if (rel === GUARD) continue
  offenders.push(...checkUndoSource(rel, readFileSync(file, "utf8")))
}
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log("client-decision-undo-guard.selftest.ts: ok")
