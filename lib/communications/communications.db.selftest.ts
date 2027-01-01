/**
 * The communications history (PG-12), run on the app's own code with a database in memory:
 * sent and received together, this practice's only, and Notifications are its new ones.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

import { startTestDb, testContext } from "@/lib/testing/real-db"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { searchFindList } = await import("@/lib/lists/actions")
  const { openEmail } = await import("@/lib/communications/open-email")
  const { loadNotices } = await import("@/lib/onboarding/notices")

  const practice = async (practiceName: string) =>
    (await db.insert(s.practices).values({ practiceName }).returning())[0]!.practiceId
  const [mine, other] = [await practice("Example Psychology"), await practice("Another Practice")]
  const [user] = await db.insert(s.users).values({ email: "sam@example.com", fullName: "Sam Example" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Sam", lastName: "Example" })
    .returning()
  const practitionerProfileId = profile!.practitionerProfileId
  Object.assign(testContext, { practiceId: mine, userId: user!.userId, practitionerProfileId })

  const client = async (practiceId: string, firstName: string, more = {}) =>
    (await db.insert(s.clients).values({ practiceId, firstName, lastName: "Example", ...more }).returning())[0]!.clientId
  const [alex, bo, hidden, theirs] = [
    await client(mine, "Alex"),
    await client(mine, "Bo"),
    await client(mine, "Cy", { isActive: false }),
    await client(other, "Alex"),
  ]
  const email = async (practiceId: string, clientId: string, day: number, more = {}) =>
    (
      await db
        .insert(s.communications)
        .values({
          practiceId, clientId, practitionerProfileId, templateType: "welcome", toEmail: "a@example.com",
          subject: "Hello", messageText: "Words", sentAt: new Date(Date.UTC(2027, 0, day)), ...more,
        })
        .returning()
    )[0]!.communicationId
  const form = async (practiceId: string, clientId: string, code: string, day: number | null, how: { byClient?: boolean; seen?: boolean; result?: boolean } = {}) => {
    const { byClient = true, seen = false, result = true } = how
    const [found] = await db
      .insert(s.assessmentDefinitions)
      .values({ assessmentCode: code, template: "client_form", formalName: code, nickname: `Form ${code}` })
      .onConflictDoUpdate({ target: s.assessmentDefinitions.assessmentCode, set: { formalName: code } })
      .returning()
    const at = day ? new Date(Date.UTC(2027, 0, day)) : null
    const [instance] = await db
      .insert(s.assessmentInstances)
      .values({
        assessmentDefinitionId: found!.assessmentDefinitionId, clientId, practiceId, practitionerProfileId,
        submittedAt: at, noticeSeenAt: seen ? new Date() : null,
      })
      .returning()
    const assessmentInstanceId = instance!.assessmentInstanceId
    // Two links, as when it is sent twice: still one line.
    for (const submittedAt of byClient ? [at, at] : [null]) {
      await db.insert(s.assessmentAccessLinks).values({
        assessmentInstanceId, practiceId, clientId, tokenHash: randomUUID(), expiresAt: new Date("2027-03-01"), submittedAt,
      })
    }
    const made = result && at ? (await db.insert(s.assessmentResults).values({ assessmentInstanceId, clientId, practiceId }).returning())[0]! : null
    return { id: assessmentInstanceId, resultId: made?.assessmentResultId }
  }

  const welcome = await email(mine, alex, 1)
  const intake = await form(mine, alex, "INTAKE", 2)
  const agreement = await form(mine, alex, "AGREEMENT", 3, { result: false })
  const failed = await email(mine, bo, 4, { status: "failed", errorMessage: "No such address" })
  const weekly = await form(mine, bo, "PHQ9", 5)
  const opened = await form(mine, bo, "BACKGROUND_SR", 6, { seen: true })
  await form(mine, bo, "INTAKE", null, {})
  await form(mine, bo, "ASQ", 7, { byClient: false })
  await email(mine, hidden, 8)
  const foreign = await email(other, theirs, 9)
  await form(other, theirs, "INTAKE", 9)

  const find = async (ask: Parameters<typeof searchFindList>[1]) => {
    const list = await searchFindList("communicationHistory", ask)
    assert.ok(list)
    return list
  }
  const keys = async (ask: Parameters<typeof searchFindList>[1]) => (await find(ask)).items.map((item) => item.key)
  const count = 50

  const all = await find({ count })
  assert.deepEqual(
    all.items.map((item) => [item.key, (item.cells.status as { status: string }).status]),
    [
      [opened.id, "received"],
      [weekly.id, "received"],
      [failed, "failed"],
      [agreement.id, "new"],
      [intake.id, "new"],
      [welcome, "sent"],
    ],
    "newest first; not one the practitioner filled in, one not sent in, a hidden client's or another practice's"
  )
  assert.equal(all.items[1]!.cells.type, "Form PHQ9")
  assert.match(String(all.items[1]!.cells.date), /5 Jan 2027/)
  assert.deepEqual(await keys({ count, filter: "sent" }), [failed, welcome])
  assert.deepEqual(await keys({ count, filter: "received" }), [opened.id, weekly.id, agreement.id, intake.id])
  assert.equal((await keys({ count, filter: "new" })).length, 6, "not a filter a person can ask for")
  assert.deepEqual(await keys({ count, search: "alex" }), [agreement.id, intake.id, welcome])
  const first = await find({ count: 2 })
  assert.deepEqual([first.items.length, first.total], [2, 6])

  // Where each line goes. Only ids in an address.
  assert.deepEqual(
    (await find({ count, search: "alex", filter: "all" })).items.map((item) => item.href),
    [`/clients/${alex}?notice=${agreement.id}`, `/clients/${alex}/results/${intake.resultId}`, `/communications?panel=email&id=${welcome}`]
  )

  // A client's own page: the same rows, without a search.
  const own = await find({ count, clientId: alex })
  assert.deepEqual(own.items.map((item) => item.key), [agreement.id, intake.id, welcome])
  assert.equal(own.page, "/clients/[client_id]/communications")
  assert.equal(own.searchWords, null)
  assert.equal(all.searchWords, "Search by client name")
  assert.equal((await find({ count, clientId: alex, filter: "sent" })).items[0]!.href, `/clients/${alex}/communications?filter=sent&panel=email&id=${welcome}`)
  assert.deepEqual(await keys({ count, clientId: theirs }), [], "another practice's client")

  // Notifications are the new ones.
  assert.deepEqual((await loadNotices(mine)).map((notice) => notice.id), [agreement.id, intake.id])

  // One email.
  assert.equal((await openEmail(welcome))?.words, "Words")
  assert.equal((await openEmail(failed))?.errorMessage, "No such address")
  assert.equal(await openEmail(foreign), null, "another practice's email")
  assert.equal(await openEmail("made-up"), null)
  console.log("communications.db.selftest.ts: ok")
}

void main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
