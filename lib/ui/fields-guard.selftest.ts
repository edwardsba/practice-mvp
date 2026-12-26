/**
 * Guard (FD): one look for every field.
 * Fails by default. Reads each element with the shared tools (GU-10).
 * An exception names one element, with its reason.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  fieldBaseLook,
  fieldBorderLook,
  fieldDropdownLook,
  fieldLineLook,
  fieldLongLook,
  fieldPadLook,
} from "@/lib/ui/field-look"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  collectTexts,
  parseSource,
  ts,
  visit,
  walkRepoFiles,
  type JsxElementInfo,
} from "@/lib/ui/guard-tools"

const LOOK_FILE = "lib/ui/field-look.ts"
const DROPDOWN_FILE = "components/shared/fields/dropdown.tsx"

const PRIMITIVE_IMPORTS = [
  "components/ui/input",
  "components/ui/textarea",
  "components/ui/checkbox",
  "components/ui/radio-group",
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
  "TickBox",
  "SearchField",
  "FileField",
  "LockedField",
  "ListField",
  "DocumentTextField",
  "Dropdown",
  "DateField",
  "TimeField",
  "DateTimeField",
  "DateOfBirthField",
  "MonthYearField",
  "FlexibleDateField",
  "FlexibleRangeField",
  "DateRangeField",
])

/** Named exceptions: one element, with its reason. Fails when it matches nothing. */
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
    element: "label",
    count: 1,
    reason: "TreeInlineSelect label sits beside the shared dropdown on a tree line.",
  },
]

function ownsFieldControls(rel: string): boolean {
  return (
    rel.startsWith("components/shared/fields/") ||
    rel === "components/ui/input.tsx" ||
    rel === "components/ui/textarea.tsx" ||
    rel === "components/ui/checkbox.tsx" ||
    rel === "components/ui/radio-group.tsx"
  )
}

function mayImportPrimitives(rel: string): boolean {
  return ownsFieldControls(rel) || rel.startsWith("components/shared/date-fields/")
}

function mayUseFieldLabel(rel: string): boolean {
  return ownsFieldControls(rel) || rel.startsWith("components/shared/date-fields/")
}

function lookFamily(token: string): string {
  const bare = token
  if (/^(?:h-|min-h-|max-h-|size-)/.test(bare)) return "height"
  if (/^border(?:-[trblxy])?(?:-\d+)?$/.test(bare) || bare === "border-0") return "border-width"
  if (/^border-/.test(bare)) return "border-colour"
  if (/^text-(?:xs|sm|base|lg|xl|\d|\[)/.test(bare)) return "text-size"
  if (/^px-/.test(bare) || /^pl-/.test(bare) || /^pr-/.test(bare)) return "padding-x"
  if (/^py-/.test(bare) || /^pt-/.test(bare) || /^pb-/.test(bare)) return "padding-y"
  if (/^p-/.test(bare)) return "padding"
  if (/^rounded/.test(bare)) return "corners"
  return bare
}

function lookConflicts(base: string, variation: string): string[] {
  const families = new Set(base.split(/\s+/).filter(Boolean).map(lookFamily))
  const hits: string[] = []
  for (const token of variation.split(/\s+/).filter(Boolean)) {
    const family = lookFamily(token)
    if (families.has(family) && family !== token) hits.push(family)
  }
  return hits
}

function looksLikeFieldString(text: string): boolean {
  const tokens = text.split(/\s+/)
  const height = tokens.some((token) => token === "h-11" || token === "min-h-11" || token === "h-9" || token === "min-h-24")
  const fieldBox =
    tokens.includes("border-input") ||
    (tokens.includes("px-2.5") && tokens.includes("rounded-lg") && tokens.includes("border"))
  return fieldBox && height
}

function isNarrowWidth(className: string): boolean {
  return className.split(/\s+/).some((token) => {
    if (!token) return false
    if (/^(?:w-full|w-auto|w-fit|w-min|w-max|min-w-0)$/.test(token)) return false
    return /^(?:w-\d|w-\[|w-\d+\/\d+|min-w-\d|min-w-\[)/.test(token)
  })
}

function ancestorNarrows(element: JsxElementInfo): boolean {
  let parent = element.parent
  while (parent) {
    if (parent.styleNarrows || parent.classNames.some((name) => isNarrowWidth(name))) return true
    parent = parent.parent
  }
  return false
}

function wrapperSetsLook(element: JsxElementInfo): boolean {
  return element.classNames.some(
    (token) =>
      /^(?:w-\d|w-\[|w-\d+\/\d+|border-input|px-2\.5)/.test(token) ||
      token.includes("[&_select]") ||
      token.includes("[&_input]") ||
      token.includes("[&_textarea]") ||
      token.includes("[&>select]"),
  )
}

function primitiveSpecifier(specifier: string): boolean {
  return PRIMITIVE_IMPORTS.some((part) => specifier === `@/${part}` || specifier.endsWith(`/${part}`))
}

export function checkFieldsSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  const owner = ownsFieldControls(rel)

  if (rel === LOOK_FILE) {
    const pairs: [string, string][] = [
      [fieldBaseLook, fieldLineLook],
      [fieldBaseLook, fieldBorderLook],
      [fieldBaseLook, fieldPadLook],
      [fieldBaseLook, fieldDropdownLook],
      [fieldBaseLook, fieldLongLook],
    ]
    for (const [base, variation] of pairs) {
      const conflicts = lookConflicts(base, variation)
      if (conflicts.length) hits.push(`${rel}: base and a variation both set ${conflicts.join(", ")}`)
    }
    if (!fieldDropdownLook.includes("appearance-none")) hits.push(`${rel}: dropdown without appearance-none`)
    if (!/\bh-11\b/.test(fieldLineLook)) hits.push(`${rel}: one-line field is not 44 px`)
    if (!fieldBaseLook.includes("lg:text-sm") || !fieldBaseLook.includes("text-base")) {
      hits.push(`${rel}: text size is not 16 px then 14 px from 1024 px`)
    }
  }

  if (rel !== LOOK_FILE) {
    for (const text of collectTexts(parsed)) {
      if (looksLikeFieldString(text)) hits.push(`${rel}: field look written outside field-look.ts`)
    }
  }

  if (rel === "components/ui/input.tsx" || rel === "components/ui/textarea.tsx") {
    if (/\b(?:h-9|h-11|min-h-11|md:text-sm)\b/.test(source)) {
      hits.push(`${rel}: field look written outside field-look.ts`)
    }
  }

  if (rel === DROPDOWN_FILE) {
    if (!source.includes("fieldSelectLook") || !source.includes("ChevronDown")) {
      hits.push(`${rel}: dropdown is not the shared look`)
    }
  }

  for (const binding of collectImports(parsed)) {
    if (primitiveSpecifier(binding.specifier) && !mayImportPrimitives(rel)) {
      hits.push(`${rel}: ${binding.specifier} imported outside the shared field parts`)
    }
  }

  visit(parsed.sf, (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      if (callee.kind === ts.SyntaxKind.ImportKeyword) {
        const arg = node.arguments[0]
        if (arg && ts.isStringLiteral(arg) && primitiveSpecifier(arg.text) && !mayImportPrimitives(rel)) {
          hits.push(`${rel}: ${arg.text} imported outside the shared field parts`)
        }
      }
      const isCreate =
        (ts.isIdentifier(callee) && callee.text === "createElement") ||
        (ts.isPropertyAccessExpression(callee) && callee.name.text === "createElement")
      if (isCreate) {
        const first = node.arguments[0]
        if (first && ts.isStringLiteral(first) && ["input", "select", "textarea"].includes(first.text) && !owner) {
          hits.push(`${rel}: createElement("${first.text}")`)
        }
      }
    }
    if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      primitiveSpecifier(node.moduleSpecifier.text) &&
      !mayImportPrimitives(rel)
    ) {
      hits.push(`${rel}: ${node.moduleSpecifier.text} imported outside the shared field parts`)
    }
  })

  const exceptionCounts = new Map<string, number>()
  const noteException = (component: string, element: string): boolean => {
    const row = EXCEPTIONS.find(
      (item) => item.path === rel && item.component === component && item.element === element,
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
      if (type.status === "unknown" && !owner) hits.push(`${rel}: input type could not be read`)
      else if (type.status === "absent" && !owner) hits.push(`${rel}: raw input`)
      else if (type.status === "known" && typeValue !== "hidden" && !owner) hits.push(`${rel}: raw input`)
    }
    if (tag === "textarea" && !owner) hits.push(`${rel}: raw textarea`)
    if (tag === "select" && rel !== DROPDOWN_FILE) hits.push(`${rel}: raw select`)
    if (tag === "select") {
      const look = element.classNames.join(" ")
      if (!look.includes("appearance-none") && !source.includes("fieldSelectLook")) {
        hits.push(`${rel}: dropdown without appearance-none`)
      }
      if (element.attributes.has("style")) hits.push(`${rel}: style on a select`)
    }
    if (tag === "label" && !mayUseFieldLabel(rel)) {
      if (!noteException("ReportForm", "label") && !noteException("TreeInlineSelect", "label")) {
        hits.push(`${rel}: hand-built label`)
      }
    }
    if (["Input", "Textarea", "Checkbox", "RadioGroupItem"].includes(tag) && !mayImportPrimitives(rel)) {
      hits.push(`${rel}: ${tag} used outside the shared field parts`)
    }
    if (tag === "RadioGroup" && !mayImportPrimitives(rel) && rel !== "components/ui/dropdown-menu.tsx") {
      hits.push(`${rel}: RadioGroup used outside the shared field parts`)
    }
    if (attribute(element, "contentEditable").status !== "absent" && !owner) {
      hits.push(`${rel}: contentEditable`)
    }
    if (tag === "DocumentTextField") {
      const inReportDocument =
        rel === "components/report/report-document.tsx" || rel.endsWith("sage-sr-diagnostic-report-editor.tsx")
      if (!inReportDocument) hits.push(`${rel}: DocumentTextField outside a report document`)
    }
    if (SHARED_FIELDS.has(tag)) {
      if (element.unknownSpread) hits.push(`${rel}: ${tag} takes a spread that could not be read`)
      for (const banned of ["className", "style", "size", "width", "height", "controlClassName"]) {
        if (element.attributes.has(banned)) hits.push(`${rel}: look passed to ${tag}`)
      }
      const layoutOwner = owner || rel.startsWith("components/shared/date-fields/")
      if (!layoutOwner && ancestorNarrows(element)) hits.push(`${rel}: ${tag} sits in a wrapper that narrows it`)
      const parent = element.parent
      if (
        !layoutOwner &&
        parent &&
        (wrapperSetsLook(parent) || parent.styleNarrows || parent.attributes.has("style"))
      ) {
        hits.push(`${rel}: wrapper sets a field's width or look`)
      }
      if (element.classNameUnknown) hits.push(`${rel}: look the guard can't read`)
    }
  }

  if (rel.endsWith(".tsx") && !owner && !rel.startsWith("components/shared/date-fields/")) {
    const byParent = new Map<JsxElementInfo, { field: boolean; remove: boolean; button: boolean; row: boolean }>()
    for (const element of elements) {
      const parent = element.parent
      if (!parent) continue
      const frame = byParent.get(parent) ?? {
        field: false,
        remove: false,
        button: false,
        row: parent.classNames.includes("flex") && !parent.classNames.includes("flex-col"),
      }
      if (SHARED_FIELDS.has(element.realName)) frame.field = true
      if (element.realName === "RemoveEntry") frame.remove = true
      if (element.realName === "Button") frame.button = true
      byParent.set(parent, frame)
    }
    if ([...byParent.values()].some((frame) => frame.row && frame.field && frame.button && !frame.remove)) {
      hits.push(`${rel}: shared field shares a flex row with a Button`)
    }
  }

  if (/\bfullHeight\b/.test(source) && rel !== "components/session-notes/session-notes-editor.tsx" && !owner) {
    hits.push(`${rel}: fullHeight`)
  }

  return [...new Set(hits)]
}

function caught(source: string, needle: string, rel = "app/broken/page.tsx") {
  const hits = checkFieldsSource(rel, source)
  assert.ok(hits.some((hit) => hit.includes(needle)), `${needle}: ${hits.join(" | ") || "(none)"}`)
  console.log(`broken ${needle}:`, hits.join(" | "))
}

caught(`export function F() { return <input type="text" /> }`, "raw input")
caught(`export function F() { return <select /> }`, "raw select")
caught(`export function F() { return <textarea /> }`, "raw textarea")
caught(`export function F() { return <input type="text" /> }`, "raw input", "components/client-background/broken.tsx")
caught(`export function F() { return <select /> }`, "raw select", "components/shared/date-fields/broken.tsx")
caught(`export function F() { return <textarea /> }`, "raw textarea", "app/q/broken.tsx")
caught(`import { Input as Box } from "@/components/ui/input"; export function F() { return <Box /> }`, "imported outside")
caught(`import * as Boxes from "@/components/ui/input"; export function F() { return <Boxes.Input /> }`, "imported outside")
caught(`export async function load() { return await import("@/components/ui/input") }`, "imported outside")
caught(`import { createElement } from "react"; export function F() { return createElement("select") }`, "createElement")
caught(`export function F() { return <select style={{ height: 32 }} /> }`, "style on a select", DROPDOWN_FILE)
caught(
  `import { TextField } from "@/components/shared/fields"; export function F() { return <TextField id="a" label="A" className="w-1/2" /> }`,
  "look passed",
)
caught(
  `import { TextField } from "@/components/shared/fields"; export function F() { return <div className="w-1/2"><TextField id="a" label="A" /></div> }`,
  "narrows",
)
caught(
  `import { SelectField } from "@/components/shared/fields"; export function F() { return <div className="[&_select]:h-8"><SelectField id="a" label="A" /></div> }`,
  "wrapper",
)
caught(`export const look = "flex h-11 rounded-lg border border-input px-2.5 text-base"`, "field look", "lib/ui/other-look.ts")
caught(`export function F() { return <div contentEditable /> }`, "contentEditable")
caught(`export function F() { return <input /> }`, "raw input")
caught(`export function F() { return <input type={kind} /> }`, "could not be read")

assert.deepEqual(
  checkFieldsSource(
    "app/ok/page.tsx",
    `import { TextField } from "@/components/shared/fields"; export function F() { return <><input type="hidden" name="id" /><TextField id="a" label="A" /></> }`,
  ),
  [],
)
console.log("correct hidden input and TextField: ok")

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/fields-guard.selftest.ts") continue
  offenders.push(...checkFieldsSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

const unused: string[] = []
for (const row of EXCEPTIONS) {
  assert.ok(row.reason.trim().length > 0, `Exception needs a reason: ${row.path}`)
  const source = readFileSync(join(REPO_ROOT, row.path), "utf8")
  const count = collectJsxElements(parseSource(row.path, source)).filter((element) => element.realName === row.element).length
  if (count !== row.count) unused.push(`${row.path} ${row.component} ${row.element} (found ${count}, expected ${row.count})`)
}

assert.deepEqual(offenders, [], `Fields guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
assert.deepEqual(unused, [], `Fields guard exceptions no longer match:\n${unused.map((row) => `  - ${row}`).join("\n")}`)
console.log(`fields-guard.selftest.ts: ok (exceptions ${EXCEPTIONS.length})`)
