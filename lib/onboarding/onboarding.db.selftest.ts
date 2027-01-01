/**
 * The Onboarding card, the agreement step and Notifications (CP-13, CP-14, PG-11), run on
 * the app's own code with a database in memory.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import Module from "node:module"

import { startTestDb, testContext } from "@/lib/testing/real-db"

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
const later: Promise<unknown>[] = []
let signedOut = 0
let signOutFails = false
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request === "next/server") {
    const real = load.call(this, request, ...rest) as Record<string, unknown>
    return new Proxy(real, { get: (all, key) => (key === "after" ? (run: () => Promise<unknown>) => void later.push(run()) : all[key as string]) })
  }
  if (request === "@/lib/supabase/server") {
    return {
      createClient: async () => ({
        auth: {
          signOut: async () => {
            signedOut += 1
            return { error: signOutFails ? new Error("no network") : null }
          },
        },
      }),
    }
  }
  return load.call(this, request, ...rest)
}

async function main() {
  await startTestDb()
  process.env.NEXT_PUBLIC_APP_URL = "https://app.example"
  const { and, eq } = await import("drizzle-orm")
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { loadOnboarding } = await import("@/lib/onboarding/load")
  const { loadNotices, noticeSeen } = await import("@/lib/onboarding/notices")
  const { noteWaitsForAgreement } = await import("@/lib/onboarding/note-gate")
  const { loadAgreementNeeded, startWithoutAgreement } = await import("@/lib/onboarding/agreement-needed")
  const { POST } = await import("@/app/api/assessments/open-here/route")

  const practiceOf = async (name: string) =>
    (await db.insert(s.practices).values({ practiceName: name }).returning())[0]!.practiceId
  const practiceId = await practiceOf("Example Psychology")
  const elsewhere = await practiceOf("Somewhere Else")
  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  await db
    .insert(s.practitionerPracticeMemberships)
    .values({ practitionerProfileId: profile!.practitionerProfileId, practiceId, practiceName: "Example Psychology" } as never)
  const context = { practiceId, userId: user!.userId, practitionerProfileId: profile!.practitionerProfileId }
  Object.assign(testContext, context)
  const person = async (firstName: string, at = practiceId) =>
    (await db.insert(s.clients).values({ practiceId: at, firstName, lastName: "Example" }).returning())[0]!.clientId
  const [alex, stranger] = [await person("Alex"), await person("Bo", elsewhere)]
  const definition = new Map<string, string>()
  for (const assessmentCode of ["INTAKE", "AGREEMENT", "BACKGROUND_SR", "PHQ9"]) {
    const [row] = await db
      .insert(s.assessmentDefinitions)
      .values({ assessmentCode, template: "client_form", formalName: assessmentCode, nickname: assessmentCode, scoringEnabled: false, clientCompletable: true, practitionerCompletable: false })
      .returning()
    definition.set(assessmentCode, row!.assessmentDefinitionId)
    await db.insert(s.assessmentElements).values({ assessmentDefinitionId: row!.assessmentDefinitionId, elementKey: assessmentCode, elementType: "tick", questionText: "One", displayOrder: 1 } as never)
  }
  const [version] = await db
    .insert(s.agreementVersions)
    .values({ practiceId, versionNumber: 1, title: "Client agreement", bodyJson: [], bodySha256: "x", isCurrent: true, isDraft: true } as never)
    .returning()
  const submit = async (code: string, clientId: string, at = practiceId) => {
    const [instance] = await db
      .insert(s.assessmentInstances)
      .values({ assessmentDefinitionId: definition.get(code)!, clientId, practiceId: at, practitionerProfileId: context.practitionerProfileId, status: "submitted", submittedAt: new Date("2027-01-05T04:20:00Z") })
      .returning()
    await db.insert(s.assessmentAccessLinks).values({
      assessmentInstanceId: instance!.assessmentInstanceId, clientId, practiceId: at, tokenHash: randomUUID(), expiresAt: new Date("2027-02-05T00:00:00Z"), submittedAt: new Date("2027-01-05T04:20:00Z"),
    })
    const [result] = await db
      .insert(s.assessmentResults)
      .values({ assessmentInstanceId: instance!.assessmentInstanceId, clientId, practiceId: at })
      .returning()
    return result!.assessmentResultId
  }
  const events = async (eventType: string) =>
    (await db.select().from(s.auditEvents).where(eq(s.auditEvents.eventType, eventType))).length

  // A new client: both steps are left, and a note waits.
  assert.deepEqual((await loadOnboarding(alex, practiceId))?.codes, ["INTAKE", "AGREEMENT"])
  const needed = await loadAgreementNeeded(alex)
  assert.equal(needed?.accepted, false)
  assert.equal(needed?.firstName, "Alex")
  assert.deepEqual(needed?.outstanding.codes, ["INTAKE", "AGREEMENT"])
  assert.equal(await loadAgreementNeeded(stranger), null, "another practice's client")
  assert.equal(await noteWaitsForAgreement(alex, randomUUID(), practiceId), true)

  // Without the agreement: this note only, and recorded.
  const started = await startWithoutAgreement(alex, null)
  assert.ok("href" in started)
  const noteId = new URL(started.href, "https://app.example").searchParams.get("note_id")!
  assert.equal(await noteWaitsForAgreement(alex, noteId, practiceId), false)
  assert.equal(await noteWaitsForAgreement(alex, randomUUID(), practiceId), true, "the next note asks again")
  assert.equal(await events("session_note.started_without_agreement"), 1)
  assert.ok("error" in (await startWithoutAgreement(stranger, null)))
  assert.ok("error" in (await startWithoutAgreement(alex, randomUUID())), "an appointment that isn't theirs")

  // Open here: signed out first, then the client's own session on this device.
  const ask = (body: unknown, origin = "https://app.example") =>
    POST(new Request("https://app.example/api/assessments/open-here", { method: "POST", headers: { origin }, body: JSON.stringify(body) }))
  assert.equal((await ask({ clientId: alex }, "https://evil.example")).status, 403)
  assert.notEqual((await ask({ clientId: stranger })).status, 200)
  assert.equal(signedOut, 0)
  signOutFails = true
  const failed = await ask({ clientId: alex })
  assert.equal(failed.status, 500, JSON.stringify(await failed.clone().json()))
  assert.equal(failed.headers.getSetCookie().length, 0, "the device isn't handed over while signed in")
  signOutFails = false
  const opened = await ask({ clientId: alex })
  assert.equal(opened.status, 200)
  assert.equal(signedOut, 2)
  const cookies = opened.headers.getSetCookie().join("\n")
  assert.match(cookies, /__Host-cl_session=[0-9a-f]{64}/)
  assert.match(cookies, new RegExp(`__Host-hand_back=${encodeURIComponent(`/clients/${alex}`)}`))
  assert.ok(!JSON.stringify(await opened.json()).includes("/q/"), "the link itself isn't given out")
  assert.equal(await events("assessment_link.opened_here"), 2)
  const links = await db.select().from(s.assessmentAccessLinks).where(eq(s.assessmentAccessLinks.clientId, alex))
  assert.equal(links.length, 4, "the intake, then the agreement, each time")

  // Notifications: what is sent in once, this practice's only, until it is opened.
  const intakeResult = await submit("INTAKE", alex)
  await submit("AGREEMENT", alex)
  await submit("PHQ9", alex)
  await submit("INTAKE", stranger, elsewhere)
  const said = async () => (await loadNotices(practiceId)).map((notice) => `${notice.clientName}: ${notice.words}`).sort()
  assert.deepEqual(await said(), ["Alex Example: Accepted the agreement", "Alex Example: Completed the intake"])
  noticeSeen({ ...context, practiceId: elsewhere }, { clientId: alex, resultId: intakeResult })
  await Promise.all(later)
  assert.equal((await said()).length, 2, "another practice can't clear it")
  noticeSeen(context, { clientId: alex, resultId: intakeResult })
  await Promise.all(later)
  assert.deepEqual(await said(), ["Alex Example: Accepted the agreement"])
  const [line] = await loadNotices(practiceId)
  assert.equal(line!.href, `/clients/${alex}?notice=${line!.id}`, "the line says which it was")
  noticeSeen(context, { clientId: stranger, noticeId: line!.id })
  await Promise.all(later)
  assert.equal((await said()).length, 1, "only with its own client")
  noticeSeen(context, { clientId: alex, noticeId: line!.id })
  await Promise.all(later)
  assert.deepEqual(await said(), [])

  // Accepted: nothing waits, and the card goes.
  await db.insert(s.agreementAcceptances).values({
    practiceId, clientId: alex, agreementVersionId: version!.agreementVersionId, acceptedName: "Alex Example", bodySha256: "x", acceptedAt: new Date(),
    assessmentInstanceId: (await db.select().from(s.assessmentInstances).where(and(eq(s.assessmentInstances.clientId, alex), eq(s.assessmentInstances.assessmentDefinitionId, definition.get("AGREEMENT")!))))[0]!.assessmentInstanceId,
  } as never)
  assert.equal(await noteWaitsForAgreement(alex, randomUUID(), practiceId), false)
  assert.equal((await loadAgreementNeeded(alex))?.accepted, true)
  assert.equal(await loadOnboarding(alex, practiceId), null)
  const nothing = await ask({ clientId: alex })
  assert.equal(nothing.status, 409)
  assert.equal(signedOut, 2, "nobody is signed out for nothing")
  console.log("onboarding.db.selftest.ts: ok")
}

void main().then(() => process.exit(0), (error) => {
  console.error(error)
  process.exit(1)
})
