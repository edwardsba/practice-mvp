/**
 * What the Add assessment panel is given (AS-7), run on the app's own code with a database in
 * memory: only this practice's client, this client's own history, and today's session note.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

import { partsInCard, resultParts, severalScores, severalTargets, targetParts } from "@/lib/assessments/several-scores"
import { calculateDass21SubscaleScores } from "@/lib/assessments/dass21"
import { startTestDb, testContext } from "@/lib/testing/real-db"

assert.equal(severalScores(resultParts("DASS21", null)), null)
const dass = calculateDass21SubscaleScores(
  Array.from({ length: 21 }, (_, index) => ({ elementKey: `dass21_q${index + 1}`, scoreValue: 1 }))
)
assert.equal(severalScores(resultParts("DASS21", dass)), "Depression 14 · Anxiety 14 · Stress 14")
assert.equal(severalScores(resultParts("PHQ9", { anything: 3 })), null, "no scores of its own, nothing to say")
// The same scores in full, for a card (LS-11).
assert.deepEqual(resultParts("DASS21", dass).map((part) => [part.label, part.value.slice(0, 7)]), [
  ["Depression", "14 / 42"],
  ["Anxiety", "14 / 42"],
  ["Stress", "14 / 42"],
])
const targets = targetParts([
  { target: "Walk three times a week", score: 4, ratingLabel: "Effective most of the time" },
  { target: "Call a friend", score: 1, ratingLabel: "Not effective at all" },
])
assert.equal(targets[0]!.value, "4 / 5 · Effective most of the time")
assert.equal(severalTargets(targets), "2 targets: 4, 1", "one line, never the targets' own words")
assert.equal(severalTargets(targets.slice(0, 1)), "1 target: 4")
assert.equal(severalTargets([...targets, ...targets]), "4 targets")
assert.equal(severalTargets([]), null)
const many = Array.from({ length: 11 }, () => targets[0]!)
assert.deepEqual([partsInCard(many).length, partsInCard(targets).length], [0, 2])

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { loadAddAssessment } = await import("@/lib/assessments/load-add-assessment")
  const { todayDateString } = await import("@/lib/dates/practice-time")

  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  const practitionerProfileId = profile!.practitionerProfileId

  async function definition(assessmentCode: string, nickname: string, clientCompletable: boolean) {
    const [row] = await db
      .insert(s.assessmentDefinitions)
      .values({ assessmentCode, nickname, formalName: nickname, template: "questionnaire", clientCompletable, practitionerCompletable: true })
      .returning()
    await db.insert(s.assessmentElements).values({
      assessmentDefinitionId: row!.assessmentDefinitionId,
      elementKey: `${assessmentCode}_1`,
      displayOrder: 1,
      elementType: "radio",
      questionText: "How often?",
    })
    return row!.assessmentDefinitionId
  }
  const phq = await definition("PHQ9", "PHQ-9", true)
  const gad = await definition("GAD7", "GAD-7", true)
  await definition("mse", "MSE", false)

  async function practice(name: string) {
    const [row] = await db.insert(s.practices).values({ practiceName: name }).returning()
    const practiceId = row!.practiceId
    const client = async (firstName: string) =>
      (await db.insert(s.clients).values({ practiceId, firstName, lastName: name, email: "alex@example.test" }).returning())[0]!
        .clientId
    return { practiceId, clientId: await client("Alex"), secondId: await client("Bo") }
  }
  const mine = await practice("Example")
  const other = await practice("Another")
  Object.assign(testContext, { practiceId: mine.practiceId, userId: user!.userId, practitionerProfileId })

  async function result(clientId: string, assessmentDefinitionId: string, score: number, day: string) {
    const [instance] = await db
      .insert(s.assessmentInstances)
      .values({ practiceId: mine.practiceId, clientId, practitionerProfileId, assessmentDefinitionId, status: "completed" })
      .returning()
    await db.insert(s.assessmentResults).values({
      practiceId: mine.practiceId,
      clientId,
      assessmentInstanceId: instance!.assessmentInstanceId,
      assessmentDate: new Date(`${day}T02:00:00Z`),
      score,
    })
  }
  await result(mine.clientId, phq, 9, "2026-11-01")
  await result(mine.clientId, phq, 14, "2026-12-13")
  await result(mine.secondId, gad, 11, "2026-12-20")

  assert.equal(await loadAddAssessment(other.clientId), null, "another practice's client isn't found")
  assert.equal(await loadAddAssessment(randomUUID()), null)
  assert.equal(await loadAddAssessment("not-an-id"), null)

  const first = (await loadAddAssessment(mine.clientId))!
  assert.equal(first.clientName, "Alex Example")
  assert.deepEqual(
    first.groups[0]!.rows.map((row) => [row.code, row.hint]),
    [["PHQ9", "Last done 13 Dec 2026 · 14"]],
    "the latest one, and nobody else's"
  )
  const rows = first.groups.flatMap((group) => group.rows)
  assert.equal(rows.find((row) => row.code === "GAD7")!.hint, undefined, "another client's score is never shown")
  assert.equal(rows.find((row) => row.code === "mse")!.canSend, false)
  const start = () => rows.find((row) => row.code === "mse")!.start as { href: string }
  assert.ok(!start().href.includes("session_note"), "no session note today")

  const [note] = await db
    .insert(s.sessionNotes)
    .values({ practiceId: mine.practiceId, clientId: mine.clientId, practitionerProfileId, sessionDate: todayDateString() })
    .returning()
  const second = (await loadAddAssessment(mine.clientId))!
  const mse = second.groups.flatMap((group) => group.rows).find((row) => row.code === "mse")!
  assert.ok((mse.start as { href: string }).href.includes(note!.sessionNoteId), "goes with today's session note")
  console.log("load-add-assessment.db.selftest.ts: ok")
  process.exit(0)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
