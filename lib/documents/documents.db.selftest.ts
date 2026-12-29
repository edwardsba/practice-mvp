/**
 * The one path for documents (DP-11), run on the real code with a database in
 * memory: drafts, finalising, the one stored PDF, versions, what has changed
 * since, and who has each version.
 */

import assert from "node:assert/strict"
import Module from "node:module"

import { startTestDb, testContext } from "@/lib/testing/real-db"

/** Storage in memory. It refuses to write over a file, as the real one does. */
const files = new Map<string, Buffer>()
let storageFails = false
let onUpload: (() => Promise<void>) | null = null
const storage = {
  from: (bucket: string) => ({
    upload: async (path: string, pdf: Buffer, options: { upsert: boolean }) => {
      await onUpload?.()
      if (storageFails) return { error: { name: "StorageError" } }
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

async function wordsIn(pdf: Buffer): Promise<string> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs")
  const doc = await getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise
  const words: string[] = []
  for (let number = 1; number <= doc.numPages; number += 1) {
    const content = await (await doc.getPage(number)).getTextContent()
    words.push(...content.items.map((item) => ("str" in item ? item.str : "")))
  }
  return words.join(" ").replace(/\s+/g, " ")
}

const DRAFT = /Draft, not finalised/

async function main() {
  await startTestDb()
  for (const key in Array.prototype) {
    Object.defineProperty(Array.prototype, key, { enumerable: false })
  }
  const { eq } = await import("drizzle-orm")
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { documentPdf, finaliseVersion, loadDocumentPage, previewPdf } = await import("@/lib/documents/documents")
  const { startNewVersion } = await import("@/lib/documents/start-version")
  const { findClientPlan, versionToWorkOn } = await import("@/lib/documents/versions")
  const { commitCrisisPlanDraft } = await import("@/lib/crisis-plans/commit")
  const { commitTreatmentPlanDraft } = await import("@/lib/treatment-plans/commit")
  const { commitReportDraft } = await import("@/lib/reports/commit")

  const [practice] = await db.insert(s.practices).values({ practiceName: "Example Psychology" }).returning()
  const practiceId = practice!.practiceId
  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const userId = user!.userId
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practitionerProfileId = profile!.practitionerProfileId
  Object.assign(testContext, { practiceId, userId, practitionerProfileId })
  const context = { practiceId, userId }
  const [client] = await db
    .insert(s.clients)
    .values({ practiceId, firstName: "Alex", lastName: "Example", email: "alex@example.com" })
    .returning()
  const clientId = client!.clientId
  const about = { clientId, practiceId, practitionerProfileId, userId }
  const events = async (id: string) =>
    (await db.select().from(s.auditEvents).where(eq(s.auditEvents.entityId, id))).map((row) => row.eventType)

  // --- a crisis plan ---
  const none = { selected: [], other: [] }
  const plan = (phone: string, sign: string, contactId?: string) => ({
    dateOfPlan: "2026-12-29",
    emergencyContacts: [{ contactId, role: "Partner", name: "Sam Example", phone, email: "" }],
    emergencyNumbers: none,
    doingWell: { selected: [], other: [sign] },
    stayWell: none,
    becomingUnwell: none,
    getBetter: none,
    unwell: none,
    crisisResponse: none,
  })
  const { crisisPlanId: one } = await commitCrisisPlanDraft({
    ...about,
    values: plan("0400000001", "First sign") as never,
    openedDraftId: null,
  })
  assert.equal(await findClientPlan("crisis_plan", clientId, practiceId), one)
  let page = (await loadDocumentPage("crisis_plan", one, practiceId))!
  assert.deepEqual([page.status, page.current, page.otherVersions.length], ["draft", null, 0])
  assert.match(await wordsIn(await previewPdf("crisis_plan", one, practiceId)), DRAFT)
  assert.equal(files.size, 0, "a draft's PDF is never stored")
  await assert.rejects(documentPdf("crisis_plan", one, practiceId), /Finalise this crisis plan first/)

  // Saving again keeps the one draft. A form opened before it existed can't write over it.
  const contacts = () =>
    db.select().from(s.clientEmergencyContacts).where(eq(s.clientEmergencyContacts.clientId, clientId))
  const contactId = (await contacts())[0]!.contactId
  const again = await commitCrisisPlanDraft({
    ...about,
    values: plan("0400000001", "Second sign", contactId) as never,
    openedDraftId: one,
  })
  assert.equal(again.crisisPlanId, one)
  await assert.rejects(
    commitCrisisPlanDraft({ ...about, values: plan("0", "x", contactId) as never, openedDraftId: null }),
    /already being written/
  )

  // No PDF, no finalised plan. Nor if it was saved again while its PDF was being made.
  storageFails = true
  await assert.rejects(finaliseVersion(context, "crisis_plan", one))
  storageFails = false
  onUpload = async () => {
    onUpload = null
    await commitCrisisPlanDraft({
      ...about,
      values: plan("0400000001", "Third sign", contactId) as never,
      openedDraftId: one,
    })
  }
  await new Promise((resolve) => setTimeout(resolve, 5))
  await assert.rejects(finaliseVersion(context, "crisis_plan", one), /saved again/)
  assert.equal((await loadDocumentPage("crisis_plan", one, practiceId))!.status, "draft")

  await finaliseVersion(context, "crisis_plan", one)
  assert.ok((await events(one)).includes("crisis_plan.finalised"))
  page = (await loadDocumentPage("crisis_plan", one, practiceId))!
  assert.deepEqual([page.status, page.sent, page.changes], ["finalised", "Not sent", []])
  const first = (await documentPdf("crisis_plan", one, practiceId)).pdf
  assert.match(await wordsIn(first), /Third sign/)
  assert.doesNotMatch(await wordsIn(first), DRAFT)
  await finaliseVersion(context, "crisis_plan", one) // Pressed twice: nothing more happens.
  assert.equal((await events(one)).filter((event) => event === "crisis_plan.finalised").length, 1)

  // A contact changes: the plan stays in use, says so, and its PDF doesn't move.
  await db
    .update(s.clientEmergencyContacts)
    .set({ phone: "0400000002" })
    .where(eq(s.clientEmergencyContacts.contactId, contactId))
  page = (await loadDocumentPage("crisis_plan", one, practiceId))!
  assert.deepEqual([page.status, page.changes], ["update_needed", ["Sam Example: the phone number has changed."]])
  assert.ok((await documentPdf("crisis_plan", one, practiceId)).pdf.equals(first))
  assert.ok((await previewPdf("crisis_plan", one, practiceId)).equals(first), "the preview is the same file")

  // Editing it starts version 2. Version 1 stays in use until that is finalised.
  const { crisisPlanId: two } = await commitCrisisPlanDraft({
    ...about,
    values: plan("0400000002", "Fourth sign", contactId) as never,
    openedDraftId: null,
  })
  assert.notEqual(two, one)
  page = (await loadDocumentPage("crisis_plan", one, practiceId))!
  assert.deepEqual([page.status, page.draftId], ["finalised", two])
  assert.equal(await findClientPlan("crisis_plan", clientId, practiceId), one)
  page = (await loadDocumentPage("crisis_plan", two, practiceId))!
  assert.deepEqual(
    [page.status, page.versionNumber, page.current?.id, page.otherVersions.map((version) => version.id)],
    ["draft", 2, one, [one]]
  )

  // Who has version 1.
  await db.insert(s.communications).values([
    { practiceId, clientId, practitionerProfileId, templateType: "crisis_plan", toEmail: "Alex@example.com", subject: "x", documentType: "crisis_plan", documentId: one },
    { practiceId, clientId, practitionerProfileId, templateType: "crisis_plan", toEmail: "gp@example.com", subject: "x", documentType: "crisis_plan", documentId: one, status: "failed" },
  ])
  await finaliseVersion(context, "crisis_plan", two)
  page = (await loadDocumentPage("crisis_plan", two, practiceId))!
  assert.deepEqual([page.status, page.sent], ["finalised", "Not sent"])
  assert.match(page.otherVersions[0]!.sent ?? "", /^Sent to client, \d+ \w+ \d{4}$/)
  assert.ok(page.otherVersions[0]!.replacedOn)
  page = (await loadDocumentPage("crisis_plan", one, practiceId))!
  assert.deepEqual([page.status, page.current?.id], ["replaced", two])
  assert.ok((await documentPdf("crisis_plan", one, practiceId)).pdf.equals(first), "an old version's PDF never changes")
  assert.match(await wordsIn((await documentPdf("crisis_plan", two, practiceId)).pdf), /Fourth sign/)

  // Someone else's practice sees nothing.
  const elsewhere = "00000000-0000-4000-8000-000000000009"
  assert.equal(await loadDocumentPage("crisis_plan", two, elsewhere), null)
  await assert.rejects(documentPdf("crisis_plan", two, elsewhere), /not found/)
  await assert.rejects(finaliseVersion({ practiceId: elsewhere, userId }, "crisis_plan", two), /not found/)

  // A finalised plan from before PDFs were always made gets one, and keeps it.
  const [older] = await db
    .insert(s.clients)
    .values({ practiceId, firstName: "Old", lastName: "Example" })
    .returning()
  const [legacy] = await db
    .insert(s.crisisPlans)
    .values({ practiceId, clientId: older!.clientId, practitionerProfileId, dateOfPlan: "2026-01-01" })
    .returning()
  const [made, madeAgain] = await Promise.all([
    documentPdf("crisis_plan", legacy!.crisisPlanId, practiceId),
    documentPdf("crisis_plan", legacy!.crisisPlanId, practiceId),
  ])
  assert.ok(made!.pdf.equals(madeAgain!.pdf), "two requests at once keep one PDF")
  assert.equal((await loadDocumentPage("crisis_plan", legacy!.crisisPlanId, practiceId))!.status, "finalised")

  // --- a treatment plan ---
  const treatment = {
    startDate: "2026-12-01",
    endDate: null,
    diagnosis: "Made-up words",
    diagnosisReportDate: null,
    therapeuticTarget: "Made-up target",
    smartGoals: { items: ["A goal"] },
    treatmentModalities: none,
    ongoingAssessments: { phq9: false, gad7: false, assist: false },
    suicideAttempts: { items: [] },
    medicationSupervision: { supervised: false, supervisorName: null },
    supportServices: none,
    treatmentModel: { selected: null },
  } as never
  const { treatmentPlanId } = await commitTreatmentPlanDraft({ ...about, values: treatment, openedDraftId: null })
  await finaliseVersion(context, "treatment_plan", treatmentPlanId)
  assert.match(
    await wordsIn((await documentPdf("treatment_plan", treatmentPlanId, practiceId)).pdf),
    /Crisis plan Version 2/
  )
  const next = await commitCrisisPlanDraft({
    ...about,
    values: plan("0400000002", "Fifth sign", contactId) as never,
    openedDraftId: null,
  })
  assert.equal((await loadDocumentPage("treatment_plan", treatmentPlanId, practiceId))!.status, "finalised", "a draft changes nothing")
  await finaliseVersion(context, "crisis_plan", next.crisisPlanId)
  page = (await loadDocumentPage("treatment_plan", treatmentPlanId, practiceId))!
  assert.deepEqual([page.status, page.changes], ["update_needed", ["The client has a newer crisis plan."]])

  // --- a report: the finalised one never sends its old draft ---
  const report = (words: string) =>
    ({
      reportType: "progress",
      reportTypeId: null,
      reportDate: "2026-12-29",
      dateRangeStart: "2026-12-01",
      dateRangeEnd: "2026-12-29",
      snapshot: {
        reportTitle: "Progress Report",
        templateKey: "progress_report",
        reportDate: "2026-12-29",
        client: { firstName: "Alex", lastName: "Example", dateOfBirth: null },
        practitioner: { title: null, fullName: "Pat Test", displayName: "Pat Test", signatureDataUrl: null },
        practice: { practiceName: "Example Psychology", practiceAddress: null },
        recipient: null,
        fundingApproval: null,
        dateRangeStart: "2026-12-01",
        dateRangeEnd: "2026-12-29",
        phq9Results: [],
        gad7Results: [],
        asqResults: [],
        mseResults: [],
        assistResults: [],
        btpResults: [],
        clinicalSummaryText: words,
        recommendationsText: null,
        letterBodyJson: null,
        therapeuticTarget: null,
        behaviouralTargets: [],
        assistEnabled: false,
        suicideAttempts: [],
        crisisPlanDate: null,
      },
      clinicalSummaryText: words,
      recommendationsText: null,
      letterBodyJson: null,
      recipientType: "client",
      fundingApprovalId: null,
      reportRequirementId: null,
    }) as never
  const { simpleReportId } = await commitReportDraft({
    ...about,
    existingDraftReportId: null,
    previousVersionId: null,
    values: report("Early words"),
  })
  assert.match(await wordsIn(await previewPdf("report", simpleReportId, practiceId)), /Early words/)
  await commitReportDraft({
    ...about,
    existingDraftReportId: simpleReportId,
    previousVersionId: null,
    values: report("Final words"),
  })
  await finaliseVersion(context, "report", simpleReportId)
  const sent = await wordsIn((await documentPdf("report", simpleReportId, practiceId)).pdf)
  assert.match(sent, /Final words/)
  assert.doesNotMatch(sent, /Early words/)
  await assert.rejects(
    commitReportDraft({ ...about, existingDraftReportId: simpleReportId, previousVersionId: null, values: report("x") }),
    /has been finalised/
  )
  const correction = { ...about, existingDraftReportId: null, previousVersionId: simpleReportId }
  const { simpleReportId: corrected } = await commitReportDraft({ ...correction, values: report("Corrected") })
  await assert.rejects(commitReportDraft({ ...correction, values: report("x") }), /Another version/)
  assert.equal((await loadDocumentPage("report", simpleReportId, practiceId))!.status, "finalised")
  await finaliseVersion(context, "report", corrected)
  assert.equal((await loadDocumentPage("report", simpleReportId, practiceId))!.status, "replaced")
  assert.equal((await loadDocumentPage("report", corrected, practiceId))!.versionNumber, 2)

  // --- a SAGE-SR report can be corrected too ---
  const [sage] = await db
    .insert(s.sageSrDiagnosticReports)
    .values({
      clientId,
      practiceId,
      practitionerProfileId,
      selectedInstancesJson: {},
      editedContentJson: { introduction: null, exclusionClause: "Made-up clause", background: null, core: { alertsSentence: null, paragraphs: [], furtherEvaluationSentence: null, absentOrMinimalSentence: null }, personality: null },
    })
    .returning()
  const sageId = sage!.sageSrDiagnosticReportId
  await finaliseVersion(context, "sage_sr_report", sageId)
  const sageDraft = await startNewVersion(context, "sage_sr_report", sageId)
  assert.equal((await startNewVersion(context, "sage_sr_report", sageId)).id, sageDraft.id, "one draft at a time")
  page = (await loadDocumentPage("sage_sr_report", sageDraft.id, practiceId))!
  assert.deepEqual([page.status, page.versionNumber, page.current?.id], ["draft", 2, sageId])
  await finaliseVersion(context, "sage_sr_report", sageDraft.id)
  assert.equal((await loadDocumentPage("sage_sr_report", sageId, practiceId))!.status, "replaced")
  await assert.rejects(startNewVersion(context, "sage_sr_report", sageId), /Only the current version/)

  // --- a session note keeps its own results ---
  const [note] = await db
    .insert(s.sessionNotes)
    .values({ clientId, practiceId, practitionerProfileId, sessionDate: "2026-12-29", practitionerNotes: "Note words" })
    .returning()
  const noteId = note!.sessionNoteId
  const [definition] = await db
    .insert(s.assessmentDefinitions)
    .values({ assessmentCode: "ASQ", template: "questionnaire", formalName: "ASQ", nickname: "ASQ" })
    .returning()
  const result = async (sessionNoteId: string, score: number) => {
    const [instance] = await db
      .insert(s.assessmentInstances)
      .values({ assessmentDefinitionId: definition!.assessmentDefinitionId, clientId, practiceId, practitionerProfileId, sessionNoteId })
      .returning()
    const [row] = await db
      .insert(s.assessmentResults)
      .values({ assessmentInstanceId: instance!.assessmentInstanceId, clientId, practiceId, assessmentDate: new Date(), score, severity: "Made-up rating" } as never)
      .returning()
    return row!
  }
  await finaliseVersion(context, "session_note", noteId)
  page = (await loadDocumentPage("session_note", noteId, practiceId))!
  assert.deepEqual([page.status, page.sent], ["finalised", null])
  await result(noteId, 2)
  page = (await loadDocumentPage("session_note", noteId, practiceId))!
  assert.deepEqual([page.status, page.changes], ["update_needed", ["ASQ: a result has arrived."]])
  assert.match(await wordsIn((await documentPdf("session_note", noteId, practiceId)).pdf), /No ASQ administered/)

  const draft = await startNewVersion(context, "session_note", noteId)
  const [kept] = await db.select().from(s.sessionNotes).where(eq(s.sessionNotes.sessionNoteId, noteId))
  assert.equal(kept!.isCurrentVersion, true, "the finalised note stays the one in use")
  page = (await loadDocumentPage("session_note", noteId, practiceId))!
  assert.deepEqual([page.status, page.draftId], ["finalised", draft.id])
  const late = () => versionToWorkOn("session_note", { id: noteId, clientId }, practiceId)
  assert.equal(await late(), draft.id, "a late result goes to the draft")
  await finaliseVersion(context, "session_note", draft.id)
  assert.equal(await late(), draft.id, "and never back to a replaced version")
  assert.match(await wordsIn((await documentPdf("session_note", draft.id, practiceId)).pdf), /ASQ .*2 \/ /)
  page = (await loadDocumentPage("session_note", noteId, practiceId))!
  assert.deepEqual([page.status, page.changes], ["replaced", []])
  const { frozenSessionNote } = await import("@/lib/documents/rules")
  const [current] = await db.select().from(s.sessionNotes).where(eq(s.sessionNotes.sessionNoteId, draft.id))
  assert.ok(frozenSessionNote(current!.frozenJson)!.asqResult!.assessmentDate instanceof Date)
  assert.equal(frozenSessionNote(kept!.frozenJson)!.asqResult, null)

  // A note finalised before results were kept is frozen before its results move.
  const [old] = await db
    .insert(s.sessionNotes)
    .values({ clientId, practiceId, practitionerProfileId, sessionDate: "2026-11-01", status: "finalised" })
    .returning()
  await result(old!.sessionNoteId, 1)
  await startNewVersion(context, "session_note", old!.sessionNoteId)
  const [frozenOld] = await db.select().from(s.sessionNotes).where(eq(s.sessionNotes.sessionNoteId, old!.sessionNoteId))
  assert.equal(frozenSessionNote(frozenOld!.frozenJson)!.asqResult!.score, 1)

  // Every finalised document has its own PDF, and none was ever written over.
  assert.ok(files.size >= 10)
  console.log("documents.db.selftest.ts: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
