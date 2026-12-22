/**
 * Guard (PH-7): dialogs and panels use dvh, never vh. Also no h-screen / min-h-screen.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectAllStringParts,
  collectClassNames,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const AGENTS_HINT = "Read docs/design-guide.md — PH-7 Pop-ups fit the visible screen."

const ALLOWLIST: Record<string, string> = {}

const VH_ARBITRARY = /\[[^\]]*(?<![dsl])vh[^\]]*\]/g
const BARE_100VH = /(?<![\w-])100vh(?![\w-])/g
const SCREEN = /(?:^|\s)(?:min-)?h-screen(?:\s|$)/

export function checkViewportSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  const parsed = parseSource(rel, source)
  const parts = [...collectAllStringParts(parsed), ...collectClassNames(parsed).values]
  const hits: string[] = []
  for (const part of parts) {
    hits.push(...(part.match(VH_ARBITRARY) ?? []))
    hits.push(...(part.match(BARE_100VH) ?? []))
    if (SCREEN.test(` ${part} `) || /(?:^|\s)(?:min-)?h-screen(?:\s|$)/.test(part)) {
      hits.push(part.includes("min-h-screen") ? "min-h-screen" : "h-screen")
    }
  }
  return [...new Set(hits)].map((hit) => `${rel}: ${hit}`)
}

const brokenH = `export function Page() { return <div className="h-screen" /> }`
const brokenMin = `export function Page() { return <div className="min-h-screen" /> }`
const brokenVh = `export function Page() { return <div className="h-[100vh]" /> }`
const correct = `export function Page() { return <div className="h-dvh" /> }`

assert.ok(checkViewportSource("components/broken.tsx", brokenH).some((h) => h.includes("h-screen")))
assert.ok(checkViewportSource("components/broken.tsx", brokenMin).some((h) => h.includes("min-h-screen")))
assert.ok(checkViewportSource("components/broken.tsx", brokenVh).some((h) => h.includes("vh")))
assert.deepEqual(checkViewportSource("components/ok.tsx", correct), [])
console.log("broken h-screen:", checkViewportSource("components/broken.tsx", brokenH).join(" | "))
console.log("broken min-h-screen:", checkViewportSource("components/broken.tsx", brokenMin).join(" | "))

const offenders: { path: string; matches: string[] }[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  if (ALLOWLIST[rel]) continue
  const matches = checkViewportSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))
  if (matches.length) offenders.push({ path: rel, matches })
}

assert.deepEqual(
  offenders,
  [],
  `Classic vh or screen height under app/ or components/ (use dvh — PH-7):\n${offenders
    .map((o) => `  - ${o.path}: ${o.matches.join(", ")}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log("ok — no unexpected vh or screen viewport units under app/ or components/")

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
}
console.log(`ok — ${Object.keys(ALLOWLIST).length} allow-list entries have reasons`)
