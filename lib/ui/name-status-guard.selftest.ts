/**
 * Guard (LS-6, DP-6, PG-1, CL-7): a status chip in a card, row or header
 * is drawn by NameWithStatus or RecordStatusLine.
 * Tables, detail lines, ClientPanel headings and the client's claims folding
 * cards are not covered.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  collectJsxElements,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const BADGES = new Set(["StatusBadge", "PsqStatusBadge", "AsqStatusBadge", "MseStatusBadge"])
const ALLOWED_DRAWERS = new Set([
  "components/shared/details/name-with-status.tsx",
  "components/shared/details/record-status-line.tsx",
  "components/shared/details/record-card.tsx",
  "components/shared/record-list/record-list.tsx",
  "components/shared/page-header/page-header.tsx",
  "components/ui/status-badge.tsx",
  "components/ui/status-transition-control.tsx",
])
const NOT_COVERED = new Set([
  "components/clients/client-panel.tsx",
  "components/funding/claims-funding-page.tsx",
])

function inside(element: { parent: { realName: string; parent: unknown } | null }, names: Set<string>): boolean {
  let parent = element.parent
  while (parent) {
    if (names.has(parent.realName)) return true
    parent = parent.parent as typeof parent
  }
  return false
}

export function checkNameStatusSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (!rel.startsWith("app/") && !rel.startsWith("components/")) return []
  if (ALLOWED_DRAWERS.has(rel) || NOT_COVERED.has(rel)) return []
  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  const hits: string[] = []
  for (const element of elements) {
    if (!BADGES.has(element.realName)) continue
    if (inside(element, new Set(["DetailLine", "Table", "TableCell", "ClientPanel"]))) continue
    if (inside(element, new Set(["PageHeader", "RecordCard", "RecordList"]))) {
      // Pages pass a badge into the shared part. That is not placing the chip.
      continue
    }
    if (
      rel.includes("record-card") ||
      rel.includes("page-header") ||
      /className=.*card|RecordCard|SlimRow/.test(source)
    ) {
      hits.push(`${rel}: a status chip is drawn outside NameWithStatus`)
    }
  }
  if (
    (rel === "components/shared/details/record-card.tsx" ||
      rel === "components/shared/record-list/record-list.tsx" ||
      rel === "components/shared/page-header/page-header.tsx") &&
    !source.includes("NameWithStatus")
  ) {
    hits.push(`${rel}: a card, row or header places a chip without NameWithStatus`)
  }
  return hits
}

const brokenCard = `export function Cardish() { return <div className="card"><StatusBadge status="active" statusMap={{}} /></div> }`
const brokenHeader = `export function Head() { return <PageHeader page="/clients/[client_id]" title="A" badge={<StatusBadge status="active" statusMap={{}} />} /> }`
const correctHeader = `export function Head() { return <PageHeader page="/clients/[client_id]" title="A" badge={<StatusBadge status="active" statusMap={{}} />} /> }`
const correctDetail = `export function Line() { return <DetailLine label="Status" value={<StatusBadge status="active" statusMap={{}} />} /> }`

assert.ok(checkNameStatusSource("components/broken-card.tsx", brokenCard).some((hit) => hit.includes("NameWithStatus")))
assert.deepEqual(checkNameStatusSource("app/clients/[client_id]/page.tsx", brokenHeader), [])
assert.deepEqual(checkNameStatusSource("app/clients/[client_id]/page.tsx", correctHeader), [])
assert.deepEqual(checkNameStatusSource("app/settings/assessments/[assessment_code]/page.tsx", correctDetail), [])
console.log("broken chip in a card:", checkNameStatusSource("components/broken-card.tsx", brokenCard).join(" | "))

const uncovered: string[] = []
const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  offenders.push(...checkNameStatusSource(rel, source))
  if (!source.includes("StatusBadge") && !source.includes("PsqStatusBadge") && !source.includes("AsqStatusBadge") && !source.includes("MseStatusBadge")) {
    continue
  }
  if (ALLOWED_DRAWERS.has(rel) || NOT_COVERED.has(rel)) continue
  const parsed = parseSource(rel, source)
  const elements = collectJsxElements(parsed)
  for (const element of elements) {
    if (!BADGES.has(element.realName) && element.realName !== "StatusBadge") continue
    if (inside(element, new Set(["DetailLine", "Table", "TableCell", "ClientPanel", "PageHeader"]))) continue
    uncovered.push(`${rel}: ${element.realName}`)
  }
}
assert.deepEqual(offenders, [], `Name status guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("uncovered chips:")
for (const row of [...new Set(uncovered)].sort()) console.log(" ", row)
console.log("name-status-guard.selftest.ts: ok")
