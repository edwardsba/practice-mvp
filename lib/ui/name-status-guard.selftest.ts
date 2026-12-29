/**
 * Guard (LS-6, DP-6, PG-1, CL-7): a status badge may only be the status of
 * NameWithStatus or RecordStatusLine, the badge of PageHeader, the value of a
 * DetailLine, in a table cell, or in a SectionCard heading.
 * Named places that are not those are listed with a reason.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  REPO_ROOT,
  parseSource,
  resolveImportedName,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const BADGES = new Set(["StatusBadge", "DocumentBadge", "PsqStatusBadge", "AsqStatusBadge", "MseStatusBadge"])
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
const NAMED: { file: string; badge: string; reason: string }[] = [
  { file: "components/shared/document/document-corner.tsx", badge: "StatusBadge", reason: "DocumentBadge, which is itself placed only beside a title (DP-11)" },
  { file: "components/calendar/calendar-timed-grid.tsx", badge: "PsqStatusBadge", reason: "calendar design later" },
  { file: "app/clients/[client_id]/reports/new/report-form.tsx", badge: "PsqStatusBadge", reason: "decided with cards and sections" },
  { file: "app/clients/[client_id]/reports/new/report-form.tsx", badge: "AsqStatusBadge", reason: "decided with cards and sections" },
  { file: "components/clients/referral-funding-quick-view.tsx", badge: "StatusBadge", reason: "decided with cards and sections" },
  { file: "components/funding/claims-funding-page.tsx", badge: "StatusBadge", reason: "decided with cards and sections" },
  { file: "app/session-notes/[session_note_id]/page.tsx", badge: "MseStatusBadge", reason: "decided with cards and sections" },
]

const PROP_HOMES: Record<string, string> = {
  NameWithStatus: "status",
  RecordStatusLine: "status",
  PageHeader: "badge",
  DetailLine: "value",
}

function tagName(tag: ts.JsxTagNameExpression, parsed: ReturnType<typeof parseSource>): string {
  const local = tag.getText()
  const resolved = resolveImportedName(parsed, local)
  const name = resolved.includes(".") ? resolved.split(".").pop()! : resolved
  return name === "default" ? local : name
}

function allowedPlace(node: ts.Node, parsed: ReturnType<typeof parseSource>): boolean {
  let current: ts.Node | undefined = node.parent
  let child: ts.Node = node
  while (current) {
    if (ts.isJsxAttribute(current) && ts.isIdentifier(current.name)) {
      const opening = current.parent?.parent
      if (opening && (ts.isJsxOpeningElement(opening) || ts.isJsxSelfClosingElement(opening))) {
        const owner = tagName(opening.tagName, parsed)
        if (PROP_HOMES[owner] === current.name.text) return true
      }
    }
    if (ts.isJsxElement(current) || ts.isJsxSelfClosingElement(current)) {
      const opening = ts.isJsxElement(current) ? current.openingElement : current
      const owner = tagName(opening.tagName, parsed)
      if (owner === "TableCell" || owner === "SectionCard" || owner === "CardCorner") return true
    }
    child = current
    current = current.parent
  }
  void child
  return false
}

export function checkNameStatusSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (!rel.startsWith("app/") && !rel.startsWith("components/")) return []
  if (DRAWERS.has(rel)) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const visit = (node: ts.Node) => {
    const opening = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : null
    if (opening) {
      const badge = tagName(opening.tagName, parsed)
      if (BADGES.has(badge) && !allowedPlace(opening, parsed)) {
        const named = NAMED.some((row) => row.file === rel && row.badge === badge && row.reason)
        if (!named) hits.push(`${rel}: a status badge is drawn outside its allowed place`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hits
}

const brokenCard = `export function Cardish() { return <div className="card"><StatusBadge status="active" statusMap={{}} /></div> }`
const brokenPlainCard = `export function Box() { return <Card><StatusBadge status="active" statusMap={{}} /></Card> }`
const brokenAliased = `import { StatusBadge as SB } from "@/components/ui/status-badge"\nexport function Cardish() { return <div className="card"><SB status="active" statusMap={{}} /></div> }`
const correctHeader = `export function Head() { return <PageHeader page="/clients/[client_id]" title="A" badge={<StatusBadge status="active" statusMap={{}} />} /> }`
const correctDetail = `export function Line() { return <DetailLine label="Status" value={<StatusBadge status="active" statusMap={{}} />} /> }`

assert.ok(checkNameStatusSource("components/broken-card.tsx", brokenCard).length > 0)
assert.ok(checkNameStatusSource("components/broken-plain-card.tsx", brokenPlainCard).length > 0)
assert.ok(checkNameStatusSource("components/broken-aliased-card.tsx", brokenAliased).length > 0)
assert.deepEqual(checkNameStatusSource("app/clients/[client_id]/page.tsx", correctHeader), [])
assert.deepEqual(checkNameStatusSource("app/settings/assessments/[assessment_code]/page.tsx", correctDetail), [])
console.log("broken chip in a hand-made card:", checkNameStatusSource("components/broken-card.tsx", brokenCard).join(" | "))
console.log("broken chip in a Card:", checkNameStatusSource("components/broken-plain-card.tsx", brokenPlainCard).join(" | "))
console.log("broken chip imported under another name:", checkNameStatusSource("components/broken-aliased-card.tsx", brokenAliased).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkNameStatusSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Name status guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("name-status-guard.selftest.ts: ok")
