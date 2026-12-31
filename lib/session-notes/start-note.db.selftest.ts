/**
 * Starting a session note (DP-12) and deleting a draft (DP-11), run on the app's own
 * code with a database in memory. Opening a new note saves nothing. Its first save, or
 * an assessment started from it, creates it once.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

import { startTestDb, testContext } from "@/lib/testing/real-db"

/** Where a save went. A page that opens another throws a redirect. */
async function wentTo(run: Promise<unknown>): Promise<string> {
  try {
    assert.fail(`stayed: ${JSON.stringify(await run)}`)
  } catch (error) {
    const digest = String((error as { digest?: string }).digest)
    if (!digest.startsWith("NEXT_REDIRECT")) throw error
    return digest.split(";")[2]!
  }
}

async function main() {
  await startTestDb()
  const { eq } = await import("drizzle-orm")
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { deleteSessionNote, saveNewSessionNote } = await import("@/app/session-notes/actions")
  const { saveNewPractitionerAssessment } = await import("@/lib/assessments/save-practitioner-assessment")
  const { deleteDraft } = await import("@/lib/delete/delete-draft")
  const { whyBlocked } = await import("@/lib/delete/delete-record")
  const { saveIntoDraft } = await import("@/lib/documents/start-version")
  const { loadNewSessionNote } = await import("@/lib/session-notes/new-note")

  const [practice] = await db.insert(s.practices).values({ practiceName: "Example Psychology" }).returning()
  const practiceId = practice!.practiceId
  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const userId = user!.userId
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practitionerProfileId = profile!.practitionerProfileId
  const context = { practiceId, userId, practitionerProfileId }
  Object.assign(testContext, context)
  const person = async (practice = practiceId, isActive = true) =>
    (
      await db
        .insert(s.clients)
        .values({ practiceId: practice, firstName: "Alex", lastName: "Example", isActive })
        .returning()
    )[0]!.clientId
  const clientId = await person()
  const notes = () => db.select().from(s.sessionNotes)
  const note = async (id: string) => (await notes()).find((row) => row.sessionNoteId === id)
  const events = async (id: string) =>
    (await db.select().from(s.auditEvents).where(eq(s.auditEvents.entityId, id))).map((row) => row.eventType)

  // --- opening the page saves nothing ---
  const start = { id: randomUUID(), clientId, appointmentId: null }
  const opened = await loadNewSessionNote(context, start)
  assert.ok(opened && "note" in opened)
  assert.equal(opened.note.sessionNoteId, start.id)
  assert.equal((await notes()).length, 0)
  assert.equal((await db.select().from(s.auditEvents)).length, 0)

  // --- the first save creates it, once ---
  assert.deepEqual(await saveNewSessionNote(start, "First words", [""]), { id: start.id })
  assert.equal((await note(start.id))?.practitionerNotes, "First words")
  assert.equal((await note(start.id))?.status, "draft")
  assert.deepEqual(await events(start.id), ["session_note.created"])
  // The phone lost the answer and tries again.
  const again = await saveNewSessionNote(start, "First words", ["", "First words"])
  assert.equal(again.error, undefined)
  assert.equal((await notes()).length, 1)
  assert.deepEqual(await loadNewSessionNote(context, start), { opens: start.id })

  // --- one note for each appointment ---
  const [appointment] = await db
    .insert(s.appointments)
    .values({
      practiceId,
      clientId,
      practitionerProfileId,
      appointmentDate: "2026-12-29",
      appointmentTime: "10:00",
      durationMinutes: 50,
    })
    .returning()
  const appointmentId = appointment!.appointmentId
  const booked = { id: randomUUID(), clientId, appointmentId }
  const alsoBooked = { id: randomUUID(), clientId, appointmentId }
  await saveNewSessionNote(booked, "At the session", [""])
  assert.equal((await note(booked.id))?.sessionDate, "2026-12-29")
  assert.deepEqual(await loadNewSessionNote(context, alsoBooked), { opens: booked.id })
  assert.match((await saveNewSessionNote(alsoBooked, "Second", [""])).error ?? "", /already has a session note/)
  assert.equal(await note(alsoBooked.id), undefined)

  // --- nobody else's client, a hidden client, or another client's appointment ---
  const [otherPractice] = await db.insert(s.practices).values({ practiceName: "Other" }).returning()
  for (const wrong of [
    { id: randomUUID(), clientId: await person(otherPractice!.practiceId), appointmentId: null },
    { id: randomUUID(), clientId: await person(practiceId, false), appointmentId: null },
    { id: randomUUID(), clientId: await person(), appointmentId },
  ]) {
    assert.equal(await loadNewSessionNote(context, wrong), null)
    assert.ok((await saveNewSessionNote(wrong, "Words", [""])).error)
    assert.equal(await note(wrong.id), undefined)
  }
  assert.ok((await saveNewSessionNote({ ...start, id: "not-an-id" }, "Words", [""])).error)

  // --- an assessment started from a note that isn't saved ---
  const [definition] = await db
    .insert(s.assessmentDefinitions)
    .values({
      assessmentCode: "TESTONLY",
      template: "practitioner_assessment",
      formalName: "Test only",
      nickname: "Test only",
      scoringEnabled: false,
      clientCompletable: false,
    })
    .returning()
  await db.insert(s.assessmentElements).values({
    assessmentDefinitionId: definition!.assessmentDefinitionId,
    elementKey: "testonly_words",
    questionText: "Words",
    elementType: "short_text",
    dataType: "text",
    displayOrder: 1,
  })
  const assessed = { id: randomUUID(), clientId, appointmentId: null }
  const answers = (words: string) => {
    const form = new FormData()
    form.set("session_note_id", assessed.id)
    form.set("assessment_date", "2026-12-29")
    form.set("answers_json", JSON.stringify(words ? { testonly_words: [words] } : {}))
    return form
  }
  // An assessment that isn't saved leaves no note behind.
  const refused = await saveNewPractitionerAssessment(clientId, "TESTONLY", assessed, null, {}, answers(""))
  assert.ok(refused.error)
  assert.equal(await note(assessed.id), undefined)
  assert.equal(
    await wentTo(saveNewPractitionerAssessment(clientId, "TESTONLY", assessed, null, {}, answers("Answer"))),
    `/session-notes/${assessed.id}`
  )
  assert.equal((await note(assessed.id))?.practitionerNotes, null)
  const [result] = await db
    .select({ sessionNoteId: s.assessmentInstances.sessionNoteId })
    .from(s.assessmentInstances)
  assert.equal(result?.sessionNoteId, assessed.id)

  // --- deleting a draft ---
  const stays = async (kind: "session_note" | "crisis_plan", id: string) =>
    (await db.transaction((tx) => whyBlocked({ kind, id, practiceId }, tx))).draftOf
  // A first draft: nothing stays, so its list opens.
  assert.deepEqual(await stays("session_note", assessed.id), { stays: null })
  assert.equal(await wentTo(deleteSessionNote(assessed.id, practiceId)), `/clients/${clientId}/session-notes`)
  // Its id can't be used again, so an old page never brings it back.
  assert.deepEqual(await loadNewSessionNote(context, assessed), { usedUp: true })

  // A newer draft: the finalised version stays in use, and opens.
  await db
    .update(s.sessionNotes)
    .set({ status: "finalised", finalisedAt: new Date() })
    .where(eq(s.sessionNotes.sessionNoteId, start.id))
  const draft = await saveIntoDraft(context, "session_note", { id: start.id, starts: true }, async () => {})
  assert.notEqual(draft.id, start.id)
  assert.deepEqual(await stays("session_note", draft.id), { stays: { id: start.id, versionNumber: 1 } })
  assert.equal(await wentTo(deleteDraft("session_note", draft.id, practiceId)), `/session-notes/${start.id}`)
  assert.equal((await note(start.id))?.isActive, true)
  assert.equal((await note(start.id))?.isCurrentVersion, true)
  // A finalised version is never deleted.
  assert.ok((await deleteDraft("session_note", start.id, practiceId)).blockedReason)
  assert.equal((await note(start.id))?.isActive, true)

  // The other kinds go the same way: a crisis plan.
  const [plan] = await db
    .insert(s.crisisPlans)
    .values({ clientId, practiceId, practitionerProfileId, dateOfPlan: "2026-12-29", status: "finalised", finalisedAt: new Date() })
    .returning()
  const [newer] = await db
    .insert(s.crisisPlans)
    .values({
      clientId,
      practiceId,
      practitionerProfileId,
      dateOfPlan: "2026-12-29",
      versionNumber: 2,
      status: "draft",
      isActive: false,
    })
    .returning()
  assert.deepEqual(await stays("crisis_plan", newer!.crisisPlanId), {
    stays: { id: plan!.crisisPlanId, versionNumber: 1 },
  })
  const opens = await wentTo(deleteDraft("crisis_plan", newer!.crisisPlanId, practiceId))
  assert.ok(opens.startsWith(`/clients/${clientId}/`) && opens.includes(plan!.crisisPlanId), opens)

  console.log("start-note.db.selftest.ts: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
