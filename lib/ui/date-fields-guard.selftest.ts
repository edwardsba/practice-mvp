/**
 * Guard (DT-7): date and time entry uses the shared date fields.
 * Reads repo files only (no database).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const RAW_DATE_TIME = /type=["'](?:date|time|datetime-local)["']/
const PLACEHOLDER = /placeholder=["'](?:YYYY|DD)["']/
const NO_ARG_BUILDER = /buildAppointmentTimeOptions\(\s*\)/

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

const offenders: string[] = []

for (const file of walk(REPO_ROOT)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  if (rel.startsWith("docs/cursor-reports/")) continue
  if (rel === "lib/ui/date-fields-guard.selftest.ts") continue
  if (rel.endsWith(".tsbuildinfo")) continue
  if (!/\.(ts|tsx|js|jsx|md|css)$/.test(rel)) continue
  const source = readFileSync(file, "utf8")

  if (source.includes("PartialDatePicker")) {
    offenders.push(`${rel}: PartialDatePicker`)
  }
  if (source.includes("lib/client-background/partial-date")) {
    offenders.push(`${rel}: old partial-date path`)
  }
  if (NO_ARG_BUILDER.test(source)) {
    offenders.push(`${rel}: buildAppointmentTimeOptions() with no argument`)
  }

  if (!rel.endsWith(".tsx")) continue
  if (rel.startsWith("components/shared/date-fields/")) continue
  if (rel === "components/ui/input.tsx") continue
  if (RAW_DATE_TIME.test(source)) {
    offenders.push(`${rel}: raw date or time input`)
  }
  if (PLACEHOLDER.test(source)) {
    offenders.push(`${rel}: YYYY or DD placeholder`)
  }
}

const dateOfBirthSource = readFileSync(
  join(REPO_ROOT, "components/shared/date-fields/date-of-birth-field.tsx"),
  "utf8"
)
if (dateOfBirthSource.includes('inputMode="numeric"')) {
  offenders.push('components/shared/date-fields/date-of-birth-field.tsx: inputMode="numeric"')
}

assert.deepEqual(offenders, [], `Date field guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("date-fields-guard.selftest.ts: ok")
