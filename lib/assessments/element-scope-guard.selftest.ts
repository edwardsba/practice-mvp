/**
 * Guard (AS-10): a query that finds questions by their definition says whose
 * questions it wants. Without that it returns every client's own behavioural
 * targets. Reads code with the shared TypeScript tools (GU-10). No exceptions.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const SCOPE = /\bsharedElementsOnly\(|\bsharedAndInstanceElements\(/
const BY_INSTANCE =
  /\beq\(\s*assessmentElements\.assessmentInstanceId\b|\binArray\(\s*assessmentElements\.assessmentInstanceId\b/
const BY_ID = /\bassessmentElements\.assessmentElementId\b/

/** The whole `db.select()…` chain a call sits in. */
function wholeChain(node: ts.Node): string {
  let current = node
  while (
    ts.isPropertyAccessExpression(current.parent) ||
    (ts.isCallExpression(current.parent) && current.parent.expression === current)
  ) {
    current = current.parent
  }
  return current.getText()
}

function scopeFaults(rel: string, source: string): string[] {
  if (!source.includes("assessmentElements") && !source.includes("assessmentOptions")) return []
  const parsed = parseSource(rel, source)
  const faults: string[] = []
  const report = (node: ts.Node, why: string) => {
    const { line } = parsed.sf.getLineAndCharacterOfPosition(node.getStart())
    faults.push(`${rel}:${line + 1}: ${why}`)
  }

  visit(parsed.sf, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return
    const name = node.expression.name.text
    const table = node.arguments[0]?.getText() ?? ""

    if (name === "from" && table === "assessmentElements") {
      const chain = wholeChain(node)
      const wheres = chain.slice(chain.indexOf(".from("))
      if (![SCOPE, BY_INSTANCE, BY_ID].some((rule) => rule.test(wheres))) {
        report(node, "questions are read without saying whose")
      }
    }
    if (/^(inner|left|right|full)Join$/.test(name) && table === "assessmentElements") {
      const on = node.arguments[1]?.getText() ?? ""
      if (![SCOPE, BY_INSTANCE, BY_ID].some((rule) => rule.test(on))) {
        report(node, "questions are joined without saying whose")
      }
    }
    if (name === "where") {
      const condition = node.arguments[0]?.getText() ?? ""
      if (
        /\bassessmentOptions\.assessmentDefinitionId\b/.test(condition) &&
        !/\bassessmentOptions\.assessmentElementId\b/.test(condition)
      ) {
        report(node, "answers are read for a whole definition, not for its questions")
      }
    }
  })
  return faults
}

// Broken examples, planted: each must be caught.
const PLANTS: Array<[string, string]> = [
  [
    "loader by definition",
    `const r = db.select().from(assessmentElements).where(eq(assessmentElements.assessmentDefinitionId, id)).orderBy(x)`,
  ],
  [
    "count with no definition",
    `const r = db.select().from(assessmentElements).where(eq(assessmentElements.isActive, true)).groupBy(x)`,
  ],
  [
    "join by definition",
    `const r = db.select().from(assessmentDefinitions).leftJoin(assessmentElements, eq(assessmentElements.assessmentDefinitionId, assessmentDefinitions.assessmentDefinitionId))`,
  ],
  [
    "options by definition",
    `const r = db.select().from(assessmentOptions).where(eq(assessmentOptions.assessmentDefinitionId, id))`,
  ],
]
for (const [name, source] of PLANTS) {
  assert.equal(scopeFaults("plant.ts", source).length, 1, `${name} must be caught`)
  console.log("planted fault caught:", name)
}
assert.deepEqual(
  scopeFaults(
    "good.ts",
    `const r = db.select().from(assessmentElements).where(and(eq(assessmentElements.assessmentDefinitionId, id), sharedElementsOnly()))`
  ),
  []
)

const faults = walkRepoFiles(["app", "lib", "components"])
  .filter((rel) => !rel.includes(".selftest."))
  .flatMap((rel) => scopeFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
assert.deepEqual(faults, [], `Say whose questions:\n${faults.join("\n")}`)
console.log("element-scope-guard.selftest.ts: ok")
