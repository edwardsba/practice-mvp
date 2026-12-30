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
  fieldBoxLook,
  fieldDropdownLook,
  fieldLineLook,
  fieldLockedLook,
  fieldLookCombinations,
} from "@/lib/ui/field-look"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  collectTexts,
  lookConflicts,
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

/** Files that may draw a raw field control. Named one by one, not by folder. */
const CONTROL_OWNERS = new Set([
  "components/ui/input.tsx",
  "components/ui/textarea.tsx",
  "components/ui/radio-group.tsx",
  "components/shared/fields/dropdown.tsx",
  "components/shared/fields/locked-field.tsx",
  "components/shared/fields/tick-box.tsx",
  "components/shared/fields/file-field.tsx",
  "components/shared/fields/document-text-field.tsx",
])

const PRIMITIVE_OWNERS = new Set([
  ...CONTROL_OWNERS,
  "components/shared/fields/text-field.tsx",
  "components/shared/fields/number-field.tsx",
  "components/shared/fields/long-text-field.tsx",
  "components/shared/fields/radio-option-list.tsx",
  "components/shared/fields/answer-row.tsx",
  "components/shared/date-fields/date-field.tsx",
])

const LABEL_OWNERS = new Set([
  "components/shared/fields/answer-row.tsx",
  "components/shared/fields/file-field.tsx",
  "components/client-background/tree-levels.tsx",
])

const LOOK_OWNERS = new Set([
  ...CONTROL_OWNERS,
  "components/shared/fields/answer-row.tsx",
  // The letter is typed in a text editor of its own, at the shared size (PH-3).
  "components/report/letter-body-editor.tsx",
  "components/shared/date-fields/date-field.tsx",
  "components/shared/date-fields/date-picker.tsx",
  "components/shared/date-fields/month-grid.tsx",
  "components/shared/record-picker/record-picker.tsx",
  "components/shared/record-panel/record-panel.tsx",
  LOOK_FILE,
])

const ANSWER_ROW_USERS = new Set([
  "components/shared/fields/radio-option-list.tsx",
  "components/shared/fields/multi-choice-field.tsx",
  "components/shared/fields/tick-field.tsx",
])

const REPORT_TICK_FILE = "app/clients/[client_id]/reports/new/report-form.tsx"

const DROPDOWN_OWNERS = new Set([
  "components/shared/fields/select-field.tsx",
  "components/shared/fields/dropdown.tsx",
  "components/shared/date-fields/time-field.tsx",
  "components/shared/date-fields/year-month-day-selects.tsx",
  "components/shared/date-fields/flexible-date-field.tsx",
  "components/client-background/tree-levels.tsx",
])

/** Direct wrappers that already set a width or height. Named for Ben. */
const WRAPPER_EXCEPTIONS: { path: string; field: string; classes: string; reason: string }[] = [
  {
    path: "app/clients/[client_id]/assessments/assessments-table.tsx",
    field: "SelectField",
    classes: "max-w-xs",
    reason: "The assessment filter is narrower than the table.",
  },
  {
    path: "app/clients/clients-table.tsx",
    field: "SearchField",
    classes: "max-w-sm",
    reason: "The client search box is narrower than the list.",
  },
  {
    path: "components/ui/confirm-dialog.tsx",
    field: "TextField",
    classes: "max-w-md",
    reason: "The confirm dialog is max-w-md. The field fills the dialog.",
  },
  {
    path: "components/client-background/interview-intimate-section.tsx",
    field: "TextField",
    classes: "min-h-0",
    reason: "The interview section scrolls. min-h-0 lets that scroll area shrink.",
  },
  {
    path: "app/clients/[client_id]/reports/new/report-form.tsx",
    field: "TickBox",
    classes: "min-h-11",
    reason: "Appointment ticks sit in a 44 px row in the report table.",
  },
]

const LAYOUT_OWNERS = new Set([
  ...CONTROL_OWNERS,
  ...PRIMITIVE_OWNERS,
  ...DROPDOWN_OWNERS,
  "components/shared/fields/list-field.tsx",
  "components/shared/fields/field.tsx",
])

/** CSS rules that already set a field or button look, named one by one. */
const CSS_EXCEPTIONS: { path: string; selector: string; reason: string }[] = [
  {
    path: "app/globals.css",
    selector: "button:not(:disabled)",
    reason: "Sets the pointer cursor only. It does not set height, fill or border.",
  },
  {
    path: "components/report/report-print.css",
    selector: ".report-document textarea",
    reason: "Printed report text is the document field, with no box.",
  },
]

function ownsFieldControls(rel: string): boolean {
  return CONTROL_OWNERS.has(rel)
}

function mayImportPrimitives(rel: string): boolean {
  return PRIMITIVE_OWNERS.has(rel)
}

function mayUseFieldLabel(rel: string): boolean {
  return LABEL_OWNERS.has(rel)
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
  return element.classNames.some((token) => {
    if (/^(?:w-full|w-auto|w-fit|min-w-0)$/.test(token)) return false
    return (
      /^(?:w-|max-w-|min-w-|h-|min-h-|max-h-|border-input|px-2\.5)/.test(token) ||
      token.includes("[&_select]") ||
      token.includes("[&_input]") ||
      token.includes("[&_textarea]") ||
      token.includes("[&>select]")
    )
  })
}

function lookToken(token: string): boolean {
  return /^(?:h-|min-h-|max-h-|bg-|border-|px-|py-|p-|pl-|pr-|appearance-|text-base|text-sm|text-xs)/.test(token)
}

function primitiveSpecifier(specifier: string): boolean {
  return PRIMITIVE_IMPORTS.some((part) => specifier === `@/${part}` || specifier.endsWith(`/${part}`))
}

/** A phone's size comes from a class with no screen width in front of it. */
function tooSmallToType(look: string): boolean {
  const tokens = look.split(/\s+/)
  return !tokens.includes("text-base") || tokens.some((token) => /^text-(xs|sm)$|^text-\[/.test(token))
}

export function checkFieldsSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  const owner = ownsFieldControls(rel)

  if (rel === LOOK_FILE) {
    for (const combination of fieldLookCombinations()) {
      for (let i = 0; i < combination.parts.length; i++) {
        for (let j = i + 1; j < combination.parts.length; j++) {
          const conflicts = lookConflicts(combination.parts[i]!, combination.parts[j]!)
          if (conflicts.length) {
            hits.push(`${rel}: ${combination.name} sets ${conflicts.join(", ")} twice`)
          }
        }
      }
    }
    const oldLocked = lookConflicts(
      "flex w-full min-w-0 rounded-lg border bg-transparent shadow-xs outline-none text-base dark:bg-input/30",
      fieldLockedLook,
    )
    if (!oldLocked.includes("fill")) hits.push(`${rel}: locked look conflict is not checked`)
    if (fieldBoxLook({ locked: true }).includes("bg-transparent")) {
      hits.push(`${rel}: locked look still sets the ordinary fill`)
    }
    if (!fieldBoxLook({ locked: true }).includes("bg-muted")) hits.push(`${rel}: locked look is not grey`)
    if (!fieldDropdownLook.includes("appearance-none")) hits.push(`${rel}: dropdown without appearance-none`)
    if (!/\bh-11\b/.test(fieldLineLook)) hits.push(`${rel}: one-line field is not 44 px`)
    if (!fieldBaseLook.includes("lg:text-sm") || !fieldBaseLook.includes("text-base")) {
      hits.push(`${rel}: text size is not 16 px then 14 px from 1024 px`)
    }
  }

  // Under 16 px, an iPhone zooms the page in when a field is tapped, and leaves it there (PH-3).
  if (rel === LOOK_FILE) {
    for (const { name, parts } of fieldLookCombinations()) {
      if (/^(answer|file)/.test(name)) continue
      if (tooSmallToType(parts.join(" "))) hits.push(`${rel}: ${name} is typed in at under 16 px on a phone`)
    }
  }
  if (/\buseEditor\(|contentEditable=/.test(source) && !/editable \? fieldTypedTextLook/.test(source)) {
    hits.push(`${rel}: a text editor without the shared typing size`)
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
    if (
      (binding.specifier === "@/lib/ui/field-look" || binding.specifier.endsWith("/lib/ui/field-look")) &&
      !LOOK_OWNERS.has(rel)
    ) {
      hits.push(`${rel}: field look imported outside a named owner`)
    }
    if (
      (binding.specifier === "@/components/shared/fields/dropdown" ||
        binding.specifier.endsWith("/fields/dropdown") ||
        binding.imported === "Dropdown") &&
      !DROPDOWN_OWNERS.has(rel)
    ) {
      hits.push(`${rel}: Dropdown used outside a named owner`)
    }
  }
  if (rel === "components/shared/fields/index.ts" && /Dropdown/.test(source)) {
    hits.push(`${rel}: Dropdown exported from the fields index`)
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
    if (tag === "Dropdown" && !DROPDOWN_OWNERS.has(rel)) hits.push(`${rel}: Dropdown used outside a named owner`)
    if (tag === "AnswerRow" && !ANSWER_ROW_USERS.has(rel)) hits.push(`${rel}: AnswerRow used outside the three choice fields`)
    if (tag === "RadioGroupItem" && rel !== "components/shared/fields/answer-row.tsx" && rel !== "components/ui/radio-group.tsx") {
      hits.push(`${rel}: RadioGroupItem drawn outside AnswerRow`)
    }
    if (tag === "TickBox" && rel !== "components/shared/fields/answer-row.tsx" && rel !== REPORT_TICK_FILE) {
      hits.push(`${rel}: TickBox drawn outside AnswerRow`)
    }
    if (tag === "RadioGroupItem" || tag === "TickBox" || element.classNames.includes("h-[1lh]")) {
      const tokens = [...element.classNames, ...(element.parent?.classNames ?? [])]
      if (tokens.some((token) => /^(?:-?m[trblxy]?-|top-|bottom-|translate-|-translate-|self-)/.test(token))) {
        hits.push(`${rel}: offset on a circle, a tick, or the place round them`)
      }
    }
    if (
      ownsFieldControls(rel) &&
      ["input", "select", "textarea"].includes(tag) &&
      element.classNames.some((token) => lookToken(token))
    ) {
      hits.push(`${rel}: owner file adds its own field look`)
    }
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
      const layoutOwner = LAYOUT_OWNERS.has(rel)
      if (!layoutOwner && ancestorNarrows(element)) hits.push(`${rel}: ${tag} sits in a wrapper that narrows it`)
      const parent = element.parent
      if (
        !layoutOwner &&
        parent &&
        (wrapperSetsLook(parent) || parent.styleNarrows || parent.attributes.has("style"))
      ) {
        const allowed = WRAPPER_EXCEPTIONS.some(
          (row) => row.path === rel && parent.classNames.includes(row.classes),
        )
        if (!allowed) hits.push(`${rel}: wrapper sets a field's width or look`)
      }
      if (element.classNameUnknown) hits.push(`${rel}: look the guard can't read`)
    }
  }

  if (rel.endsWith(".tsx") && !LAYOUT_OWNERS.has(rel)) {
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

  if (
    /\bfullHeight\b/.test(source) &&
    rel !== "components/session-notes/session-notes-editor.tsx" &&
    rel !== "components/shared/fields/long-text-field.tsx" &&
    rel !== "components/ui/textarea.tsx"
  ) {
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
caught(`export function F() { const e = useEditor({ class: "text-sm" }); return <EditorContent editor={e} /> }`, "typing size", "components/report/broken.tsx")
caught(`export function F() { return <div contentEditable={true} className="text-sm" /> }`, "typing size", "components/report/broken.tsx")
assert.ok(tooSmallToType("w-full text-sm leading-relaxed"), "14 px typing")
assert.ok(tooSmallToType("w-full leading-relaxed"), "typing with no size of its own")
assert.ok(tooSmallToType("text-base text-sm"), "a second, smaller size")
assert.ok(!tooSmallToType("text-base lg:text-sm"), "16 px on a phone")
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
caught(
  `export function F() { return <input className="h-9 border" /> }`,
  "raw input",
  "components/shared/fields/broken.tsx",
)
caught(
  `import { fieldSelectLook } from "@/lib/ui/field-look"; import { cn } from "@/lib/utils"; export function Dropdown() { return <select className={cn(fieldSelectLook(), "h-9")} /> }`,
  "own field look",
  DROPDOWN_FILE,
)
caught(
  `import { fieldBoxLook } from "@/lib/ui/field-look"; export function F() { return fieldBoxLook() }`,
  "field look imported",
  "app/broken/page.tsx",
)
caught(
  `import { Dropdown } from "@/components/shared/fields/dropdown"; export function F() { return <Dropdown /> }`,
  "Dropdown used",
)
caught(
  `import { TextField } from "@/components/shared/fields"; export function F() { return <div className="max-w-40"><TextField id="a" label="A" /></div> }`,
  "wrapper",
)
caught(
  `import { RadioGroupItem } from "@/components/ui/radio-group"; export function F() { return <RadioGroupItem value="a" /> }`,
  "RadioGroupItem drawn",
)
caught(
  `import { TickBox } from "@/components/shared/fields"; export function F() { return <TickBox /> }`,
  "TickBox drawn",
)
caught(
  `import { AnswerRow } from "@/components/shared/fields/answer-row"; export function F() { return <AnswerRow control={{ kind: "tick" }}>A</AnswerRow> }`,
  "AnswerRow used",
)
caught(
  `import { RadioGroupItem } from "@/components/ui/radio-group"; export function AnswerRow() { return <span className="mt-0.5"><RadioGroupItem value="a" /></span> }`,
  "offset",
  "components/shared/fields/answer-row.tsx",
)
caught(
  `import { fieldSelectLook } from "@/lib/ui/field-look"; export function Dropdown() { return <select className={\`\${fieldSelectLook()} h-9\`} /> }`,
  "own field look",
  DROPDOWN_FILE,
)

assert.deepEqual(
  checkFieldsSource(
    "app/ok/page.tsx",
    `import { TextField } from "@/components/shared/fields"; export function F() { return <><input type="hidden" name="id" /><TextField id="a" label="A" /></> }`,
  ),
  [],
)
console.log("correct hidden input and TextField: ok")

function checkCssSource(rel: string, source: string): string[] {
  const hits: string[] = []
  const rule = /([^{}]+)\{([^{}]+)\}/g
  let match: RegExpExecArray | null
  while ((match = rule.exec(source))) {
    const selector = match[1]!.replace(/\/\*[\s\S]*?\*\//g, "").trim()
    const body = match[2]!
    if (!/(^|[\s,>+~])(input|select|textarea|button)\b/.test(selector)) continue
    if (!/(?:^|[^-])(?:height|width|min-height|max-height|padding|border|background|font-size|appearance)\s*:/.test(body) && !/\b(?:height|width|padding|border|background|appearance)\s*:/.test(body)) {
      continue
    }
    const named = CSS_EXCEPTIONS.some((row) => row.path === rel && selector.includes(row.selector))
    if (!named) hits.push(`${rel}: CSS sets a field or button look`)
  }
  return hits
}

assert.ok(
  checkCssSource("app/broken.css", "select{height:30px}").some((hit) => hit.includes("CSS")),
  "css select height",
)
assert.ok(checkCssSource("app/broken.css", "input{height:30px}").length > 0, "css input height")
assert.ok(checkCssSource("app/broken.css", "textarea{height:30px}").length > 0, "css textarea height")
assert.ok(checkCssSource("app/broken.css", "button{height:30px}").length > 0, "css button height")
console.log("broken css field height: caught")

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/fields-guard.selftest.ts") continue
  offenders.push(...checkFieldsSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
for (const rel of walkRepoFiles(["app", "components"], [".css"])) {
  offenders.push(...checkCssSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
for (const row of CSS_EXCEPTIONS) {
  assert.ok(row.reason.trim().length > 0, `CSS exception needs a reason: ${row.path}`)
  const source = readFileSync(join(REPO_ROOT, row.path), "utf8")
  if (!source.includes(row.selector)) offenders.push(`CSS exception matches nothing: ${row.path} ${row.selector}`)
}

/** A box you type in fills its card. A browser draws one without a width narrow. */
const notFullWidth = (parts: string[]) => !parts.some((part) => /(^|\s)w-full(\s|$)/.test(part))
assert.equal(notFullWidth(["h-full min-h-[280px] border-0"]), true, "broken example missed: no width")
for (const { name, parts } of fieldLookCombinations()) {
  if (/^(answer|file)/.test(name)) continue
  if (notFullWidth(parts)) offenders.push(`field look "${name}" doesn't fill the width`)
}

const unused: string[] = []
for (const row of EXCEPTIONS) {
  assert.ok(row.reason.trim().length > 0, `Exception needs a reason: ${row.path}`)
  const source = readFileSync(join(REPO_ROOT, row.path), "utf8")
  const count = collectJsxElements(parseSource(row.path, source)).filter((element) => element.realName === row.element).length
  if (count !== row.count) unused.push(`${row.path} ${row.component} ${row.element} (found ${count}, expected ${row.count})`)
}

for (const row of WRAPPER_EXCEPTIONS) {
  assert.ok(row.reason.trim().length > 0, `Wrapper exception needs a reason: ${row.path}`)
  const source = readFileSync(join(REPO_ROOT, row.path), "utf8")
  if (!source.includes(row.classes)) offenders.push(`wrapper exception matches nothing: ${row.path} ${row.classes}`)
}
assert.deepEqual(offenders, [], `Fields guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
assert.deepEqual(unused, [], `Fields guard exceptions no longer match:\n${unused.map((row) => `  - ${row}`).join("\n")}`)
console.log(`fields-guard.selftest.ts: ok (exceptions ${EXCEPTIONS.length})`)
