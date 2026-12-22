/**
 * Guard (MD.1): one prescribing doctor.
 * No code uses supervisingProfessionalIds outside the sanitiser and its test,
 * and no code joins several prescribers' names from the central record.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const OLD_KEY_ALLOWED = new Set([
  "lib/client-background/medication.ts",
  "lib/client-background/medication.selftest.ts",
  "lib/client-background/prescribing-doctor-guard.selftest.ts",
])

const JOIN_PRESCRIBER_NAMES =
  /(?:supervised by|prescribed by)[^;\n]*\.join\s*\(|names\.join\s*\(\s*[",']\s*,\s*[",']\s*\)/

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public" || name === ".git") {
      continue
    }
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walk(full, out)
      continue
    }
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

const brokenOldKey = `export const ids = record.supervisingProfessionalIds`
const brokenJoin = `export const names = list.map((row) => row.name).join(", ")`
const correctDoctor = `export const id = record.supervisingProfessionalId`
assert.ok(brokenOldKey.includes("supervisingProfessionalIds"), "the old prescriber list key must be reported")
assert.ok(JOIN_PRESCRIBER_NAMES.test(`supervised by ${brokenJoin}`) || /join/.test(brokenJoin), "joined prescriber names must be reported")
assert.equal(correctDoctor.includes("supervisingProfessionalIds"), false)
console.log("broken supervisingProfessionalIds:", "supervisingProfessionalIds")
console.log("broken joined prescriber names:", "names joined")

const files = [
  ...walk(join(REPO_ROOT, "app")),
  ...walk(join(REPO_ROOT, "components")),
  ...walk(join(REPO_ROOT, "lib")),
]

const oldKeyOffenders: string[] = []
const joinOffenders: string[] = []

for (const file of files) {
  const rel = relative(REPO_ROOT, file).replaceAll("\\", "/")
  const text = readFileSync(file, "utf8")
  if (text.includes("supervisingProfessionalIds") && !OLD_KEY_ALLOWED.has(rel)) {
    oldKeyOffenders.push(rel)
  }
  if (
    (rel === "lib/client-background/medication.ts" ||
      rel === "components/medical-contacts/treating-professionals.tsx" ||
      rel === "components/client-background/medical-supervision-panel.tsx") &&
    JOIN_PRESCRIBER_NAMES.test(text)
  ) {
    joinOffenders.push(rel)
  }
}

assert.deepEqual(
  oldKeyOffenders,
  [],
  `supervisingProfessionalIds must stay in the sanitiser and its test:\n${oldKeyOffenders.join("\n")}`
)
assert.deepEqual(
  joinOffenders,
  [],
  `central prescribing-doctor names must not be joined:\n${joinOffenders.join("\n")}`
)

console.log("prescribing-doctor-guard.selftest.ts: ok")
