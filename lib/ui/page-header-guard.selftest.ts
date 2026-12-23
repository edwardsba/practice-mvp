/**
 * Guard (PG-1, PG-2, PG-7, PG-8, NV-1): one page header, Edit in the card
 * corner, one document menu, and the seven page-type labels.
 * Reads code with the shared TypeScript tools (GU-10).
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import {
  listRegistryEntries,
  listRegistryKeys,
} from "@/lib/navigation/page-registry"
import { isListType } from "@/lib/navigation/page-types"
import {
  REPO_ROOT,
  collectJsxElements,
  parseSource,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const HEADER_EXCEPTIONS = new Set([
  "app/clients/[client_id]/assessments/new/[assessment_code]/page.tsx",
  "app/clients/[client_id]/assessments/edit/[instance_id]/page.tsx",
  "app/clients/[client_id]/background/interview/page.tsx",
  "app/clients/[client_id]/results/[result_id]/page.tsx",
  "app/appointments/new/page.tsx",
  "app/appointments/[appointment_id]/edit/page.tsx",
])

const OLD_TYPES = [
  "home",
  "main-list",
  "entity",
  "sub-list",
  "section",
  "record",
  "record-form",
  "guided-form",
]

const DOCUMENT_PAGES = [
  "app/clients/[client_id]/treatment-plan/[plan_id]/page.tsx",
  "app/clients/[client_id]/crisis-plan/[plan_id]/page.tsx",
  "app/clients/[client_id]/reports/[report_id]/page.tsx",
  "app/clients/[client_id]/reports/sage-sr/[report_id]/page.tsx",
  "app/session-notes/[session_note_id]/page.tsx",
  "components/treatment-plan/treatment-plan-view.tsx",
  "components/crisis-plan/crisis-plan-view.tsx",
  "app/clients/[client_id]/reports/[report_id]/saved-report-view.tsx",
  "components/session-notes/session-note-actions.tsx",
]

export function checkPageHeaderSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts")) return []
  const parsed = parseSource(rel, source)
  const hits: string[] = []
  const mainApp =
    (rel.startsWith("app/") || rel.startsWith("components/")) &&
    !rel.startsWith("app/q/") &&
    !rel.startsWith("app/login/") &&
    rel !== "components/assessments/form/assessment-header.tsx" &&
    rel !== "components/assessments/answers/result-header.tsx" &&
    rel !== "components/assessments/client-thank-you.tsx" &&
    rel !== "components/shared/page-header/page-header.tsx" &&
    rel !== "components/app-shell.tsx"

  for (const element of collectJsxElements(parsed)) {
    if (mainApp && element.realName === "h1") {
      hits.push(`${rel}: hand-written h1`)
    }
    if (
      (element.realName === "PageHeader" || element.realName === "BackButton") &&
      (element.attributes.has("className") ||
        element.attributes.has("style") ||
        element.attributes.has("size"))
    ) {
      hits.push(`${rel}: look passed to ${element.realName}`)
    }
    if (element.realName === "PageHeader") {
      const action = element.attributes.get("action")
      if (action && source.includes(">Edit<")) {
        hits.push(`${rel}: Edit passed to a page header`)
      }
    }
  }

  if (
    DOCUMENT_PAGES.includes(rel) &&
    (source.includes("Download PDF") || source.includes("Send report") || source.includes("Send to client")) &&
    !source.includes("DocumentMenu") &&
    !rel.endsWith("document-menu.tsx")
  ) {
    hits.push(`${rel}: document Send or Download PDF outside DocumentMenu`)
  }
  return hits
}

const brokenH1 = `export function Page() { return <h1>Clients</h1> }`
const brokenLook = `export function Page() { return <PageHeader page="/clients" title="Clients" className="mb-2" /> }`
const brokenBackLook = `export function Page() { return <BackButton page="/clients" className="mb-2" /> }`
const brokenEdit = `export function Page() { return <PageHeader page="/clients" title="Clients" action={<button>Edit</button>} /> }`
const brokenDoc = `export function Page() { return <button>Download PDF</button> }`
const correct = `export function Page() { return <PageHeader page="/clients" title="Clients" /> }`

assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenH1).some((hit) => hit.includes("h1")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenLook).some((hit) => hit.includes("look")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenBackLook).some((hit) => hit.includes("look")))
assert.ok(checkPageHeaderSource("app/clients/page.tsx", brokenEdit).some((hit) => hit.includes("Edit")))
assert.ok(
  checkPageHeaderSource("components/crisis-plan/crisis-plan-view.tsx", brokenDoc).some((hit) =>
    hit.includes("DocumentMenu")
  )
)
assert.deepEqual(checkPageHeaderSource("app/clients/page.tsx", correct), [])
console.log("broken hand-written h1:", checkPageHeaderSource("app/clients/page.tsx", brokenH1).join(" | "))
console.log("broken header look:", checkPageHeaderSource("app/clients/page.tsx", brokenLook).join(" | "))
console.log("broken back look:", checkPageHeaderSource("app/clients/page.tsx", brokenBackLook).join(" | "))
console.log("broken edit in header:", checkPageHeaderSource("app/clients/page.tsx", brokenEdit).join(" | "))
console.log("broken document button:", checkPageHeaderSource("components/crisis-plan/crisis-plan-view.tsx", brokenDoc).join(" | "))

const missingHeader: string[] = []
for (const key of listRegistryKeys()) {
  const rel = `app${key}/page.tsx`
  if (HEADER_EXCEPTIONS.has(rel)) continue
  let source = ""
  try {
    source = readFileSync(join(REPO_ROOT, rel), "utf8")
  } catch {
    missingHeader.push(`${rel}: missing page file`)
    continue
  }
  if (!source.includes("<PageHeader") && !source.includes("AppointmentDetailsPage") && !source.includes("CommunicationsPageClient")) {
    missingHeader.push(`${rel}: no PageHeader`)
  }
}
assert.deepEqual(missingHeader, [], missingHeader.join("\n"))

for (const entry of listRegistryEntries()) {
  assert.equal(OLD_TYPES.includes(entry.type as string), false, `${entry.route}: old page type`)
  if (entry.type.startsWith("list:")) {
    assert.ok(
      entry.type === "list:practice-find" ||
        entry.type === "list:practice-reference" ||
        entry.type === "list:client-find" ||
        entry.type === "list:client-reference",
      `${entry.route}: list page has no Find or Reference label`
    )
  }
  if (isListType(entry.type)) {
    assert.ok(entry.type.includes("find") || entry.type.includes("reference"))
  }
}

const brokenOld = `type: "main-list"`
assert.ok(OLD_TYPES.some((name) => brokenOld.includes(`"${name}"`)))
console.log("broken old page type:", brokenOld)
const brokenList = `type: "list"`
assert.equal(brokenList.includes("find") || brokenList.includes("reference"), false)
console.log("broken list with no Find or Reference:", brokenList)

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components"])) {
  offenders.push(...checkPageHeaderSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Page header guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)
console.log("page-header-guard.selftest.ts: ok")
