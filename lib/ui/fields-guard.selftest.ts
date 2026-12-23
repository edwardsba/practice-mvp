/**
 * Guard (FD): fields outside the shared kits must use a shared field.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  collectJsxElements,
  parseRepoFile,
  parseSource,
  walkRepoFiles,
  type JsxElementInfo,
} from "@/lib/ui/guard-tools"

/**
 * An exception names the file, the component, the element, how many, and why.
 * The rest of the file is checked like any other. Section 3 converts leftovers.
 */
const EXCEPTIONS: {
  path: string
  component: string
  element: string
  count: number
  reason: string
}[] = [
  {
    path: "app/clients/[client_id]/reports/new/report-form.tsx",
    component: "ReportForm",
    element: "label",
    count: 1,
    reason: "Appointment multi-select stays a table; ticks use the shared TickBox.",
  },
  {
    path: "components/client-background/tree-levels.tsx",
    component: "TreeInlineSelect",
    element: "select",
    count: 1,
    reason: "TreeInlineSelect is the interview Yes/No/Not asked control (leave alone).",
  },
  {
    path: "components/client-background/tree-levels.tsx",
    component: "TreeInlineSelect",
    element: "label",
    count: 1,
    reason: "TreeInlineSelect is the interview Yes/No/Not asked control (leave alone).",
  },
]

const SKIP_PREFIXES = [
  "components/shared/fields/",
  "components/shared/date-fields/",
  "components/ui/",
  "docs/",
  "public/",
]

const SHARED_FIELDS = new Set([
  "TextField",
  "LongTextField",
  "TextAreaField",
  "NumberField",
  "SelectField",
  "SingleChoiceField",
  "MultiChoiceField",
  "TickField",
  "SearchField",
  "FileField",
  "LockedField",
  "ListField",
  "DocumentTextField",
])

const RAW_FIELD_TAGS = new Set(["input", "textarea", "select", "Input", "Textarea", "Checkbox"])

const COPIED_SELECT_CLASS =
  "flex h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1"

function isNarrowWidth(className: string): boolean {
  return className.split(/\s+/).some((token) => {
    if (!token) return false
    if (/^(?:w-full|w-auto|w-fit|w-min|w-max|min-w-0)$/.test(token)) return false
    // A page column such as max-w-md is not a field width. The gap is a wrapper
    // that sets a fraction or a fixed width, such as w-1/2.
    return /^(?:w-\d|w-\[|w-\d+\/\d+|min-w-\d|min-w-\[)/.test(token)
  })
}

function isRowFlex(classNames: string[]): boolean {
  return classNames.includes("flex") && !classNames.includes("flex-col")
}

function ancestorNarrows(element: JsxElementInfo): boolean {
  let parent = element.parent
  while (parent) {
    if (
      parent.styleNarrows ||
      parent.classNames.some((name) => isNarrowWidth(name)) ||
      isNarrowWidth(parent.classNames.join(" "))
    ) {
      return true
    }
    parent = parent.parent
  }
  return false
}

function sharesRowWithButton(elements: JsxElementInfo[]): boolean {
  const byParent = new Map<JsxElementInfo, { field: boolean; button: boolean; row: boolean }>()
  for (const element of elements) {
    const parent = element.parent
    if (!parent) continue
    const frame = byParent.get(parent) ?? {
      field: false,
      button: false,
      row: isRowFlex(parent.classNames),
    }
    if (SHARED_FIELDS.has(element.realName)) frame.field = true
    if (element.realName === "Button") frame.button = true
    byParent.set(parent, frame)
  }
  return [...byParent.values()].some((frame) => frame.row && frame.field && frame.button)
}

export function checkFieldsSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (SKIP_PREFIXES.some((prefix) => rel.startsWith(prefix))) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const elements = collectJsxElements(parsed)
  const exceptionCounts = new Map<string, number>()

  const noteException = (component: string, element: string): boolean => {
    const row = EXCEPTIONS.find(
      (item) => item.path === rel && item.component === component && item.element === element
    )
    if (!row) return false
    const key = `${component}:${element}`
    exceptionCounts.set(key, (exceptionCounts.get(key) ?? 0) + 1)
    return true
  }

  for (const element of elements) {
    const tag = element.realName
    const type = attribute(element, "type")
    const typeValue = type.status === "known" ? type.value : null

    if (tag === "input") {
      if (type.status === "unknown") hits.push(`${rel}: input type could not be read`)
      else if (typeValue !== "hidden") {
        if (typeValue === "radio") hits.push(`${rel}: type="radio"`)
        else if (typeValue === "checkbox") hits.push(`${rel}: type="checkbox"`)
        else if (typeValue === "search") hits.push(`${rel}: type="search"`)
        else if (typeValue === "file") hits.push(`${rel}: type="file"`)
        else if (typeValue === "date" || typeValue === "time" || typeValue === "datetime-local") {
          hits.push(`${rel}: raw date or time input`)
        } else hits.push(`${rel}: visible input`)
      }
    }
    if (tag === "textarea") hits.push(`${rel}: textarea`)
    if (tag === "select") {
      if (!noteException("TreeInlineSelect", "select") && !noteException(tag, "select")) {
        hits.push(`${rel}: raw <select`)
      }
    }
    if (tag === "label") {
      if (!noteException("ReportForm", "label") && !noteException("TreeInlineSelect", "label")) {
        hits.push(`${rel}: hand-built <label`)
      }
    }
    if (tag === "Input") hits.push(`${rel}: Input`)
    if (tag === "Textarea") hits.push(`${rel}: Textarea`)
    if (tag === "Checkbox") hits.push(`${rel}: Checkbox`)
    if (tag === "RadioGroup" || tag === "RadioGroupItem") hits.push(`${rel}: RadioGroup`)
    if (tag === "ChoiceButtons") hits.push(`${rel}: ChoiceButtons`)
    if (attribute(element, "contentEditable").status !== "absent") {
      hits.push(`${rel}: contentEditable`)
    }

    if (tag === "DocumentTextField") {
      const inReportDocument =
        rel === "components/report/report-document.tsx" ||
        rel.endsWith("sage-sr-diagnostic-report-editor.tsx")
      if (!inReportDocument) hits.push(`${rel}: DocumentTextField outside a report document`)
    }
    if (SHARED_FIELDS.has(tag)) {
      if (element.unknownSpread) hits.push(`${rel}: ${tag} takes a spread that could not be read`)
      if (attribute(element, "className").status !== "absent") hits.push(`${rel}: ${tag} layout class`)
      if (attribute(element, "controlClassName").status !== "absent") {
        hits.push(`${rel}: ${tag} layout class`)
      }
      if (ancestorNarrows(element)) hits.push(`${rel}: ${tag} sits in a wrapper that narrows it`)
    }
  }

  if (source.includes(COPIED_SELECT_CLASS) && !rel.startsWith("components/shared/")) {
    hits.push(`${rel}: copied select class`)
  }
  if (rel.endsWith(".tsx") && sharesRowWithButton(elements)) {
    hits.push(`${rel}: shared field shares a flex row with a Button`)
  }
  if (/\bfullHeight\b/.test(source) && rel !== "components/session-notes/session-notes-editor.tsx") {
    // Keep the existing fullHeight rule: only the session notes editor.
    if (elements.some((element) => attribute(element, "fullHeight").status !== "absent") || /\bfullHeight\b/.test(source)) {
      hits.push(`${rel}: fullHeight`)
    }
  }

  return [...new Set(hits)]
}

const brokenVisible = `export function F() { return <input type="text" /> }`
const brokenTextarea = `export function F() { return <textarea /> }`
const brokenNoType = `export function F() { return <input /> }`
const brokenEditable = `export function F() { return <div contentEditable /> }`
const brokenBraceDate = `export function F() { return <input type={"date"} /> }`
const brokenBraceCheck = `export function F() { return <input type={"checkbox"} /> }`
const brokenSelect = `export function F() { return <select /> }`
const brokenSpread = `
import { TextField } from "@/components/shared/fields"
export function F() { return <TextField {...{ className: "w-1/2" }} id="a" label="A" /> }
`
const brokenWrap = `
import { TextField } from "@/components/shared/fields"
export function F() { return <div className="w-1/2"><TextField id="a" label="A" /></div> }
`
const correct = `
import { TextField } from "@/components/shared/fields"
export function F() { return <><input type="hidden" name="id" /><TextField id="a" label="A" /></> }
`
const brokenDocumentField = `
import { DocumentTextField } from "@/components/shared/fields"
export function F() { return <DocumentTextField value="" onChange={() => {}} label="Notes" /> }
`

assert.ok(checkFieldsSource("components/broken.tsx", brokenVisible).some((h) => h.includes("visible input")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenTextarea).some((h) => h.includes("textarea")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenNoType).some((h) => h.includes("visible input")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenEditable).some((h) => h.includes("contentEditable")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenBraceDate).some((h) => h.includes("raw date")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenBraceCheck).some((h) => h.includes("checkbox")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenSelect).some((h) => h.includes("raw <select")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenSpread).some((h) => h.includes("layout class") || h.includes("spread")))
assert.ok(checkFieldsSource("components/broken.tsx", brokenWrap).some((h) => h.includes("narrows")))
assert.deepEqual(checkFieldsSource("components/ok.tsx", correct), [])
assert.ok(
  checkFieldsSource("components/broken.tsx", brokenDocumentField).some((h) => h.includes("DocumentTextField")),
  "DocumentTextField outside a report document must be reported"
)

console.log("broken visible input:", checkFieldsSource("components/broken.tsx", brokenVisible).join(" | "))
console.log("broken textarea:", checkFieldsSource("components/broken.tsx", brokenTextarea).join(" | "))
console.log("broken input with no type:", checkFieldsSource("components/broken.tsx", brokenNoType).join(" | "))
console.log("broken contentEditable:", checkFieldsSource("components/broken.tsx", brokenEditable).join(" | "))
console.log("broken type in braces date:", checkFieldsSource("components/broken.tsx", brokenBraceDate).join(" | "))
console.log("broken type in braces checkbox:", checkFieldsSource("components/broken.tsx", brokenBraceCheck).join(" | "))
console.log("broken raw select:", checkFieldsSource("components/broken.tsx", brokenSelect).join(" | "))
console.log("broken spread className:", checkFieldsSource("components/broken.tsx", brokenSpread).join(" | "))
console.log("broken narrowing wrapper:", checkFieldsSource("components/broken.tsx", brokenWrap).join(" | "))

const offenders: string[] = []
const unused: string[] = []
const seen = new Map<string, number>()

for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/fields-guard.selftest.ts") continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  offenders.push(...checkFieldsSource(rel, source))
}

for (const row of EXCEPTIONS) {
  assert.ok(row.reason.trim().length > 0, `Exception needs a reason: ${row.path}`)
  const source = readFileSync(join(REPO_ROOT, row.path), "utf8")
  const parsed = parseSource(row.path, source)
  const count = collectJsxElements(parsed).filter((element) => element.realName === row.element).length
  if (count !== row.count) unused.push(`${row.path} ${row.component} ${row.element} (found ${count}, expected ${row.count})`)
}

assert.deepEqual(offenders, [], `Fields guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
assert.deepEqual(unused, [], `Fields guard exceptions no longer match:\n${unused.map((row) => `  - ${row}`).join("\n")}`)

const fullHeightUsers = walkRepoFiles(["app", "components", "lib"]).filter((rel) => {
  if (rel.startsWith("components/shared/fields/") || rel.startsWith("components/shared/date-fields/")) return false
  if (rel === "lib/ui/fields-guard.selftest.ts") return false
  return /\bfullHeight\b/.test(readFileSync(join(REPO_ROOT, rel), "utf8"))
})
assert.deepEqual(
  fullHeightUsers,
  ["components/session-notes/session-notes-editor.tsx"],
  `Fields guard failed (fullHeight is only for the session notes editor):\n${fullHeightUsers.join("\n")}`
)

console.log(`fields-guard.selftest.ts: ok (exceptions ${EXCEPTIONS.length})`)
void seen
void RAW_FIELD_TAGS
void parseRepoFile
