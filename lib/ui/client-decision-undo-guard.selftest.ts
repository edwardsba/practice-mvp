/**
 * Guard (MD.1.3, GU-10): only the shared Undo clears a client decision,
 * and only the shared Undo button is drawn.
 * Reads repo files only. Broken examples are checked in this test.
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import ts from "typescript"

const REPO_ROOT = join(import.meta.dirname, "../..")
const SHARED_UNDO = "lib/client-background/undo-client-decision.ts"
const SHARED_BUTTON = "components/client-background/client-answer-line.tsx"
const GUARD = "lib/ui/client-decision-undo-guard.selftest.ts"

export function checkUndoSource(rel: string, source: string): string[] {
  const sf = ts.createSourceFile(
    rel,
    source,
    ts.ScriptTarget.Latest,
    true,
    rel.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  )
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    if (
      rel !== SHARED_UNDO &&
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "clearClientDecision"
    ) {
      hits.push(`${rel}: clears a client decision outside the shared Undo`)
    }
    if (rel !== SHARED_BUTTON && rel.startsWith("app/") || (rel !== SHARED_BUTTON && rel.startsWith("components/"))) {
      if (ts.isJsxText(node) && node.text.trim() === "Undo") {
        hits.push(`${rel}: page draws its own Undo button`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return hits
}

const brokenClear = `
import { clearClientDecision } from "@/lib/client-background/interview-answers"
export function undo(answers: unknown) {
  return clearClientDecision(answers as never, "intake.x.gp")
}
`
const brokenButton = `
export function Line() {
  return <button type="button">Undo</button>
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
  checkUndoSource("components/broken-undo.tsx", brokenButton).some((hit) => hit.includes("own Undo")),
  "a page Undo button must be reported"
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
