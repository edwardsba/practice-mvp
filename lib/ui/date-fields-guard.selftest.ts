/**
 * Guard (DT-7, DT-8): date and time entry uses the shared date fields.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  collectJsxElements,
  collectTexts,
  parseSource,
  walkRepo,
} from "@/lib/ui/guard-tools"

function hasDatePart(value: string): boolean {
  return value.split(/[^A-Za-z]+/).some((part) => /^(year|month|day|age)$/i.test(part))
}

function known(element: ReturnType<typeof collectJsxElements>[number], name: string): string {
  const value = attribute(element, name)
  return value.status === "known" ? value.value : ""
}

export function checkDateFieldsSource(rel: string, source: string): string[] {
  const hits: string[] = []
  if (rel.startsWith("docs/cursor-reports/")) return hits
  if (rel.endsWith(".tsbuildinfo")) return hits

  if (source.includes("PartialDatePicker")) hits.push(`${rel}: PartialDatePicker`)
  if (source.includes("lib/client-background/partial-date")) hits.push(`${rel}: old partial-date path`)

  if (!/\.(ts|tsx|js|jsx|md|css)$/.test(rel)) return hits

  if (/\.(?:ts|tsx|js|jsx)$/.test(rel)) {
    const parsed = parseSource(rel.endsWith(".tsx") || rel.endsWith(".jsx") ? rel : `${rel}.tsx`, source)
    // Re-parse with the real name so TS files stay TS.
    const real = parseSource(rel, source)
    const elements = rel.endsWith(".tsx") || rel.endsWith(".jsx") ? collectJsxElements(real) : []
    void parsed

    if (collectTexts(real).some((text) => /buildAppointmentTimeOptions\(\s*\)/.test(text))) {
      hits.push(`${rel}: buildAppointmentTimeOptions() with no argument`)
    }
    // Call expressions for the no-arg builder.
    const visitCalls = (nodeText: string) => nodeText
    void visitCalls
    if (/buildAppointmentTimeOptions\(\s*\)/.test(source) && !rel.endsWith(".md")) {
      // Keep the existing call check; the parser sees the same call.
      hits.push(`${rel}: buildAppointmentTimeOptions() with no argument`)
    }

    if (rel.startsWith("components/shared/date-fields/")) {
      // Shared date fields are checked below as a folder.
    } else if (rel.endsWith(".tsx") && rel !== "components/ui/input.tsx") {
      for (const element of elements) {
        const type = attribute(element, "type")
        if (
          (element.realName === "input" || element.realName === "Input") &&
          type.status === "known" &&
          /^(date|time|datetime-local)$/.test(type.value)
        ) {
          hits.push(`${rel}: raw date or time input`)
        }
        if (
          (element.realName === "input" || element.realName === "Input") &&
          type.status === "unknown" &&
          attribute(element, "type").status === "unknown"
        ) {
          // An unread type on an input is a fields-guard concern; dates stay with known types.
        }
        const placeholder = known(element, "placeholder")
        if (/^(YYYY|DD)/.test(placeholder) || placeholder === "YYYY" || placeholder === "DD") {
          hits.push(`${rel}: YYYY or DD placeholder`)
        }
        if (element.realName === "input" || element.realName === "Input") {
          if (known(element, "type") === "number") {
            const name = `${known(element, "name")} ${known(element, "id")} ${known(element, "aria-label")}`
            if (hasDatePart(name)) hits.push(`${rel}: number input used as a date part`)
          }
        }
        if (element.realName === "select") {
          const name = `${known(element, "name")} ${known(element, "aria-label")}`
          if (hasDatePart(name)) hits.push(`${rel}: select used as a date part`)
        }
        if (placeholder && /MM\/YYYY|DD\/MM|YYYY/.test(placeholder)) {
          hits.push(`${rel}: date format in a placeholder or question`)
        }
      }
      for (const text of collectTexts(real)) {
        if (/questionText:\s*/.test(text)) {
          // question strings are collected as their own text nodes below
        }
      }
      const questionTexts = [...source.matchAll(/questionText:\s*["']([^"']*)["']/g)].map((m) => m[1] ?? "")
      for (const text of questionTexts) {
        if (/MM\/YYYY|DD\/MM|YYYY/.test(text)) hits.push(`${rel}: date format in a placeholder or question`)
      }
    }
  }

  return [...new Set(hits)]
}

const brokenBrace = `export function F() { return <input type={"date"} /> }`
const brokenTime = `export function F() { return <input type="time" /> }`
const correct = `export function F() { return <input type="hidden" /> }`

assert.ok(checkDateFieldsSource("components/broken.tsx", brokenBrace).some((h) => h.includes("raw date")))
assert.ok(checkDateFieldsSource("components/broken.tsx", brokenTime).some((h) => h.includes("raw date")))
assert.deepEqual(
  checkDateFieldsSource("components/ok.tsx", correct).filter((h) => h.includes("raw date")),
  []
)
console.log("broken date type in braces:", checkDateFieldsSource("components/broken.tsx", brokenBrace).join(" | "))

const offenders: string[] = []

for (const rel of walkRepo({ extensions: [".ts", ".tsx", ".js", ".jsx", ".md", ".css"] })) {
  if (rel === "lib/ui/date-fields-guard.selftest.ts") continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  offenders.push(...checkDateFieldsSource(rel, source))
}

const dateOfBirthSource = readFileSync(join(REPO_ROOT, "components/shared/date-fields/date-of-birth-field.tsx"), "utf8")
if (dateOfBirthSource.includes('inputMode="numeric"')) {
  offenders.push('components/shared/date-fields/date-of-birth-field.tsx: inputMode="numeric"')
}

const flexibleDateSource = readFileSync(
  join(REPO_ROOT, "components/shared/date-fields/flexible-date-field.tsx"),
  "utf8"
)
if (collectJsxElements(parseSource("flexible-date-field.tsx", flexibleDateSource)).some((el) => el.realName === "input" || el.realName === "Input")) {
  offenders.push("components/shared/date-fields/flexible-date-field.tsx: text or number input for the year")
}

const dateFieldsDir = join(REPO_ROOT, "components/shared/date-fields")
for (const name of readdirSync(dateFieldsDir)) {
  if (!/\.(ts|tsx)$/.test(name)) continue
  const rel = `components/shared/date-fields/${name}`
  const source = readFileSync(join(dateFieldsDir, name), "utf8")
  if (source.includes("(optional)")) offenders.push(`${rel}: (optional) in a date field`)
  if (source.includes("⇄")) offenders.push(`${rel}: Year ⇄ Age character`)
  if (source.includes("bg-muted")) offenders.push(`${rel}: bg-muted on an editable date control`)
}

const designGuide = readFileSync(join(REPO_ROOT, "docs/design-guide.md"), "utf8")
if (!designGuide.includes("DT-8")) offenders.push("docs/design-guide.md: DT-8 missing")

assert.deepEqual(offenders, [], `Date field guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("date-fields-guard.selftest.ts: ok")
