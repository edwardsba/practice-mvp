/**
 * The shared guard tools read code with the TypeScript parser (GU-10).
 */

import assert from "node:assert/strict"

import {
  attribute,
  collectClassNames,
  collectImports,
  collectJsxElements,
  collectTexts,
  parseSource,
  resolveImportedName,
} from "@/lib/ui/guard-tools"

const renamed = parseSource(
  "example.tsx",
  `
import { DetailLine as DL } from "@/components/shared/details"
export function Line() {
  return <DL label="Phone" value="x" />
}
`
)
assert.equal(resolveImportedName(renamed, "DL"), "DetailLine")
assert.equal(collectJsxElements(renamed)[0]?.realName, "DetailLine")
console.log("ok — renamed import resolves to the real component")

const braces = parseSource(
  "example.tsx",
  `export function Field() { return <input type={"date"} /> }`
)
const input = collectJsxElements(braces)[0]
const inputType = attribute(input!, "type")
assert.equal(inputType.status, "known")
assert.equal(inputType.status === "known" ? inputType.value : "", "date")
console.log("ok — a type in braces is read")

const spread = parseSource(
  "example.tsx",
  `
import { TextField } from "@/components/shared/fields"
export function Field() {
  return <TextField {...{ className: "w-1/2" }} />
}
`
)
const field = collectJsxElements(spread)[0]
const fieldClass = attribute(field!, "className")
assert.equal(fieldClass.status, "known")
assert.equal(fieldClass.status === "known" ? fieldClass.value : "", "w-1/2")
console.log("ok — className passed by spread is read")

const unknownSpread = parseSource(
  "example.tsx",
  `
import { DetailLine } from "@/components/shared/details"
export function Line(props: object) {
  return <DetailLine {...props} />
}
`
)
assert.equal(collectJsxElements(unknownSpread)[0]?.unknownSpread, true)
assert.equal(collectJsxElements(unknownSpread)[0]?.spreadOnSharedPart, true)
console.log("ok — a spread of an unknown object onto a shared part is flagged")

const classes = parseSource(
  "example.tsx",
  `
import { cn } from "@/lib/utils"
const tone = "text-gray-500"
export function Box({ on }: { on: boolean }) {
  return <div className={cn("p-2", tone, on && "bg-black")} />
}
`
)
const found = collectClassNames(classes).values.join(" ")
assert.match(found, /text-gray-500/)
assert.match(found, /bg-black/)
assert.match(found, /p-2/)
console.log("ok — class names in cn, templates and constants are read")

const texts = parseSource(
  "example.tsx",
  `export function Line() { return <p>{"Phone: Not recorded"}</p> }`
)
assert.ok(collectTexts(texts).some((text) => text.includes("Phone: Not recorded")))
console.log("ok — text in braces is read")

const star = parseSource(
  "example.ts",
  `
import * as answers from "@/lib/client-background/interview-answers"
export function save() { return answers.setClientDecision }
`
)
assert.ok(collectImports(star).some((row) => row.kind === "namespace" && row.local === "answers"))
console.log("ok — namespace imports are listed")

console.log("guard-tools.selftest.ts: ok")
