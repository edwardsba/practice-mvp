/**
 * Guard (FM-8): a form that saves with a function, and has a field, is SaveForm.
 * Fails by default. No exceptions. Plants stay in memory.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  parseSource,
  walkRepoFiles,
  type JsxElementInfo,
  type ParsedSource,
} from "@/lib/ui/guard-tools"

const FIELD_PARTS = new Set([
  "input",
  "textarea",
  "select",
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
  "ListField",
  "DocumentTextField",
  "DateField",
  "DateOfBirthField",
  "DateRangeField",
  "TimeField",
  "MonthYearField",
  "FlexibleDateField",
  "FlexibleRangeField",
  "ControlledContactDetailsFields",
  "MedicareFields",
])

const SAVE_FORM_FILE = "components/shared/save-form.tsx"

function isSelftest(rel: string): boolean {
  return rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")
}

function resolveImport(from: string, specifier: string): string | null {
  if (!specifier.startsWith("@/") && !specifier.startsWith(".")) return null
  const base = specifier.startsWith("@/")
    ? specifier.slice(2)
    : join(from, "..", specifier).replaceAll("\\", "/")
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    const candidate = `${base}${ext}`.replace(/^\.\//, "")
    try {
      readFileSync(join(REPO_ROOT, candidate))
      return candidate
    } catch {
      continue
    }
  }
  return null
}

function descendants(parsed: ParsedSource, root: JsxElementInfo): JsxElementInfo[] {
  const start = root.opening?.getStart() ?? -1
  return collectJsxElements(parsed).filter((child) => {
    let parent = child.parent
    while (parent) {
      if ((parent.opening?.getStart() ?? -2) === start) return true
      parent = child.parent && parent.parent
      parent = parent
      // walk from child
      break
    }
    let walk = child.parent
    while (walk) {
      if ((walk.opening?.getStart() ?? -2) === start) return true
      walk = walk.parent
    }
    return false
  })
}

function isHiddenInput(element: JsxElementInfo): boolean {
  if (element.realName !== "input") return false
  const type = attribute(element, "type")
  return type.status === "known" && type.value === "hidden"
}

function componentHasField(rel: string, seen: Set<string>): boolean {
  if (seen.has(rel) || isSelftest(rel)) return false
  seen.add(rel)
  let source: string
  try {
    source = readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    return false
  }
  const parsed = parseSource(rel, source)
  for (const element of collectJsxElements(parsed)) {
    if (FIELD_PARTS.has(element.realName) && !isHiddenInput(element)) return true
  }
  for (const binding of collectImports(parsed)) {
    const target = resolveImport(rel, binding.specifier)
    if (target && componentHasField(target, seen)) return true
  }
  return false
}

function formHasField(rel: string, parsed: ParsedSource, form: JsxElementInfo): boolean {
  const kids = descendants(parsed, form)
  if (kids.some((child) => FIELD_PARTS.has(child.realName) && !isHiddenInput(child))) return true
  const imports = collectImports(parsed)
  for (const child of kids) {
    const binding = imports.find((item) => item.local === child.realName || item.local === child.localName)
    if (!binding) continue
    const target = resolveImport(rel, binding.specifier)
    if (target && componentHasField(target, new Set())) return true
  }
  return false
}

function actionIsPlainAddress(form: JsxElementInfo): boolean {
  const action = attribute(form, "action")
  if (action.status === "absent") return true
  if (action.status !== "known") return false
  return action.value.startsWith("/") || action.value.startsWith("http://") || action.value.startsWith("https://")
}

export function checkSaveFormSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel) || isSelftest(rel) || rel === SAVE_FORM_FILE) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  for (const element of collectJsxElements(parsed)) {
    if (element.realName !== "form") continue
    if (actionIsPlainAddress(element) && attribute(element, "action").status === "absent") {
      // onSubmit-only forms with fields still have to be SaveForm when they save.
    }
    const action = attribute(element, "action")
    const functionAction = action.status !== "absent" && !actionIsPlainAddress(element)
    if (!functionAction) continue
    if (!formHasField(rel, parsed, element)) continue
    hits.push(`${rel}: form with fields is not SaveForm`)
  }
  return hits
}

const PLANTS: { name: string; rel: string; source: string }[] = [
  {
    name: "action form with text field",
    rel: "components/broken.tsx",
    source: `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><input name="first_name" /><button type="submit">Save</button></form> }`,
  },
  {
    name: "action form with TextField",
    rel: "components/broken.tsx",
    source: `import { TextField } from "@/components/shared/fields"\nexport function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><TextField id="n" label="Name" name="name" /><button type="submit">Save</button></form> }`,
  },
  {
    name: "multiline action",
    rel: "components/broken.tsx",
    source: `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form\n  action={formAction}\n  className="space-y-4"\n><textarea name="notes" /><button type="submit">Save</button></form> }`,
  },
  {
    name: "tick field",
    rel: "components/broken.tsx",
    source: `import { TickField } from "@/components/shared/fields"\nexport function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><TickField id="o" label="Opt out" name="opt" /><button type="submit">Save</button></form> }`,
  },
]

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkSaveFormSource(plant.rel, plant.source)
  if (!hits.some((hit) => hit.includes("not SaveForm"))) missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)

const buttonOnly = checkSaveFormSource(
  "components/broken.tsx",
  `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><button type="submit">Download</button></form> }`,
)
assert.deepEqual(buttonOnly, [], "a form with only a button can stay")

const hiddenOnly = checkSaveFormSource(
  "components/broken.tsx",
  `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><input type="hidden" name="id" value="1" /><button type="submit">Download</button></form> }`,
)
assert.deepEqual(hiddenOnly, [], "hidden fields with a button can stay")

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkSaveFormSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log("save-form-guard.selftest.ts: ok")
