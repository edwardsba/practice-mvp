/**
 * What the side panel's forms and details load (PN-2), run on the app's own code with a
 * database in memory. Only this practice's records, nothing the panel doesn't show, and
 * an address with a wrong id finds nothing rather than failing.
 */

import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

import { startTestDb, testContext } from "@/lib/testing/real-db"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const load = await import("@/lib/record-panels/load")

  async function practice(name: string) {
    const practiceId = (await db.insert(s.practices).values({ practiceName: name }).returning())[0]!.practiceId
    const clientId = (
      await db.insert(s.clients).values({ practiceId, firstName: "Alex", lastName: name }).returning()
    )[0]!.clientId
    const claimTypeId = (
      await db.insert(s.claimTypes).values({ practiceId, claimTypeName: `${name} claim`, code: "MEDICARE" }).returning()
    )[0]!.claimTypeId
    const claimId = (await db.insert(s.claims).values({ practiceId, clientId, claimTypeId }).returning())[0]!.claimId
    const typeId = (
      await db.insert(s.fundingApprovalTypes).values({ practiceId, name: `${name} approval`, claimTypeId }).returning()
    )[0]!.fundingApprovalTypeId
    const organisationId = (
      await db.insert(s.professionalOrganisations).values({ practiceId, organisationName: `${name} rooms` }).returning()
    )[0]!.organisationId
    const professionalId = (
      await db.insert(s.professionals).values({ practiceId, firstName: "Sam", lastName: name }).returning()
    )[0]!.professionalId
    await db.insert(s.professionalOrganisationLinks).values({ professionalId, organisationId })
    const approvalId = (
      await db
        .insert(s.fundingApprovals)
        .values({ practiceId, clientId, claimId, fundingApprovalTypeId: typeId, referrerId: professionalId, approvalStatus: "active" })
        .returning()
    )[0]!.fundingApprovalId
    const reportTypeId = (
      await db.insert(s.reportTypes).values({ practiceId, name: `${name} letter`, templateKey: "progress_report" }).returning()
    )[0]!.reportTypeId
    const appointmentTypeId = (
      await db
        .insert(s.appointmentTypes)
        .values({ practiceId, nickname: name, name: `${name} session`, durationMinutes: 50 })
        .returning()
    )[0]!.appointmentTypeId
    return { practiceId, clientId, claimId, typeId, organisationId, professionalId, approvalId, reportTypeId, appointmentTypeId }
  }
  const mine = await practice("Example")
  const other = await practice("Another")
  const [user] = await db.insert(s.users).values({ email: "pat@example.com", fullName: "Pat Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Pat", lastName: "Test" })
    .returning()
  Object.assign(testContext, {
    practiceId: mine.practiceId,
    userId: user!.userId,
    practitionerProfileId: profile!.practitionerProfileId,
  })

  const loaders: Record<string, [run: (id: string) => Promise<unknown>, id: keyof typeof mine]> = {
    professional: [load.loadProfessional, "professionalId"],
    "professional form": [load.loadProfessionalForm, "professionalId"],
    organisation: [load.loadOrganisation, "organisationId"],
    claim: [load.loadClaim, "claimId"],
    "claim form": [(id) => load.loadClaimForm(id, null), "claimId"],
    approval: [load.loadFundingApproval, "approvalId"],
    "approval form": [(id) => load.loadFundingApprovalForm(id, null), "approvalId"],
    "approval type": [load.loadApprovalType, "typeId"],
    "approval type form": [load.loadApprovalTypeForm, "typeId"],
    "appointment type": [load.loadAppointmentType, "appointmentTypeId"],
    "appointment type form": [load.loadAppointmentTypeForm, "appointmentTypeId"],
    "report type": [load.loadReportType, "reportTypeId"],
  }
  for (const [name, [run, id]] of Object.entries(loaders)) {
    const found = await run(mine[id])
    assert.ok(found, `${name} is found`)
    assert.doesNotMatch(JSON.stringify(found), /Another/, `${name} holds nothing of another practice`)
    assert.equal(await run(other[id]), null, `another practice's ${name} isn't found`)
    assert.equal(await run(randomUUID()), null, `${name}: nobody's id isn't found`)
    assert.equal(await run("not-an-id"), null, `${name}: a wrong id isn't found`)
  }
  assert.equal(await load.loadMembership("not-an-id"), null)
  assert.equal(await load.loadMembershipForm(randomUUID()), null)
  assert.equal(await load.panelPracticeId(), mine.practiceId)

  // --- another practice's client or claim in an address starts nothing ---
  const theirs = await load.loadFundingApprovalForm(null, { client_id: other.clientId })
  assert.deepEqual([theirs?.claims, theirs?.relationships], [[], []])
  assert.equal(theirs?.clientId, null, "a client of another practice is not started with")
  assert.equal((await load.loadClaimForm(null, { client_id: other.clientId }))?.clientId, null)
  assert.equal((await load.loadClaimForm(null, { client_id: mine.clientId }))?.clientId, mine.clientId)
  const theirClaim = await load.loadFundingApprovalForm(null, { claim_id: other.claimId })
  assert.deepEqual([theirClaim?.clientId, theirClaim?.claimId], [null, null])
  const fromClaim = await load.loadFundingApprovalForm(null, { claim_id: mine.claimId })
  assert.deepEqual([fromClaim?.clientId, fromClaim?.claimId], [mine.clientId, mine.claimId], "a claim brings its client")
  assert.deepEqual(await load.loadFundingClient(other.clientId), { claims: [], relationships: [] })
  assert.equal((await load.loadFundingClient(mine.clientId)).claims.length, 1)

  // --- nothing is sent that the panel doesn't show (PV-1) ---
  const professional = await load.loadProfessional(mine.professionalId)
  assert.deepEqual(Object.keys(professional!).sort(), ["organisationLinks", "professional"], "no list of referred clients")
  assert.deepEqual(Object.keys((await load.loadOrganisation(mine.organisationId))!), ["organisation"])
  const claim = await load.loadClaim(mine.claimId)
  for (const hidden of ["fundingApprovals", "reports", "linkedAppointments"]) assert.ok(!(hidden in claim!), hidden)
  const approval = await load.loadFundingApproval(mine.approvalId)
  for (const hidden of ["typeReports", "reportLinks", "linkedAppointments"]) assert.ok(!(hidden in approval!), hidden)

  console.log("load.db.selftest.ts: ok")
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})
