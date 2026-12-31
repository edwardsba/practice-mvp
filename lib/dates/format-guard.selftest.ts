/**
 * Guard (DT-1): outside lib/dates/, nothing in app/, components/ or lib/
 * turns a date or a time into words. Reads code with the shared TypeScript
 * tools (GU-10). Fails by default and lists every fault.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectImports,
  parseSource,
  ts,
  unwrapExpression,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const DATE_OPTION_KEYS = new Set([
  "day",
  "month",
  "year",
  "weekday",
  "era",
  "hour",
  "minute",
  "second",
  "hour12",
  "hourCycle",
  "dayPeriod",
  "timeZone",
  "timeZoneName",
  "dateStyle",
  "timeStyle",
])

const DATE_NAME = /(date|time|day|month|year|when|expir|created|updated|sent|started|completed|submitted|accepted|At$)/i

const MONTH_WORDS = new Set(
  [
    "january",
    "february",
    "march",
    "april",
    "may",
    "june",
    "july",
    "august",
    "september",
    "october",
    "november",
    "december",
    "jan",
    "feb",
    "mar",
    "apr",
    "jun",
    "jul",
    "aug",
    "sep",
    "sept",
    "oct",
    "nov",
    "dec",
  ]
)

const DATE_FNS_FORMATTERS = /^(format|lightFormat|intlFormat|toLocale)/

const CUTS = new Set(["slice", "substring", "substr", "split", "match", "matchAll", "replace", "replaceAll", "search"])

function isMonthWord(text: string): boolean {
  return MONTH_WORDS.has(text.trim().toLowerCase())
}

function propertyNameText(name: ts.PropertyName): string {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text
  return ""
}

const DATE_STRING_METHODS = new Set(["toDateString", "toTimeString", "toUTCString", "toGMTString"])
const ISO_METHODS = new Set(["toISOString", "toJSON"])

function isToIsoStringCall(expr: ts.Expression): boolean {
  const inner = unwrapExpression(expr)
  return (
    ts.isCallExpression(inner) &&
    ts.isPropertyAccessExpression(inner.expression) &&
    ISO_METHODS.has(inner.expression.name.text)
  )
}

function isoMethodName(expr: ts.Expression): string {
  const inner = unwrapExpression(expr)
  return ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression)
    ? inner.expression.name.text
    : "toISOString"
}

/** The pieces of `a + " " + b + …`, left to right. */
function plusPieces(expr: ts.Expression): ts.Expression[] {
  const inner = unwrapExpression(expr)
  if (ts.isBinaryExpression(inner) && inner.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return [...plusPieces(inner.left), ...plusPieces(inner.right)]
  }
  return [inner]
}

function plusBuildsDateWords(node: ts.BinaryExpression): boolean {
  const parent = node.parent
  if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.PlusToken) return false
  const pieces = plusPieces(node)
  for (let i = 0; i + 2 < pieces.length; i++) {
    const middle = pieces[i + 1]!
    if (!(ts.isStringLiteral(middle) || ts.isNoSubstitutionTemplateLiteral(middle))) continue
    if (!WORD_SEPARATOR.test(middle.text)) continue
    const left = dateParts(pieces[i]!)
    const right = dateParts(pieces[i + 2]!)
    if (left.size === 0 || right.size === 0) continue
    if ([...left].some((part) => !right.has(part)) || [...right].some((part) => !left.has(part))) return true
  }
  return false
}

const DAY_FORMATTERS = new Set(["formatDate", "formatDateWithWeekday"])

function calls(expr: ts.Expression | undefined, names: ReadonlySet<string>): boolean {
  if (!expr) return false
  let found = false
  const look = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && names.has(node.expression.text)) found = true
    if (!found) ts.forEachChild(node, look)
  }
  look(expr)
  return found
}

const CLOCK_FORMATTER: ReadonlySet<string> = new Set(["formatTime"])

/** A day straight before a time is one thing, and one function writes it. */
function joinsDayAndTime(pieces: readonly (ts.Expression | undefined)[]): boolean {
  return pieces.some((piece, i) => calls(piece, DAY_FORMATTERS) && calls(pieces[i + 1], CLOCK_FORMATTER))
}

function dayAndTimeByHand(node: ts.Node): boolean {
  if (ts.isTemplateExpression(node)) return joinsDayAndTime(node.templateSpans.map((span) => span.expression))
  if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
    // Only text and values side by side. Two elements are two things.
    const values: (ts.Expression | undefined)[] = []
    for (const child of node.children) {
      if (ts.isJsxText(child)) continue
      if (!ts.isJsxExpression(child)) values.push(undefined)
      else if (child.expression && !ts.isStringLiteral(child.expression)) values.push(child.expression)
    }
    return joinsDayAndTime(values)
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return joinsDayAndTime(plusPieces(node).filter((piece) => !ts.isStringLiteral(piece)))
  }
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "join") {
    let from: ts.Expression = unwrapExpression(node.expression.expression)
    while (ts.isCallExpression(from) && ts.isPropertyAccessExpression(from.expression)) from = unwrapExpression(from.expression.expression)
    return ts.isArrayLiteralExpression(from) && joinsDayAndTime([...from.elements])
  }
  return false
}

function receiverName(expr: ts.Expression): string {
  const inner = unwrapExpression(expr)
  if (ts.isIdentifier(inner)) return inner.text
  if (ts.isPropertyAccessExpression(inner)) return inner.name.text
  if (ts.isElementAccessExpression(inner) && ts.isStringLiteral(inner.argumentExpression)) {
    return inner.argumentExpression.text
  }
  if (ts.isCallExpression(inner)) return receiverName(inner.expression)
  if (ts.isBinaryExpression(inner)) return `${receiverName(inner.left)} ${receiverName(inner.right)}`
  return ""
}

function optionsAreDates(args: ts.NodeArray<ts.Expression>): boolean {
  return args.some((arg) => {
    const inner = unwrapExpression(arg)
    return (
      ts.isObjectLiteralExpression(inner) &&
      inner.properties.some((property) => {
        const name = property.name ? propertyNameText(property.name) : ""
        return DATE_OPTION_KEYS.has(name)
      })
    )
  })
}

function isMoneyOrNumber(args: ts.NodeArray<ts.Expression>): boolean {
  return args.some((arg) => {
    const inner = unwrapExpression(arg)
    return (
      ts.isObjectLiteralExpression(inner) &&
      inner.properties.some((property) => {
        const name = property.name ? propertyNameText(property.name) : ""
        return ["style", "currency", "minimumFractionDigits", "maximumFractionDigits", "useGrouping"].includes(name)
      })
    )
  })
}

type Part = "day" | "month" | "year" | "weekday"

/** Which part of a date an expression stands for, read from the names in it. */
function dateParts(expr: ts.Expression): Set<Part> {
  const parts = new Set<Part>()
  visit(expr, (node) => {
    let name = ""
    if (ts.isIdentifier(node)) name = node.text
    if (!name) return
    if (/weekday/i.test(name)) parts.add("weekday")
    else if (/^(d|dd)$/i.test(name) || /day(s|num\w*|ofmonth)?$/i.test(name) || /^day/i.test(name)) parts.add("day")
    if (/month|^(m|mm|mon)$/i.test(name)) parts.add("month")
    if (/year|^(y|yy|yyyy)$/i.test(name)) parts.add("year")
  })
  return parts
}

const WORD_SEPARATOR = /^[\s,/.]{1,3}$/

function templateBuildsDateWords(node: ts.TemplateExpression): boolean {
  const spans = node.templateSpans
  for (let i = 0; i + 1 < spans.length; i++) {
    const between = spans[i]!.literal.text
    if (!WORD_SEPARATOR.test(between)) continue
    const left = dateParts(spans[i]!.expression)
    const right = dateParts(spans[i + 1]!.expression)
    if (left.size === 0 || right.size === 0) continue
    if ([...left].some((part) => !right.has(part)) || [...right].some((part) => !left.has(part))) return true
  }
  return false
}

function joinBuildsDateWords(node: ts.CallExpression): boolean {
  if (!ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== "join") return false
  const list = unwrapExpression(node.expression.expression)
  if (!ts.isArrayLiteralExpression(list)) return false
  const separator = node.arguments[0] ? unwrapExpression(node.arguments[0]) : null
  if (separator && ts.isStringLiteral(separator) && !WORD_SEPARATOR.test(separator.text)) return false
  const kinds = new Set<Part>()
  let partsSeen = 0
  for (const element of list.elements) {
    const parts = dateParts(element)
    if (parts.size === 0) continue
    partsSeen += 1
    for (const part of parts) kinds.add(part)
  }
  return partsSeen >= 2 && kinds.size >= 2
}

export function checkDateFormatSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.startsWith("lib/dates/")) return []
  if (!/^(app|components|lib)\//.test(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const at = (node: ts.Node, what: string) => {
    const line = parsed.sf.getLineAndCharacterOfPosition(node.getStart(parsed.sf)).line + 1
    hits.push(`${rel}:${line}: ${what}`)
  }

  for (const binding of collectImports(parsed)) {
    if (!/^date-fns(-tz)?(\/|$)/.test(binding.specifier)) continue
    if (binding.kind === "namespace") hits.push(`${rel}: everything imported from ${binding.specifier}`)
    else if (DATE_FNS_FORMATTERS.test(binding.imported)) {
      hits.push(`${rel}: ${binding.imported} imported from ${binding.specifier}`)
    } else if (binding.kind === "default" && /^date-fns(-tz)?\/(format|lightFormat|intlFormat|formatInTimeZone)/.test(binding.specifier)) {
      hits.push(`${rel}: ${binding.specifier} imported`)
    }
  }

  const isoNames = new Map<string, string>()
  visit(parsed.sf, (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && isToIsoStringCall(node.initializer)) {
      isoNames.set(node.name.text, isoMethodName(node.initializer))
    }
  })
  const isoMethodOf = (expr: ts.Expression) => {
    const inner = unwrapExpression(expr)
    return ts.isIdentifier(inner) && isoNames.has(inner.text) ? isoNames.get(inner.text)! : isoMethodName(inner)
  }
  const isIsoText = (expr: ts.Expression) => {
    const inner = unwrapExpression(expr)
    return isToIsoStringCall(inner) || (ts.isIdentifier(inner) && isoNames.has(inner.text))
  }

  visit(parsed.sf, (node) => {
    if (ts.isPropertyAccessExpression(node)) {
      const name = node.name.text
      if (name === "toLocaleDateString" || name === "toLocaleTimeString") at(node, name)
      if (DATE_STRING_METHODS.has(name)) at(node, name)
      if (name === "DateTimeFormat" && ts.isIdentifier(node.expression) && node.expression.text === "Intl") {
        at(node, "Intl.DateTimeFormat")
      }
    }

    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text
      const receiver = node.expression.expression
      if (method === "toLocaleString" && !isMoneyOrNumber(node.arguments)) {
        const inner = unwrapExpression(receiver)
        const onDate =
          optionsAreDates(node.arguments) ||
          (ts.isNewExpression(inner) && ts.isIdentifier(inner.expression) && inner.expression.text === "Date") ||
          DATE_NAME.test(receiverName(receiver))
        if (onDate) at(node, "toLocaleString on a date or time")
      }
      if (CUTS.has(method) && isIsoText(receiver)) at(node, `${isoMethodOf(receiver)}() cut to a day with ${method}`)
      const isoArgument = node.arguments.find((arg) => isIsoText(arg))
      if ((method === "exec" || method === "test") && isoArgument) {
        at(node, `${isoMethodOf(isoArgument)}() cut to a day with a pattern`)
      }
    }

    if (ts.isArrayLiteralExpression(node)) {
      const months = node.elements.filter((element) => {
        const inner = unwrapExpression(element)
        return (ts.isStringLiteral(inner) || ts.isNoSubstitutionTemplateLiteral(inner)) && isMonthWord(inner.text)
      })
      if (months.length >= 3) at(node, "a list of month names")
    }

    if (ts.isObjectLiteralExpression(node)) {
      let months = 0
      for (const property of node.properties) {
        const key = property.name ? propertyNameText(property.name) : ""
        const value = ts.isPropertyAssignment(property) ? unwrapExpression(property.initializer) : null
        const valueText = value && (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) ? value.text : ""
        if (isMonthWord(key) || isMonthWord(valueText)) months += 1
      }
      if (months >= 3) at(node, "a map of month names")
    }

    if (dayAndTimeByHand(node)) at(node, "a date and a time put together by hand")
    if (ts.isTemplateExpression(node) && templateBuildsDateWords(node)) at(node, "date words built from their parts")
    if (ts.isBinaryExpression(node) && plusBuildsDateWords(node)) at(node, "date words built from their parts")
    if (ts.isCallExpression(node) && joinBuildsDateWords(node)) at(node, "date words built from their parts")
  })

  return [...new Set(hits)]
}

// Broken examples: one for each forbidden thing, planted in an in-memory copy of a real file.
const host = "lib/funding/format.ts"
const hostSource = readFileSync(join(REPO_ROOT, host), "utf8")
const plants: Array<{ name: string; code: string; expect: string }> = [
  { name: "toLocaleDateString", code: `export const a = (d: Date) => d.toLocaleDateString("en-AU")`, expect: "toLocaleDateString" },
  { name: "toLocaleTimeString", code: `export const a = (d: Date) => d.toLocaleTimeString("en-AU", { hour: "numeric" })`, expect: "toLocaleTimeString" },
  { name: "toLocaleString with date options", code: `export const a = (d: Date) => d.toLocaleString("en-AU", { day: "numeric" })`, expect: "toLocaleString on a date" },
  { name: "toLocaleString on a named date", code: `export const a = (sentAt: Date) => sentAt.toLocaleString()`, expect: "toLocaleString on a date" },
  { name: "toLocaleString on new Date", code: `export const a = (v: string) => new Date(v).toLocaleString("en-AU")`, expect: "toLocaleString on a date" },
  { name: "Intl.DateTimeFormat", code: `export const a = new Intl.DateTimeFormat("en-AU", { month: "short" })`, expect: "Intl.DateTimeFormat" },
  { name: "format from date-fns", code: `import { format } from "date-fns"\nexport const a = (d: Date) => format(d, "d MMM")`, expect: "format imported from date-fns" },
  { name: "renamed format from date-fns", code: `import { format as show } from "date-fns"\nexport const a = show`, expect: "format imported from date-fns" },
  { name: "formatInTimeZone from date-fns-tz", code: `import { formatInTimeZone } from "date-fns-tz"\nexport const a = formatInTimeZone`, expect: "formatInTimeZone imported from date-fns-tz" },
  { name: "toISOString().slice", code: `export const a = new Date().toISOString().slice(0, 10)`, expect: "cut to a day with slice" },
  { name: "toISOString().split", code: `export const a = new Date().toISOString().split("T")[0]`, expect: "cut to a day with split" },
  { name: "toISOString().substring", code: `export const a = new Date().toISOString().substring(0, 10)`, expect: "cut to a day with substring" },
  { name: "toISOString through a name", code: `const iso = new Date().toISOString()\nexport const a = iso.slice(0, 10)`, expect: "cut to a day with slice" },
  { name: "toISOString with a pattern", code: `export const a = /^\\d{4}-\\d{2}-\\d{2}/.exec(new Date().toISOString())`, expect: "cut to a day with a pattern" },
  { name: "toDateString", code: `export const a = (x: Date) => x.toDateString()`, expect: "toDateString" },
  { name: "toTimeString", code: `export const a = (x: Date) => x.toTimeString()`, expect: "toTimeString" },
  { name: "toUTCString", code: `export const a = (x: Date) => x.toUTCString()`, expect: "toUTCString" },
  { name: "toGMTString", code: `export const a = (x: Date & { toGMTString(): string }) => x.toGMTString()`, expect: "toGMTString" },
  { name: "toJSON().slice", code: `export const a = (x: Date) => x.toJSON().slice(0, 10)`, expect: "toJSON() cut to a day with slice" },
  { name: "toJSON().split", code: `export const a = (x: Date) => x.toJSON().split("T")[0]`, expect: "toJSON() cut to a day with split" },
  { name: "toJSON().substring", code: `export const a = (x: Date) => x.toJSON().substring(0, 10)`, expect: "toJSON() cut to a day with substring" },
  { name: "toJSON through a name", code: `const json = new Date().toJSON()\nexport const a = json.slice(0, 10)`, expect: "toJSON() cut to a day with slice" },
  { name: "toJSON with a pattern", code: `export const a = /^\\d{4}-\\d{2}-\\d{2}/.exec(new Date().toJSON())`, expect: "toJSON() cut to a day with a pattern" },
  { name: "date words joined with +", code: `export const a = (day: number, month: string, year: number) => day + " " + month + " " + year`, expect: "date words built from their parts" },
  { name: "date words with + and slashes", code: `export const a = (dd: string, mm: string, yyyy: string) => dd + "/" + mm + "/" + yyyy`, expect: "date words built from their parts" },
  { name: "full month list", code: `export const M = ["January", "February", "March", "April"]`, expect: "a list of month names" },
  { name: "short month list", code: `export const M = ["Jan", "Feb", "Mar", "Apr"]`, expect: "a list of month names" },
  { name: "month map", code: `export const M: Record<number, string> = { 1: "Jan", 2: "Feb", 3: "Mar" }`, expect: "a map of month names" },
  { name: "date words from parts", code: "export const a = (day: number, month: string, year: number) => `${day} ${month} ${year}`", expect: "date words built from their parts" },
  { name: "date words from a lookup", code: "const NAMES = [\"x\"]\nexport const a = (p: { day: number; month: number }) => `${p.day} ${NAMES[p.month - 1]}`", expect: "date words built from their parts" },
  { name: "date words with slashes", code: "export const a = (dd: string, mm: string, yyyy: string) => `${dd}/${mm}/${yyyy}`", expect: "date words built from their parts" },
  { name: "date words joined", code: `export const a = (day: number, monthName: string, year: number) => [day, monthName, year].join(" ")`, expect: "date words built from their parts" },
  { name: "date at time", code: "export const a = (d: string, t: string) => `${formatDate(d)} at ${formatTime(t)}`", expect: "put together by hand" },
  { name: "date at time with a fallback", code: "export const a = (d: string, t: string) => `${formatDateWithWeekday(d) || \"-\"} at ${formatTime(t) || \"-\"}`", expect: "put together by hand" },
  { name: "date and time joined", code: `export const a = (d: string, t: string) => [formatDateWithWeekday(d), t ? formatTime(t) : null].filter(Boolean).join(", ")`, expect: "put together by hand" },
  { name: "date and time with +", code: `export const a = (d: string, t: string) => formatDate(d) + ", " + formatTime(t)`, expect: "put together by hand" },
]

const missed: string[] = []
for (const plant of plants) {
  const hits = checkDateFormatSource(host, `${hostSource}\n${plant.code}\n`)
  const caught = hits.some((hit) => hit.includes(plant.expect))
  console.log(`broken ${plant.name}: ${caught ? "caught" : "MISSED"}${caught ? ` (${hits.find((hit) => hit.includes(plant.expect))})` : ""}`)
  if (!caught) missed.push(plant.name)
}
assert.deepEqual(missed, [], `Plants the guard missed: ${missed.join(", ")}`)

const jsxPlant = `export const A = () => <a>{formatDateWithWeekday(x)}{" "}at{" "}{formatTime(y)}</a>`
assert.ok(
  checkDateFormatSource("components/broken.tsx", jsxPlant).some((hit) => hit.includes("put together by hand")),
  "a date and a time side by side on a page"
)

const allowed = [
  `export const a = (d: string, t: string) => ({ date: formatDate(d), time: formatTime(t) })`,
  `export const a = (n: number) => n.toLocaleString("en-AU", { style: "currency", currency: "AUD" })`,
  `export const a = (count: number) => count.toLocaleString("en-AU")`,
  `import { addDays, startOfWeek } from "date-fns"\nexport const a = [addDays, startOfWeek]`,
  `import { fromZonedTime } from "date-fns-tz"\nexport const a = fromZonedTime`,
  `export const a = new Date().toISOString()`,
  "export const a = (year: number, month: number) => `${year}-${month}`",
  "export const a = (years: number, months: number) => `${years} years and ${months} months`",
  `export const a = (year: number, month: number) => year + "-" + month`,
  `export const a = (first: string, last: string) => first + " " + last`,
  `export const a = (years: number, months: number) => years + " years and " + months + " months"`,
  `export const a = ["Mon", "Tue", "Wed"]`,
]
for (const code of allowed) {
  assert.deepEqual(checkDateFormatSource(host, `${hostSource}\n${code}\n`), [], `allowed: ${code}`)
}
assert.deepEqual(checkDateFormatSource("lib/dates/format.ts", `export const a = new Date().toLocaleDateString()`), [])

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"], [".ts", ".tsx"])) {
  offenders.push(...checkDateFormatSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

assert.deepEqual(
  offenders,
  [],
  `Dates written outside lib/dates (DT-1):\n${offenders.map((row) => `  - ${row}`).join("\n")}`
)
console.log("format-guard.selftest.ts: ok")
