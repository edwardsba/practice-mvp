/**
 * Guard (DP-10, DP-11): every document goes through one path, and the app never
 * deletes or writes over one. Every file in the app is checked, with no page left
 * out. A place on a list below is the shared part that owns that step.
 */

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { parseSource, REPO_ROOT, ts, visit, walkRepoFiles } from "@/lib/ui/guard-tools"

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
    owners: [PDF_STORE, AGREEMENT_STORE, SIGNATURE_UPLOAD, SIGNATURE_READ],
    why: "reads or stores a file itself",
  },
  { name: /^(storePdf|readPdf)$/, owners: [PDF_STORE, DOCUMENTS], why: "reads or stores a PDF itself" },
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
    ],
    why: "folds a card its own way",
  },
  { name: /^createObjectURL$/, owners: [], why: "makes its own download" },
]

const DOCUMENT_TABLES =
  /^(crisisPlans|treatmentPlans|simpleReports|sageSrDiagnosticReports|sessionNotes|agreementAcceptances)$/
const DOCUMENT_ROWS =
  /\b(delete\s+from|truncate(\s+table)?|drop\s+table)\s+(only\s+)?["'`]?(public\.)?["'`]?(crisis_plans|treatment_plans|simple_reports|sage_sr_diagnostic_reports|session_notes|agreement_acceptances|storage\.objects|\$\{\w*\.?(crisisPlans|treatmentPlans|simpleReports|sageSrDiagnosticReports|sessionNotes|agreementAcceptances)\})/i
const FILE_REMOVALS = /^(remove|move|emptyBucket|deleteBucket|createSignedUrl|createSignedUrls|getPublicUrl)$/
const SENT_KINDS = /^["'](crisis_plan|treatment_plan|report)["']$/

function documentFaults(rel: string, source: string): string[] {
  const { sf } = parseSource(rel, source)
  const faults = new Set<string>()
  const fault = (what: string) => faults.add(`${rel}: ${what}`)
  const usesStorage = /\bstorage\b/.test(source)
  const owns = (name: RegExp) => OWNED.find((step) => step.name.source === name.source)!.owners.includes(rel)

  visit(sf, (node) => {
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
      if (name === "delete" && DOCUMENT_TABLES.test(first.split(".").at(-1)!)) {
        fault("deletes a document; hide a draft instead, and never touch a finalised one")
      }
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
    if (
      ts.isPropertyAssignment(node) &&
      node.name.getText(sf) === "pdfStoragePath" &&
      ts.isCallExpression(node.parent.parent) &&
      /\.(set|values)$/.test(node.parent.parent.expression.getText(sf)) &&
      ![DOCUMENTS, AGREEMENT_STORE].includes(rel)
    ) {
      fault("changes which PDF a document has")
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
      if (tag === "SendEmailPanel" && rel !== PREVIEW) {
        if (!said) fault("a send panel that doesn't say what it sends")
        if (SENT_KINDS.test(said)) fault("sends a document outside the preview")
      }
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
      const text = node.getText(sf)
      if (DOCUMENT_ROWS.test(text)) fault("deletes a document; hide a draft instead, and never touch a finalised one")
      if (/\/api\/documents\//.test(text) && rel !== KINDS) fault("writes a PDF's address itself; use documentPdfHref")
      if (/[?&](openSend|next)=/.test(text) && rel !== AFTER_SAVE && !/\/login/.test(text)) {
        fault("writes the address itself; use previewHref")
      }
    }
    // A finalised status is only ever written with its PDF.
    if (
      ts.isPropertyAssignment(node) &&
      /^(status|reportStatus)$/.test(node.name.getText(sf)) &&
      node.initializer.getText(sf).replace(/["'`]/g, "") === "finalised" &&
      ts.isCallExpression(node.parent.parent) &&
      /\.(set|values)$/.test(node.parent.parent.expression.getText(sf)) &&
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
const broken: [string, string, string][] = [
  ["its own upload", ACTION, `await createAdminClient().storage.from("plans").upload(path, pdf)`],
  ["its own upload, unpacked", ACTION, `const { storage } = createAdminClient()`],
  ["its own upload, in brackets", ACTION, `createAdminClient()["storage"].from("plans")`],
  ["reading a PDF itself", ACTION, `const pdf = await readPdf("report", path)`],
  ["finalising itself", ACTION, `await finaliseVersion(context, "report", id)`],
  ["finalising in the database", ACTION, `await db.update(simpleReports).set({ reportStatus: "finalised" })`],
  ["finalising from a form", FORM, `import { finaliseDocument as go } from "@/lib/documents/actions"`],
  ["another PDF", ACTION, `await db.update(crisisPlans).set({ pdfStoragePath: null })`],
  ["writing over a PDF", PDF_STORE, `const options = { upsert: true }`],
  ["removing a PDF, even in the shared part", PDF_STORE, `client.storage.from(bucket).remove([path])`],
  ["a public link to a PDF", PDF_STORE, `client.storage.from(bucket).createSignedUrl(path, 60)`],
  ["a job that deletes notes", CRON, `await db.delete(sessionNotes).where(old)`],
  ["a job that deletes plans, by another name", CRON, `await tx.delete(schema.crisisPlans)`],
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
  [ACTION, `await db.update(crisisPlans).set({ status: "discarded", isActive: false })`],
  [ACTION, `await tx.delete(clientEmergencyContacts).where(mine)`],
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
for (const owner of [PREVIEW, PDF_STORE, DOCUMENTS, KINDS, ACTIONS, AFTER_SAVE, AGREEMENT_STORE]) {
  assert.ok(files.includes(owner), `${owner} has moved; update this guard`)
}
console.log(`document-guard.selftest.ts: ok, ${broken.length} broken examples caught`)
