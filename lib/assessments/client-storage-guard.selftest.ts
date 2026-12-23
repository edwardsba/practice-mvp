/**
 * Guard (PV-4): no client form or assessment component writes to localStorage
 * or sessionStorage. Searches `app/q` and `components/assessments`.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const STORAGE_PATTERN = /\b(?:localStorage|sessionStorage)\b/

function walkTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public") {
      continue
    }
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkTs(full, out)
      continue
    }
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

const scopes = [
  join(REPO_ROOT, "app/q"),
  join(REPO_ROOT, "components/assessments"),
]

const brokenStorage = `export function save() { localStorage.setItem("answers", "x") }`
const correctStorage = `export function save() { return "answers" }`
assert.ok(STORAGE_PATTERN.test(brokenStorage), "localStorage in a client form must be reported")
assert.equal(STORAGE_PATTERN.test(correctStorage), false)
console.log("broken localStorage:", "localStorage")

const offenders: string[] = []
for (const scope of scopes) {
  for (const file of walkTs(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    const source = readFileSync(file, "utf8")
    if (STORAGE_PATTERN.test(source)) {
      offenders.push(rel)
    }
  }
}

assert.deepEqual(
  offenders,
  [],
  `Browser storage (localStorage / sessionStorage) found in client forms / assessments (violates PV-4):\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}`
)
console.log("ok — no localStorage or sessionStorage in app/q or components/assessments")
console.log("\nclient-storage-guard.selftest.ts: ok")
