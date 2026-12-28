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
  /\b(?:eq|inArray)\(\s*assessmentElements\.assessmentInstanceId\b/
const BY_ID =
  /\b(?:eq|inArray)\([^()]*\bassessment(?:Elements|Options)\.assessmentElementId\b/
const BY_DEFINITION =
  /\bassessment(?:Elements|Options)\.assessmentDefinitionId\b/

/** The calls of one `db.select()…` chain, by name, from any call inside it. */
function chainCalls(node: ts.CallExpression): ts.CallExpression[] {
  let top: ts.Node = node
  while (
    ts.isPropertyAccessExpression(top.parent) ||
    (ts.isCallExpression(top.parent) && top.parent.expression === top)
  ) {
    top = top.parent
  }
  const calls: ts.CallExpression[] = []
  let current: ts.Node = top
  while (ts.isCallExpression(current) || ts.isPropertyAccessExpression(current)) {
    if (ts.isCallExpression(current)) calls.push(current)
    current = current.expression
  }
  return calls
}

const callName = (call: ts.CallExpression) =>
  ts.isPropertyAccessExpression(call.expression) ? call.expression.name.text : ""

function scopeFaults(rel: string, source: string): string[] {
  if (!/assessmentElements|assessmentOptions/.test(source)) return []
  const parsed = parseSource(rel, source)
  const faults: string[] = []
  const report = (node: ts.Node, why: string) => {
    const { line } = parsed.sf.getLineAndCharacterOfPosition(node.getStart())
    faults.push(`${rel}:${line + 1}: ${why}`)
  }

  visit(parsed.sf, (node) => {
    if (
      ts.isImportSpecifier(node) &&
      /^assessment(Elements|Options)$/.test(node.propertyName?.text ?? "")
    ) {
      report(node, "the questions table is imported under another name")
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      /\.query\.assessment(Elements|Options)$/.test(node.getText())
    ) {
      report(node, "questions are read with db.query, which this guard can't follow")
    }
    if (!ts.isCallExpression(node)) return
    const name = callName(node)
    const table = node.arguments[0]?.getText() ?? ""
    const from = name === "from"
    const joins = /^(inner|left|right|full)Join$/.test(name)
    if ((!from && !joins) || !/^assessment(Elements|Options)$/.test(table)) return

    const chain = chainCalls(node)
    const where = chain
      .filter((call) => callName(call) === "where")
      .map((call) => call.arguments[0]?.getText() ?? "")
      .join(" ")
    const on = joins ? (node.arguments[1]?.getText() ?? "") : ""
    const conditions = `${where} ${on}`
    if (SCOPE.test(conditions) || BY_INSTANCE.test(conditions)) return

    // Named questions, or the questions of answers already chosen, are safe.
    // Finding them by definition is not, whatever else the query mentions.
    const chosen = from ? BY_ID.test(where) : BY_ID.test(on)
    const byDefinition = from
      ? !BY_ID.test(where)
      : BY_DEFINITION.test(where) && !BY_ID.test(where)
    if (!chosen || byDefinition) report(node, "questions are read without saying whose")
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
    "definition, sorted by id",
    `const r = db.select().from(assessmentElements).where(eq(assessmentElements.assessmentDefinitionId, id)).orderBy(assessmentElements.assessmentElementId)`,
  ],
  [
    "definition, joined to options by id",
    `const r = db.select().from(assessmentElements).innerJoin(assessmentOptions, eq(assessmentOptions.assessmentElementId, assessmentElements.assessmentElementId)).where(and(eq(assessmentElements.assessmentDefinitionId, id), eq(assessmentElements.isActive, true)))`,
  ],
  [
    "options joined to questions by definition",
    `const r = db.select().from(assessmentOptions).innerJoin(assessmentElements, eq(assessmentOptions.assessmentElementId, assessmentElements.assessmentElementId)).where(eq(assessmentElements.assessmentDefinitionId, id))`,
  ],
  ["another name", `import { assessmentElements as els } from "@/db/schema"`],
  ["db.query", `const r = db.query.assessmentElements.findMany({})`],
  [
    "options by definition",
    `const r = db.select().from(assessmentOptions).where(eq(assessmentOptions.assessmentDefinitionId, id))`,
  ],
]
for (const [name, source] of PLANTS) {
  assert.equal(scopeFaults("plant.ts", source).length > 0, true, `${name} must be caught`)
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
