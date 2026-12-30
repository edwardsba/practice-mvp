/**
 * Guard (DL.1): one shared Delete. Fails by default.
 * A table delete, a hide, raw SQL that deletes or hides, or a delete action
 * called outside EntityDeleteSection fails, apart from named exceptions.
 * Every schema link to a deletable record is read through Drizzle.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { getTableConfig, type PgTable } from "drizzle-orm/pg-core"

import * as schema from "@/db/schema"
import Module, { createRequire } from "node:module"

import { DELETE_KINDS } from "@/lib/delete/delete-kinds"
import {
  REPO_ROOT,
  collectImports,
  parseSource,
  resolveImportedName,
  ts,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

type Load = (request: string, ...rest: unknown[]) => unknown
const loader = Module as unknown as { _load: Load }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === "server-only") return {}
  return load.call(this, request, ...rest)
}

const SHARED_DELETE = new Set([
  "lib/delete/delete-record.ts",
  "lib/delete/delete-rules.ts",
])

/** One element in one function. */
const EXCEPTIONS: { file: string; fn: string; snippet: string; reason: string }[] = [
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(assessmentOptions)", reason: "Appointment cascade: options go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(assessmentElements)", reason: "Appointment cascade: elements go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(assessmentResponses)", reason: "Appointment cascade: responses go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(assessmentResults)", reason: "Appointment cascade: results go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(sessionNotes)", reason: "Appointment cascade: session notes go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(batteryInstances)", reason: "Appointment cascade: batteries go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(clientLinkSessions)", reason: "Appointment cascade: link sessions go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(assessmentAccessLinks)", reason: "Appointment cascade: access links go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(assessmentInstances)", reason: "Appointment cascade: assessments go with the appointment." },
  { file: "lib/appointments/cascade-delete.ts", fn: "cascadeDeleteAppointment", snippet: ".delete(appointments)", reason: "Appointment cascade: the appointment itself is erased by deleteRecord." },
  { file: "lib/client-background/block-mutations.ts", fn: "deleteRelationshipBlockIn", snippet: ".delete(clientRelationshipBlocks)", reason: "Removing a relationship inside the background trees is not deleting a record in this sense." },
  { file: "lib/client-background/block-mutations.ts", fn: "removeBlockMemberIn", snippet: ".delete(clientRelationshipRecords)", reason: "Removing a person inside the background trees is not deleting a record in this sense." },
  { file: "lib/client-background/block-mutations.ts", fn: "saveRelationshipStatusWithCurrentBlockIn", snippet: ".delete(clientRelationshipBlocks)", reason: "Saving relationship status can remove an empty current block. That is not deleting a record in this sense." },
  { file: "lib/client-background/block-mutations.ts", fn: "saveWhoRaisedYouIn", snippet: ".delete(clientRelationshipBlocks)", reason: "Saving who raised the client can remove a relationship block. That is not deleting a record in this sense." },
  { file: "lib/client-background/mutations.ts", fn: "deleteEvent", snippet: ".delete(clientEventRecords)", reason: "Removing a history entry inside the background trees is not deleting a record in this sense." },
  { file: "lib/client-background/mutations.ts", fn: "deleteHistoryIssue", snippet: ".delete(clientEventRecords)", reason: "Removing a history issue also removes its events. That is not deleting a record in this sense." },
  { file: "lib/client-background/mutations.ts", fn: "deleteHistoryIssue", snippet: ".delete(clientHistoryIssues)", reason: "Removing a history issue inside the background trees is not deleting a record in this sense." },
  { file: "lib/assessments/persist-practitioner-assessment.ts", fn: "persistEditPractitionerAssessmentInTx", snippet: ".delete(assessmentResponses)", reason: "Replacing answers when a form is saved again is not deleting a record." },
  { file: "lib/crisis-plans/sync-emergency-contacts.ts", fn: "syncEmergencyContacts", snippet: ".delete(clientEmergencyContacts)", reason: "Saving a crisis plan replaces the contacts on that plan." },
  { file: "lib/actions/contacts.ts", fn: "syncOrganisationLinks", snippet: ".delete(professionalOrganisationLinks)", reason: "Saving a professional replaces organisation links." },
  { file: "lib/actions/funding.ts", fn: "upsertFundingApprovalType", snippet: ".delete(fundingApprovalTypeReports)", reason: "Saving an approval type replaces its report requirements." },
  { file: "lib/actions/funding.ts", fn: "upsertFundingApproval", snippet: ".delete(fundingApprovalReportLinks)", reason: "Saving an approval replaces its report links." },
  { file: "lib/actions/appointment-types.ts", fn: "upsertAppointmentType", snippet: ".delete(appointmentTypeFees)", reason: "Saving an appointment type replaces its fees." },
  { file: "lib/treatment-plans/commit.ts", fn: "commitTreatmentPlan", snippet: "isActive: false", reason: "Saving a new treatment plan version hides the previous version." },
  { file: "lib/crisis-plans/commit.ts", fn: "commitCrisisPlan", snippet: "isActive: false", reason: "Saving a new crisis plan version hides the previous version." },
  { file: "lib/actions/practitioner-practice.ts", fn: "upsertAvailabilityBlocks", snippet: "isActive: false", reason: "Saving membership hours replaces the previous hours." },
]

/** Links with no foreign key. Each names the column and why it is a link. */
const LINKS_WITHOUT_FK: { link: string; target: string; reason: string }[] = [
  { link: "appointments.funding_approval_id", target: "funding_approvals", reason: "An appointment names the approval it uses." },
  { link: "appointments.appointment_type_id", target: "appointment_types", reason: "An appointment names its type." },
  { link: "appointments.membership_id", target: "practitioner_practice_memberships", reason: "An appointment names the membership." },
  { link: "simple_reports.report_type_id", target: "report_types", reason: "A report names its type." },
  { link: "simple_reports.funding_approval_id", target: "funding_approvals", reason: "A report names the approval it belongs to." },
  { link: "simple_reports.previous_version_id", target: "simple_reports", reason: "A report version names the version before it." },
  { link: "session_notes.previous_version_id", target: "session_notes", reason: "A session note version names the version before it." },
  { link: "assessment_instances.appointment_id", target: "appointments", reason: "An assessment names the appointment it belongs to." },
  { link: "assessment_instances.session_note_id", target: "session_notes", reason: "An assessment names the session note it belongs to." },
  { link: "funding_approval_report_links.simple_report_id", target: "simple_reports", reason: "An approval report link names the report." },
  { link: "client_event_records.prescriber_professional_id", target: "professionals", reason: "A history medication names the prescribing professional." },
  { link: "sage_sr_diagnostic_reports.previous_version_id", target: "sage_sr_diagnostic_reports", reason: "A SAGE-SR report version names the version before it." },
]


function enclosingFunction(node: ts.Node): string {
  let current: ts.Node | undefined = node
  while (current) {
    if (ts.isFunctionDeclaration(current) && current.name) return current.name.text
    if (ts.isMethodDeclaration(current) && ts.isIdentifier(current.name)) return current.name.text
    if ((ts.isFunctionExpression(current) || ts.isArrowFunction(current)) && current.parent && ts.isVariableDeclaration(current.parent) && ts.isIdentifier(current.parent.name)) {
      return current.parent.name.text
    }
    if (ts.isFunctionDeclaration(current) && current.name) return current.name.text
    current = current.parent
  }
  return ""
}

/** A delete inside a transaction callback still belongs to the exported function around it. */
function enclosingExportedFunction(node: ts.Node): string {
  let current: ts.Node | undefined = node
  let found = ""
  while (current) {
    if (ts.isFunctionDeclaration(current) && current.name) found = current.name.text
    if ((ts.isFunctionExpression(current) || ts.isArrowFunction(current)) && current.parent && ts.isVariableDeclaration(current.parent) && ts.isIdentifier(current.parent.name)) {
      found = current.parent.name.text
    }
    current = current.parent
  }
  return found
}

function allowed(file: string, fn: string, text: string): boolean {
  return EXCEPTIONS.some((row) => row.file === file && row.fn === fn && text.includes(row.snippet))
}

const SCHEMA_EXPORTS = new Set(Object.keys(schema))

function resolvedTableArg(parsed: ReturnType<typeof parseSource>, arg: ts.Expression): string | null {
  const name = ts.isIdentifier(arg)
    ? resolveImportedName(parsed, arg.text)
    : ts.isPropertyAccessExpression(arg)
      ? resolveImportedName(parsed, arg.getText())
      : null
  if (!name) return null
  const exported = name.includes(".") ? name.split(".").pop()! : name
  return SCHEMA_EXPORTS.has(exported) ? exported : null
}

function objectHides(expr: ts.Expression, bindings: Map<string, ts.Expression>): boolean {
  let current: ts.Expression = expr
  if (ts.isIdentifier(current)) {
    const bound = bindings.get(current.text)
    if (bound) current = bound
  }
  if (!ts.isObjectLiteralExpression(current)) return false
  return current.properties.some((prop) => {
    if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.name) || prop.name.text !== "isActive") return false
    return prop.initializer.kind !== ts.SyntaxKind.TrueKeyword
  })
}

function statusText(expr: ts.Expression, bindings: Map<string, ts.Expression>): string | null {
  let current = expr
  if (ts.isIdentifier(current)) {
    const bound = bindings.get(current.text)
    if (bound) current = bound
  }
  if (ts.isAsExpression(current) || ts.isSatisfiesExpression(current) || ts.isParenthesizedExpression(current)) {
    return statusText(current.expression, bindings)
  }
  if (ts.isStringLiteral(current) || ts.isNoSubstitutionTemplateLiteral(current)) return current.text
  return null
}

function sqlText(node: ts.Node): string | null {
  if (ts.isTaggedTemplateExpression(node) && node.tag.getText() === "sql") return node.template.getText()
  if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isStringLiteral(node)) return node.text
  return null
}

/** Tree deletes are not the shared Delete. Each is named with its reason. */
const TREE_DELETES: Record<string, string> = {
  deleteEventAction: "Removing a history event is not the shared Delete.",
  deleteHistoryIssueAction: "Removing a history issue is not the shared Delete.",
  deleteRelationshipBlockAction: "Removing a relationship block is not the shared Delete.",
}

function isRecordDeleteName(name: string): boolean {
  return /^delete[A-Z]/.test(name) && !(name in TREE_DELETES) && name !== "deleteRecord" && name !== "deleteAction"
}

const RECORD_TYPES_FILE = "components/shared/record-panel/record-types.tsx"

function allowedDeleteRegions(parsed: ReturnType<typeof parseSource>, bindings: Map<string, ts.Expression>): ts.Node[] {
  const regions: ts.Node[] = []
  const visit = (node: ts.Node) => {
    const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null
    if (opening && resolveImportedName(parsed, opening.tagName.getText()) === "EntityDeleteSection") {
      for (const attr of opening.attributes.properties) {
        if (!ts.isJsxAttribute(attr) || !ts.isIdentifier(attr.name) || attr.name.text !== "deleteAction" || !attr.initializer) continue
        const expr = ts.isJsxExpression(attr.initializer) ? attr.initializer.expression : undefined
        if (!expr) continue
        regions.push(expr)
        if (ts.isIdentifier(expr)) {
          const bound = bindings.get(expr.text)
          if (bound) regions.push(bound)
        }
      }
    }
    // What a record type's edit form deletes with. RecordPanel hands it to EntityDeleteSection.
    if (parsed.sf.fileName.endsWith(RECORD_TYPES_FILE) && ts.isPropertyAssignment(node) && node.name.getText() === "remove") {
      regions.push(node.initializer)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return regions
}

function inside(node: ts.Node, regions: ts.Node[]): boolean {
  return regions.some((region) => node.pos >= region.pos && node.end <= region.end)
}

function misplacedDeleteActions(rel: string, parsed: ReturnType<typeof parseSource>, bindings: Map<string, ts.Expression>): string[] {
  const hits: string[] = []
  const regions = allowedDeleteRegions(parsed, bindings)
  const imported = new Set(
    collectImports(parsed)
      .filter((binding) => binding.kind === "named" && isRecordDeleteName(binding.imported))
      .map((binding) => binding.local)
  )
  const namespaces = new Set(collectImports(parsed).filter((binding) => binding.kind === "namespace").map((binding) => binding.local))
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) return
    if (ts.isIdentifier(node) && imported.has(node.text) && !inside(node, regions)) {
      hits.push(`${rel}: a delete action may only be passed to EntityDeleteSection`)
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      namespaces.has(node.expression.text) &&
      isRecordDeleteName(node.name.text) &&
      !inside(node, regions)
    ) {
      hits.push(`${rel}: a delete action may only be passed to EntityDeleteSection`)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)
  return hits
}

export function checkDeleteSource(rel: string, source: string): string[] {
  if (!/\.(ts|tsx)$/.test(rel)) return []
  if (rel.endsWith(".selftest.ts") || rel.endsWith(".selftest.tsx")) return []
  if (rel.startsWith("db/")) return []
  const hits: string[] = []
  const parsed = parseSource(rel, source)
  const bindings = new Map<string, ts.Expression>()
  const collect = (node: ts.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) bindings.set(node.name.text, node.initializer)
    ts.forEachChild(node, collect)
  }
  collect(parsed.sf)

  const visit = (node: ts.Node) => {
    const fn = enclosingExportedFunction(node) || enclosingFunction(node)
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "delete") {
      const arg = node.arguments[0]
      const table = arg ? resolvedTableArg(parsed, arg) : null
      if (table && !SHARED_DELETE.has(rel) && !allowed(rel, fn, node.getText())) {
        hits.push(`${rel}: a table is deleted outside the shared delete`)
      }
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "set" && node.arguments[0]) {
      if (objectHides(node.arguments[0], bindings) && !SHARED_DELETE.has(rel) && !allowed(rel, fn, node.getText()) && !allowed(rel, fn, "isActive: false")) {
        hits.push(`${rel}: a record is hidden outside the shared delete`)
      }
    }
    const raw = sqlText(node)
    if (raw && (/\bdelete\s+from\b/i.test(raw) || /\bset\s+is_active\s*=\s*false\b/i.test(raw)) && !SHARED_DELETE.has(rel)) {
      hits.push(`${rel}: raw SQL deletes or hides a record outside the shared delete`)
    }
    if (
      ts.isPropertyAssignment(node) &&
      ts.isIdentifier(node.name) &&
      (node.name.text === "reportStatus" || node.name.text === "status") &&
      statusText(node.initializer, bindings) === "deleted" &&
      !SHARED_DELETE.has(rel)
    ) {
      hits.push(`${rel}: a record is marked deleted outside the shared delete`)
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed.sf)

  if (rel.startsWith("app/") || rel.startsWith("components/")) {
    const visitJsx = (node: ts.Node) => {
      const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : null
      if (opening) {
        const name = resolveImportedName(parsed, opening.tagName.getText())
        if (name === "DeleteConfirmationButton" && rel !== "components/entity-delete-section.tsx" && rel !== "components/delete-confirmation-button.tsx") {
          hits.push(`${rel}: a delete button is not the shared EntityDeleteSection`)
        }
        if (name === "EntityDeleteSection") {
          for (const attr of opening.attributes.properties) {
            if (ts.isJsxAttribute(attr) && ts.isIdentifier(attr.name) && ["blockedReason", "requiresReportConfirmation", "confirmationMessage", "entityName"].includes(attr.name.text)) {
              hits.push(`${rel}: a page passes its own delete blocking or label`)
            }
          }
        }
      }
      ts.forEachChild(node, visitJsx)
    }
    visitJsx(parsed.sf)

    if (rel.endsWith(".tsx") && rel !== "components/entity-delete-section.tsx") {
      hits.push(...misplacedDeleteActions(rel, parsed, bindings))
    }
  }

  if (/get\w+DeleteStatus|claimDeleteStatus|performSoftDelete/.test(source) && !SHARED_DELETE.has(rel)) {
    hits.push(`${rel}: a page or action still works out its own delete status`)
  }
  return [...new Set(hits)]
}

function schemaTables(): { exportName: string; table: PgTable }[] {
  const found: { exportName: string; table: PgTable }[] = []
  for (const [exportName, value] of Object.entries(schema)) {
    try {
      getTableConfig(value as PgTable)
      found.push({ exportName, table: value as PgTable })
    } catch {
      // not a table
    }
  }
  return found
}

export function schemaLinksToDeletable(): { link: string; target: string }[] {
  const { DELETE_RULES } = requireRules()
  const deletable = new Set(DELETE_KINDS.map((kind) => DELETE_RULES[kind].table))
  const found: { link: string; target: string }[] = []
  const exportToSql = new Map<string, string>()
  for (const { exportName, table } of schemaTables()) {
    exportToSql.set(exportName, getTableConfig(table).name)
  }
  for (const { table } of schemaTables()) {
    const config = getTableConfig(table)
    for (const fk of config.foreignKeys) {
      const ref = fk.reference()
      const target = getTableConfig(ref.foreignTable).name
      if (!deletable.has(target)) continue
      for (const column of ref.columns) {
        if (config.name === target && column.primary) continue
        found.push({ link: `${config.name}.${column.name}`, target })
      }
    }
  }
  for (const row of LINKS_WITHOUT_FK) {
    if (deletable.has(row.target)) found.push({ link: row.link, target: row.target })
  }
  return found
}

export function missingSchemaLinks(): string[] {
  const missing: string[] = []
  for (const row of schemaLinksToDeletable()) {
    const { DELETE_RULES, coveredLinks } = requireRules()
    const kind = DELETE_KINDS.find((item) => DELETE_RULES[item].table === row.target)
    if (!kind) continue
    const table = row.link.split(".")[0]
    if (table === row.target) continue
    if (!coveredLinks(kind).has(row.link)) {
      missing.push(`${row.link} points to ${row.target}, and the ${kind} rule does not name it`)
    }
  }
  return missing
}

const brokenProfessions = `export async function wipe(db) { await db.delete(professions) }`
const brokenAlias = `import { clients as c } from "@/db/schema"\nexport async function wipe(db) { await db.delete(c) }`
const brokenNamespace = `import * as s from "@/db/schema"\nexport async function wipe(db) { await db.delete(s.clients) }`
const brokenRawDelete = "export async function wipe(db) { await db.execute(sql`delete from clients`) }"
const brokenRawHide = "export async function wipe(db) { await db.execute(sql`update clients set is_active = false`) }"
const brokenHeldHide = `const hide = { isActive: false }\nexport async function wipe(db) { await db.update(clients).set(hide) }`
const brokenNotTrue = `export async function wipe(db, on) { await db.update(clients).set({ isActive: !on }) }`
const brokenButton = `import { deleteClient } from "@/app/clients/actions"\nexport function Page() { return <Button onClick={() => deleteClient("1")}>Delete</Button> }`
const brokenIndirect = `import { deleteClient } from "@/app/clients/actions"\nexport function Page({ id }: { id: string }) { const go = async () => { await deleteClient(id) }; return <button onClick={go}>Delete</button> }`
const brokenHeldStatus = `const s = "deleted"\nexport async function wipe(db) { await db.update(simpleReports).set({ reportStatus: s }) }`
const brokenFkText = `foreignKey({ columns: [x], foreignColumns: [clients.clientId] })`
const correct = `export function Page() { return <EntityDeleteSection kind="client" id="1" deleteAction={deleteClient.bind(null, "1")} /> }`

assert.ok(checkDeleteSource("lib/example.ts", brokenProfessions).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenAlias).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenNamespace).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenRawDelete).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenRawHide).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenHeldHide).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenNotTrue).length > 0)
assert.ok(checkDeleteSource("components/example.tsx", brokenButton).length > 0)
assert.ok(checkDeleteSource("components/example.tsx", brokenIndirect).length > 0)
assert.ok(checkDeleteSource("lib/example.ts", brokenHeldStatus).length > 0)
assert.deepEqual(checkDeleteSource("app/example.tsx", correct), [])
console.log("broken professions delete:", checkDeleteSource("lib/example.ts", brokenProfessions).join(" | "))
console.log("broken aliased table:", checkDeleteSource("lib/example.ts", brokenAlias).join(" | "))
console.log("broken namespace table:", checkDeleteSource("lib/example.ts", brokenNamespace).join(" | "))
console.log("broken raw delete:", checkDeleteSource("lib/example.ts", brokenRawDelete).join(" | "))
console.log("broken raw hide:", checkDeleteSource("lib/example.ts", brokenRawHide).join(" | "))
console.log("broken held hide:", checkDeleteSource("lib/example.ts", brokenHeldHide).join(" | "))
console.log("broken isActive not true:", checkDeleteSource("lib/example.ts", brokenNotTrue).join(" | "))
console.log("broken Button delete:", checkDeleteSource("components/example.tsx", brokenButton).join(" | "))
console.log("broken indirect delete:", checkDeleteSource("components/example.tsx", brokenIndirect).join(" | "))
console.log("broken held deleted status:", checkDeleteSource("lib/example.ts", brokenHeldStatus).join(" | "))
void brokenFkText

const rulesModule = createRequire(import.meta.url)("@/lib/delete/delete-rules") as typeof import("@/lib/delete/delete-rules")
function requireRules() {
  return rulesModule
}
assert.equal(DELETE_KINDS.every((kind) => rulesModule.DELETE_RULES[kind]), true)

/** Every kind that can be deleted has its Delete on a screen. Moving a form must not lose it. */
const NO_DELETE_ON_SCREEN: Partial<Record<(typeof DELETE_KINDS)[number], string>> = {
  claim_type: "The claim types page has never had a Delete. Ben has not been asked.",
}
function kindsWithoutDelete(sources: string[]): string[] {
  return DELETE_KINDS.filter(
    (kind) => !NO_DELETE_ON_SCREEN[kind] && !sources.some((source) => new RegExp(`kind(?:=|: )"${kind}"`).test(source))
  )
}
const screens = walkRepoFiles(["app", "components"])
  .filter((rel) => !rel.includes(".selftest."))
  .map((rel) => readFileSync(join(REPO_ROOT, rel), "utf8"))
assert.deepEqual(kindsWithoutDelete(screens), [], "a kind of record has lost its Delete")
const brokenLost = screens.map((source) => source.replaceAll('kind: "membership"', ""))
assert.deepEqual(kindsWithoutDelete(brokenLost), ["membership"], "broken lost Delete not caught")

const offenders: string[] = []
for (const rel of walkRepoFiles(["app", "components", "lib"])) {
  offenders.push(...checkDeleteSource(rel, readFileSync(join(REPO_ROOT, rel), "utf8")))
}
assert.deepEqual(offenders, [], `Delete guard failed:\n${offenders.map((row) => `  - ${row}`).join("\n")}`)

const missing = missingSchemaLinks()
assert.deepEqual(missing, [], `Delete rules missed a schema link:\n${missing.map((row) => `  - ${row}`).join("\n")}`)

// A foreignKey({...}) link is found because the schema is read through Drizzle, not text.
assert.ok(schemaLinksToDeletable().length > 0)
console.log("delete-guard.selftest.ts: ok")
