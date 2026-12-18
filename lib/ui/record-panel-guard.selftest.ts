/**
 * Guard (PN-2): screens must not build their own side panel.
 * Fails when a file outside components/shared/ renders <SidePanel or imports
 * components/ui/sheet, unless it is on the allow-list. Fails when the allow-list
 * names a file that no longer uses a panel. Reads repo files only.
 */

import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const REPO_ROOT = join(import.meta.dirname, "../..")

const AGENTS_HINT =
  'Read AGENTS.md — "Trees and panels: one look." New panels use components/shared/record-panel/.'

/**
 * Paths relative to repo root → reason. Today's files that aren't moved yet.
 * Keep each reason as "panels rollout" except the menu Sheet, which stays.
 */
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
  "components/app-nav.tsx":
    "the menu Sheet, which isn't a record panel and stays",
}

const SIDE_PANEL_RENDER = /<SidePanel[\s>/]/
const SHEET_IMPORT =
  /from\s+["']@\/components\/ui\/sheet["']|from\s+["'][^"']*components\/ui\/sheet["']/

function walkTs(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next" || name === "public") {
      continue
    }
    const full = join(dir, name)
    const st = statSync(full)
    if (st.isDirectory()) {
      walkTs(full, out)
      continue
    }
    if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(full)
  }
  return out
}

function usesGuardedPanel(source: string): boolean {
  return SIDE_PANEL_RENDER.test(source) || SHEET_IMPORT.test(source)
}

/** Allow-list shrink: SidePanel, Sheet, or the shared panel footer pieces. */
function usesPanel(source: string): boolean {
  return (
    usesGuardedPanel(source) ||
    /from\s+["']@\/components\/shared\/side-panel["']/.test(source) ||
    /\bSidePanel(Footer|InfoFooter)\b/.test(source)
  )
}

const scopes = [
  join(REPO_ROOT, "app"),
  join(REPO_ROOT, "components"),
  join(REPO_ROOT, "lib"),
]
const offenders: string[] = []

for (const scope of scopes) {
  for (const file of walkTs(scope)) {
    const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
    if (rel.startsWith("components/shared/")) continue
    if (rel === "lib/ui/record-panel-guard.selftest.ts") continue
    if (ALLOWLIST[rel]) continue
    const source = readFileSync(file, "utf8")
    if (!usesGuardedPanel(source)) continue
    offenders.push(rel)
  }
}

assert.deepEqual(
  offenders,
  [],
  `Own side panel or Sheet outside components/shared/ (use record-panel — PN-2):\n${offenders
    .map((f) => `  - ${f}`)
    .join("\n")}\n${AGENTS_HINT}`
)
console.log(
  "ok — no unexpected SidePanel / Sheet use outside components/shared/"
)

assert.equal(
  Object.prototype.hasOwnProperty.call(
    ALLOWLIST,
    "components/client-background/intake-link-lines.tsx"
  ),
  false,
  "intake-link-lines.tsx must not be on the record-panel allow-list"
)

for (const [path, reason] of Object.entries(ALLOWLIST)) {
  assert.ok(reason.trim().length > 0, `allow-list reason required for ${path}`)
  const full = join(REPO_ROOT, path)
  assert.ok(existsSync(full), `allow-list file missing: ${path}`)
  const source = readFileSync(full, "utf8")
  assert.ok(
    usesPanel(source),
    `allow-list names ${path}, which no longer uses a panel — remove it`
  )
}
console.log(
  `ok — ${Object.keys(ALLOWLIST).length} allow-list entries still use a panel`
)

const ACTION_DYNAMIC_IMPORT =
  /await\s+import\(\s*["']@\/lib\/actions\/[^"']+["']\s*\)/
const recordPanelDir = join(REPO_ROOT, "components/shared/record-panel")
const dynamicActionImports: string[] = []
for (const file of walkTs(recordPanelDir)) {
  const rel = relative(REPO_ROOT, file).replace(/\\/g, "/")
  const source = readFileSync(file, "utf8")
  if (ACTION_DYNAMIC_IMPORT.test(source)) dynamicActionImports.push(rel)
}
assert.deepEqual(
  dynamicActionImports,
  [],
  `components/shared/record-panel/ must import server actions statically, not with await import():\n${dynamicActionImports
    .map((f) => `  - ${f}`)
    .join("\n")}`
)
console.log(
  "ok — record-panel files do not dynamically import lib/actions"
)
