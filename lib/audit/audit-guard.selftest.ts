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
  type ParsedSource,
  REPO_ROOT,
  ts,
  visit,
  walkRepoFiles,
} from "@/lib/ui/guard-tools"

const RECORD = "lib/audit/record.ts"
const OPENED = "lib/audit/record-opened.ts"
const SEND_PDF = "lib/pdf/send-pdf.ts"
const RECORDERS = new Set(["recordAudit", "recordAuditOnce"])

/** Files that name a PDF or make base64 without handing a client's PDF to the browser. */
const NOT_A_HANDOVER: Record<string, string> = {
  "app/api/sage-sr/import/route.ts": "checks that an uploaded file is a PDF",
  "lib/practitioner/signature.ts": "the practitioner's own signature picture",
  "lib/reports/generate-pdf.ts": "reads the signature picture to draw it",
}

/**
 * Functions whose writes aren't recorded where they're made.
 * "caller": the function that calls it records the change in the same save.
 * "upkeep": the app's own bookkeeping, which changes nothing a person entered.
 * Give the function and who records it. A stale line fails too.
 */
const RECORDED_ELSEWHERE: Record<string, string> = {
  "app/api/email/send/route.ts logCommunication":
    "caller: the send records email.sent; a failed send is its own row in communications",
  "app/appointments/actions.ts applyAppointmentCancellation": "caller: the status change",
  "lib/reports/commit.ts linkReportToRequirement": "caller: finalising the report",
  "lib/session-notes/commit.ts repointAssessmentInstancesToNewVersion":
    "caller: making or deleting a session note version",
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
const RAW_WRITE = /\b(insert\s+into|delete\s+from|update\s+(["\w.]+|\$\{[^}]*\})\s+set)\b/i

/** Names a file gives to the tables: imported, renamed, or behind a namespace. */
function tableNames(parsed: ParsedSource): { names: Set<string>; spaces: Set<string> } {
  const names = new Set<string>()
  const spaces = new Set<string>()
  for (const binding of collectImports(parsed)) {
    if (!/\/db\/schema/.test(binding.specifier)) continue
    if (binding.kind === "namespace") spaces.add(binding.local)
    else names.add(binding.local)
  }
  return { names, spaces }
}

type Write = { node: ts.Node; how: string; receiver: ts.Expression | null }

/** Every change to stored data, whatever the database is called where it's made. */
function findWrites(parsed: ParsedSource): Write[] {
  const { names, spaces } = tableNames(parsed)
  const found: Write[] = []
  visit(parsed.sf, (node) => {
    if (ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateExpression(node) || ts.isStringLiteral(node)) {
      if (RAW_WRITE.test(node.getText())) found.push({ node, how: "SQL", receiver: null })
      return
    }
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return
    const method = node.expression.name.text
    const receiver = node.expression.expression
    const text = receiver.getText().replace(/\s+/g, "")
    if (WRITES.has(method) && node.arguments.length === 1) {
      const table = node.arguments[0]!
      const isTable =
        (ts.isIdentifier(table) && names.has(table.text)) ||
        (ts.isPropertyAccessExpression(table) && spaces.has(table.expression.getText()))
      if (isTable || /(^|\W)(db|\w*[tT]x|\w*[eE]xecutor)\)*$/.test(text)) {
        found.push({ node, how: method, receiver })
        return
      }
    }
    if (/\.from\(["'`][^"'`]+["'`]\)$|\.from\([A-Z_]+\)$/.test(text)) {
      const stored = /storage/i.test(text)
      if (stored ? method === "remove" : /^(insert|update|upsert|delete)$/.test(method)) {
        found.push({ node, how: `Supabase ${method}`, receiver: null })
      }
    }
  })
  return found
}

/** forEach doesn't wait, so an entry made in it may come after the save. */
function inForEach(node: ts.Node, within: ts.Node): boolean {
  for (let at = node.parent; at && at !== within.parent; at = at.parent) {
    if (ts.isCallExpression(at) && /\.forEach$/.test(at.expression.getText())) return true
  }
  return false
}

function awaitedRecord(node: ts.Node): boolean {
  let found = false
  visit(node, (child) => {
    if (
      ts.isCallExpression(child) &&
      RECORDERS.has(child.expression.getText()) &&
      !inForEach(child, node) &&
      (ts.isAwaitExpression(child.parent) || ts.isReturnStatement(child.parent))
    ) {
      found = true
    }
  })
  return found
}

/** The function a write is saved by. Callbacks to map and the like belong to the code around them. */
function savingFunction(node: ts.Node): ts.Node | null {
  let at: ts.Node | undefined = node.parent
  while (at) {
    if (ts.isFunctionLike(at)) {
      const call = at.parent
      const callback = ts.isCallExpression(call) && call.arguments.includes(at as ts.Expression)
      if (!callback || /(\.transaction|saveTogether)$/.test(call.expression.getText())) return at
    }
    at = at.parent
  }
  return null
}

/** Follows the code on from a write: is it recorded before that path returns? */
function isRecorded(write: ts.Node, within: ts.Node): boolean {
  let at: ts.Node = write
  while (at !== within) {
    const parent: ts.Node = at.parent
    if (ts.isBlock(parent) || ts.isSourceFile(parent) || ts.isCaseOrDefaultClause(parent)) {
      const statements = [...parent.statements] as ts.Node[]
      const index = statements.indexOf(at)
      if (statements.slice(0, index).some(awaitedRecord)) return true
      for (const next of statements.slice(index)) {
        if (awaitedRecord(next)) return true
        if (ts.isReturnStatement(next)) return false
      }
    }
    at = parent
  }
  return false
}

/** `tx` is handed to the function that saves. `db`, or another name for it, never is. */
function usesTransaction(receiver: ts.Expression, from: ts.Node): boolean {
  let root: ts.Expression = receiver
  while (ts.isPropertyAccessExpression(root)) root = root.expression
  if (!ts.isIdentifier(root)) return false
  const name = root.text
  let at: ts.Node | undefined = from.parent
  while (at) {
    if (ts.isFunctionLike(at)) {
      const declared = at.parameters.some((parameter) => new RegExp(`\\b${name}\\b`).test(parameter.name.getText()))
      if (declared) return true
    }
    at = at.parent
  }
  return false
}

function topLevelName(node: ts.Node): string {
  let at: ts.Node = node
  while (at.parent && !ts.isSourceFile(at.parent)) at = at.parent
  if (ts.isFunctionDeclaration(at)) return at.name?.text ?? "default"
  if (ts.isVariableStatement(at)) return at.declarationList.declarations[0]!.name.getText()
  return "the file itself"
}

function auditFaults(rel: string, source: string, used: Set<string>): string[] {
  if (rel === RECORD) return []
  const parsed = parseSource(rel, source)
  const faults: string[] = []

  // One way to write it.
  if (/\bauditEvents\b/.test(source)) {
    faults.push(`${rel}: uses the audit table itself; call recordAudit`)
  }
  if (/(into|update|from)\s+["']?audit_events\b/i.test(source)) {
    faults.push(`${rel}: uses the audit table in SQL; call recordAudit`)
  }
  const imported = new Map(collectImports(parsed).map((binding) => [binding.local, binding]))
  visit(parsed.sf, (node) => {
    if (!ts.isCallExpression(node)) return
    const name = node.expression.getText()
    if (!RECORDERS.has(name)) return
    const from = imported.get(name)
    if (from?.specifier !== "@/lib/audit/record" || from.imported !== name) {
      faults.push(`${rel}: ${name} isn't the shared one`)
    }
    if (!ts.isAwaitExpression(node.parent) && !ts.isReturnStatement(node.parent) && !ts.isArrowFunction(node.parent)) {
      faults.push(`${rel}: ${name} isn't awaited`)
    }
  })

  for (const write of findWrites(parsed)) {
    const name = topLevelName(write.node)
    const within = savingFunction(write.node)
    const fault = !within || !isRecorded(write.node, within)
      ? "changes the database and doesn't record it"
      : write.receiver && !usesTransaction(write.receiver, write.node)
        ? "isn't saved together with its entry; use the transaction"
        : null
    if (!fault) continue
    const key = `${rel} ${name}`
    if (RECORDED_ELSEWHERE[key]) used.add(key)
    else faults.push(`${rel}: ${name} (${write.how}) ${fault}`)
  }
  return faults
}

/** A client's PDF reaches the browser only through lib/pdf/send-pdf.ts, which records it first. */
function downloadFaults(rel: string, source: string, used: Set<string>): string[] {
  const parsed = parseSource(rel, source)
  const faults: string[] = []
  if (rel === SEND_PDF) {
    for (const statement of parsed.sf.statements) {
      if (!ts.isFunctionDeclaration(statement) || statement.name?.text === "pdfToPreview") continue
      const first = statement.body?.statements[0]?.getText() ?? ""
      if (!/^(try \{\s*)?await recordDownload\(/.test(first)) {
        faults.push(`${rel}: ${statement.name?.text} hands over a PDF before recording it`)
      }
    }
    return faults
  }
  if (/\brecordDownload\b/.test(source) && rel !== OPENED) {
    faults.push(`${rel}: records a download itself; use lib/pdf/send-pdf.ts`)
  }
  if (/^app\/api\//.test(rel) && /new (Next)?Response\(/.test(source)) {
    faults.push(`${rel}: answers with its own file; use lib/pdf/send-pdf.ts`)
  }
  if (/createSignedUrls?\b|getPublicUrl\b/.test(source)) {
    faults.push(`${rel}: links to a stored file, so its download can't be recorded`)
  }
  // The browser can only have a PDF it was handed. Storing one names its type.
  const onServer = !/^\s*["']use client["']/.test(source)
  const said = source.replace(/contentType:\s*"application\/pdf"/g, "")
  if (onServer && /["'`](application\/pdf|base64|base64url)["'`]/.test(said)) {
    if (NOT_A_HANDOVER[rel]) used.add(rel)
    else faults.push(`${rel}: hands over a PDF itself; use lib/pdf/send-pdf.ts`)
  }
  visit(parsed.sf, (node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === "pdfToPreview" && !/preview/i.test(topLevelName(node))) {
      faults.push(`${rel}: calls a download a preview`)
    }
  })
  // A Link loads its address early, so a route would run without a tap.
  if (/<Link\b[^>]*?href=\{?["'`]\/api\//.test(source)) {
    faults.push(`${rel}: a Link to a route; use the shared Button`)
  }
  return faults
}

const pageFile = (route: string) => `app${route}/page.tsx`

/** A page records exactly the view it is listed for, always, after its last way out. */
function viewFaults(rel: string, source: string, view: (typeof PAGE_VIEWS)[keyof typeof PAGE_VIEWS]): string[] {
  const parsed = parseSource(rel, source)
  const calls: ts.CallExpression[] = []
  let lastWayOut = -1
  visit(parsed.sf, (node) => {
    if (!ts.isCallExpression(node)) return
    const name = node.expression.getText()
    if (name === "notFound" || name === "redirect") lastWayOut = Math.max(lastWayOut, node.getStart())
    if (name === "recordView") calls.push(node)
  })
  if (typeof view !== "string") {
    return calls.length ? [`${rel}: records a view, but PAGE_VIEWS says it doesn't`] : []
  }
  const call = calls[0]
  const details = call?.arguments[1]
  const field = (name: string) => {
    if (!details || !ts.isObjectLiteralExpression(details)) return ""
    const found = details.properties.find((property) => property.name?.getText() === name)
    if (!found) return ""
    return ts.isPropertyAssignment(found) ? found.initializer.getText() : name
  }
  if (calls.length !== 1 || field("eventType") !== `"${view}"`) {
    return [`${rel}: must record ${view} once, and records ${calls.length ? field("eventType") : "nothing"}`]
  }
  const faults: string[] = []
  if (call!.getStart() < lastWayOut) faults.push(`${rel}: records a view the page may not show`)
  const holder = call!.parent
  if (!ts.isExpressionStatement(holder) || !ts.isBlock(holder.parent) || !ts.isFunctionDeclaration(holder.parent.parent)) {
    faults.push(`${rel}: records the view only sometimes`)
  }
  const page = holder.parent?.parent
  visit(parsed.sf, (node) => {
    if (!ts.isReturnStatement(node) || node.getStart() > call!.getStart()) return
    let at: ts.Node = node.parent
    while (at.parent && !ts.isFunctionLike(at)) at = at.parent
    if (at === page) faults.push(`${rel}: can show the page before recording it`)
  })
  const aboutClient = field("entityType") === `"client"`
  if (!/(^|\.)clientId$/.test(field("clientId")) || /(^|\.)clientId$/.test(field("entityId")) !== aboutClient) {
    faults.push(`${rel}: the client and the record are mixed up`)
  }
  return faults
}

/** An event nobody records is a gap or a leftover. */
function unusedEvents(source: string, events: string[]): string[] {
  return events.filter((event) => !source.includes(`"${event}"`))
}

// Broken examples, planted: each must be caught.
const none = new Set<string>()
const HEAD = `import { claims } from "@/db/schema"\nimport { recordAudit } from "@/lib/audit/record"\n`
const FN = (body: string, params = "input: X") => `${HEAD}export async function save(${params}) {\n${body}\n}`
const SAVE = (body: string) => FN(`await db.transaction(async (tx) => {\n${body}\n})`)
const broken: Array<[string, string]> = [
  ["an insert", FN(`await db.insert(claims).values({})`)],
  ["an update over two lines", FN(`await db\n  .update(claims).set({})`)],
  ["an executor", FN(`await input.executor.delete(claims)`)],
  ["an executor or the database", FN(`await (input.executor ?? db).delete(claims)`)],
  ["another name for the transaction", FN(`await input.client.delete(claims)`)],
  ["any other variable", FN(`await trx.update(claims).set({})`)],
  ["an arrow function", `${HEAD}const save = async () => { await db.update(claims).set({}) }`],
  ["two separate saves", FN(`await db.delete(claims); await recordAudit(tx, {})`)],
  ["another name for the database", FN(`const d = db; await d.update(claims).set({}); await recordAudit(tx, {})`)],
  ["the entry after the transaction", FN(`await db.transaction(async (tx) => { await tx.update(claims).set({}) }); await recordAudit(tx, {})`)],
  ["a branch that returns first", SAVE(`if (a) { await tx.update(claims).set({}); return }\nawait tx.delete(claims); await recordAudit(tx, {})`)],
  ["an entry that isn't awaited", SAVE(`await tx.update(claims).set({}); recordAudit(tx, {})`)],
  ["a renamed table", `import { claims as c } from "@/db/schema"\nexport async function save(q) { await q.delete(c) }`],
  ["a namespace", `import * as s from "@/db/schema"\nexport async function save(q) { await q.delete(s.claims) }`],
  ["raw SQL", FN("await db.execute(sql`update claims set x = 1`)")],
  ["raw SQL on a table", FN("await db.execute(sql`update ${claims} set x = 1`)")],
  ["entries in a forEach", SAVE(`await tx.update(claims).set({}); rows.forEach(async (r) => { await recordAudit(tx, r) })`)],
  ["raw SQL insert", FN("await db.execute(sql`insert into claims values (1)`)")],
  ["Supabase", FN(`await supabase.from("clients").update({})`)],
  ["a stored file", FN(`await supabase.storage.from("b").remove(["p"])`)],
  ["one of two actions", `${HEAD}export const actions = { a: async (tx) => { await tx.update(claims) }, b: async (tx) => { await tx.update(claims); await recordAudit(tx, {}) } }`],
  ["a copy of recordAudit", `import { claims } from "@/db/schema"\nfunction recordAudit() {}\nexport async function save(tx) { await tx.update(claims); await recordAudit(tx, {}) }`],
  ["the audit table", `import { auditEvents as log } from "@/db/schema"\nexport async function save(tx) { await tx.insert(log) }`],
  ["the audit table in SQL", FN("await db.execute(sql`insert into audit_events values (1)`)")],
]
for (const [name, source] of broken) {
  assert.ok(auditFaults("lib/a.ts", source, none).length > 0, `${name} must be caught`)
}
for (const source of [
  SAVE(`await tx.update(claims).set({}); await recordAudit(tx, {})`),
  SAVE(`const [row] = await tx.update(claims).returning(); if (!row) return; await recordAudit(tx, {})`),
  FN(`await saveTogether(async (tx) => { for (const x of y) { await tx.delete(claims) }\nawait recordAudit(tx, {}) })`),
  FN(`await tx.delete(claims); await recordAudit(tx, {})`, "tx: SaveTx"),
  FN(`chosen.delete(id); hash.update(text)`),
]) {
  assert.deepEqual(auditFaults("lib/a.ts", source, none), [])
}

const brokenDownloads: Array<[string, string]> = [
  ["its own answer", `return new NextResponse(b, { headers: { "Content-Type": "application/pdf" } })`],
  ["a header set later", `const T = "application/pdf"; h.set("Content-Type", T)`],
  ["base64", `return { pdfBase64: buffer.toString("base64") }`],
  ["a signed link", `const { data } = await supabase.storage.from("b").createSignedUrl(p, 300)`],
  ["recording it itself", `await recordDownload(c, {})`],
  ["a download called a preview", `export async function saveAndDownload() { return pdfToPreview(b) }`],
  ["a Link to a route", "const a = <Link className=\"x\" href={`/api/agreements/${id}/pdf`}>PDF</Link>"],
]
for (const [name, source] of brokenDownloads) {
  assert.ok(downloadFaults("app/a.tsx", source, none).length > 0, `${name} must be caught`)
}
assert.ok(
  downloadFaults(SEND_PDF, `export async function sendPdf() { const r = new Response(); await recordDownload(); return r }`, none).length > 0
)
assert.deepEqual(downloadFaults("app/a.ts", `export async function GET() { return sendPdf(c, {}, b, f) }`, none), [])

const VIEW = `recordView(context, { clientId, eventType: "report.viewed", entityType: "simple_report", entityId: reportId })`
const PAGE = (body: string) => `export default async function P() {\n${body}\n}`
const brokenViews: Array<[string, string, Parameters<typeof viewFaults>[2]]> = [
  ["no view", PAGE(`return 1`), "report.viewed"],
  ["the wrong event", PAGE(VIEW), "session_note.viewed"],
  ["a view that isn't listed", PAGE(VIEW), { notRecorded: "list" }],
  ["before a way out", PAGE(`${VIEW}\nif (!x) notFound()`), "report.viewed"],
  ["a page shown first", PAGE(`if (draft) return 1\n${VIEW}`), "report.viewed"],
  ["on one branch", PAGE(`if (x) { ${VIEW} }`), "report.viewed"],
  ["swapped ids", PAGE(VIEW.replace("clientId,", "clientId: reportId,").replace("entityId: reportId", "entityId: clientId")), "report.viewed"],
]
for (const [name, source, view] of brokenViews) {
  assert.ok(viewFaults("p", source, view).length > 0, `${name} must be caught`)
}
assert.deepEqual(viewFaults("p", PAGE(`if (!x) notFound()\n${VIEW}`), "report.viewed"), [])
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
const handovers = new Set<string>()
const faults: string[] = []
let everything = ""
for (const rel of walkRepoFiles(["app", "lib", "components"])) {
  if (/\.selftest\.tsx?$/.test(rel)) continue
  const source = readFileSync(join(REPO_ROOT, rel), "utf8")
  if (rel !== "lib/audit/events.ts" && rel !== "lib/audit/page-views.ts") everything += source
  faults.push(...auditFaults(rel, source, used), ...downloadFaults(rel, source, handovers))
}
for (const key of Object.keys(RECORDED_ELSEWHERE)) {
  if (!used.has(key)) faults.push(`RECORDED_ELSEWHERE: "${key}" is no longer needed`)
}
for (const rel of Object.keys(NOT_A_HANDOVER)) {
  if (!handovers.has(rel)) faults.push(`NOT_A_HANDOVER: "${rel}" is no longer needed`)
}
for (const [route, view] of Object.entries(PAGE_VIEWS)) {
  const rel = pageFile(route)
  if (!existsSync(join(REPO_ROOT, rel))) faults.push(`PAGE_VIEWS: ${route} has no page`)
  else faults.push(...viewFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8"), view))
}
for (const event of unusedEvents(everything, Object.keys(AUDIT_EVENTS) as AuditEventType[])) {
  faults.push(`AUDIT_EVENTS: nothing records ${event}`)
}
// The shared Button opens a route as a plain link, so nothing runs before the tap.
if (!/href\.startsWith\("\/api\/"\)/.test(readFileSync(join(REPO_ROOT, "components/shared/buttons/button.tsx"), "utf8"))) {
  faults.push("The shared Button must not load /api/ addresses early")
}
assert.deepEqual(faults, [])

console.log("audit guard: ok")
