/**
 * Guard (DP-10, DP-11): every document goes through one path, and the app never
 * deletes or writes over one. Every file in the app is checked, with no page left
 * out. A place on a list below is the shared part that owns that step.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { collectImports, parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

const PREVIEW = "components/shared/document/document-preview.tsx"
const PDF_STORE = "lib/documents/pdf-store.ts"
const DOCUMENTS = "lib/documents/documents.ts"
const KINDS = "lib/documents/kinds.ts"
const ACTIONS = "lib/documents/actions.ts"
const AFTER_SAVE = "lib/ui/after-save.ts"
/** The signed acceptance and its fingerprint are stored together, once. */
const AGREEMENT_STORE = "lib/agreement/store-agreement-pdf.ts"
/** A practitioner's signature is a picture, not a document. */
const SIGNATURE_UPLOAD = "app/api/practitioner/signature/route.ts"
const SIGNATURE_READ = "lib/practitioner/signature.ts"

/** Steps only their owner may take: what to look for in code, who owns it, and why. */
const OWNED: { name: RegExp; owners: string[]; why: string }[] = [
  {
    name: /^storage$/,
    owners: [PDF_STORE, SIGNATURE_UPLOAD, SIGNATURE_READ],
    why: "reads or stores a file itself",
  },
  { name: /^(storePdf|readPdf)$/, owners: [PDF_STORE, DOCUMENTS, AGREEMENT_STORE], why: "reads or stores a PDF itself" },
  { name: /^finaliseVersion$/, owners: [DOCUMENTS, ACTIONS], why: "finalises a document itself" },
  { name: /^finaliseDocument$/, owners: [ACTIONS, PREVIEW], why: "finalises outside the preview" },
  {
    name: /^documentPdfHref$/,
    // Export session notes opens each note's own download. Its review is on the to-do list.
    owners: [KINDS, PREVIEW, "app/session-notes/actions.ts"],
    why: "offers a download outside the preview",
  },
  {
    name: /^FoldingCardFrame$/,
    owners: [
      "components/shared/section-card/folding-card.tsx",
      "components/shared/document/previous-versions.tsx",
      // Last session's note, beside the one being written (DP-14). Ben, 31 Dec 2026.
      "components/session-notes/last-session-note.tsx",
    ],
    why: "folds a card its own way",
  },
  { name: /^createObjectURL$/, owners: [], why: "makes its own download" },
  {
    name: /^PdfViewer$/,
    owners: ["components/documents/pdf-viewer.tsx", PREVIEW],
    why: "shows a PDF outside the preview",
  },
  {
    name: /^VERSIONED$/,
    owners: [
      "lib/documents/versions.ts",
      DOCUMENTS,
      "lib/documents/plan-draft.ts",
    ],
    why: "reaches the documents' tables through VERSIONED",
  },
  {
    name: /^saveIntoDraft$/,
    owners: [
      "lib/documents/start-version.ts",
      "app/session-notes/actions.ts",
      "app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions.ts",
    ],
    why: "starts a draft outside a save",
  },
  {
    name: /^documentSendHref$/,
    owners: [KINDS, "components/shared/send-email-panel/send-kinds.tsx"],
    why: "sends a document outside the preview",
  },
  {
    name: /^sendDocumentEmail$/,
    owners: ["lib/email/send-document-email.ts", "app/api/documents/[kind]/[id]/send-email/route.ts"],
    why: "adds another way to send a document",
  },
  {
    name: /^documentPdf$/,
    owners: [
      DOCUMENTS,
      "app/api/documents/[kind]/[id]/pdf/route.ts",
      "lib/email/send-document-email.ts",
    ],
    why: "takes a document's PDF itself",
  },
]

/** The only files that write to a document's table. Any other file may only read one. */
const WRITERS: Record<string, "saves a draft" | "finalises, hides or links"> = {
  "app/session-notes/actions.ts": "saves a draft",
  "app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions.ts": "saves a draft",
  "lib/reports/commit.ts": "saves a draft",
  "lib/documents/plan-draft.ts": "saves a draft",
  "lib/session-notes/start-note.ts": "saves a draft",
  "lib/documents/start-version.ts": "finalises, hides or links",
  "lib/documents/documents.ts": "finalises, hides or links",
  "lib/documents/versions.ts": "finalises, hides or links",
  "lib/delete/delete-rules.ts": "finalises, hides or links",
  "lib/appointments/cascade-delete.ts": "finalises, hides or links",
  "lib/agreement/accept.ts": "finalises, hides or links",
  "lib/agreement/store-agreement-pdf.ts": "finalises, hides or links",
}
/** All that hiding, linking or freezing a document may change. Never its words. */
const NOT_WORDS =
  /^(status|reportStatus|isActive|isCurrentVersion|updatedAt|frozenJson|appointmentId|batteryInstanceId)$/
const HIDES = ["lib/delete/delete-rules.ts", "lib/appointments/cascade-delete.ts", "lib/documents/start-version.ts"]
const TABLE_NAMES =
  /^(public\.)?(crisis_plans|treatment_plans|simple_reports|sage_sr_diagnostic_reports|session_notes|agreement_acceptances)$/
const READS = /^(from|innerJoin|leftJoin|rightJoin|fullJoin)$/
const SEND_ADDRESS = /^["'`]\/api\/.*\/send-email["'`]$/
/** Emailing a document has one address, and only the send panel asks for it. */

const DOCUMENT_TABLES =
  /^(crisisPlans|treatmentPlans|simpleReports|sageSrDiagnosticReports|sessionNotes|agreementAcceptances)$/
const DOCUMENT_ROWS =
  /\b(delete\s+from|truncate(\s+table)?|drop\s+table|update|insert\s+into)\s+(only\s+)?["'`]?(public\.)?["'`]?(crisis_plans|treatment_plans|simple_reports|sage_sr_diagnostic_reports|session_notes|agreement_acceptances|storage\.objects|\$\{\w*\.?(crisisPlans|treatmentPlans|simpleReports|sageSrDiagnosticReports|sessionNotes|agreementAcceptances)\})/i
const FILE_REMOVALS = /^(remove|move|emptyBucket|deleteBucket|createSignedUrl|createSignedUrls|getPublicUrl)$/
const SENT_KINDS = /^["'](crisis_plan|treatment_plan|report)["']$/

function documentFaults(rel: string, source: string): string[] {
  const { sf } = parseSource(rel, source)
  const faults = new Set<string>()
  const fault = (what: string) => faults.add(`${rel}: ${what}`)
  const usesStorage = /\bstorage\b/.test(source)
  const owns = (name: RegExp) => OWNED.find((step) => step.name.source === name.source)!.owners.includes(rel)

  /** What this file calls each document table, and what it calls the whole schema. */
  const tables = new Set<string>()
  const schemas = new Set<string>()
  for (const binding of collectImports(parseSource(rel, source))) {
    if (!/\/db\/schema/.test(binding.specifier)) continue
    if (binding.kind === "namespace") schemas.add(binding.local)
    else if (DOCUMENT_TABLES.test(binding.imported ?? binding.local)) tables.add(binding.local)
  }
  const isTable = (node: ts.Node): boolean =>
    (ts.isIdentifier(node) && tables.has(node.text)) ||
    (ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      schemas.has(node.expression.text) &&
      DOCUMENT_TABLES.test(node.name.text))
  const writer = WRITERS[rel]

  /** A draft that saves itself is saved before its preview is drawn (DP-14). Only its own row does this. */
  const waitsForDraft = (prop: string) =>
    rel === "components/shared/document/draft-words.tsx" && prop === "before={saveAll}"
  visit(sf, (node) => {
    if (isTable(node)) {
      const parent: ts.Node = node.parent
      const read =
        // A column of it, a query from it, or its import.
        (ts.isPropertyAccessExpression(parent) && parent.expression === node) ||
        ts.isImportSpecifier(parent) ||
        ts.isTypeQueryNode(parent) ||
        (ts.isCallExpression(parent) &&
          ts.isPropertyAccessExpression(parent.expression) &&
          READS.test(parent.expression.name.text))
      if (!read && !writer) fault("writes to a document's table, or hands it on; only the listed files may")
      const call = ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression) ? parent.expression.name.text : ""
      if (call === "delete") fault("deletes a document; hide a draft instead, and never touch a finalised one")
    }
    // Round the import: a table by its name in the database, or taken out of the schema by hand.
    if (ts.isStringLiteralLike(node)) {
      if (TABLE_NAMES.test(node.text) && ts.isCallExpression(node.parent) && /\.from$/.test(node.parent.expression.getText(sf))) {
        fault("reaches a document's table by its name")
      }
      if (DOCUMENT_TABLES.test(node.text) && ts.isElementAccessExpression(node.parent)) {
        fault("reaches a document's table by its name")
      }
    }
    if (ts.isBindingElement(node) && DOCUMENT_TABLES.test((node.propertyName ?? node.name).getText(sf))) {
      let at: ts.Node = node
      while (at.parent && !ts.isVariableDeclaration(at)) at = at.parent
      const taken = ts.isVariableDeclaration(at) ? (at.initializer?.getText(sf) ?? "") : ""
      if (schemas.has(taken) || /schema/i.test(taken)) fault("takes a document's table out of the schema")
    }
    // A save, from update( to the end of its chain.
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === "update" &&
      (writer === "saves a draft" || (node.arguments[0] && isTable(node.arguments[0])))
    ) {
      let chain: ts.Node = node
      while (
        (ts.isPropertyAccessExpression(chain.parent) && chain.parent.expression === chain) ||
        (ts.isCallExpression(chain.parent) && chain.parent.expression === chain)
      ) {
        chain = chain.parent
      }
      // Words are saved only while the document is a draft, and that is asked in the same step.
      if (writer === "saves a draft" && !/eq\(\w+\.(status|reportStatus), "draft"\)/.test(chain.getText(sf))) {
        fault("saves words without asking, in the same step, that it's still a draft")
      }
      if (HIDES.includes(rel)) {
        visit(chain, (part) => {
          if (!ts.isCallExpression(part) || !/\.set$/.test(part.expression.getText(sf))) return
          const values = part.arguments[0]
          const names =
            values && ts.isObjectLiteralExpression(values)
              ? values.properties.map((prop) => prop.name?.getText(sf) ?? "...")
              : ["..."]
          if (!names.every((name) => NOT_WORDS.test(name))) fault("changes a document's words while hiding or linking it")
        })
      }
    }
    if (ts.isIdentifier(node)) {
      for (const step of OWNED) {
        if (!step.name.test(node.text) || step.owners.includes(rel)) continue
        // `storage` counts only as a client's own part: client.storage, or { storage } taken from it.
        const parent: ts.Node = node.parent
        if (
          node.text === "storage" &&
          !(ts.isPropertyAccessExpression(parent) && parent.name === node) &&
          !ts.isBindingElement(parent)
        ) {
          continue
        }
        fault(step.why)
      }
    }
    if (ts.isStringLiteralLike(node) && node.text === "storage" && ts.isElementAccessExpression(node.parent)) {
      if (!owns(/^storage$/)) fault("reads or stores a file itself")
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression
      const name = ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression)
          ? callee.argumentExpression.text
          : ""
      const first = node.arguments[0]?.getText(sf) ?? ""
      if (usesStorage && FILE_REMOVALS.test(name) && /storage|from\(/.test(callee.getText(sf))) {
        fault("removes, moves or links to a stored file")
      }
      if (name === "setAttribute" && /^["'`]download["'`]$/.test(first)) fault("makes its own download")
    }
    // Writing over a stored PDF. A signature picture may be replaced.
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(sf) === "upsert" &&
      node.initializer.kind !== ts.SyntaxKind.FalseKeyword &&
      rel !== SIGNATURE_UPLOAD
    ) {
      fault("writes over a stored file")
    }
    if (writer && ts.isObjectLiteralElement(node) && node.name && ![DOCUMENTS, AGREEMENT_STORE].includes(rel)) {
      const name = node.name.getText(sf)
      const value = ts.isPropertyAssignment(node) ? node.initializer : node
      const isColumn = ts.isPropertyAccessExpression(value) && isTable(value.expression)
      if (name === "pdfStoragePath" && !isColumn) fault("changes which PDF a document has")
      if (name === "frozenJson" && !isColumn && rel !== "lib/documents/start-version.ts") {
        fault("changes what a finalised document shows")
      }
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      /(\.|\[["'])download(["']\])?$/.test(node.left.getText(sf))
    ) {
      fault("makes its own download")
    }
    if (ts.isJsxAttribute(node) && node.name.getText(sf) === "download") {
      if (rel !== PREVIEW && rel !== "components/shared/buttons/button.tsx") fault("offers a download outside the preview")
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf)
      const kind = node.attributes.properties.find(
        (prop) => ts.isJsxAttribute(prop) && prop.name.getText(sf) === "kind"
      )
      const said = kind && ts.isJsxAttribute(kind) ? (kind.initializer?.getText(sf).replace(/[{}]/g, "") ?? "") : ""
      if (/^(DocumentPreview|DocumentCorner)$/.test(tag)) {
        const saves = node.attributes.properties.some((prop) => /save|write|before|action/i.test(prop.name?.getText(sf) ?? "") && !waitsForDraft(prop.getText(sf)))
        if (saves) fault("saves from Edit or Preview PDF; only a draft being written saves itself")
      }
      if (tag === "SendEmailPanel" && rel !== PREVIEW) {
        if (!said) fault("a send panel that doesn't say what it sends")
        if (SENT_KINDS.test(said)) fault("sends a document outside the preview")
      }
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      const text = node.getText(sf)
      if (DOCUMENT_ROWS.test(text)) fault("deletes a document; hide a draft instead, and never touch a finalised one")
      if (SEND_ADDRESS.test(text) && rel !== KINDS) fault("sends a document outside the preview")
      if (/\/api\/documents\//.test(text) && rel !== KINDS) fault("writes a document's address itself; use documentPdfHref or documentSendHref")
      if (/[?&](openSend|next)=/.test(text) && rel !== AFTER_SAVE && !/\/login/.test(text)) {
        fault("writes the address itself; use previewHref")
      }
    }
    // A finalised status is only ever written with its PDF.
    if (
      writer &&
      ts.isPropertyAssignment(node) &&
      /^(status|reportStatus)$/.test(node.name.getText(sf)) &&
      node.initializer.getText(sf).replace(/["'`]/g, "") === "finalised" &&
      rel !== DOCUMENTS
    ) {
      fault("finalises a document itself")
    }
    // Finalising makes the version being edited an old one, so its edit page must still lead somewhere.
    if (
      ts.isIfStatement(node) &&
      /!\w+\.isActive\b|\.isActive\s*===?\s*false|["']replaced["']/.test(node.expression.getText(sf)) &&
      /\/edit\/page\.tsx$/.test(rel) &&
      /notFound\(\)/.test(node.thenStatement.getText(sf))
    ) {
      fault("an old version's edit page shows 404; open that version instead")
    }
  })
  return [...faults]
}

// Broken examples: each of these must be caught.
const PAGE = "app/clients/[client_id]/sample/[plan_id]/edit/page.tsx"
const FORM = "components/sample/form.tsx"
const ACTION = "app/sample/actions.ts"
const CRON = "app/api/cron/tidy/route.ts"
const COMMIT = "lib/reports/commit.ts"
const from = (names: string) => `import { ${names} } from "@/db/schema"\n`
const broken: [string, string, string][] = [
  ["its own upload", ACTION, `await createAdminClient().storage.from("plans").upload(path, pdf)`],
  ["its own upload, unpacked", ACTION, `const { storage } = createAdminClient()`],
  ["its own upload, in brackets", ACTION, `createAdminClient()["storage"].from("plans")`],
  ["reading a PDF itself", ACTION, `const pdf = await readPdf("report", path)`],
  ["finalising itself", ACTION, `await finaliseVersion(context, "report", id)`],
  ["finalising in the database", ACTION, `${from("simpleReports")}await db.update(simpleReports).set({ reportStatus: "finalised" })`],
  ["finalising from a form", FORM, `import { finaliseDocument as go } from "@/lib/documents/actions"`],
  ["another PDF", ACTION, `${from("crisisPlans")}await db.update(crisisPlans).set({ pdfStoragePath: null })`],
  ["another PDF, from a file that saves drafts", COMMIT, `const values = { pdfStoragePath: null }`],
  ["a finalised status, held first", COMMIT, `const values = { reportStatus: "finalised" }`],
  ["changing what a finalised note shows", COMMIT, `const values = { frozenJson: null }`],
  ["words saved after finalising", COMMIT, `${from("simpleReports")}async function save() { await tx.update(simpleReports).set({ letterBodyJson }).where(eq(simpleReports.simpleReportId, id)) }`],
  ["a table under another name", ACTION, `${from("sessionNotes as notes")}await db.update(notes).set({ practitionerNotes: "" })`],
  ["a table in a variable", ACTION, `${from("sessionNotes")}const table = sessionNotes`],
  ["a table through VERSIONED", ACTION, `await db.update(VERSIONED.session_note.table).set(values)`],
  ["a table through Supabase", ACTION, `await client.from("session_notes").update({ practitioner_notes: "" })`],
  ["a table taken out of the schema", ACTION, `import * as schema from "@/db/schema"\nconst { sessionNotes } = schema`],
  ["a table by its name in the schema", ACTION, `import * as schema from "@/db/schema"\nawait db.update(schema["sessionNotes"])`],
  ["the schema imported by hand", ACTION, `const { sessionNotes } = await import("@/db/schema")`],
  ["words changed while hiding", "lib/delete/delete-rules.ts", `${from("sessionNotes")}await tx.update(sessionNotes).set({ practitionerNotes: null, isActive: false }).where(mine)`],
  ["a draft check in another step", COMMIT, `${from("simpleReports")}async function save() { await tx.select().from(simpleReports).where(eq(simpleReports.reportStatus, "draft")); await tx.update(simpleReports).set({ x }).where(mine) }`],
  ["Edit that starts a draft", FORM, `const x = <form action={saveIntoDraft.bind(null, context, kind, on)} />`],
  ["a preview that saves first", FORM, `const x = <DocumentPreview place="row" page={page} before={save} />`],
  ["a table handed on", ACTION, `${from("sessionNotes")}tidy(sessionNotes)`],
  ["finalising with SQL", CRON, "await db.execute(sql`update simple_reports set report_status = 'finalised'`)"],
  ["a PDF shown on a page", FORM, `const x = <PdfViewer pdfBase64={pdf} />`],
  ["a PDF taken for something else", ACTION, `const { pdf } = await documentPdf("report", id, practiceId)`],
  ["its own send", FORM, "await fetch(`/api/reports/${id}/send-email`, { method: 'POST' })"],
  ["its own send, at the shared address", FORM, `await fetch(documentSendHref("report", id), { method: "POST" })`],
  ["another send route", "app/api/reports/[report_id]/send-email/route.ts", `const { pdf } = await documentPdf("report", id, practiceId)`],
  ["another route through the shared sender", "app/api/reports/[report_id]/send-email/route.ts", `return sendDocumentEmail(request, "report", id)`],
  ["the agreement storing its own file", AGREEMENT_STORE, `await createAdminClient().storage.from("agreement-pdfs").upload(path, pdf)`],
  ["writing over a PDF", PDF_STORE, `const options = { upsert: true }`],
  ["removing a PDF, even in the shared part", PDF_STORE, `client.storage.from(bucket).remove([path])`],
  ["a public link to a PDF", PDF_STORE, `client.storage.from(bucket).createSignedUrl(path, 60)`],
  ["a job that deletes notes", CRON, `${from("sessionNotes")}await db.delete(sessionNotes).where(old)`],
  ["a job that deletes plans, by another name", CRON, `import * as schema from "@/db/schema"\nawait tx.delete(schema.crisisPlans)`],
  ["a job that deletes with SQL", CRON, "await db.execute(sql`delete from session_notes where created_at < now()`)"],
  ["a job that deletes a table's rows with SQL", CRON, "await db.execute(sql`DELETE FROM ${simpleReports}`)"],
  ["a job that deletes stored files", CRON, "await db.execute(sql`delete from storage.objects`)"],
  ["a hand-written download", FORM, `const url = URL.createObjectURL(blob)`],
  ["a download by code", FORM, `a.download = "plan.pdf"`],
  ["a download in brackets", FORM, `a["download"] = "plan.pdf"`],
  ["a download attribute by code", FORM, `a.setAttribute("download", name)`],
  ["a download link", FORM, `const x = <a href={href} download>Download</a>`],
  ["a PDF's address", FORM, "const href = `/api/documents/report/${id}/pdf`"],
  ["a PDF's shared address", FORM, `const href = documentPdfHref("report", id)`],
  ["a send button on a page", FORM, `const x = <SendEmailPanel kind="crisis_plan" />`],
  ["a send button on a page, in braces", FORM, `const x = <SendEmailPanel kind={"report"} />`],
  ["a send panel that hides what it sends", FORM, `const x = <SendEmailPanel {...send} open />`],
  ["its own folding versions", FORM, `const x = <FoldingCardFrame title="Previous versions" />`],
  ["its own address", ACTION, "redirect(`/plans/${id}?next=preview`)"],
  ["its own plain address", ACTION, `redirect("/plans/1?openSend=1")`],
  ["a 404 for an old version", PAGE, `if (!plan || !plan.isActive) notFound()`],
  ["a 404 for an old version, said another way", PAGE, `if (page.status === "replaced") notFound()`],
]
for (const [name, rel, source] of broken) {
  assert.ok(documentFaults(rel, source).length > 0, `broken example missed: ${name}`)
}
for (const [rel, source] of [
  [PREVIEW, `const x = <SendEmailPanel {...send} open />`],
  [FORM, `const x = <SendEmailPanel kind="communication" open />`],
  ["lib/delete/delete-rules.ts", `${from("crisisPlans")}await db.update(crisisPlans).set({ status: "discarded", isActive: false })`],
  [ACTION, `${from("clientEmergencyContacts")}await tx.delete(clientEmergencyContacts).where(mine)`],
  [ACTION, `${from("sessionNotes")}await db.select({ id: sessionNotes.sessionNoteId }).from(sessionNotes).where(eq(sessionNotes.status, "finalised"))`],
  [COMMIT, `${from("simpleReports")}async function save() { await tx.update(simpleReports).set({ x }).where(eq(simpleReports.reportStatus, "draft")) }`],
  [ACTION, `const finished = record.status === "finalised"`],
  [PAGE, "if (page.status === 'replaced') { redirect(documentHref(kind, clientId, id)) }"],
] as const) {
  assert.deepEqual(documentFaults(rel, source), [])
}

const files = [...walkRepoFiles(["app", "lib", "components"])].filter(
  (rel) => !/\.selftest\.tsx?$/.test(rel) && !rel.startsWith("lib/testing/")
)
assert.deepEqual(
  files.flatMap((rel) => documentFaults(rel, readFileSync(join(REPO_ROOT, rel), "utf8"))),
  []
)
for (const owner of [...Object.keys(WRITERS), PREVIEW, PDF_STORE, DOCUMENTS, KINDS, ACTIONS, AFTER_SAVE, AGREEMENT_STORE]) {
  assert.ok(files.includes(owner), `${owner} has moved; update this guard`)
}
console.log(`document-guard.selftest.ts: ok, ${broken.length} broken examples caught`)
