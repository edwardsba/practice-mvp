/**
 * Guard: the child of asChild passes on the tap handler, ref and aria-expanded.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { REPO_ROOT, checkAsChildSource, walkRepoFiles } from "@/lib/ui/guard-tools"

const broken = `
function MenuTriggerButton({ label }: { label: string }) {
  return <button type="button" aria-label={label}>Menu</button>
}
export function Page() {
  return (
    <DropdownMenuTrigger asChild>
      <MenuTriggerButton label="Crisis plan menu" />
    </DropdownMenuTrigger>
  )
}
`
const correct = `
function MenuTriggerButton({ label, ...rest }: { label: string }) {
  return <button type="button" aria-label={label} {...rest}>Menu</button>
}
export function Page() {
  return (
    <DropdownMenuTrigger asChild>
      <MenuTriggerButton label="Crisis plan menu" />
    </DropdownMenuTrigger>
  )
}
`

assert.ok(
  checkAsChildSource("components/broken.tsx", broken).some((hit) => hit.includes("asChild")),
  "an asChild child that ignores its properties must be reported"
)
assert.deepEqual(checkAsChildSource("components/broken.tsx", correct), [])
console.log("broken asChild child:", checkAsChildSource("components/broken.tsx", broken).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkAsChildSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `asChild guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("as-child-guard.selftest.ts: ok")
