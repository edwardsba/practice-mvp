/**
 * Guard (PV-2): console output goes through lib/log-error.ts.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

export function checkLogSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (rel.startsWith("lib/testing/")) return []
  if (rel === "lib/log-error.ts") return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  visit(parsed.sf, (node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "console"
    ) {
      hits.push(`${rel}: console.${node.name.text}`)
    }
  })
  return [...new Set(hits)]
}

const broken = `
export function save(error: unknown) {
  console.error("save failed", error)
}
`
const brokenWarn = `
export function save() {
  console.warn("missing row")
}
`
const correct = `
import { logError } from "@/lib/log-error"
export function save(error: unknown) {
  logError("save failed", error)
}
`

assert.ok(checkLogSource("lib/broken.ts", broken).length > 0)
assert.ok(checkLogSource("lib/broken-warn.ts", brokenWarn).length > 0)
assert.deepEqual(checkLogSource("lib/ok.ts", correct), [])
assert.deepEqual(checkLogSource("lib/example.selftest.ts", broken), [])
assert.deepEqual(checkLogSource("components/example.selftest.tsx", broken), [])
console.log("broken console.error:", checkLogSource("lib/broken.ts", broken).join(" | "))
console.log("broken console.warn:", checkLogSource("lib/broken-warn.ts", brokenWarn).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkLogSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Log guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("log-error-guard.selftest.ts: ok")
