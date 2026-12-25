/**
 * Guard (LS-1, LS-5, LS-6): record lists use RecordList.
 * Score tables stay named, each with its reason.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  listRegistryEntries,
  type PageRegistryKey,
} from "@/lib/navigation/page-registry"
import { isListType } from "@/lib/navigation/page-types"
import { recordListDesign } from "@/lib/ui/record-list"
import {
  REPO_ROOT,
  attribute,
  collectImports,
  collectJsxElements,
  elementHasClassName,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

/** Score tables, the calendar, and email layout. Named by file, with the reason. */
const TABLE_EXCEPTIONS: Record<string, string> = {
  "components/ui/table.tsx": "the shared table primitive RecordList draws",
  "components/shared/record-list/record-list.tsx": "RecordList itself",
  "app/clients/[client_id]/results/[result_id]/page.tsx": "assessment score tables",
  "app/session-notes/[session_note_id]/page.tsx": "session note score tables",
  "components/session-notes/ongoing-assessments-table.tsx": "session note ongoing assessment scores",
  "components/session-notes/risk-assessment-table.tsx": "session note risk scores",
  "components/session-notes/session-note-document.tsx": "session note document tables",
  "components/report/results-table.tsx": "report score tables",
  "components/report/btp-results-table.tsx": "report BTP score tables",
  "components/report/assessment-summary-methodology-note.tsx": "report methodology table",
  "components/assessments/answers/result-summary-box.tsx": "assessment summary comparison table",
  "components/calendar/calendar-timed-grid.tsx": "calendar time grid",
  "lib/email/templates.ts": "email layout tables",
  "app/settings/appointment-types/page.tsx": "left: status has no map",
  "app/settings/email-templates/page.tsx": "left: status has no map, and Has action button is not on every edit form",
  "app/settings/assessments/page.tsx": "left: status has no map",
  "app/clients/[client_id]/communications/communications-page-client.tsx": "left: status has no map",
  "app/funding/claims/[claim_id]/page.tsx": "left: appointments have two links; reports show a raw status",
  "app/funding/approvals/[approval_id]/page.tsx": "left: reporting rows have View or Create report",
  "app/settings/appointment-types/[type_id]/page.tsx": "left: fee status has no map",
}

const LIST_PAGE_EXCEPTIONS = new Set([
  "app/clients/[client_id]/claims/page.tsx",
  "app/settings/appointment-types/page.tsx",
  "app/settings/email-templates/page.tsx",
  "app/settings/assessments/page.tsx",
  "app/clients/[client_id]/communications/page.tsx",
  "app/clients/[client_id]/communications/communications-page-client.tsx",
])

const LOOK = ["className", "style", "size", "variant"]

function routeForFile(rel: string): string | null {
  const match = rel.match(/^app(\/.*)\/page\.tsx$/)
  return match ? match[1]! : null
}

export function checkRecordListSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const elements = collectJsxElements(parsed)

  const usesTable =
    elements.some((element) =>
      ["Table", "table", "TableRow", "TableCell", "TableHead"].includes(element.realName)
    ) || collectImports(parsed).some((binding) => binding.specifier === "@/components/ui/table")
  if (usesTable && !TABLE_EXCEPTIONS[rel]) {
    hits.push(`${rel}: table outside RecordList`)
  }

  for (const binding of collectImports(parsed)) {
    if (binding.imported === "RecordList" && binding.local !== "RecordList") {
      hits.push(`${rel}: RecordList renamed`)
    }
  }

  if (
    rel !== "components/shared/record-list/record-list.tsx" &&
    /function RecordList\b|const RecordList\b/.test(source) &&
    /data-record-list/.test(source)
  ) {
    hits.push(`${rel}: a second list copies RecordList`)
  }

  for (const element of elements) {
    if (element.realName !== "RecordList") continue
    if (element.unknownSpread) hits.push(`${rel}: RecordList takes a spread that could not be read`)
    if (LOOK.some((name) => attribute(element, name).status !== "absent") || elementHasClassName(element)) {
      hits.push(`${rel}: look passed to RecordList`)
    }
    const pageAttr = attribute(element, "page")
    const route = routeForFile(rel)
    if (pageAttr.status === "known" && route && pageAttr.value !== route) {
      hits.push(`${rel}: RecordList page is not this page`)
    }
  }

  if (source.includes('part: "hidden"') || source.includes("part: 'hidden'")) {
    const opens = /\bhref\b/.test(source) || /\bonOpen\b/.test(source)
    if (!opens) hits.push(`${rel}: a list hides a detail but opens nothing`)
    const pageMatch = source.match(/page="([^"]+)"/)
    if (pageMatch) {
      const entry = listRegistryEntries().find((item) => item.route === pageMatch[1])
      const design = entry ? recordListDesign(entry.type) : null
      if (design?.phone === "cards") hits.push(`${rel}: a card hides a detail`)
    }
  }

  return hits
}

const brokenTable = `import { Table } from "@/components/ui/table"\nexport function Page() { return <Table /> }`
const brokenLook = `export function Page() { return <RecordList page="/clients" items={[]} columns={[]} empty="x" className="p-2" /> }`
const brokenSpread = `export function Page() { return <RecordList {...{ className: "p-2" }} page="/clients" items={[]} columns={[]} empty="x" /> }`
const brokenRename = `import { RecordList as RL } from "@/components/shared/record-list"\nexport function Page() { return <RL page="/clients" items={[]} columns={[]} empty="x" /> }`
const brokenPage = `export function Page() { return <RecordList page="/appointments" items={[]} columns={[]} empty="x" /> }`
const brokenHide = `export function Page() { return <RecordList page="/settings/professions" columns={[{ part: "hidden" }]} items={[{ cells: {} }]} empty="x" /> }`
const brokenCopy = `function RecordList() { return <div data-record-list="slim" /> }`
const correct = `export function Page() { return <RecordList page="/clients" items={[]} columns={[]} empty="No clients yet." /> }`

assert.ok(checkRecordListSource("app/clients/page.tsx", brokenTable).some((hit) => hit.includes("table")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenLook).some((hit) => hit.includes("look")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenSpread).some((hit) => hit.includes("look") || hit.includes("spread")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenRename).some((hit) => hit.includes("renamed")))
assert.ok(checkRecordListSource("app/clients/page.tsx", brokenPage).some((hit) => hit.includes("not this page")))
assert.ok(checkRecordListSource("app/settings/professions/page.tsx", brokenHide).some((hit) => hit.includes("opens nothing") || hit.includes("card hides")))
assert.ok(checkRecordListSource("components/broken-list.tsx", brokenCopy).some((hit) => hit.includes("copies")))
assert.deepEqual(checkRecordListSource("app/clients/page.tsx", correct), [])
console.log("broken table outside RecordList:", checkRecordListSource("app/clients/page.tsx", brokenTable).join(" | "))
console.log("broken RecordList look:", checkRecordListSource("app/clients/page.tsx", brokenLook).join(" | "))
console.log("broken RecordList spread:", checkRecordListSource("app/clients/page.tsx", brokenSpread).join(" | "))
console.log("broken RecordList rename:", checkRecordListSource("app/clients/page.tsx", brokenRename).join(" | "))
console.log("broken RecordList other page:", checkRecordListSource("app/clients/page.tsx", brokenPage).join(" | "))
console.log("broken hidden detail:", checkRecordListSource("app/settings/professions/page.tsx", brokenHide).join(" | "))
console.log("broken copied list:", checkRecordListSource("components/broken-list.tsx", brokenCopy).join(" | "))

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkRecordListSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}

for (const entry of listRegistryEntries()) {
  if (!isListType(entry.type)) continue
  const rel = `app${entry.route}/page.tsx`
  if (LIST_PAGE_EXCEPTIONS.has(rel) || entry.route === "/clients/[client_id]/claims") continue
  let source = ""
  try {
    source = readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    offenders.push(`${rel}: missing list page`)
    continue
  }
  const host =
    source.includes("<RecordList") ||
    source.includes("ClientsTable") ||
    source.includes("AssessmentsTable") ||
    source.includes("ProfessionsManager") ||
    source.includes("ClaimTypesManager")
  if (!host) offenders.push(`${rel}: list page does not use RecordList`)
  if (entry.type !== "list:practice-find" && entry.type !== "list:practice-reference" && entry.type !== "list:client-find" && entry.type !== "list:client-reference") {
    offenders.push(`${rel}: list page has no Find or Reference label`)
  }
}

assert.deepEqual(offenders, [], `Record list guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("record-list-guard.selftest.ts: ok")

void (null as unknown as PageRegistryKey)
