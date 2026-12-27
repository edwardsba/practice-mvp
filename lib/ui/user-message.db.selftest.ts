/**
 * One action and one route, run for real: a database failure shows the fallback
 * and no database text (DT-4, PV-2, GU-10).
 */

import assert from "node:assert/strict"

import { sql } from "drizzle-orm"

import { startTestDb, testContext } from "@/lib/testing/real-db"
import { couldNot, enter, fallbackMessage } from "@/lib/ui/message-words"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { createEmergencyContact } = await import(
    "@/app/clients/[client_id]/emergency-contacts/actions"
  )

  const [practice] = await db.insert(s.practices).values({ practiceName: "Test" }).returning()
  const [user] = await db
    .insert(s.users)
    .values({ email: "test@example.com", fullName: "Test" })
    .returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Test", lastName: "Test" })
    .returning()
  const [client] = await db
    .insert(s.clients)
    .values({ practiceId: practice!.practiceId, firstName: "Test", lastName: "Test" })
    .returning()

  testContext.userId = user!.userId
  testContext.practiceId = practice!.practiceId
  testContext.practitionerProfileId = profile!.practitionerProfileId
  testContext.email = "test@example.com"

  const named = new FormData()
  named.set("name", "")
  const validation = await createEmergencyContact(client!.clientId, {}, named)
  assert.equal(validation.error, enter("a name"))

  await db.execute(sql`drop table client_emergency_contacts`)
  const form = new FormData()
  form.set("name", "Test")
  const failed = await createEmergencyContact(client!.clientId, {}, form)
  assert.equal(failed.error, couldNot("save", "the emergency contact"))
  assert.doesNotMatch(failed.error ?? "", /relation|select|insert|drop|client_emergency/i)
  console.log("ok — action shows the fallback and no database text")

  const { throwDeleteFailure } = await import("@/lib/delete/throw-delete-failure")
  const { messageForUser } = await import("@/lib/ui/user-message")
  const { deleteClaim } = await import("@/lib/actions/funding")
  const { deleteOrganisation } = await import("@/lib/actions/contacts")

  const [claimType] = await db
    .insert(s.claimTypes)
    .values({ practiceId: practice!.practiceId, claimTypeName: "Test" })
    .returning()
  const [organisation] = await db
    .insert(s.professionalOrganisations)
    .values({ practiceId: practice!.practiceId, organisationName: "Test" })
    .returning()
  const [claim] = await db
    .insert(s.claims)
    .values({
      practiceId: practice!.practiceId,
      clientId: client!.clientId,
      claimTypeId: claimType!.claimTypeId,
      insuranceOrganisationId: organisation!.organisationId,
    })
    .returning()
  await db.insert(s.fundingApprovals).values({
    practiceId: practice!.practiceId,
    clientId: client!.clientId,
    claimId: claim!.claimId,
  })

  const shown = async (run: () => Promise<unknown>) => {
    try {
      throwDeleteFailure((await run()) as { error?: string; blockedReason?: string } | void)
      return ""
    } catch (error) {
      return messageForUser(error, fallbackMessage())
    }
  }

  const claimShown = await shown(() => deleteClaim(claim!.claimId, practice!.practiceId))
  assert.match(claimShown, /^Cannot delete:/)
  assert.equal(claimShown, "Cannot delete: 1 active funding approval uses this claim.")

  const organisationShown = await shown(() =>
    deleteOrganisation(organisation!.organisationId, practice!.practiceId)
  )
  assert.match(organisationShown, /^Cannot delete:/)
  assert.equal(
    organisationShown,
    "Cannot delete: 1 claim requires this organisation. All claims must have an organisation."
  )
  console.log("ok — an in-use claim and organisation keep the Cannot delete wording")

  const { GET } = await import("@/app/api/cron/appointment-automations/route")
  const previous = process.env.CRON_SECRET
  process.env.CRON_SECRET = "test-secret"
  await db.execute(sql`drop table appointments cascade`)
  const response = await GET(
    new Request("http://localhost/api/cron/appointment-automations", {
      headers: { authorization: "Bearer test-secret" },
    })
  )
  const body = (await response.json()) as { error?: string }
  assert.equal(body.error, "Automation run failed.")
  assert.doesNotMatch(body.error ?? "", /relation|select|appointments|drop/i)
  if (previous === undefined) delete process.env.CRON_SECRET
  else process.env.CRON_SECRET = previous
  console.log("ok — route shows the fallback and no database text")
  console.log("user-message.db.selftest.ts: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
