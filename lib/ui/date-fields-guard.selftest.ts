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
  collectImports,
  collectJsxElements,
  parseSource,
  resolveAllStaticStrings,
  ts,
  visit,
  walkRepo,
} from "@/lib/ui/guard-tools"

function hasDatePart(value: string): boolean {
  return value.split(/[^A-Za-z]+/).some((part) => /^(year|month|day|age)$/i.test(part))
}

function known(element: ReturnType<typeof collectJsxElements>[number], name: string): string {
  const value = attribute(element, name)
  return value.status === "known" ? value.value : ""
}

const DATE_INPUT_TYPES = new Set(["date", "time", "datetime-local", "month", "week"])

/** Only these may build a month of days. Everything else uses MonthGrid (DT-8, DT-9). */
const GRID_OWNERS = ["lib/calendar/", "lib/dates/", "components/calendar/", "app/calendar/"]
const MONTH_GRID_FILE = "components/shared/date-fields/month-grid.tsx"
const GRID_SUMS = new Set([
  "eachDayOfInterval",
  "eachWeekOfInterval",
  "startOfMonth",
  "endOfMonth",
  "startOfWeek",
  "endOfWeek",
  "getDaysInMonth",
])
const GRID_PARTS = new Set(["getMonthGridDays", "getWeekDays", "WEEKDAY_LABELS", "WEEKDAY_LETTERS"])

function mayBuildGrid(rel: string): boolean {
  return rel === MONTH_GRID_FILE || GRID_OWNERS.some((prefix) => rel.startsWith(prefix))
}

function stringsOf(expr: ts.Expression, parsed: ReturnType<typeof parseSource>): string[] {
  const resolved = resolveAllStaticStrings(expr, parsed)
  if (resolved.status === "known") return resolved.values
  const found: string[] = []
  visit(expr, (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) found.push(node.text)
  })
  return found
}

function propertyName(name: ts.PropertyName): string {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : ""
}

export function checkDateFieldsSource(rel: string, source: string): string[] {
  const hits: string[] = []
  if (rel.startsWith("docs/cursor-reports/")) return hits
  if (rel.endsWith(".tsbuildinfo")) return hits

  if (source.includes("PartialDatePicker")) hits.push(`${rel}: PartialDatePicker`)
  if (source.includes("lib/client-background/partial-date")) hits.push(`${rel}: old partial-date path`)

  if (!/\.(ts|tsx|js|jsx|md|css)$/.test(rel)) return hits

  if (rel.endsWith(".css")) {
    if (/input\[type=["']?(?:date|time|datetime-local|month|week)["']?\]/.test(source)) {
      hits.push(`${rel}: styles for the device's own date box`)
    }
    return hits
  }

  if (!/\.(?:ts|tsx|js|jsx)$/.test(rel)) return hits
  const real = parseSource(rel, source)
  const isTest = /\.selftest\.tsx?$/.test(rel)

  if (/buildAppointmentTimeOptions\(\s*\)/.test(source)) {
    hits.push(`${rel}: buildAppointmentTimeOptions() with no argument`)
  }

  // The device's own date, time, month and week boxes fail everywhere: on any element, chosen in code, or spread in.
  if (!isTest) {
    for (const element of collectJsxElements(real)) {
      const type = attribute(element, "type")
      if (type.status === "known" && DATE_INPUT_TYPES.has(type.value)) {
        hits.push(`${rel}: type="${type.value}" on ${element.realName}`)
      }
    }
    visit(real.sf, (node) => {
      if (ts.isJsxAttribute(node) && node.name.getText() === "type" && node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
        const values = stringsOf(node.initializer.expression, real)
        for (const value of values) if (DATE_INPUT_TYPES.has(value)) hits.push(`${rel}: type="${value}" chosen in code`)
      }
      if (ts.isPropertyAssignment(node) && propertyName(node.name) === "type") {
        for (const value of stringsOf(node.initializer, real)) {
          if (DATE_INPUT_TYPES.has(value)) hits.push(`${rel}: type "${value}" set in an object or spread`)
        }
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isPropertyAccessExpression(node.left) &&
        node.left.name.text === "type"
      ) {
        for (const value of stringsOf(node.right, real)) {
          if (DATE_INPUT_TYPES.has(value)) hits.push(`${rel}: .type = "${value}"`)
        }
      }
      if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "setAttribute" &&
        node.arguments.length >= 2
      ) {
        const [name, value] = node.arguments
        if (stringsOf(name!, real).includes("type")) {
          for (const item of stringsOf(value!, real)) {
            if (DATE_INPUT_TYPES.has(item)) hits.push(`${rel}: setAttribute("type", "${item}")`)
          }
        }
      }
    })
  }

  // One month grid: the shared MonthGrid. Nobody else builds a month of days.
  if (!isTest && !mayBuildGrid(rel)) {
    for (const binding of collectImports(real)) {
      if (/^date-fns(\/|$)/.test(binding.specifier) && GRID_SUMS.has(binding.imported)) {
        hits.push(`${rel}: ${binding.imported} builds a day grid outside the calendar and MonthGrid`)
      }
      if (GRID_PARTS.has(binding.imported)) {
        hits.push(`${rel}: ${binding.imported} used for a second month grid`)
      }
    }
    for (const element of collectJsxElements(real)) {
      const role = attribute(element, "role")
      if (role.status === "known" && role.value === "grid") hits.push(`${rel}: a hand-built day grid (role="grid")`)
    }
  }

  if (/\bdayLabel\b/.test(source) && !isTest) hits.push(`${rel}: dayLabel setting (days read 5, not 05)`)

  if (rel.endsWith(".tsx") && !isTest) {
    for (const element of collectJsxElements(real)) {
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
    const questionTexts = [...source.matchAll(/questionText:\s*["']([^"']*)["']/g)].map((m) => m[1] ?? "")
    for (const text of questionTexts) {
      if (/MM\/YYYY|DD\/MM|YYYY/.test(text)) hits.push(`${rel}: date format in a placeholder or question`)
    }
  }

  return [...new Set(hits)]
}

// Broken examples, each planted in an in-memory copy of a real file. Nothing is written to disk.
const plants: Array<{ name: string; host: string; code: string; expect: string }> = [
  { name: "type=\"date\" on input", host: "components/shared/date-fields/date-field.tsx", code: `export function P() { return <input type="date" /> }`, expect: 'type="date" on input' },
  { name: "type=\"time\" in Input", host: "components/ui/input.tsx", code: `export function P() { return <Input type="time" /> }`, expect: 'type="time" on Input' },
  { name: "datetime-local in braces", host: "components/appointments/appointment-form.tsx", code: `export function P() { return <input type={"datetime-local"} /> }`, expect: 'type="datetime-local"' },
  { name: "type=\"month\"", host: "components/funding/claim-form.tsx", code: `export function P() { return <input type="month" /> }`, expect: 'type="month" on input' },
  { name: "type=\"week\"", host: "components/funding/claim-form.tsx", code: `export function P() { return <input type="week" /> }`, expect: 'type="week" on input' },
  { name: "type chosen in code", host: "components/funding/claim-form.tsx", code: `export function P({ wide }: { wide: boolean }) { const kind = wide ? "text" : "date"; return <input type={kind} /> }`, expect: 'type="date" chosen in code' },
  { name: "type spread in", host: "components/ui/input.tsx", code: `const dateProps = { type: "date" }\nexport function P() { return <input {...dateProps} /> }`, expect: 'type "date" set in an object or spread' },
  { name: "type set on the element", host: "components/shared/date-fields/date-picker.tsx", code: `export function p(el: HTMLInputElement) { el.type = "date" }`, expect: '.type = "date"' },
  { name: "type set with setAttribute", host: "components/shared/date-fields/date-picker.tsx", code: `export function p(el: HTMLInputElement) { el.setAttribute("type", "time") }`, expect: 'setAttribute("type", "time")' },
  { name: "type passed to a shared field", host: "components/funding/claim-form.tsx", code: `export function P() { return <TextField type="date" /> }`, expect: 'type="date" on TextField' },
  { name: "device date styles", host: "app/globals.css", code: `input[type="date"] { color: red; }`, expect: "styles for the device's own date box" },
  { name: "second month grid from getMonthGridDays", host: "components/funding/claim-form.tsx", code: `import { getMonthGridDays } from "@/lib/calendar/dates"\nexport const p = getMonthGridDays`, expect: "getMonthGridDays used for a second month grid" },
  { name: "weekday headings for a grid", host: "components/shared/date-fields/date-field.tsx", code: `import { WEEKDAY_LABELS } from "@/lib/dates/format"\nexport const p = WEEKDAY_LABELS`, expect: "WEEKDAY_LABELS used for a second month grid" },
  { name: "day grid from date-fns", host: "components/session-notes/session-date-time-editor.tsx", code: `import { eachDayOfInterval, startOfMonth } from "date-fns"\nexport const p = [eachDayOfInterval, startOfMonth]`, expect: "eachDayOfInterval builds a day grid" },
  { name: "hand-built grid role", host: "components/shared/date-fields/date-picker.tsx", code: `export function P() { return <table role="grid" /> }`, expect: 'a hand-built day grid (role="grid")' },
  { name: "padded day setting", host: "components/shared/date-fields/year-month-day-selects.tsx", code: `export const p = { dayLabel: "padded" }`, expect: "dayLabel setting" },
]
const missed: string[] = []
for (const plant of plants) {
  const hostSource = readFileSync(join(REPO_ROOT, plant.host), "utf8")
  const hits = checkDateFieldsSource(plant.host, `${hostSource}\n${plant.code}\n`)
  const hit = hits.find((row) => row.includes(plant.expect))
  console.log(`broken ${plant.name}: ${hit ? `caught (${hit})` : "MISSED"}`)
  if (!hit) missed.push(plant.name)
}
assert.deepEqual(missed, [], `Plants the date fields guard missed: ${missed.join(", ")}`)

const allowed: Array<[string, string]> = [
  ["components/shared/fields/text-field.tsx", `export function P() { return <input type="hidden" /> }`],
  ["components/shared/fields/text-field.tsx", `export function P({ t }: { t: "text" | "email" }) { return <input type={t} /> }`],
  ["components/shared/date-fields/month-grid.tsx", `import { getMonthGridDays } from "@/lib/calendar/dates"\nexport const p = getMonthGridDays`],
  ["components/calendar/calendar-month-view.tsx", `import { WEEKDAY_LABELS } from "@/lib/dates/format"\nexport const p = WEEKDAY_LABELS`],
  ["lib/calendar/dates.ts", `import { startOfMonth } from "date-fns"\nexport const p = startOfMonth`],
]
for (const [host, code] of allowed) {
  const hostSource = readFileSync(join(REPO_ROOT, host), "utf8")
  assert.deepEqual(checkDateFieldsSource(host, `${hostSource}\n${code}\n`), [], `allowed in ${host}: ${code}`)
}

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
