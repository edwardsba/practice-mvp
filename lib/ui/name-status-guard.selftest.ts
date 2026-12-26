/**
 * Guard (LS-6, DP-6, PG-1, CL-7): a status badge may only be the status of
 * NameWithStatus or RecordStatusLine, the badge of PageHeader, the value of a
 * DetailLine, in a table cell, or in a ClientPanel heading.
 * Named places that are not those are listed with a reason.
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
const DRAWERS = new Set([
  "components/shared/details/name-with-status.tsx",
  "components/shared/details/record-status-line.tsx",
  "components/shared/details/record-card.tsx",
  "components/shared/record-list/record-list.tsx",
  "components/shared/page-header/page-header.tsx",
  "components/ui/status-badge.tsx",
  "components/ui/status-transition-control.tsx",
  "components/session-notes/asq-status-badge.tsx",
  "components/session-notes/mse-status-badge.tsx",
  "components/session-notes/psq-status-badge.tsx",
])

/** Places that are not one of the allowed homes. The look does not change. */
const NAMED: Record<string, string> = {
  "components/calendar/calendar-timed-grid.tsx": "calendar design later",
  "app/clients/[client_id]/reports/new/report-form.tsx": "decided with cards and sections",
  "components/clients/referral-funding-quick-view.tsx": "decided with cards and sections",
  "components/funding/claims-funding-page.tsx": "decided with cards and sections",
  "app/session-notes/[session_note_id]/page.tsx": "decided with cards and sections",
}

const ALLOWED_PARENTS = new Set([
  "NameWithStatus",
  "RecordStatusLine",
  "PageHeader",
  "DetailLine",
  "TableCell",
  "Table",
  "ClientPanel",
  "CardCorner",
])

function insideAllowed(element: { parent: { realName: string; parent: unknown } | null }): boolean {
  let parent = element.parent
  while (parent) {
    if (ALLOWED_PARENTS.has(parent.realName)) return true
    parent = parent.parent as typeof parent
  }
  return false
}

export function checkNameStatusSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (!rel.startsWith("app/") && !rel.startsWith("components/")) return []
  if (DRAWERS.has(rel) || NAMED[rel]) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  for (const element of collectJsxElements(parsed)) {
    if (!BADGES.has(element.realName)) continue
    if (insideAllowed(element)) continue
    hits.push(`${rel}: a status badge is drawn outside its allowed place`)
  }
  return hits
}

const brokenCard = `export function Cardish() { return <div className="card"><StatusBadge status="active" statusMap={{}} /></div> }`
const brokenPlainCard = `export function Box() { return <Card><StatusBadge status="active" statusMap={{}} /></Card> }`
const correctHeader = `export function Head() { return <PageHeader page="/clients/[client_id]" title="A" badge={<StatusBadge status="active" statusMap={{}} />} /> }`
const correctDetail = `export function Line() { return <DetailLine label="Status" value={<StatusBadge status="active" statusMap={{}} />} /> }`

assert.ok(checkNameStatusSource("components/broken-card.tsx", brokenCard).length > 0)
assert.ok(checkNameStatusSource("components/broken-plain-card.tsx", brokenPlainCard).length > 0)
assert.deepEqual(checkNameStatusSource("app/clients/[client_id]/page.tsx", correctHeader), [])
assert.deepEqual(checkNameStatusSource("app/settings/assessments/[assessment_code]/page.tsx", correctDetail), [])
console.log("broken chip in a hand-made card:", checkNameStatusSource("components/broken-card.tsx", brokenCard).join(" | "))
console.log("broken chip in a Card:", checkNameStatusSource("components/broken-plain-card.tsx", brokenPlainCard).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkNameStatusSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Name status guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("name-status-guard.selftest.ts: ok")
