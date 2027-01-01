/**
 * A BTP completed on screen (AS-7, AS-10), run on the app's own code with a database in
 * memory: its questions come from the treatment plan, and are stored only when it is saved.
 */

import assert from "node:assert/strict"

import { startTestDb, testContext } from "@/lib/testing/real-db"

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
  const { loadAddAssessment } = await import("@/lib/assessments/load-add-assessment")
  const { loadAssessmentInstanceForForm } = await import("@/lib/assessments/load-instance-for-form")
  const { loadNewForm } = await import("@/lib/assessments/load-new-form")
  const { loadAssessmentResultsForClient } = await import("@/lib/assessments/load-results")
  const { saveEditPractitionerAssessment, saveNewPractitionerAssessment } = await import(
    "@/lib/assessments/save-practitioner-assessment"
  )
  const { loadSessionNoteForPractice } = await import("@/lib/session-notes/load")
  const { loadSessionNoteViewContext } = await import("@/lib/session-notes/load-context")

  const [practice] = await db.insert(s.practices).values({ practiceName: "Example Psychology" }).returning()
  const practiceId = practice!.practiceId
  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practitionerProfileId = profile!.practitionerProfileId
  Object.assign(testContext, { practiceId, userId: user!.userId, practitionerProfileId })
  const person = async (firstName: string) =>
    (await db.insert(s.clients).values({ practiceId, firstName, lastName: "Example" }).returning())[0]!.clientId
  const [clientId, noPlan] = [await person("Alex"), await person("Bo")]
  await db.insert(s.assessmentDefinitions).values({
    assessmentCode: "BTP",
    template: "questionnaire",
    formalName: "Behavioural Targets Progress",
    nickname: "BTP",
    scoringEnabled: false,
    clientCompletable: true,
    practitionerCompletable: true,
  })
  const goals = ["Walk three times a week", "Call a friend"]
  const [plan] = await db
    .insert(s.treatmentPlans)
    .values({
      practiceId,
      clientId,
      practitionerProfileId,
      status: "finalised",
      versionNumber: 1,
      therapeuticTarget: "Feel steadier",
      ongoingAssessmentsJson: { phq9: false, gad7: false, assist: false },
      smartGoalsJson: { items: goals },
    })
    .returning()
  const [note] = await db
    .insert(s.sessionNotes)
    .values({ practiceId, clientId, practitionerProfileId, sessionDate: "2026-12-29" })
    .returning()
  const noteId = note!.sessionNoteId
  const questions = () => db.select().from(s.assessmentElements)

  // --- it can be started, from the goals ---
  const row = async (who: string, forNote: Parameters<typeof loadAddAssessment>[1]) =>
    (await loadAddAssessment(who, forNote))!.groups.flatMap((group) => group.rows).find((item) => item.code === "BTP")!
  assert.ok((await row(clientId, { id: noteId })).start)
  const without = await row(noPlan, null)
  assert.equal(without.start, null)
  assert.match(without.hint ?? "", /Needs a SMART goal/)
  assert.equal((await loadNewForm("BTP", noPlan, practiceId))!.definition.elements.length, 0)

  const form = (await loadNewForm("BTP", clientId, practiceId))!
  assert.deepEqual(form.definition.elements.map((element) => element.questionText), goals)
  assert.equal(form.definition.elements[0]!.options.length, 5)
  assert.equal((await questions()).length, 0, "opening it stores nothing")

  // --- saved with the note ---
  const answers = (given: Record<string, string[]>) => {
    const data = new FormData()
    data.set("session_note_id", noteId)
    data.set("assessment_code", "BTP")
    data.set("assessment_date", "2026-12-29")
    data.set("answers_json", JSON.stringify(given))
    return data
  }
  const save = (given: Record<string, string[]>, asked: string[] | null = form.ownQuestions) =>
    saveNewPractitionerAssessment(clientId, "BTP", null, asked, {}, answers(given))
  assert.ok((await save({ btp_target_0: ["4"] })).fieldErrors?.length, "every goal is rated")
  assert.ok((await save({ btp_target_0: ["9"], btp_target_1: ["2"] })).error, "and only with an answer that is offered")
  assert.equal((await questions()).length, 0, "nothing is left behind by one that isn't saved")
  const both = { btp_target_0: ["4"], btp_target_1: ["2"] }
  assert.match((await save(both, ["Something else", goals[1]!])).error ?? "", /treatment plan has changed/)
  assert.match((await save(both, null)).error ?? "", /treatment plan has changed/)
  const opened = await wentTo(save(both))
  assert.ok(opened.startsWith(`/clients/${clientId}/results/`))
  assert.equal((await questions()).length, 2)

  const shown = async () =>
    (await loadSessionNoteViewContext((await loadSessionNoteForPractice(noteId, practiceId))!)).btpTargets.map((item) => [
      item.target,
      item.score,
    ])
  assert.deepEqual(await shown(), [[goals[0], 4], [goals[1], 2]], "on the note, each goal with its own rating")
  const { preSession } = await loadSessionNoteViewContext((await loadSessionNoteForPractice(noteId, practiceId))!)
  assert.deepEqual(
    preSession?.questionnaires.filter((item) => item.name === "BTP").map((item) => item.received),
    [true],
    "the note's top line counts it"
  )
  const [listed] = await loadAssessmentResultsForClient(clientId, practiceId)
  assert.equal(listed!.scoreLabel, "2 targets: 4, 2")

  // --- corrected later, with the questions it was given ---
  await db
    .update(s.treatmentPlans)
    .set({ smartGoalsJson: { items: ["A new goal"] } })
    .where(eq(s.treatmentPlans.treatmentPlanId, plan!.treatmentPlanId))
  const [instance] = await db.select().from(s.assessmentInstances)
  const instanceId = instance!.assessmentInstanceId
  const before = (await loadAssessmentInstanceForForm({ instanceId, clientId, practiceId }))!.answers
  assert.deepEqual(Object.values(before), [["4"], ["2"]])
  const changed = Object.fromEntries(Object.keys(before).map((key) => [key, ["5"]]))
  await wentTo(saveEditPractitionerAssessment(clientId, instanceId, {}, answers(changed)))
  assert.deepEqual(await shown(), [[goals[0], 5], [goals[1], 5]])
  assert.equal((await questions()).length, 2)

  console.log("btp-on-screen.db.selftest.ts: ok")
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
