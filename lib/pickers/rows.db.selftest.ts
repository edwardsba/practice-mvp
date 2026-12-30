/**
 * Who can be chosen (FD-16), run on the app's own code with a database in memory.
 * Only this practice's own, only active ones in a list, and nothing but a name and
 * the line under it.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

import { startTestDb, testContext } from "@/lib/testing/real-db"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { findPickerRow, listPickerRows } = await import("@/lib/pickers/actions")

  const practice = async (name: string) =>
    (await db.insert(s.practices).values({ practiceName: name }).returning())[0]!.practiceId
  const mine = await practice("Example Psychology")
  const other = await practice("Another Practice")
  Object.assign(testContext, { practiceId: mine })

  const client = async (practiceId: string, firstName: string, more = {}) =>
    (await db.insert(s.clients).values({ practiceId, firstName, lastName: "Example", ...more }).returning())[0]!.clientId
  const organisation = async (practiceId: string, organisationName: string, more = {}) =>
    (
      await db.insert(s.professionalOrganisations).values({ practiceId, organisationName, ...more }).returning()
    )[0]!.organisationId
  const professional = async (practiceId: string, lastName: string, more = {}) =>
    (
      await db.insert(s.professionals).values({ practiceId, title: "Dr", firstName: "Sam", lastName, ...more }).returning()
    )[0]!.professionalId

  const [role] = await db
    .insert(s.professions)
    .values({ practiceId: mine, professionName: "General practitioner" })
    .returning()

  // --- clients ---
  const zed = await client(mine, "Zed", { email: "zed@example.com", phone: "0400 000 000" })
  const alex = await client(mine, "Alex", { dateOfBirth: "1990-03-02" })
  const hidden = await client(mine, "Gone", { isActive: false })
  const theirs = await client(other, "Theirs")

  const clients = await listPickerRows("client")
  assert.equal(clients.practiceId, mine)
  assert.deepEqual(clients.rows, [
    { id: alex, label: "Alex Example", detail: "Born 2 Mar 1990" },
    { id: zed, label: "Zed Example", detail: null },
  ])
  assert.equal((await findPickerRow("client", hidden))?.label, "Gone Example", "a client already chosen keeps their name")
  assert.equal(await findPickerRow("client", theirs), null, "another practice's client is never named")

  // --- organisations ---
  const harbour = await organisation(mine, "Harbour Clinic", { organisationType: "Clinic", streetAddress: "1 Bay St" })
  const closed = await organisation(mine, "Closed Clinic", { isActive: false })
  const theirClinic = await organisation(other, "Their Clinic")
  const organisations = await listPickerRows("organisation")
  assert.deepEqual(organisations.rows.map((row) => row.id), [harbour])
  assert.match(organisations.rows[0]!.detail ?? "", /^Clinic, 1 Bay St/)
  assert.equal(await findPickerRow("organisation", theirClinic), null)

  // --- professionals: one row each, however many clinics ---
  const bay = await organisation(mine, "Bay Rooms")
  const lee = await professional(mine, "Lee", { professionId: role!.professionId })
  const ash = await professional(mine, "Ash")
  await professional(mine, "Retired", { isActive: false })
  const theirDoctor = await professional(other, "Theirs")
  for (const organisationId of [harbour, bay, closed]) {
    await db.insert(s.professionalOrganisationLinks).values({ professionalId: lee, organisationId })
  }
  assert.deepEqual((await listPickerRows("professional")).rows, [
    { id: ash, label: "Dr Sam Ash", detail: null },
    { id: lee, label: "Dr Sam Lee", detail: "General practitioner, Bay Rooms, Harbour Clinic" },
  ])
  assert.equal(await findPickerRow("professional", theirDoctor), null)

  // --- anything else asked for ---
  assert.equal(await findPickerRow("client", randomUUID()), null)
  assert.equal(await findPickerRow("client", "not-an-id"), null)
  assert.deepEqual((await listPickerRows("users" as never)).rows, [])
  assert.equal(await findPickerRow("users" as never, alex), null)

  console.log("rows.db.selftest.ts: ok")
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})
