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
const DATE_FORMAT_TEXT = /MM\/YYYY|DD\/MM|YYYY/
function hasDatePart(value: string): boolean {
  return value.split(/[^A-Za-z]+/).some((part) => /^(year|month|day|age)$/i.test(part))
}

function openingTags(source: string, tag: string): string[] {
  const pattern = new RegExp(`<${tag}\\b[\\s\\S]*?>`, "g")
  return source.match(pattern) ?? []
}

function attr(tag: string, name: string): string {
  const match = new RegExp(`\\b${name}=["']([^"']*)["']`).exec(tag)
  return match?.[1] ?? ""
}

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

  if (rel.startsWith("components/shared/date-fields/")) continue
  if (rel.endsWith(".tsx") && rel !== "components/ui/input.tsx") {
    if (RAW_DATE_TIME.test(source)) {
      offenders.push(`${rel}: raw date or time input`)
    }
    if (PLACEHOLDER.test(source)) {
      offenders.push(`${rel}: YYYY or DD placeholder`)
    }
  }

  if (/\.(?:ts|tsx)$/.test(rel)) {
    for (const tag of [...openingTags(source, "Input"), ...openingTags(source, "input")]) {
      if (!/\btype=["']number["']/.test(tag)) continue
      const name = `${attr(tag, "name")} ${attr(tag, "id")} ${attr(tag, "aria-label")}`
      if (hasDatePart(name)) {
        offenders.push(`${rel}: number input used as a date part`)
      }
    }
    for (const tag of openingTags(source, "select")) {
      const name = `${attr(tag, "name")} ${attr(tag, "aria-label")}`
      if (hasDatePart(name)) {
        offenders.push(`${rel}: select used as a date part`)
      }
    }
    const placeholders = source.match(/placeholder=["'][^"']*["']/g) ?? []
    const questions = source.match(/questionText:\s*["'][^"']*["']/g) ?? []
    for (const text of [...placeholders, ...questions]) {
      if (DATE_FORMAT_TEXT.test(text)) {
        offenders.push(`${rel}: date format in a placeholder or question`)
      }
    }
  }
}

const dateOfBirthSource = readFileSync(
  join(REPO_ROOT, "components/shared/date-fields/date-of-birth-field.tsx"),
  "utf8"
)
if (dateOfBirthSource.includes('inputMode="numeric"')) {
  offenders.push('components/shared/date-fields/date-of-birth-field.tsx: inputMode="numeric"')
}

const flexibleDateSource = readFileSync(
  join(REPO_ROOT, "components/shared/date-fields/flexible-date-field.tsx"),
  "utf8"
)
if (/<(?:input|Input)\b/.test(flexibleDateSource)) {
  offenders.push("components/shared/date-fields/flexible-date-field.tsx: text or number input for the year")
}

const dateFieldsDir = join(REPO_ROOT, "components/shared/date-fields")
for (const name of readdirSync(dateFieldsDir)) {
  if (!/\.(ts|tsx)$/.test(name)) continue
  const rel = `components/shared/date-fields/${name}`
  const source = readFileSync(join(dateFieldsDir, name), "utf8")
  if (source.includes("(optional)")) {
    offenders.push(`${rel}: (optional) in a date field`)
  }
  if (source.includes("⇄")) {
    offenders.push(`${rel}: Year ⇄ Age character`)
  }
  if (source.includes("bg-muted")) {
    offenders.push(`${rel}: bg-muted on an editable date control`)
  }
}

const designGuide = readFileSync(join(REPO_ROOT, "docs/design-guide.md"), "utf8")
if (!designGuide.includes("DT-8")) {
  offenders.push("docs/design-guide.md: DT-8 missing")
}

assert.deepEqual(offenders, [], `Date field guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("date-fields-guard.selftest.ts: ok")
