/**
 * Guard (PN-2): screens must not build their own side panel.
 * Fails when a file outside components/shared/ renders SidePanel, imports
 * the sheet, or imports the dialog or sheet primitive from radix-ui.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectImports,
  collectJsxElements,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const AGENTS_HINT =
  'Read AGENTS.md — "Trees and panels: one look." New panels use components/shared/record-panel/.'

const ALLOWLIST: Record<string, string> = {
  "components/client-background/relationship-panel-shared.tsx": "panels rollout",
  "components/client-background/demographics-section-panels.tsx": "panels rollout",
  "components/client-background/relationship-tree-section.tsx": "panels rollout",
  "components/client-background/medical-supervision-panel.tsx": "panels rollout",
  "components/client-background/history-tree-section.tsx": "panels rollout",
  "components/client-background/personal-details-panel.tsx": "panels rollout",
  "components/client-background/relationship-edit-footer.tsx": "panels rollout",
  "components/client-background/interview-item-editors.tsx": "panels rollout",
  "components/client-background/caregivers-section.tsx": "panels rollout",
  "components/assessments/form/assessment-details-card.tsx": "panels rollout",
  "components/funding/funding-approval-form.tsx": "panels rollout",
  "components/app-nav.tsx": "the menu Sheet, which isn't a record panel and stays",
}

export function checkPanelSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.startsWith("components/shared/")) return []
  if (rel.startsWith("components/ui/")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  if (collectJsxElements(parsed).some((element) => element.realName === "SidePanel")) {
    hits.push(`${rel}: SidePanel`)
  }
  for (const binding of collectImports(parsed)) {
    if (binding.specifier.includes("components/ui/sheet") || binding.specifier.endsWith("/sheet")) {
      hits.push(`${rel}: Sheet`)
    }
    if (binding.specifier === "radix-ui" || binding.specifier.startsWith("@radix-ui/")) {
      if (
        binding.imported === "Dialog" ||
        binding.local === "Dialog" ||
        binding.local === "DialogPrimitive" ||
        binding.local === "SheetPrimitive" ||
        binding.imported === "AlertDialog"
      ) {
        hits.push(`${rel}: dialog or sheet primitive from radix-ui`)
      }
    }
  }
  return [...new Set(hits)]
}

function usesPanel(rel: string, source: string): boolean {
  const parsed = parseSource(rel, source)
  return (
    checkPanelSource(rel, source).length > 0 ||
    collectImports(parsed).some((binding) => binding.specifier.includes("components/shared/side-panel")) ||
    collectJsxElements(parsed).some((element) =>
      ["SidePanelFooter", "SidePanelInfoFooter"].includes(element.realName)
    ) ||
    /\bSidePanel(Footer|InfoFooter)\b/.test(source)
  )
}

const brokenRadix = `
import { Dialog as DialogPrimitive } from "radix-ui"
export function Panel() { return <DialogPrimitive.Root /> }
`
const brokenSheet = `
import { Sheet } from "@/components/ui/sheet"
export function Panel() { return <Sheet /> }
`
const correct = `
import { RecordPanel } from "@/components/shared/record-panel/record-panel"
export function Panel() { return null }
`

assert.ok(checkPanelSource("components/broken.tsx", brokenRadix).some((h) => h.includes("radix-ui")))
assert.ok(checkPanelSource("components/broken.tsx", brokenSheet).some((h) => h.includes("Sheet")))
assert.deepEqual(checkPanelSource("components/ok.tsx", correct), [])
console.log("broken radix dialog:", checkPanelSource("components/broken.tsx", brokenRadix).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  if (rel === "lib/ui/record-panel-guard.selftest.ts") continue
  if (ALLOWLIST[rel]) continue
  if (checkPanelSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")).length) offenders.push(rel)
}

assert.deepEqual(
  offenders,
  [],
  `Own side panel or Sheet outside components/shared/ (use record-panel — PN-2):\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log("ok — no unexpected SidePanel / Sheet use outside components/shared/")

assert.equal(
  Object.prototype.hasOwnProperty.call(ALLOWLIST, "components/client-background/intake-link-lines.tsx"),
  false,
  "intake-link-lines.tsx must not be on the record-panel allow-list"
)

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
  const full = join(REPO_ROOT, path)
  assert.ok(existsSync(full), `allow-list file missing: ${path}`)
  const source = readFileSync(full, "utf8")
  assert.ok(usesPanel(path, source), `allow-list names ${path}, which no longer uses a panel — remove it`)
}
console.log(`ok — ${Object.keys(ALLOWLIST).length} allow-list entries still use a panel`)

const dynamicActionImports: string[] = []
for (const rel of walkRepoFiles(["components/shared/record-panel"])) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (/await\s+import\(\s*["']@\/lib\/actions\//.test(source)) dynamicActionImports.push(rel)
}
assert.deepEqual(
  dynamicActionImports,
  [],
  `components/shared/record-panel/ must import server actions statically, not with await import():\n${dynamicActionImports
    .map((f) => `  - ${f}`)
    .join("\n")}`
)
console.log("ok — record-panel files do not dynamically import lib/actions")
