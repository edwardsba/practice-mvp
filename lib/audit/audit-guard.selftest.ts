/**
 * Guard (PV-6, PV-12): one way to write the audit log, and nothing that
 * changes, opens or downloads a record without it. Reads code with the shared
 * TypeScript tools (GU-10). A new write, page, PDF route or event fails here
 * until it records what it does.
 */

import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import {
  AUDIT_EVENTS,
  auditDetailsToStore,
  type AuditEventType,
} from "@/lib/audit/events"
import { PAGE_VIEWS } from "@/lib/audit/page-views"
import {
  collectImports,
  parseSource,
  REPO_ROOT,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const RECORD = "lib/audit/record.ts"
const RECORDERS = new Set(["recordAudit", "recordAuditOnce"])

/**
 * Functions that write to the database and don't record it themselves.
 * "caller": the function that calls it records the change in the same save.
 * "upkeep": the app's own bookkeeping, which changes nothing a person entered.
 * Give the function and who records it. A stale line fails too.
 */
const RECORDED_ELSEWHERE: Record<string, string> = {
  "app/api/email/send/route.ts logCommunication":
    "caller: the send records email.sent; a failed send is its own row in communications",
  "app/appointments/actions.ts applyAppointmentCancellation": "caller: the status change",
  "app/clients/[client_id]/reports/actions.ts linkReportToRequirement":
    "caller: saving or finalising the report",
  "lib/actions/contacts.ts syncOrganisationLinks": "caller: saving the professional",
  "lib/actions/intake-link.ts ensureMedicalContact": "caller: saveClientDecision",
  "lib/actions/intake-link.ts linkIntakeItemAction": "caller: saveClientDecision",
  "lib/appointments/cascade-delete.ts cascadeDeleteAppointment": "caller: deleteRecord",
  "lib/delete/delete-rules.ts DELETE_RULES": "caller: deleteRecord",
  "lib/delete/delete-rules.ts hide": "caller: deleteRecord",
  "lib/client-background/block-mutations.ts refreshMemberAnswer":
    "caller: moving or removing the person",
  "lib/client-background/mutations.ts ensureHistoryIssue": "caller: saving the event",
  "lib/client-background/mutations.ts withConditionGroup": "caller: saving the event",
  "lib/client-background/mutations.ts writeBlockAnswerMirrors": "caller: saving the interview",
  "lib/assessments/btp.ts createBtpInstanceElements": "caller: creating the battery",
  "lib/agreement/store-agreement-pdf.ts ensureAgreementPdfStored": "upkeep: where the PDF is stored",
  "lib/crisis-plan/generate-pdf.ts generateAndStoreCrisisPlanPdf": "upkeep: where the PDF is stored",
  "lib/reports/upload-pdf.ts uploadReportPdf": "upkeep: where the PDF is stored",
  "lib/reports/upload-sage-sr-diagnostic-pdf.ts uploadSageSrDiagnosticPdf":
    "upkeep: where the PDF is stored",
  "lib/session-notes/upload-pdf.ts uploadSessionNotePdf": "upkeep: where the PDF is stored",
  "lib/treatment-plans/upload-pdf.ts uploadTreatmentPlanPdf": "upkeep: where the PDF is stored",
  "lib/assessments/battery-chain.ts markBatteryInProgress": "upkeep: how far a battery has got",
  "lib/assessments/battery.ts completeBatteryIfLastLink": "upkeep: how far a battery has got",
  "lib/assessments/battery.ts markBatteryInProgress": "upkeep: how far a battery has got",
  "lib/assessments/evaluate-triggers.ts evaluateAndAppendTriggers":
    "upkeep: the order of a battery's links; each added assessment is recorded",
  "lib/assessments/client-link-session-store.ts endClientLinkSession":
    "upkeep: a client's link session ends",
}

const WRITES = new Set(["insert", "update", "delete"])

/** `db.insert(x)`, `tx.update(x)`, `input.executor.delete(x)`: never a Set, a Map or a hash. */
function isDatabaseWrite(node: ts.Node): boolean {
  if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return false
  if (!WRITES.has(node.expression.name.text) || node.arguments.length !== 1) return false
  const base = node.expression.expression.getText().replace(/\s+/g, "")
  return /(^|\W)(db|\w*[tT]x|\w*[eE]xecutor)\)*$/.test(base)
}

function calls(root: ts.Node): string[] {
  const names: string[] = []
  visit(root, (node) => {
    if (ts.isCallExpression(node)) names.push(node.expression.getText())
  })
  return names
}

function topLevelParts(sf: ts.SourceFile): Array<{ name: string; node: ts.Node }> {
  return sf.statements.map((node) => ({
    node,
    name: ts.isFunctionDeclaration(node)
      ? (node.name?.text ?? "default")
      : ts.isVariableStatement(node)
        ? node.declarationList.declarations[0]!.name.getText()
        : "the file itself",
  }))
}

function auditFaults(rel: string, source: string, used: Set<string>): string[] {
  if (rel === RECORD) return []
  const parsed = parseSource(rel, source)
  const faults: string[] = []

  // One way to write it.
  for (const binding of collectImports(parsed)) {
    if (binding.imported === "auditEvents") {
      faults.push(`${rel}: uses the audit table itself; call recordAudit`)
    }
  }
  if (/\bauditEvents\b/.test(source) && !faults.length) {
    faults.push(`${rel}: uses the audit table itself; call recordAudit`)
  }
  if (/(into|update|from)\s+["']?audit_events\b/i.test(source)) {
    faults.push(`${rel}: uses the audit table in SQL; call recordAudit`)
  }

  for (const { name, node } of topLevelParts(parsed.sf)) {
    let writes = false
    visit(node, (child) => {
      if (isDatabaseWrite(child)) writes = true

      // Saved together: inside a transaction, the log uses the transaction.
      if (
        ts.isCallExpression(child) &&
        /\.transaction$/.test(child.expression.getText())
      ) {
        const callback = child.arguments[0]
        if (!callback || !ts.isFunctionLike(callback)) return
        visit(callback, (inner) => {
          if (
            ts.isCallExpression(inner) &&
            RECORDERS.has(inner.expression.getText()) &&
            inner.arguments[0]?.getText() === "db"
          ) {
            faults.push(`${rel}: ${name} records outside the transaction that makes the change`)
          }
        })
      }
    })
    if (!writes) continue
    if (calls(node).some((call) => RECORDERS.has(call))) continue
    const key = `${rel} ${name}`
    if (RECORDED_ELSEWHERE[key]) used.add(key)
    else faults.push(`${rel}: ${name} changes the database and doesn't record it`)
  }
  return faults
}

/** Every route that sends a PDF records the download before it sends it. */
function downloadFaults(rel: string, source: string): string[] {
  if (!/^app\/.*\/route\.ts$/.test(rel) || !/"Content-Type":\s*"application\/pdf"/i.test(source)) return []
  const parsed = parseSource(rel, source)
  let recordedAt = -1
  let sentAt = Number.POSITIVE_INFINITY
  visit(parsed.sf, (node) => {
    if (
      ts.isAwaitExpression(node) &&
      ts.isCallExpression(node.expression) &&
      node.expression.expression.getText() === "recordDownload"
    ) {
      recordedAt = node.getStart()
    }
    if (ts.isNewExpression(node) && /Response$/.test(node.expression.getText())) {
      sentAt = Math.min(sentAt, node.getStart())
    }
  })
  if (recordedAt < 0) return [`${rel}: sends a PDF and doesn't record the download`]
  return recordedAt < sentAt ? [] : [`${rel}: sends the PDF before recording it`]
}

const pageFile = (route: string) => `app${route}/page.tsx`

/** A page records exactly the view it is listed for, after its last way out. */
function viewFaults(rel: string, source: string, view: (typeof PAGE_VIEWS)[keyof typeof PAGE_VIEWS]): string[] {
  const parsed = parseSource(rel, source)
  const events: string[] = []
  let recordedAt = -1
  let lastWayOut = -1
  visit(parsed.sf, (node) => {
    if (!ts.isCallExpression(node)) return
    const name = node.expression.getText()
    if (name === "notFound" || name === "redirect") lastWayOut = Math.max(lastWayOut, node.getStart())
    if (name !== "recordView") return
    recordedAt = node.getStart()
    events.push(node.getText().match(/eventType:\s*"([^"]+)"/)?.[1] ?? "unknown")
  })
  if (typeof view !== "string") {
    return events.length ? [`${rel}: records a view, but PAGE_VIEWS says it doesn't`] : []
  }
  if (events.length !== 1 || events[0] !== view) {
    return [`${rel}: must record ${view} once, and records ${events.join(", ") || "nothing"}`]
  }
  return recordedAt > lastWayOut ? [] : [`${rel}: records a view the page may not show`]
}

/** An event nobody records is a gap or a leftover. */
function unusedEvents(source: string, events: string[]): string[] {
  return events.filter((event) => !source.includes(`"${event}"`))
}

// Broken examples, planted: each must be caught.
const none = new Set<string>()
const FN = (body: string) => `import { db } from "@/lib/db"\nexport async function save(input: X) {\n${body}\n}`
assert.equal(auditFaults("lib/a.ts", FN(`await db.insert(claims).values({})`), none).length, 1)
assert.equal(auditFaults("lib/a.ts", FN(`await db\n  .update(claims).set({})`), none).length, 1)
assert.equal(auditFaults("lib/a.ts", FN(`await input.executor.delete(claims)`), none).length, 1)
assert.equal(
  auditFaults("lib/a.ts", FN(`await (input.executor ?? db).delete(claims)`), none).length,
  1
)
assert.equal(
  auditFaults("lib/a.ts", `const save = async () => { await db.update(claims).set({}) }`, none).length,
  1
)
assert.equal(
  auditFaults(
    "lib/a.ts",
    FN(`await db.transaction(async (tx) => { await tx.update(claims).set({}); await recordAudit(db, {}) })`),
    none
  ).length,
  1
)
assert.deepEqual(
  auditFaults(
    "lib/a.ts",
    FN(`await db.transaction(async (tx) => { await tx.update(claims).set({}); await recordAudit(tx, {}) })`),
    none
  ),
  []
)
assert.ok(
  auditFaults(
    "lib/a.ts",
    `import { auditEvents as log } from "@/db/schema"\n${FN(`await db.insert(log).values({}); await recordAudit(db, {})`)}`,
    none
  ).length > 0
)
assert.ok(
  auditFaults(
    "lib/a.ts",
    `import * as s from "@/db/schema"\n${FN(`await db.insert(s.auditEvents).values({}); await recordAudit(db, {})`)}`,
    none
  ).length > 0
)
assert.ok(auditFaults("lib/a.ts", FN("await db.execute(sql`insert into audit_events values (1)`)"), none).length > 0)
assert.deepEqual(auditFaults("lib/a.ts", FN(`chosen.delete(id); hash.update(text)`), none), [])

const PDF = "app/api/x/pdf/route.ts"
const SEND = `return new NextResponse(b, { headers: { "Content-Type": "application/pdf" } })`
assert.equal(downloadFaults(PDF, `export async function GET() { ${SEND} }`).length, 1)
assert.equal(downloadFaults(PDF, `export async function GET() { recordDownload(c, {}); ${SEND} }`).length, 1)
assert.deepEqual(downloadFaults(PDF, `export async function GET() { await recordDownload(c, {}); ${SEND} }`), [])
assert.equal(
  downloadFaults(PDF, `export async function GET() { if (x) { ${SEND} } await recordDownload(c, {}); ${SEND} }`).length,
  1
)

const VIEW = `recordView(context, { clientId, eventType: "report.viewed", entityType: "simple_report", entityId })`
assert.equal(viewFaults("p", `function P() { return 1 }`, "report.viewed").length, 1)
assert.equal(viewFaults("p", `function P() { ${VIEW} }`, "session_note.viewed").length, 1)
assert.equal(viewFaults("p", `function P() { ${VIEW} }`, { notRecorded: "list" }).length, 1)
assert.equal(viewFaults("p", `function P() { ${VIEW}\nif (!x) notFound() }`, "report.viewed").length, 1)
assert.deepEqual(viewFaults("p", `function P() { if (!x) notFound()\n${VIEW} }`, "report.viewed"), [])
assert.deepEqual(unusedEvents(`"client.created"`, ["client.created", "client.updated"]), ["client.updated"])

// A mail error never leaves an address in the log.
assert.deepEqual(auditDetailsToStore({ error: "Not sent to ana.b@example.com (550)" }), {
  error: "Not sent to [email] (550)",
})
assert.equal(auditDetailsToStore({}), null)
assert.equal(auditDetailsToStore(undefined), null)
assert.deepEqual(auditDetailsToStore({ reason: "no_email" }), { reason: "no_email" })

// The app.
const used = new Set<string>()
const faults: string[] = []
let everything = ""
for (const rel of walkRepoFiles(["app", "lib", "components"])) {
  if (/\.selftest\.tsx?$/.test(rel)) continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (rel !== "lib/audit/events.ts" && rel !== "lib/audit/page-views.ts") everything += source
  faults.push(...auditFaults(rel, source, used), ...downloadFaults(rel, source))
}
for (const key of Object.keys(RECORDED_ELSEWHERE)) {
  if (!used.has(key)) faults.push(`RECORDED_ELSEWHERE: "${key}" is no longer needed`)
}
for (const [route, view] of Object.entries(PAGE_VIEWS)) {
  const rel = pageFile(route)
  if (!existsSync(join(REPO_ROOT, rel))) faults.push(`PAGE_VIEWS: ${route} has no page`)
  else faults.push(...viewFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8"), view))
}
for (const event of unusedEvents(everything, Object.keys(AUDIT_EVENTS) as AuditEventType[])) {
  faults.push(`AUDIT_EVENTS: nothing records ${event}`)
}
assert.deepEqual(faults, [])

console.log("audit guard: ok")
