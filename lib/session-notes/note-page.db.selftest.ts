/**
 * What the session note's page reads, on the app's own code with a database in memory:
 * last session's note, a questionnaire started from the note, and the Add assessment
 * panel opened for a note.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import Module from "node:module"

import { startTestDb, testContext } from "@/lib/testing/real-db"

const viewed: string[] = []
const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  // It runs after a page is sent, and there is no page here.
  if (request.includes("audit/record-opened")) {
    return { recordView: (_: unknown, view: { entityId: string }) => void viewed.push(view.entityId) }
  }
  return load.call(this, request, ...rest)
}

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { readSessionNote } = await import("@/app/session-notes/actions")
  const { loadAddAssessment } = await import("@/lib/assessments/load-add-assessment")
  const { loadNoteBefore, loadSessionNoteForPractice } = await import("@/lib/session-notes/load")
  const { loadSessionNoteViewContext } = await import("@/lib/session-notes/load-context")

  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practitionerProfileId = profile!.practitionerProfileId
  const practice = async (practiceName: string) =>
    (await db.insert(s.practices).values({ practiceName }).returning())[0]!.practiceId
  const practiceId = await practice("Example")
  const otherPractice = await practice("Other")
  Object.assign(testContext, { practiceId, userId: user!.userId, practitionerProfileId })
  const person = async (firstName: string, where = practiceId) =>
    (await db.insert(s.clients).values({ practiceId: where, firstName, lastName: "Example" }).returning())[0]!.clientId
  const clientId = await person("Alex")
  const someoneElse = await person("Bo")

  type NoteValues = Partial<typeof s.sessionNotes.$inferInsert>
  const add = async (sessionDate: string, practitionerNotes: string | null, more: NoteValues = {}) =>
    (
      await db
        .insert(s.sessionNotes)
        .values({ practiceId, clientId, practitionerProfileId, sessionDate, practitionerNotes, ...more })
        .returning()
    )[0]!.sessionNoteId
  const before = async (id: string) =>
    (await loadNoteBefore((await loadSessionNoteForPractice(id, practiceId))!))?.sessionNoteId ?? null

  // --- last session's note ---
  const first = await add("2026-12-01", "First")
  const second = await add("2026-12-08", "Second")
  await add("2026-12-10", "   ")
  await add("2026-12-11", "Hidden", { isActive: false })
  await add("2026-12-11", "Replaced", { isCurrentVersion: false })
  await add("2026-12-12", "Someone else", { clientId: someoneElse })
  const now = await add("2026-12-15", null)
  await add("2026-12-20", "Later")
  assert.equal(await before(now), second, "the last one with words, for this client, in use, before this session")
  assert.equal(await before(second), first)
  assert.equal(await before(first), null)
  const morning = await add("2026-12-15", "Morning", { sessionTime: "09:00" })
  const afternoon = await add("2026-12-15", null, { sessionTime: "14:00" })
  assert.equal(await before(afternoon), morning, "two on one day go by their times")
  const correction = await add("2026-12-08", "Second again", { previousVersionId: second, isCurrentVersion: false })
  assert.equal(await before(correction), first, "never the note it corrects")

  assert.deepEqual(await readSessionNote(second), { words: "Second" })
  const theirs = await add("2026-12-01", "Private", {
    practiceId: otherPractice,
    clientId: await person("Cy", otherPractice),
  })
  assert.equal(await readSessionNote(theirs), null, "never another practice's")
  assert.equal(await readSessionNote("not-an-id"), null)
  assert.deepEqual(viewed, [second], "reading it is recorded, and only when it was read")

  // --- a questionnaire started from the note shows on it ---
  const [definition] = await db
    .insert(s.assessmentDefinitions)
    .values({ assessmentCode: "PHQ9", template: "questionnaire", formalName: "PHQ-9", nickname: "PHQ-9" })
    .returning()
  const [instance] = await db
    .insert(s.assessmentInstances)
    .values({
      practiceId,
      clientId,
      practitionerProfileId,
      assessmentDefinitionId: definition!.assessmentDefinitionId,
      sessionNoteId: now,
      status: "submitted",
    })
    .returning()
  await db.insert(s.assessmentResults).values({
    practiceId,
    clientId,
    assessmentInstanceId: instance!.assessmentInstanceId,
    assessmentDate: new Date("2026-12-15T02:00:00Z"),
    score: 9,
  })
  const phq = async (id: string) =>
    (await loadSessionNoteViewContext((await loadSessionNoteForPractice(id, practiceId))!)).assessments[0]!.score
  assert.equal(await phq(now), 9)
  assert.equal(await phq(afternoon), null, "and on no other note")

  // --- Add assessment, opened for a note ---
  await db.insert(s.assessmentElements).values({
    assessmentDefinitionId: definition!.assessmentDefinitionId,
    elementKey: "phq9_q1",
    questionText: "How often?",
    elementType: "radio",
    displayOrder: 1,
  })
  const start = async (note: Parameters<typeof loadAddAssessment>[1]) => {
    const loaded = await loadAddAssessment(clientId, note)
    const row = loaded?.groups.flatMap((group) => group.rows).find((item) => item.code === "PHQ9")
    return loaded && { href: row?.start && "href" in row.start ? row.start.href : null, says: loaded.attachment }
  }
  const opened = await start({ id: now })
  assert.ok(opened?.href?.includes(`session_note_id=${now}`))
  assert.match(opened!.says, /this session note/)
  assert.equal(await start({ id: theirs }), null)
  assert.equal(await start({ id: await add("2026-12-12", "x", { clientId: someoneElse }) }), null, "another client's note")
  const fresh = randomUUID()
  assert.ok((await start({ id: fresh, newNote: { appointmentId: null } }))?.href?.includes("new_note=1"))
  assert.equal(await start({ id: fresh }), null, "a note that doesn't exist")
  console.log("note-page.db.selftest.ts: ok")
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
