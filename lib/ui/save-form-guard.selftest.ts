/**
 * Guard (FM-8): a form with a field is SaveForm, whichever way it submits.
 * Only a form whose action is a plain address may stay a plain form.
 * Inside SaveForm a button picks its action with `name="intent"`, never a
 * `formAction`. No code reads React's private keys.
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
  ts,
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
const PRIVATE_REACT_KEYS = /__react(Props|Fiber|Container|Events|Listening)|_reactInternals/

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

function elementRange(element: JsxElementInfo): [number, number] {
  const opening = element.opening
  if (!opening) return [-1, -1]
  const whole = ts.isJsxOpeningElement(opening) ? opening.parent : opening
  return [opening.getStart(), whole.getEnd()]
}

/** Every element inside `root`, including JSX passed in its children's props. */
function inside(parsed: ParsedSource, root: JsxElementInfo): JsxElementInfo[] {
  const [start, end] = elementRange(root)
  return collectJsxElements(parsed).filter((child) => {
    if (child === root || !child.opening) return false
    const at = child.opening.getStart()
    return at > start && at < end
  })
}

/** Components written in the same file, by name, with the range of their code. */
function localComponents(parsed: ParsedSource): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>()
  const visit = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name && /^[A-Z]/.test(node.name.text)) {
      out.set(node.name.text, [node.getStart(), node.getEnd()])
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      /^[A-Z]/.test(node.name.text) &&
      node.initializer
    ) {
      out.set(node.name.text, [node.initializer.getStart(), node.initializer.getEnd()])
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return out
}

function isHiddenInput(element: JsxElementInfo): boolean {
  if (element.realName !== "input") return false
  const type = attribute(element, "type")
  return type.status === "known" && type.value === "hidden"
}

function isField(element: JsxElementInfo): boolean {
  return FIELD_PARTS.has(element.realName) && !isHiddenInput(element)
}

type Probe = (element: JsxElementInfo) => boolean

function fileHas(rel: string, probe: Probe, seen: Set<string>): boolean {
  if (seen.has(rel) || isSelftest(rel)) return false
  seen.add(rel)
  let source: string
  try {
    source = readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    return false
  }
  const parsed = parseSource(rel, source)
  if (collectJsxElements(parsed).some(probe)) return true
  for (const binding of collectImports(parsed)) {
    const target = resolveImport(rel, binding.specifier)
    if (target && fileHas(target, probe, seen)) return true
  }
  return false
}

/** Whether `root`, or a component it draws (in this file or imported), has an element that matches. */
function draws(rel: string, parsed: ParsedSource, root: JsxElementInfo, probe: Probe): boolean {
  const all = collectJsxElements(parsed)
  const locals = localComponents(parsed)
  const imports = collectImports(parsed)
  const seenLocal = new Set<string>()
  const seenFiles = new Set<string>([rel])
  const queue: JsxElementInfo[] = inside(parsed, root)
  while (queue.length > 0) {
    const child = queue.shift()!
    if (probe(child)) return true
    const local = locals.get(child.localName)
    if (local && !seenLocal.has(child.localName)) {
      seenLocal.add(child.localName)
      const [start, end] = local
      queue.push(
        ...all.filter((item) => {
          const at = item.opening?.getStart() ?? -1
          return at >= start && at < end
        }),
      )
      continue
    }
    const binding = imports.find((item) => item.local === child.localName)
    if (!binding) continue
    const target = resolveImport(rel, binding.specifier)
    if (target && fileHas(target, probe, seenFiles)) return true
  }
  return false
}

function actionIsPlainAddress(form: JsxElementInfo): boolean {
  const action = attribute(form, "action")
  if (action.status !== "known") return false
  return action.value.startsWith("/") || action.value.startsWith("http://") || action.value.startsWith("https://")
}

export function checkSaveFormSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel) || isSelftest(rel)) return []
  const hits: string[] = []
  if (PRIVATE_REACT_KEYS.test(source)) hits.push(`${rel}: reads React's private data`)
  if (rel === SAVE_FORM_FILE) return hits
  const parsed = parseSource(rel, source)
  for (const element of collectJsxElements(parsed)) {
    if (element.realName === "form") {
      if (actionIsPlainAddress(element)) continue
      if (draws(rel, parsed, element, isField)) hits.push(`${rel}: form with fields is not SaveForm`)
      continue
    }
    if (element.realName === "SaveForm") {
      const hasFormAction = (item: JsxElementInfo) => attribute(item, "formAction").status !== "absent"
      if (draws(rel, parsed, element, hasFormAction)) {
        hits.push(`${rel}: a button inside SaveForm uses formAction; use name="intent" and actions`)
      }
    }
  }
  return [...new Set(hits)]
}

const PLANTS: { name: string; rel: string; source: string; needle: string }[] = [
  {
    name: "action form with text field",
    rel: "components/broken.tsx",
    source: `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><input name="first_name" /><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "action form with TextField",
    rel: "components/broken.tsx",
    source: `import { TextField } from "@/components/shared/fields"\nexport function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><TextField id="n" label="Name" name="name" /><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "multiline action",
    rel: "components/broken.tsx",
    source: `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form\n  action={formAction}\n  className="space-y-4"\n><textarea name="notes" /><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "tick field",
    rel: "components/broken.tsx",
    source: `import { TickField } from "@/components/shared/fields"\nexport function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><TickField id="o" label="Opt out" name="opt" /><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "plain onSubmit form with a field",
    rel: "components/broken.tsx",
    source: `export function P({ save }: { save: () => void }) { return <form onSubmit={(event) => { event.preventDefault(); save() }}><input name="first_name" /><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "named onSubmit handler with a shared field",
    rel: "components/broken.tsx",
    source: `import { TextField } from "@/components/shared/fields"\nexport function P() { function go(event: { preventDefault(): void }) { event.preventDefault() } return <form onSubmit={go}><TextField id="n" label="Name" name="name" /></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "form with neither action nor onSubmit",
    rel: "components/broken.tsx",
    source: `export function P() { return <form><select name="kind"><option>A</option></select><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "field in a component written in the same file",
    rel: "components/broken.tsx",
    source: `function Fields() { return <textarea name="notes" /> }\nexport function P({ save }: { save: () => void }) { return <form onSubmit={save}><Fields /><button type="submit">Save</button></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "field in an arrow component written in the same file",
    rel: "components/broken.tsx",
    source: `const Fields = () => <input name="email" type="email" />\nexport function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><Fields /></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "field passed in a prop",
    rel: "components/broken.tsx",
    source: `import { ButtonRow } from "@/components/shared/buttons"\nexport function P({ save }: { save: () => void }) { return <form onSubmit={save}><ButtonRow main={<input name="code" />} /></form> }`,
    needle: "not SaveForm",
  },
  {
    name: "function formAction on a button inside SaveForm",
    rel: "components/broken.tsx",
    source: `import { SaveForm } from "@/components/shared/save-form"\nexport function P({ save, preview }: { save: (d: FormData) => void; preview: (d: FormData) => void }) { return <SaveForm action={save}><button type="submit" formAction={preview}>Review</button></SaveForm> }`,
    needle: "uses formAction",
  },
  {
    name: "formAction on a Button in a ButtonRow prop inside SaveForm",
    rel: "components/broken.tsx",
    source: `import { SaveForm } from "@/components/shared/save-form"\nimport { Button, ButtonRow } from "@/components/shared/buttons"\nexport function P({ save, preview }: { save: (d: FormData) => void; preview: (d: FormData) => void }) { return <SaveForm action={save}><ButtonRow main={<Button kind="main" type="submit" formAction={preview}>Review</Button>} /></SaveForm> }`,
    needle: "uses formAction",
  },
  {
    name: "formAction in a component drawn inside SaveForm",
    rel: "components/broken.tsx",
    source: `import { SaveForm } from "@/components/shared/save-form"\nfunction Preview({ preview }: { preview: (d: FormData) => void }) { return <button type="submit" formAction={preview}>Review</button> }\nexport function P({ save, preview }: { save: (d: FormData) => void; preview: (d: FormData) => void }) { return <SaveForm action={save}><Preview preview={preview} /></SaveForm> }`,
    needle: "uses formAction",
  },
  {
    name: "reads __reactProps",
    rel: "components/broken.tsx",
    source: `export function f(node: HTMLElement) { return Object.keys(node).find((key) => key.startsWith("__reactProps$")) }`,
    needle: "private data",
  },
  {
    name: "reads __reactFiber",
    rel: "lib/broken.ts",
    source: `export function f(node: Record<string, unknown>) { return Object.keys(node).filter((key) => key.startsWith("__reactFiber")) }`,
    needle: "private data",
  },
  {
    name: "private key in SaveForm itself",
    rel: SAVE_FORM_FILE,
    source: `export const k = "__reactProps$"`,
    needle: "private data",
  },
]

const missed: string[] = []
for (const plant of PLANTS) {
  const hits = checkSaveFormSource(plant.rel, plant.source)
  if (!hits.some((hit) => hit.includes(plant.needle))) missed.push(`${plant.name}: ${hits.join(" | ") || "no hit"}`)
}
assert.deepEqual(missed, [], `plants not caught:\n${missed.join("\n")}`)

const allowed: { name: string; source: string }[] = [
  {
    name: "a form with only a button can stay",
    source: `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><button type="submit">Download</button></form> }`,
  },
  {
    name: "hidden fields with a button can stay",
    source: `export function P({ formAction }: { formAction: (data: FormData) => void }) { return <form action={formAction}><input type="hidden" name="id" value="1" /><button type="submit">Download</button></form> }`,
  },
  {
    name: "a search sent to a plain address can stay",
    source: `export function P() { return <form action="/clients" method="get"><input name="q" /></form> }`,
  },
  {
    name: "SaveForm with an intent button",
    source: `import { SaveForm } from "@/components/shared/save-form"\nexport function P({ save, preview }: { save: (d: FormData) => void; preview: (d: FormData) => void }) { return <SaveForm action={save} actions={{ preview }}><input name="a" /><button type="submit" name="intent" value="preview">Review</button></SaveForm> }`,
  },
]
for (const item of allowed) {
  assert.deepEqual(checkSaveFormSource("components/broken.tsx", item.source), [], item.name)
}

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkSaveFormSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
for (const rel of ["proxy.ts"]) {
  offenders.push(...checkSaveFormSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], offenders.join("\n"))
console.log(`save-form-guard.selftest.ts: ok (${PLANTS.length} plants caught)`)
