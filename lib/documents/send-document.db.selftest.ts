/**
 * Emailing a document (DP-11, PN-8), for every kind, on the real code with a database
 * in memory: one request, only a finalised document's stored PDF, only this practice's.
 * And the agreement, whose PDF is kept with its fingerprint in the same store (CP-12).
 */

import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import Module from "node:module"

import { startTestDb, testContext } from "@/lib/testing/real-db"

const files = new Map<string, Buffer>()
const storage = {
  from: (bucket: string) => ({
    upload: async (path: string, pdf: Buffer, options: { upsert: boolean }) => {
      assert.equal(options.upsert, false, "a PDF is never written over")
      assert.equal(files.has(`${bucket}/${path}`), false)
      files.set(`${bucket}/${path}`, pdf)
      return { error: null }
    },
    download: async (path: string) => {
      const file = files.get(`${bucket}/${path}`)
      return file
        ? { data: new Blob([new Uint8Array(file)]), error: null }
        : { data: null, error: { name: "StorageError" } }
    },
  }),
}
type Load = (request: string, ...rest: unknown[]) => unknown
const loader = Module as unknown as { _load: Load }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === "@/lib/supabase/admin") return { createAdminClient: () => ({ storage }) }
  return load.call(this, request, ...rest)
}

type Mail = { to: string; subject: string; text: string; attachments?: { filename: string; content: Buffer }[] }

async function main() {
  process.env.RESEND_API_KEY = "selftest"
  await startTestDb()
  for (const key in Array.prototype) {
    Object.defineProperty(Array.prototype, key, { enumerable: false })
  }
  const { eq } = await import("drizzle-orm")
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { getResendClient } = await import("@/lib/email/resend")
  const { documentPdf, finaliseVersion, previewPdf } = await import("@/lib/documents/documents")
  const { loadDocumentSend, sendDocumentEmail } = await import("@/lib/email/send-document-email")
  type SentKind = import("@/lib/documents/kinds").SentDocumentKind

  const mails: Mail[] = []
  Object.assign(getResendClient().emails, {
    send: async (mail: Mail) => {
      mails.push(mail)
      return { data: { id: "1" }, error: null }
    },
  })

  const [practice] = await db.insert(s.practices).values({ practiceName: "Test practice" }).returning()
  const [other] = await db.insert(s.practices).values({ practiceName: "Another practice" }).returning()
  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practiceId = practice!.practiceId
  const practitionerProfileId = profile!.practitionerProfileId
  const context = { practiceId, practitionerProfileId, userId: user!.userId }
  Object.assign(testContext, { ...context, email: "pat@example.com" })
  const [client] = await db
    .insert(s.clients)
    .values({ practiceId, firstName: "Alexander", preferredName: "Alex", lastName: "Example", email: " alex@example.com " })
    .returning()
  const clientId = client!.clientId
  const mine = { clientId, practiceId, practitionerProfileId }

  const snapshot = {
    reportTitle: "Progress report",
    templateKey: "progress_report",
    reportDate: "2026-12-29",
    client: { firstName: "Alexander", lastName: "Example", dateOfBirth: null },
    practitioner: { title: null, fullName: "Pat Test", displayName: "Pat Test", signatureDataUrl: null },
    practice: { practiceName: "Test practice", practiceAddress: null },
    recipient: { type: "referrer", name: "Robin Sample" },
    fundingApproval: null,
    dateRangeStart: "2026-12-01",
    dateRangeEnd: "2026-12-29",
    phq9Results: [],
    gad7Results: [],
    asqResults: [],
    mseResults: [],
    assistResults: [],
    btpResults: [],
    letterBodyJson: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Made-up letter" }] }] },
    therapeuticTarget: null,
    behaviouralTargets: [],
    assistEnabled: false,
    suicideAttempts: [],
    crisisPlanDate: null,
  }
  const report = async (recipientType: "client" | "referrer") =>
    (
      await db
        .insert(s.simpleReports)
        .values({
          ...mine,
          reportType: "progress",
          reportDate: "2026-12-29",
          dateRangeStart: "2026-12-01",
          dateRangeEnd: "2026-12-29",
          recipientType,
          reportStatus: "draft",
          valuesSnapshotJson: snapshot,
        } as never)
        .returning()
    )[0]!.simpleReportId
  const [crisis] = await db.insert(s.crisisPlans).values({ ...mine, dateOfPlan: "2026-12-29", status: "draft" } as never).returning()
  const [treatment] = await db.insert(s.treatmentPlans).values({ ...mine, startDate: "2026-12-29", status: "draft" } as never).returning()
  const [sage] = await db
    .insert(s.sageSrDiagnosticReports)
    .values({
      ...mine,
      selectedInstancesJson: {},
      editedContentJson: { introduction: null, exclusionClause: "Made-up clause", background: null, core: { alertsSentence: null, paragraphs: [], furtherEvaluationSentence: null, absentOrMinimalSentence: null }, personality: null },
    } as never)
    .returning()

  const post = (body: unknown) =>
    new Request("https://app.example.com", { method: "POST", body: JSON.stringify(body) })
  const words = { to: "someone@example.com", subject: "From {practice_name}", message: "Hi {client_first_name}{recipient_name},\n\n{practitioner_name}" }
  const eventsOf = async (id: string) =>
    (await db.select().from(s.auditEvents).where(eq(s.auditEvents.entityId, id))).map((row) => row.eventType)

  // Who each goes to, why it can't be sent, and what the greeting says.
  const documents: [SentKind, string, string, string | null, string, string][] = [
    ["crisis_plan", crisis!.crisisPlanId, "alex@example.com", null, "Hi Alex,", "crisis_plan.emailed"],
    ["treatment_plan", treatment!.treatmentPlanId, "alex@example.com", null, "Hi Alex,", "treatment_plan.emailed"],
    ["report", await report("client"), "alex@example.com", null, "Hi Alex,", "report.emailed"],
    ["report", await report("referrer"), "", "No recipient address on file", "Hi Robin Sample,", "report.emailed"],
    ["sage_sr_report", sage!.sageSrDiagnosticReportId, "", null, "Hi Colleague,", "report.emailed"],
  ]
  for (const [kind, id, to, blocked, greeting, event] of documents) {
    const send = (await loadDocumentSend(kind, id, context))!
    assert.deepEqual([send.document, send.id, send.to, send.blocked], [kind, id, to, blocked], kind)

    const before = mails.length
    const draft = await sendDocumentEmail(post(words), kind, id)
    assert.equal(draft.status, 500, `${kind}: a draft isn't sent`)
    assert.match(((await draft.json()) as { error: string }).error, /^Finalise this/)
    assert.equal(mails.length, before)

    await finaliseVersion(context, kind, id, (await previewPdf(kind, id, practiceId)).seen)
    assert.equal((await sendDocumentEmail(post({ to: "a@example.com" }), kind, id)).status, 400)

    testContext.practiceId = other!.practiceId
    assert.equal((await sendDocumentEmail(post(words), kind, id)).status, 404, `${kind}: another practice's`)
    assert.equal(await loadDocumentSend(kind, id, { ...context, practiceId: other!.practiceId }), null)
    testContext.practiceId = practiceId
    assert.equal(mails.length, before, `${kind}: a refusal sends nothing`)

    const onlyTo = kind === "crisis_plan" || kind === "treatment_plan"
    if (onlyTo) {
      assert.equal((await sendDocumentEmail(post(words), kind, id)).status, 409, `${kind}: only to the client`)
      assert.equal(mails.length, before)
    }
    const sendTo = onlyTo ? to : words.to
    assert.deepEqual(await (await sendDocumentEmail(post({ ...words, to: sendTo }), kind, id)).json(), { sent: true })
    const mail = mails.at(-1)!
    assert.equal(mail.to, sendTo)
    assert.equal(mail.subject, "From Test practice")
    assert.equal(mail.text.replace(/\{\w+\}/, "").trim(), `${greeting}\n\nPat Test`)
    const stored = await documentPdf(kind, id, practiceId)
    assert.deepEqual(mail.attachments!.map((file) => file.filename), [stored.filename])
    assert.ok(Buffer.from(mail.attachments![0]!.content).equals(stored.pdf), `${kind}: the stored PDF is what is sent`)
    assert.equal((await eventsOf(id)).filter((name) => name === event).length, 1)
  }

  assert.equal(
    (await loadDocumentSend("sage_sr_report", sage!.sageSrDiagnosticReportId, context))!.templateVariables.report_title_lower,
    "SAGE-SR diagnostic report"
  )

  // A report from before letters can be read, but is never finalised without one.
  const older = await report("client")
  await db
    .update(s.simpleReports)
    .set({ valuesSnapshotJson: { ...snapshot, letterBodyJson: null } } as never)
    .where(eq(s.simpleReports.simpleReportId, older))
  const { seen } = await previewPdf("report", older, practiceId)
  const stored = files.size
  assert.match(JSON.stringify(await finaliseVersion(context, "report", older, seen).catch((error) => String(error))), /no letter yet/)
  assert.equal(files.size, stored, "nothing is stored")

  // What never leaves by email, and what doesn't exist.
  const nowhere = "00000000-0000-4000-8000-000000000000"
  for (const [kind, id] of [["session_note", nowhere], ["agreement", nowhere], ["invoice", nowhere], ["report", nowhere]]) {
    assert.equal((await sendDocumentEmail(post(words), kind!, id!)).status, 404, kind)
  }
  await db.update(s.clients).set({ email: null }).where(eq(s.clients.clientId, clientId))
  assert.equal((await loadDocumentSend("crisis_plan", crisis!.crisisPlanId, context))!.blocked, "No email on file")

  // --- the agreement: one PDF, kept with its fingerprint ---
  const [version] = await db
    .insert(s.agreementVersions)
    .values({ practiceId, versionNumber: 1, title: "Client agreement", bodyJson: [], bodySha256: "a".repeat(64), isDraft: true } as never)
    .returning()
  const acceptance = async () =>
    (
      await db
        .insert(s.agreementAcceptances)
        .values({ clientId, practiceId, agreementVersionId: version!.agreementVersionId, acceptedName: "Alexander Example", acceptedAt: new Date("2026-12-29T00:00:00Z"), bodySha256: "a".repeat(64) } as never)
        .returning()
    )[0]!.agreementAcceptanceId
  const rowOf = async (id: string) =>
    (await db.select().from(s.agreementAcceptances).where(eq(s.agreementAcceptances.agreementAcceptanceId, id)))[0]!

  const accepted = await acceptance()
  const pdfs = await Promise.all([1, 2, 3].map(() => documentPdf("agreement", accepted, practiceId)))
  const kept = await rowOf(accepted)
  const file = files.get(`agreement-pdfs/${kept.pdfStoragePath}`)!
  assert.equal(kept.pdfSha256, createHash("sha256").update(file).digest("hex"), "the fingerprint is of the file it names")
  for (const { pdf } of pdfs) assert.ok(pdf.equals(file), "requests at once all give the one PDF that was kept")
  assert.ok((await documentPdf("agreement", accepted, practiceId)).pdf.equals(file))
  assert.equal((await rowOf(accepted)).pdfStoragePath, kept.pdfStoragePath, "it is made once")
  await assert.rejects(documentPdf("agreement", accepted, other!.practiceId), /not found/)

  files.set(`agreement-pdfs/${kept.pdfStoragePath}`, Buffer.from("changed"))
  await assert.rejects(documentPdf("agreement", accepted, practiceId), /doesn't match its record/)
  files.delete(`agreement-pdfs/${kept.pdfStoragePath}`)
  await assert.rejects(documentPdf("agreement", accepted, practiceId), /PDF/, "a missing file is never made again")

  console.log("send-document.db.selftest.ts: ok")
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
