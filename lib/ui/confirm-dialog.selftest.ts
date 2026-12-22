/**
 * Guard (PN-4, PN-5): no browser confirm or alert under app/, components/ or lib/.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, parseSource, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const AGENTS_HINT =
  "Read docs/design-guide.md — PN-4 No browser pop-ups; PN-5 One confirm dialog."

const ALLOWLIST: Record<string, string> = {}

export function checkConfirmSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const declared = new Set<string>()
  visit(parsed.sf, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) declared.add(node.name.text)
    if (ts.isParameter(node) && ts.isIdentifier(node.name)) declared.add(node.name.text)
    if (ts.isFunctionDeclaration(node) && node.name) declared.add(node.name.text)
  })
  visit(parsed.sf, (node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      (node.name.text === "confirm" || node.name.text === "alert" || node.name.text === "prompt")
    ) {
      const host = node.expression
      if (
        (ts.isIdentifier(host) && (host.text === "window" || host.text === "globalThis" || host.text === "self")) ||
        host.kind === ts.SyntaxKind.ThisKeyword
      ) {
        hits.push(`${rel}: ${node.name.text}`)
      }
    }
    if (
      ts.isIdentifier(node) &&
      (node.text === "confirm" || node.text === "alert" || node.text === "prompt") &&
      !declared.has(node.text)
    ) {
      const parent = node.parent
      if (!(ts.isPropertyAccessExpression(parent) && parent.name === node)) {
        hits.push(`${rel}: ${node.text}`)
      }
    }
  })
  return [...new Set(hits)]
}

const brokenBare = `export function ask() { return confirm("Sure?") }`
const brokenGlobal = `export function ask() { return globalThis.alert("Hi") }`
const brokenWindow = `export function ask() { return window.confirm("Sure?") }`
const brokenAlias = `export function ask() { const ask = window.confirm; return ask }`
const brokenPrompt = `export function ask() { return prompt("Name") }`
const correct = `export function ask() { return "Sure?" }`

assert.ok(checkConfirmSource("components/broken.tsx", brokenBare).some((h) => h.includes("confirm")))
assert.ok(checkConfirmSource("components/broken.tsx", brokenGlobal).some((h) => h.includes("alert")))
assert.ok(checkConfirmSource("components/broken.tsx", brokenWindow).some((h) => h.includes("confirm")))
assert.ok(checkConfirmSource("components/broken.tsx", brokenAlias).some((h) => h.includes("confirm")))
assert.ok(checkConfirmSource("components/broken.tsx", brokenPrompt).some((h) => h.includes("prompt")))
assert.deepEqual(checkConfirmSource("components/ok.tsx", correct), [])
console.log("broken confirm():", checkConfirmSource("components/broken.tsx", brokenBare).join(" | "))
console.log("broken globalThis.alert():", checkConfirmSource("components/broken.tsx", brokenGlobal).join(" | "))

const offenders: { path: string; matches: string[] }[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/confirm-dialog.selftest.ts") continue
  if (ALLOWLIST[rel]) continue
  const matches = checkConfirmSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
  if (matches.length) offenders.push({ path: rel, matches })
}

assert.deepEqual(
  offenders,
  [],
  `confirm / alert under app/, components/ or lib/ (use ConfirmDialog — PN-5):\n${offenders
    .map((o) => `  - ${o.path}: ${o.matches.join(", ")}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log("ok — no unexpected confirm / alert")

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
}
console.log(`ok — ${Object.keys(ALLOWLIST).length} allow-list entries have reasons`)
