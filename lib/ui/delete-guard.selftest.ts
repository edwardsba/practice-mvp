/**
 * Guard (DL.1): one shared Delete.
 * A table delete, isActive: false, or a deleted status outside deleteRecord fails,
 * apart from named exceptions. A delete button that is not the shared one fails.
 * A page that works out or passes its own blocked reason fails.
 * Every schema link to a deletable record is named in the rules.
 */

import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { DELETE_KINDS } from "@/lib/delete/delete-kinds"
import { coveredLinks, DELETE_RULES } from "@/lib/delete/delete-rules"
import {
  REPO_ROOT,
  parseSource,
  resolveImportedName,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const DELETE_RECORD = "lib/delete/delete-record.ts"
const CASCADE = "lib/appointments/cascade-delete.ts"
const SHARED_BUTTON = "components/entity-delete-section.tsx"
const CONFIRM_BUTTON = "components/delete-confirmation-button.tsx"

/** One element each. Removing a tree item or replacing a saved form is not deleting a record. */
const EXCEPTIONS: { file: string; snippet: string; reason: string }[] = [
  { file: CASCADE, snippet: ".delete(assessmentOptions)", reason: "Appointment cascade: options go with the appointment." },
  { file: CASCADE, snippet: ".delete(assessmentElements)", reason: "Appointment cascade: elements go with the appointment." },
  { file: CASCADE, snippet: ".delete(assessmentResponses)", reason: "Appointment cascade: responses go with the appointment." },
  { file: CASCADE, snippet: ".delete(assessmentResults)", reason: "Appointment cascade: results go with the appointment." },
  { file: CASCADE, snippet: ".delete(sessionNotes)", reason: "Appointment cascade: session notes go with the appointment." },
  { file: CASCADE, snippet: ".delete(batteryInstances)", reason: "Appointment cascade: batteries go with the appointment." },
  { file: CASCADE, snippet: ".delete(clientLinkSessions)", reason: "Appointment cascade: link sessions go with the appointment." },
  { file: CASCADE, snippet: ".delete(assessmentAccessLinks)", reason: "Appointment cascade: access links go with the appointment." },
  { file: CASCADE, snippet: ".delete(assessmentInstances)", reason: "Appointment cascade: assessments go with the appointment." },
  { file: CASCADE, snippet: ".delete(appointments)", reason: "Appointment cascade: the appointment itself is erased by deleteRecord." },
  { file: "lib/client-background/block-mutations.ts", snippet: ".delete(clientRelationshipBlocks)", reason: "Removing a relationship inside the background trees is not deleting a record in this sense." },
  { file: "lib/client-background/block-mutations.ts", snippet: ".delete(clientRelationshipRecords)", reason: "Removing a person inside the background trees is not deleting a record in this sense." },
  { file: "lib/client-background/mutations.ts", snippet: ".delete(clientEventRecords)", reason: "Removing a history entry inside the background trees is not deleting a record in this sense." },
  { file: "lib/client-background/mutations.ts", snippet: ".delete(clientHistoryIssues)", reason: "Removing a history issue inside the background trees is not deleting a record in this sense." },
  { file: "lib/assessments/persist-practitioner-assessment.ts", snippet: ".delete(assessmentResponses)", reason: "Replacing answers when a form is saved again is not deleting a record." },
  { file: "lib/crisis-plans/sync-emergency-contacts.ts", snippet: ".delete(clientEmergencyContacts)", reason: "Saving a crisis plan replaces the contacts on that plan. The contact record itself is deleted only through deleteRecord." },
  { file: "lib/actions/contacts.ts", snippet: ".delete(professionalOrganisationLinks)", reason: "Saving a professional replaces organisation links. The professional is deleted only through deleteRecord." },
  { file: "lib/actions/funding.ts", snippet: ".delete(fundingApprovalTypeReports)", reason: "Saving an approval type replaces its report requirements." },
  { file: "lib/actions/funding.ts", snippet: ".delete(fundingApprovalReportLinks)", reason: "Saving an approval replaces its report links." },
  { file: "lib/actions/appointment-types.ts", snippet: ".delete(appointmentTypeFees)", reason: "Saving an appointment type replaces its fees." },
  { file: "lib/treatment-plans/commit.ts", snippet: "isActive: false", reason: "Saving a new treatment plan version hides the previous version. That is versioning, not Delete." },
  { file: "lib/crisis-plans/commit.ts", snippet: "isActive: false", reason: "Saving a new crisis plan version hides the previous version. That is versioning, not Delete." },
  { file: "lib/actions/practitioner-practice.ts", snippet: "isActive: false", reason: "Saving membership hours replaces the previous hours. The membership itself is deleted only through deleteRecord." },
]

const TABLE_BY_KIND: Record<(typeof DELETE_KINDS)[number], string> = {
  client: "clients",
  appointment: "appointments",
  session_note: "session_notes",
  claim: "claims",
  claim_type: "claim_types",
  funding_approval_type: "funding_approval_types",
  appointment_type: "appointment_types",
  report_type: "report_types",
  professional: "professionals",
  organisation: "professional_organisations",
  email_template: "email_templates",
  membership: "practitioner_practice_memberships",
  emergency_contact: "client_emergency_contacts",
  medical_contact: "client_medical_contacts",
  funding_approval: "funding_approvals",
  report: "simple_reports",
  treatment_plan: "treatment_plans",
  crisis_plan: "crisis_plans",
}

const SCHEMA_TABLES = new Set([
  "clients",
  "appointments",
  "sessionNotes",
  "claims",
  "claimTypes",
  "fundingApprovalTypes",
  "appointmentTypes",
  "reportTypes",
  "professionals",
  "professionalOrganisations",
  "emailTemplates",
  "practitionerPracticeMemberships",
  "clientEmergencyContacts",
  "clientMedicalContacts",
  "fundingApprovals",
  "simpleReports",
  "treatmentPlans",
  "crisisPlans",
  "assessmentOptions",
  "assessmentElements",
  "assessmentResponses",
  "assessmentResults",
  "batteryInstances",
  "clientLinkSessions",
  "assessmentAccessLinks",
  "assessmentInstances",
  "clientRelationshipBlocks",
  "clientRelationshipRecords",
  "clientEventRecords",
  "clientHistoryIssues",
  "professionalOrganisationLinks",
  "fundingApprovalTypeReports",
  "fundingApprovalReportLinks",
  "appointmentTypeFees",
  "practitionerAvailabilityBlocks",
])

const COLUMN_TARGET: Record<string, string> = {
  client_id: "clients",
  appointment_id: "appointments",
  session_note_id: "session_notes",
  claim_id: "claims",
  claim_type_id: "claim_types",
  funding_approval_type_id: "funding_approval_types",
  appointment_type_id: "appointment_types",
  report_type_id: "report_types",
  professional_id: "professionals",
  referrer_id: "professionals",
  prescriber_professional_id: "professionals",
  organisation_id: "professional_organisations",
  insurance_organisation_id: "professional_organisations",
  membership_id: "practitioner_practice_memberships",
  funding_approval_id: "funding_approvals",
  simple_report_id: "simple_reports",
  email_template_id: "email_templates",
  treatment_plan_id: "treatment_plans",
  crisis_plan_id: "crisis_plans",
}

function allowed(file: string, text: string): boolean {
  return EXCEPTIONS.some((row) => row.file === file && text.includes(row.snippet))
}

export function checkDeleteSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (rel.startsWith("db/")) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "delete") {
      const arg = node.arguments[0]
      const tableName = arg && ts.isIdentifier(arg) ? arg.text : null
      if (tableName && SCHEMA_TABLES.has(tableName) && rel !== DELETE_RECORD && !allowed(rel, node.getText())) {
        hits.push(`${rel}: a table is deleted outside deleteRecord`)
      }
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "set" &&
      node.arguments[0] &&
      ts.isObjectLiteralExpression(node.arguments[0])
    ) {
      const hides = node.arguments[0].properties.some(
        (prop) =>
          ts.isPropertyAssignment(prop) &&
          ts.isIdentifier(prop.name) &&
          prop.name.text === "isActive" &&
          prop.initializer.kind === ts.SyntaxKind.FalseKeyword
      )
      if (hides && rel !== DELETE_RECORD && !allowed(rel, "isActive: false")) {
        hits.push(`${rel}: a record is hidden outside deleteRecord`)
      }
    }
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
      (node.name.text === "reportStatus" || node.name.text === "status") &&
      ts.isStringLiteral(node.initializer) &&
      node.initializer.text === "deleted" &&
      rel !== DELETE_RECORD
    ) {
      hits.push(`${rel}: a record is marked deleted outside deleteRecord`)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)

  if (rel.startsWith("app/") || rel.startsWith("components/")) {
    const visitJsx = (node: ts.Node) => {
      const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null
      if (opening) {
        const local = opening.tagName.getText()
        const name = resolveImportedName(parsed, local)
        if (name === "DeleteConfirmationButton" && rel !== SHARED_BUTTON && rel !== CONFIRM_BUTTON) {
          hits.push(`${rel}: a delete button is not the shared EntityDeleteSection`)
        }
        if (name === "EntityDeleteSection") {
          for (const attr of opening.attributes.properties) {
            if (ts.isJsxAttribute(attr) && ts.isIdentifier(attr.name) && (attr.name.text === "blockedReason" || attr.name.text === "requiresReportConfirmation" || attr.name.text === "confirmationMessage" || attr.name.text === "entityName")) {
              hits.push(`${rel}: a page passes its own delete blocking or label`)
            }
          }
        }
      }
      ts.forEachChild(node, visitJsx)
    }
    visitJsx(parsed.sf)
  }

  if (/get\w+DeleteStatus|claimDeleteStatus|performSoftDelete/.test(source) && rel !== DELETE_RECORD) {
    hits.push(`${rel}: a page or action still works out its own delete status`)
  }
  return [...new Set(hits)]
}

export function schemaLinksToDeletable(): { table: string; link: string; target: string }[] {
  const deletable = new Set(Object.values(TABLE_BY_KIND))
  const found: { table: string; link: string; target: string }[] = []
  const dir = join(REPO_ROOT, "db/schema")
  for (const file of readdirSync(dir)) {
    if (!file.endsWith(".ts") || file === "index.ts") continue
    const source = readFileSync(join(dir, file), "utf8")
    const tables = [...source.matchAll(/export const \w+ = pgTable\(\s*['"]([^'"]+)['"]/g)]
    for (let i = 0; i < tables.length; i++) {
      const table = tables[i]![1]!
      const start = tables[i]!.index ?? 0
      const end = tables[i + 1]?.index ?? source.length
      const body = source.slice(start, end)
      const columns = [...body.matchAll(/(\w+):\s*uuid\(['"]([^'"]+)['"]\)([\s\S]*?)(?=\n\s*\w+:|$)/g)]
      for (const column of columns) {
        const sqlName = column[2]!
        const rest = column[3] ?? ""
        const ref = rest.match(/references\(\(\)\s*=>\s*(\w+)\.(\w+)/)
        let target: string | null = null
        if (ref) {
          const exportName = ref[1]!
          const mapped = Object.entries({
            clients: "clients",
            appointments: "appointments",
            sessionNotes: "session_notes",
            claims: "claims",
            claimTypes: "claim_types",
            fundingApprovalTypes: "funding_approval_types",
            appointmentTypes: "appointment_types",
            reportTypes: "report_types",
            professionals: "professionals",
            professionalOrganisations: "professional_organisations",
            emailTemplates: "email_templates",
            practitionerPracticeMemberships: "practitioner_practice_memberships",
            clientEmergencyContacts: "client_emergency_contacts",
            clientMedicalContacts: "client_medical_contacts",
            fundingApprovals: "funding_approvals",
            simpleReports: "simple_reports",
            treatmentPlans: "treatment_plans",
            crisisPlans: "crisis_plans",
          }).find(([name]) => name === exportName)
          target = mapped?.[1] ?? null
        } else if (sqlName === "previous_version_id") {
          target = table
        } else if (COLUMN_TARGET[sqlName]) {
          target = COLUMN_TARGET[sqlName]!
        }
        if (!target || !deletable.has(target)) continue
        if (table === target && sqlName.endsWith("_id") && column[1]!.toLowerCase().includes("id") && body.indexOf(".primaryKey()") >= 0 && column[0].includes("primaryKey")) {
          continue
        }
        if (column[0].includes(".primaryKey()")) continue
        found.push({ table, link: `${table}.${sqlName}`, target })
      }
    }
  }
  return found
}

export function missingSchemaLinks(): string[] {
  const missing: string[] = []
  for (const row of schemaLinksToDeletable()) {
    const kind = DELETE_KINDS.find((item) => TABLE_BY_KIND[item] === row.target)
    if (!kind) continue
    if (row.table === row.target) continue
    if (!coveredLinks(kind).has(row.link)) {
      missing.push(`${row.link} points to ${row.target}, and the ${kind} rule does not name it`)
    }
  }
  return missing
}

const brokenTableDelete = `export async function wipe(db) { await db.delete(clients).where(eq(clients.clientId, id)) }`
const brokenHide = `export async function wipe(db) { await db.update(clients).set({ isActive: false }) }`
const brokenSchemaGap = `clients.favourite_colour`
const brokenStatus = `export async function wipe(db) { await db.update(simpleReports).set({ reportStatus: "deleted" }) }`
const brokenButton = `export function Page() { return <DeleteConfirmationButton entityName="Client" onDelete={async () => {}} /> }`
const brokenReason = `export function Page() { return <EntityDeleteSection kind="client" id="1" blockedReason="no" deleteAction={async () => {}} /> }`
const brokenAlias = `import { DeleteConfirmationButton as Del } from "@/components/delete-confirmation-button"\nexport function Page() { return <Del entityName="Client" onDelete={async () => {}} /> }`
const correct = `export function Page() { return <EntityDeleteSection kind="client" id="1" deleteAction={async () => {}} /> }`

assert.ok(checkDeleteSource("lib/example.ts", brokenTableDelete).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenHide).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenStatus).length > 0)
assert.ok(checkDeleteSource("app/example.tsx", brokenButton).length > 0)
assert.ok(checkDeleteSource("app/example.tsx", brokenReason).length > 0)
assert.ok(checkDeleteSource("components/example.tsx", brokenAlias).length > 0)
assert.deepEqual(checkDeleteSource("app/example.tsx", correct), [])
assert.equal(coveredLinks("client").has(brokenSchemaGap), false)
console.log("broken table delete:", checkDeleteSource("lib/example.ts", brokenTableDelete).join(" | "))
console.log("broken hide:", checkDeleteSource("lib/example.ts", brokenHide).join(" | "))
console.log("broken deleted status:", checkDeleteSource("lib/example.ts", brokenStatus).join(" | "))
console.log("broken delete button:", checkDeleteSource("app/example.tsx", brokenButton).join(" | "))
console.log("broken page blocked reason:", checkDeleteSource("app/example.tsx", brokenReason).join(" | "))
console.log("broken aliased delete button:", checkDeleteSource("components/example.tsx", brokenAlias).join(" | "))

assert.equal(DELETE_KINDS.every((kind) => DELETE_RULES[kind]), true)
for (const kind of DELETE_KINDS) {
  const rule = DELETE_RULES[kind]
  if (rule.usedBy === "nothing") assert.ok(rule.nothingReason, `${kind} says nothing blocks it, without a reason`)
}

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkDeleteSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Delete guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)

const missing = missingSchemaLinks()
assert.deepEqual(missing, [], `Delete rules missed a schema link:\n${missing.map((row) => `  - ${row}`).join("\n")}`)
console.log("delete-guard.selftest.ts: ok")
