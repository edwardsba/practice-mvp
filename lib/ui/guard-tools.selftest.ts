/**
 * The shared guard tools read code with the TypeScript parser (GU-10).
 */

import assert from "node:assert/strict"

import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  attribute,
  checkToolGaps,
  collectClassNames,
  collectImports,
  collectJsxElements,
  collectTexts,
  elementHasClassName,
  parseSource,
  resolveImportedName,
  walkRepoFiles,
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

const cornerSpread = parseSource(
  "example.tsx",
  `
import { CardEditLink } from "@/components/shared/card-corner"
export function Corner() {
  return <CardEditLink {...{ className: "h-11" }} href="/x" />
}
`
)
assert.equal(elementHasClassName(collectJsxElements(cornerSpread)[0]!), true)
console.log("ok — className passed by spread onto CardEditLink is read")

const cornerSpreadBroken = `
import { CardEditLink } from "@/components/shared/card-corner"
export function Corner() {
  return <CardEditLink {...{ className: "h-11" }} href="/x" />
}
`
assert.equal(elementHasClassName(collectJsxElements(parseSource("broken.tsx", cornerSpreadBroken))[0]!), true)
console.log("broken spread className:", "className passed by spread onto CardEditLink")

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

const brokenRename = `
import { TextField } from "@/components/shared/fields"
export function F() {
  const Field = TextField
  return <Field className="w-1/2" />
}
`
const brokenRawName = `
export function F() {
  const I = "input"
  return <I />
}
`
const brokenCreate = `export function F() { return createElement("input") }`
const brokenStyleWidth = `
import { TextField } from "@/components/shared/fields"
export function F() {
  return <div style={{ width: 120 }}><TextField id="a" label="A" /></div>
}
`
const brokenMaxWidth = `
import { TextField } from "@/components/shared/fields"
export function F() {
  return <div style={{ maxWidth: 120 }}><TextField id="a" label="A" /></div>
}
`
const brokenPartialClass = `export function F({ x }: { x: string }) { return <p className={\`text-\${x}-500\`} /> }`
const brokenOklch = `export function F() { return <p className="text-[oklch(0.5_0.2_20)]" /> }`
const brokenStyleConst = `
const s = { backgroundColor: "tomato" }
export function F() { return <p style={s} /> }
`
const brokenConfirmAlias = `export function ask() { const ask = window.confirm; return ask }`
const brokenDialog = `export function F() { return <dialog /> }`
const brokenRadix = `import { Dialog } from "@radix-ui/react-dialog"`
const brokenAsAny = `
import { TextField } from "@/components/shared/fields"
const F = TextField as any
export function Field() { return <F /> }
`
const brokenDetailAs = `
import { DetailLine } from "@/components/shared/details"
const L = DetailLine as any
export function Line() { return <L label="x" value="y" /> }
`
const brokenInputAs = `
const I = "input" as const
export function Field() { return <I /> }
`
const brokenSatisfies = `
import { TextField } from "@/components/shared/fields"
const F = TextField satisfies typeof TextField
export function Field() { return <F /> }
`
const brokenBrackets = `
import { TextField } from "@/components/shared/fields"
const F = (TextField)
export function Field() { return <F /> }
`
const brokenJoinedClass = `export function F({ p }: { p: boolean }) { return <p className={\`text-\${p ? "gray" : "slate"}-500\`} /> }`
const brokenConcatClass = `import { cn } from "@/lib/utils"
export function F({ c }: { c: string }) { return <p className={cn("text-" + c + "-500")} /> }`

assert.ok(checkToolGaps("components/broken.tsx", brokenRename).some((hit) => hit.includes("renamed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenRawName).some((hit) => hit.includes("raw element")))
assert.ok(checkToolGaps("components/broken.tsx", brokenCreate).some((hit) => hit.includes("raw element")))
assert.ok(checkToolGaps("components/broken.tsx", brokenStyleWidth).some((hit) => hit.includes("squeezed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenMaxWidth).some((hit) => hit.includes("squeezed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenPartialClass).some((hit) => hit.includes("built while running")))
assert.ok(checkToolGaps("components/broken.tsx", brokenOklch).some((hit) => hit.includes("square brackets")))
assert.ok(checkToolGaps("components/broken.tsx", brokenStyleConst).some((hit) => hit.includes("style colour")))
assert.ok(checkToolGaps("components/broken.tsx", brokenConfirmAlias).some((hit) => hit.includes("confirm")))
assert.ok(checkToolGaps("components/broken.tsx", brokenDialog).some((hit) => hit.includes("dialog")))
assert.ok(checkToolGaps("components/broken.tsx", brokenRadix).some((hit) => hit.includes("@radix-ui")))
assert.ok(checkToolGaps("components/broken.tsx", brokenAsAny).some((hit) => hit.includes("renamed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenDetailAs).some((hit) => hit.includes("renamed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenInputAs).some((hit) => hit.includes("raw element")))
assert.ok(checkToolGaps("components/broken.tsx", brokenSatisfies).some((hit) => hit.includes("renamed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenBrackets).some((hit) => hit.includes("renamed")))
assert.ok(checkToolGaps("components/broken.tsx", brokenJoinedClass).some((hit) => hit.includes("built while running")))
assert.ok(checkToolGaps("components/broken.tsx", brokenConcatClass).some((hit) => hit.includes("built while running")))
assert.deepEqual(
  checkToolGaps(
    "components/ok.tsx",
    `import { TextField } from "@/components/shared/fields"
export function F() { return <TextField id="a" label="A" /> }`
  ),
  []
)
console.log("broken renamed shared part:", checkToolGaps("components/broken.tsx", brokenRename).join(" | "))
console.log("broken raw element name:", checkToolGaps("components/broken.tsx", brokenRawName).join(" | "))
console.log("broken createElement input:", checkToolGaps("components/broken.tsx", brokenCreate).join(" | "))
console.log("broken style width:", checkToolGaps("components/broken.tsx", brokenStyleWidth).join(" | "))
console.log("broken style maxWidth:", checkToolGaps("components/broken.tsx", brokenMaxWidth).join(" | "))
console.log("broken partial class:", checkToolGaps("components/broken.tsx", brokenPartialClass).join(" | "))
console.log("broken oklch:", checkToolGaps("components/broken.tsx", brokenOklch).join(" | "))
console.log("broken style const:", checkToolGaps("components/broken.tsx", brokenStyleConst).join(" | "))
console.log("broken confirm alias:", checkToolGaps("components/broken.tsx", brokenConfirmAlias).join(" | "))
console.log("broken dialog:", checkToolGaps("components/broken.tsx", brokenDialog).join(" | "))
console.log("broken radix import:", checkToolGaps("components/broken.tsx", brokenRadix).join(" | "))
console.log("broken TextField as any:", checkToolGaps("components/broken.tsx", brokenAsAny).join(" | "))
console.log("broken DetailLine as any:", checkToolGaps("components/broken.tsx", brokenDetailAs).join(" | "))
console.log("broken input as const:", checkToolGaps("components/broken.tsx", brokenInputAs).join(" | "))
console.log("broken satisfies:", checkToolGaps("components/broken.tsx", brokenSatisfies).join(" | "))
console.log("broken brackets:", checkToolGaps("components/broken.tsx", brokenBrackets).join(" | "))
console.log("broken joined class:", checkToolGaps("components/broken.tsx", brokenJoinedClass).join(" | "))
console.log("broken concat class:", checkToolGaps("components/broken.tsx", brokenConcatClass).join(" | "))

const gapOffenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  gapOffenders.push(...checkToolGaps(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(gapOffenders, [], `Guard tool gaps:\n${gapOffenders.map((row) => `  - ${row}`).join("\n")}`)

console.log("guard-tools.selftest.ts: ok")
