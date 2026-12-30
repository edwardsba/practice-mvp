/**
 * The practice lists (LS-7), run on the app's own code with a database in memory: this
 * practice's own only, the first rows and how many there are, every filter, and a search
 * that forgives accents, capitals and word order.
 */

import assert from "node:assert/strict"

import { startTestDb, testContext } from "@/lib/testing/real-db"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { searchFindList } = await import("@/lib/lists/actions")
  const { missingFromPractice, clientInPractice } = await import("@/lib/practice/in-practice")

  const practice = async (practiceName: string) =>
    (await db.insert(s.practices).values({ practiceName }).returning())[0]!.practiceId
  const mine = await practice("Example Psychology")
  const other = await practice("Another Practice")
  const [user] = await db.insert(s.users).values({ email: "sam@example.com", fullName: "Sam Example" } as never).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Sam", lastName: "Example" } as never)
    .returning()
  Object.assign(testContext, {
    practiceId: mine,
    userId: user!.userId,
    practitionerProfileId: profile!.practitionerProfileId,
  })

  const client = async (practiceId: string, firstName: string, lastName: string, more = {}) =>
    (await db.insert(s.clients).values({ practiceId, firstName, lastName, ...more }).returning())[0]!.clientId
  const renee = await client(mine, "Renée", "O’Sample")
  const ola = await client(mine, "Ola", "Example", { preferredName: "Lee" })
  await client(mine, "Gone", "Sample", { isActive: false })
  const theirs = await client(other, "Renee", "Theirs")

  const find = async (...ask: Parameters<typeof searchFindList>) => {
    const list = await searchFindList(...ask)
    assert.ok(list)
    return { keys: list.items.map((item) => item.key), total: list.total, list }
  }

  // --- clients: search ---
  assert.deepEqual((await find("clients", { count: 50 })).keys.length, 2)
  for (const search of ["renee", "RENÉE", "o'sample", "sample ren", "  renee   o’sample "]) {
    assert.deepEqual((await find("clients", { search, count: 50 })).keys, [renee], search)
  }
  assert.deepEqual((await find("clients", { search: "lee", count: 50 })).keys, [ola], "the name they go by")
  assert.deepEqual((await find("clients", { search: "%", count: 50 })).keys, [], "a % is only a %")
  assert.deepEqual((await find("clients", { search: "theirs", count: 50 })).keys, [])

  // --- the first rows, and how many there are ---
  const first = await find("clients", { count: 1 })
  assert.equal(first.keys.length, 1)
  assert.equal(first.total, 2)

  // --- appointments: filters and search ---
  const appointment = async (practiceId: string, clientId: string, appointmentDate: string) =>
    (
      await db
        .insert(s.appointments)
        .values({
          practiceId,
          clientId,
          practitionerProfileId: profile!.practitionerProfileId,
          appointmentDate,
          appointmentTime: "09:00:00",
          durationMinutes: 50,
          mode: "online",
          status: "scheduled",
        } as never)
        .returning()
    )[0]!.appointmentId
  const past = await appointment(mine, renee, "2020-01-06")
  const next = await appointment(mine, ola, "2999-01-06")
  await appointment(other, theirs, "2999-01-07")
  assert.deepEqual((await find("appointments", { filter: "past", count: 50 })).keys, [past])
  assert.deepEqual((await find("appointments", { filter: "upcoming", count: 50 })).keys, [next])
  assert.equal((await find("appointments", { filter: "made-up", count: 50 })).total, 2, "an unknown filter is All")
  assert.deepEqual((await find("appointments", { search: "sample", count: 50 })).keys, [past])

  // --- professionals: surname order, "Dr Robin Sample", one row however many clinics ---
  const professional = async (practiceId: string, firstName: string, lastName: string) =>
    (await db.insert(s.professionals).values({ practiceId, title: "Dr", firstName, lastName }).returning())[0]!
      .professionalId
  const robin = await professional(mine, "Robin", "Sample")
  const zoe = await professional(mine, "Zoe", "Ash")
  const theirDoctor = await professional(other, "Robin", "Sample")
  const organisation = async (practiceId: string, organisationName: string) =>
    (await db.insert(s.professionalOrganisations).values({ practiceId, organisationName }).returning())[0]!
      .organisationId
  const bay = await organisation(mine, "Bay Rooms")
  const harbour = await organisation(mine, "Harbour Clinic")
  for (const organisationId of [bay, harbour, bay]) {
    await db.insert(s.professionalOrganisationLinks).values({ professionalId: robin, organisationId })
  }
  const people = await find("professionals", { count: 50 })
  assert.deepEqual(people.keys, [zoe, robin])
  assert.equal(people.total, 2)
  assert.ok(JSON.stringify(people.list.items[1]).includes("Dr Robin Sample"))
  assert.ok(JSON.stringify(people.list.items[1]).includes('"Bay Rooms, Harbour Clinic"'), "a clinic linked twice is named once")
  assert.deepEqual((await find("professionals", { search: "harbour", count: 50 })).keys, [robin])
  assert.deepEqual((await find("organisations", { search: "bay", count: 50 })).keys, [bay])

  // --- the others load, with nothing in them ---
  for (const name of ["sessionNotes", "reports", "claims", "fundingApprovals"] as const) {
    assert.equal((await find(name, { search: "x", count: 50 })).total, 0)
  }
  assert.equal(await searchFindList("users" as never, { count: 1 }), null)
  assert.equal(await searchFindList("toString" as never, { count: 1 }), null)

  // --- PV-13: ids that come from a form ---
  assert.equal(await missingFromPractice(mine, { client: renee, professional: robin, appointment: null }), null)
  assert.equal(await missingFromPractice(mine, { client: theirs }), "Client not found.")
  assert.equal(await missingFromPractice(mine, { professional: theirDoctor }), "Professional not found.")
  assert.equal(await missingFromPractice(mine, { client: ola, appointment: past }), "Appointment not found.", "another client's")
  assert.equal(await missingFromPractice(mine, { organisation: [bay, "not-an-id"] }), "Organisation not found.")
  assert.equal(await clientInPractice("", mine), false)
  const requirement = async (practiceId: string) => {
    const [approvalType] = await db.insert(s.fundingApprovalTypes).values({ practiceId, name: "Plan" }).returning()
    const [line] = await db
      .insert(s.fundingApprovalTypeReports)
      .values({ fundingApprovalTypeId: approvalType!.fundingApprovalTypeId, appointmentNumber: 6, reportType: "Progress" } as never)
      .returning()
    return line!.reportRequirementId
  }
  assert.equal(await missingFromPractice(mine, { reportRequirement: await requirement(mine) }), null)
  assert.equal(
    await missingFromPractice(mine, { reportRequirement: await requirement(other) }),
    "Reporting requirement not found."
  )

  // --- and the saves themselves ---
  const { upsertClaim, upsertFundingApproval } = await import("@/lib/actions/funding")
  const { createAppointment } = await import("@/app/appointments/actions")
  const { upsertProfessional } = await import("@/lib/actions/contacts")
  const [type] = await db.insert(s.claimTypes).values({ practiceId: mine, claimTypeName: "Private", code: "private" } as never).returning()
  const [theirType] = await db.insert(s.claimTypes).values({ practiceId: other, claimTypeName: "Private", code: "private" } as never).returning()
  const form = (values: Record<string, string>) => {
    const data = new FormData()
    for (const [key, value] of Object.entries(values)) data.set(key, value)
    return data
  }
  const claim = (client_id: string) =>
    upsertClaim(undefined, null, form({ client_id, claim_type_id: type!.claimTypeId }))
  assert.deepEqual(await claim(theirs), { error: "Client not found." })
  const saved = await claim(renee)
  assert.ok("claimId" in saved && saved.claimId)
  assert.deepEqual(
    await upsertFundingApproval(undefined, null, form({ client_id: ola, claim_id: saved.claimId! })),
    { error: "Claim not found." },
    "another client's claim"
  )
  assert.deepEqual(await upsertFundingApproval(undefined, null, form({ client_id: renee, referrer_id: theirDoctor })), {
    error: "Professional not found.",
  })
  const approval = await upsertFundingApproval(undefined, null, form({ client_id: renee, claim_id: saved.claimId! }))
  assert.ok("fundingApprovalId" in approval && approval.fundingApprovalId)
  const booking = (client_id: string) =>
    createAppointment({}, form({
      client_id,
      appointment_date: "2999-02-01",
      appointment_time: "10:00",
      duration_minutes: "50",
      mode: "online",
      funding_approval_id: approval.fundingApprovalId!,
    }))
  assert.deepEqual(await booking(ola), { error: "Funding approval not found." })
  assert.equal((await booking(renee)).success, true)
  assert.deepEqual(
    await upsertProfessional(mine, {
      firstName: "Kim",
      lastName: "Oak",
      organisationLinks: [{ organisationId: await organisation(other, "Their Clinic") }] as never,
    }),
    { error: "Organisation not found." }
  )
  const { upsertAppointmentType } = await import("@/lib/actions/appointment-types")
  const typed = await upsertAppointmentType(mine, undefined, {}, form({ nickname: "A", name: "A", claim_type_id: theirType!.claimTypeId }))
  assert.equal(typed.error, "Claim type not found.")

  console.log("find-lists.db.selftest.ts: ok")
}

void main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
