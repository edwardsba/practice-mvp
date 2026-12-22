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

/** Each exception names one element. The rest of the file is checked. */
const EXCEPTIONS: {
  path: string
  component: string
  element: string
  count: number
  reason: string
}[] = [
  {
    path: "components/client-background/relationship-panel-shared.tsx",
    component: "RelationshipPanelShell",
    element: "SidePanel",
    count: 1,
    reason: "panels rollout",
  },
  {
    path: "components/client-background/demographics-section-panels.tsx",
    component: "SectionValuePanel",
    element: "SidePanel",
    count: 2,
    reason: "panels rollout",
  },
  {
    path: "components/client-background/medical-supervision-panel.tsx",
    component: "MedicalSupervisionPanel",
    element: "SidePanel",
    count: 1,
    reason: "panels rollout",
  },
  {
    path: "components/client-background/history-tree-section.tsx",
    component: "HistoryTreeSection",
    element: "SidePanel",
    count: 1,
    reason: "panels rollout",
  },
  {
    path: "components/client-background/personal-details-panel.tsx",
    component: "PersonalDetailsPanel",
    element: "SidePanel",
    count: 1,
    reason: "panels rollout",
  },
  {
    path: "components/client-background/interview-item-editors.tsx",
    component: "InterviewEditorShell",
    element: "SidePanel",
    count: 1,
    reason: "panels rollout",
  },
  {
    path: "components/client-background/caregivers-section.tsx",
    component: "CaregiversSection",
    element: "SidePanel",
    count: 4,
    reason: "panels rollout",
  },
  {
    path: "components/assessments/form/assessment-details-card.tsx",
    component: "AssessmentDetailsCard",
    element: "SidePanel",
    count: 1,
    reason: "panels rollout",
  },
  {
    path: "components/funding/funding-approval-form.tsx",
    component: "FundingApprovalForm",
    element: "Sheet",
    count: 4,
    reason: "panels rollout",
  },
  {
    path: "components/app-nav.tsx",
    component: "MobileNav",
    element: "Sheet",
    count: 5,
    reason: "the menu Sheet, which isn't a record panel and stays",
  },
]

function sheetCount(parsed: ReturnType<typeof parseSource>): number {
  return collectJsxElements(parsed).filter(
    (element) => element.realName === "Sheet" || element.realName.startsWith("Sheet")
  ).length
}

export function checkPanelSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.startsWith("components/shared/")) return []
  if (rel.startsWith("components/ui/")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const sideCount = collectJsxElements(parsed).filter((element) => element.realName === "SidePanel").length
  const sheets = sheetCount(parsed)
  const sideAllowed = EXCEPTIONS.filter((row) => row.path === rel && row.element === "SidePanel").reduce(
    (sum, row) => sum + row.count,
    0
  )
  const sheetAllowed = EXCEPTIONS.filter((row) => row.path === rel && row.element === "Sheet").reduce(
    (sum, row) => sum + row.count,
    0
  )
  if (sideCount > sideAllowed) hits.push(`${rel}: SidePanel`)
  if (sheets > sheetAllowed) hits.push(`${rel}: Sheet`)
  for (const element of collectJsxElements(parsed)) {
    if (element.realName === "dialog") hits.push(`${rel}: raw dialog`)
  }
  for (const binding of collectImports(parsed)) {
    if (
      (binding.specifier.includes("components/ui/sheet") || binding.specifier.endsWith("/sheet")) &&
      sheetAllowed === 0
    ) {
      hits.push(`${rel}: Sheet`)
    }
    if (binding.specifier.startsWith("@radix-ui/")) {
      hits.push(`${rel}: import from @radix-ui`)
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
  EXCEPTIONS.some((row) => row.path === "components/client-background/intake-link-lines.tsx"),
  false,
  "intake-link-lines.tsx must not be on the record-panel allow-list"
)

for (const row of EXCEPTIONS) {
  assert.ok(row.reason.trim().length > 0, `exception reason required for ${row.path}`)
  assert.ok(row.component.trim().length > 0, `exception component required for ${row.path}`)
  assert.ok(row.count > 0, `exception count required for ${row.path}`)
  const full = join(REPO_ROOT, row.path)
  assert.ok(existsSync(full), `exception file missing: ${row.path}`)
  const source = readFileSync(full, "utf8")
  const parsed = parseSource(row.path, source)
  const found =
    row.element === "SidePanel"
      ? collectJsxElements(parsed).filter((element) => element.realName === "SidePanel").length
      : sheetCount(parsed)
  assert.equal(
    found,
    row.count,
    `exception names ${row.path} ${row.component} ${row.element} ${row.count}, found ${found}`
  )
}
console.log(`ok — ${EXCEPTIONS.length} panel exceptions still match one element`)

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
