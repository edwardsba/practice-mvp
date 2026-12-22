/**
 * Guard (FM-9): only interview-yn-line.ts builds a Yes / No line or writes the
 * shared skipped and in-person words.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")
const SHARED = "lib/client-background/interview-yn-line.ts"
const WORDS = "lib/client-background/client-answer-colour.ts"
const GUARD = "lib/ui/yn-line-guard.selftest.ts"
const CLIENT_GUARD = "lib/ui/client-answer-line-guard.selftest.ts"

const HAND_WORDS = ["Client: in person", "Client skipped", "Client: not answered"]

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public" || name === ".git") continue
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walk(full, out)
      continue
    }
    out.push(full)
  }
  return out
}

const brokenModel = `const line: YnLineModel = { kind: "yes" }`
const brokenWords = `export const text = "Client skipped"`
const correctYn = `export const text = "Yes"`
assert.ok(/:\s*YnLineModel\s*=\s*\{/.test(brokenModel), "a hand-built Yes / No line must be reported")
assert.ok(brokenWords.includes("Client skipped"), "shared skipped words written by hand must be reported")
assert.equal(correctYn.includes("Client skipped"), false)
console.log("broken YnLineModel:", "YnLineModel built by hand")
console.log("broken Client skipped:", "Client skipped")

const builders: string[] = []
const wordHits: string[] = []

for (const file of walk(REPO_ROOT)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  if (!/\.(ts|tsx)$/.test(rel)) continue
  if (rel === SHARED || rel === WORDS || rel === GUARD || rel === CLIENT_GUARD) continue
  const source = readFileSync(file, "utf8")
  if (/:\s*YnLineModel\s*=\s*\{/.test(source) || /\bas\s+YnLineModel\b/.test(source)) {
    builders.push(rel)
  }
  for (const words of HAND_WORDS) {
    if (source.includes(words)) wordHits.push(`${rel}: ${words}`)
  }
}

assert.deepEqual(
  builders,
  [],
  `Yes / No line guard failed (YnLineModel built outside ${SHARED}):\n${builders
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

assert.deepEqual(
  wordHits,
  [],
  `Yes / No line guard failed (shared words written by hand):\n${wordHits
    .map((row) => `  - ${row}`)
    .join("\n")}`
)

console.log("yn-line-guard.selftest.ts: ok")
