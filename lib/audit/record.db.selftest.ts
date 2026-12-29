/**
 * The real audit functions and the app's own save actions, run against an
 * in-memory Postgres (PV-12, GU-10). Every save leaves one entry with the right
 * person, client and record, and a save that can't be recorded isn't kept.
 */

import assert from "node:assert/strict"

import { eq, sql } from "drizzle-orm"

import { startTestDb, testContext } from "@/lib/testing/real-db"

function form(values: Record<string, string>): FormData {
  const data = new FormData()
  for (const [key, value] of Object.entries(values)) data.set(key, value)
  return data
}

/** A save that ends by opening another page throws a redirect. */
async function saved(run: Promise<unknown>) {
  try {
    return await run
  } catch (error) {
    if (String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) return null
    throw error
  }
}

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { recordAudit, recordAuditOnce } = await import("@/lib/audit/record")

  const [practice] = await db.insert(s.practices).values({ practiceName: "Test" }).returning()
  const [user] = await db.insert(s.users).values({ email: "test@example.com", fullName: "Test" }).returning()
  const [other] = await db.insert(s.users).values({ email: "other@example.com", fullName: "Other" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Test", lastName: "Test" })
    .returning()
  const practiceId = practice!.practiceId
  const userId = user!.userId
  Object.assign(testContext, {
    userId,
    practiceId,
    practitionerProfileId: profile!.practitionerProfileId,
    email: "test@example.com",
  })

  /** The entries added since the last look, as "event entity client?". */
  let seen = 0
  async function added() {
    const rows = await db.select().from(s.auditEvents).orderBy(s.auditEvents.createdAt)
    const fresh = rows.slice(seen)
    seen = rows.length
    for (const row of fresh) {
      assert.equal(row.practiceId, practiceId)
      assert.equal(row.userId, userId)
    }
    return fresh.map((row) => ({ event: row.eventType, id: row.entityId, client: row.clientId }))
  }
  const events = async () => (await added()).map((row) => row.event).sort()

  // --- the save actions ---
  const { createClient } = await import("@/app/clients/actions")
  const client = await createClient({}, form({ first_name: "Test", last_name: "One", firstName: "Test", lastName: "One" }))
  assert.ok(client.clientId, client.error)
  const clientId = client.clientId!
  assert.deepEqual(await added(), [{ event: "client.created", id: clientId, client: clientId }])

  const funding = await import("@/lib/actions/funding")
  await funding.upsertClaimType(practiceId, undefined, null, form({ claim_type_name: "Private" }))
  const [claimType] = await db.select().from(s.claimTypes)
  assert.deepEqual(await added(), [{ event: "claim_type.created", id: claimType!.claimTypeId, client: null }])
  await funding.upsertClaimType(practiceId, claimType!.claimTypeId, null, form({ claim_type_name: "Private" }))
  assert.deepEqual(await events(), ["claim_type.updated"])
  // Nothing changed, so nothing is recorded.
  await funding.upsertClaimType(practiceId, clientId, null, form({ claim_type_name: "Nobody" }))
  assert.deepEqual(await events(), [])

  const claim = await funding.upsertClaim(
    undefined,
    null,
    form({ client_id: clientId, claim_type_id: claimType!.claimTypeId })
  )
  assert.ok("claimId" in claim && claim.claimId, JSON.stringify(claim))
  const claimId = (claim as { claimId: string }).claimId
  assert.deepEqual(await added(), [{ event: "claim.created", id: claimId, client: clientId }])
  await funding.upsertClaim(claimId, null, form({ client_id: clientId, claim_type_id: claimType!.claimTypeId }))
  assert.deepEqual(await added(), [{ event: "claim.updated", id: claimId, client: clientId }])

  const approvalType = await funding.upsertFundingApprovalType(
    practiceId,
    undefined,
    null,
    form({
      name: "Plan",
      claim_type_id: claimType!.claimTypeId,
      reporting_requirements: JSON.stringify([{ appointmentNumber: 6, reportType: "progress" }]),
    })
  )
  assert.ok("fundingApprovalTypeId" in approvalType, JSON.stringify(approvalType))
  assert.deepEqual(await events(), ["funding_approval_type.created"])
  const approvalTypeId = (approvalType as { fundingApprovalTypeId: string }).fundingApprovalTypeId
  await funding.upsertFundingApprovalType(practiceId, approvalTypeId, null, form({ name: "Plan" }))
  assert.deepEqual(await events(), ["funding_approval_type.updated"])

  const approvalForm = () =>
    form({
      client_id: clientId,
      claim_id: claimId,
      funding_approval_type_id: approvalTypeId,
      start_date: "2026-12-01",
      end_date: "2027-12-01",
      appointments_approved: "6",
      referral_source: "self",
    })
  const approval = await funding.upsertFundingApproval(undefined, null, approvalForm())
  assert.ok("fundingApprovalId" in approval && approval.fundingApprovalId, JSON.stringify(approval))
  const approvalId = (approval as { fundingApprovalId: string }).fundingApprovalId
  assert.deepEqual(await added(), [{ event: "funding_approval.created", id: approvalId, client: clientId }])
  await funding.upsertFundingApproval(approvalId, null, approvalForm())
  assert.deepEqual(await events(), ["funding_approval.updated"])
  await funding.attachFundingApprovalToClaim(
    {},
    form({ client_id: clientId, funding_approval_id: approvalId, claim_id: claimId })
  )
  assert.deepEqual(await events(), ["funding_approval.updated"])

  const types = await import("@/lib/actions/appointment-types")
  const typeForm = () =>
    form({
      nickname: "Std",
      name: "Standard",
      duration_minutes: "50",
      status: "active",
      fee_rows: JSON.stringify([{ fee: "200", tax: "0", startDate: "2026-01-01", status: "active" }]),
    })
  await saved(types.upsertAppointmentType(practiceId, undefined, {}, typeForm()))
  const [type] = await db.select().from(s.appointmentTypes)
  assert.ok(type, "the appointment type was saved")
  assert.equal((await db.select().from(s.appointmentTypeFees)).length, 1)
  assert.deepEqual(await events(), ["appointment_type.created"])
  await saved(types.upsertAppointmentType(practiceId, type!.appointmentTypeId, {}, typeForm()))
  assert.deepEqual(await events(), ["appointment_type.updated"])
  assert.deepEqual(await types.upsertAppointmentType(practiceId, clientId, {}, typeForm()), {
    error: "Appointment type not found.",
  })
  assert.deepEqual(await events(), [])

  const templates = await import("@/lib/actions/email-templates")
  const templateForm = () => form({ name: "Hello", subject: "Hello", message: "Hello" })
  await saved(templates.upsertEmailTemplate(practiceId, undefined, {}, templateForm()))
  const [template] = await db.select().from(s.emailTemplates)
  assert.deepEqual(await events(), ["email_template.created"])
  await saved(templates.upsertEmailTemplate(practiceId, template!.emailTemplateId, {}, templateForm()))
  assert.deepEqual(await events(), ["email_template.updated"])

  const { upsertReportType } = await import("@/lib/actions/report-types")
  const reportType = await upsertReportType(practiceId, undefined, null, form({ name: "Report" }))
  assert.ok(reportType.reportTypeId, reportType.error)
  await upsertReportType(practiceId, reportType.reportTypeId, null, form({ name: "Report" }))
  assert.deepEqual(await events(), ["report_type.created", "report_type.updated"])

  const contacts = await import("@/lib/actions/contacts")
  await contacts.upsertProfession(practiceId, { professionName: "GP" })
  const organisation = await contacts.upsertProfessionalOrganisation(practiceId, { organisationName: "Clinic" })
  assert.ok("organisationId" in organisation)
  const organisationId = (organisation as { organisationId: string }).organisationId
  await contacts.upsertProfessionalOrganisation(practiceId, { organisationId, organisationName: "Clinic" })
  const professional = await contacts.upsertProfessional(practiceId, {
    firstName: "Pat",
    lastName: "Lee",
    organisationLinks: [{ organisationId }],
  } as Parameters<typeof contacts.upsertProfessional>[1])
  assert.ok("professionalId" in professional)
  assert.equal((await db.select().from(s.professionalOrganisationLinks)).length, 1)
  assert.deepEqual(await events(), [
    "organisation.created",
    "organisation.updated",
    "profession.created",
    "professional.created",
  ])

  // --- saved together or not at all ---
  await db.execute(sql`alter table audit_events rename to audit_events_away`)
  const before = await db.select().from(s.claims)
  const failed = await funding.upsertClaim(
    undefined,
    null,
    form({ client_id: clientId, claim_type_id: claimType!.claimTypeId })
  )
  assert.ok("error" in failed && failed.error)
  await assert.rejects(contacts.upsertProfession(practiceId, { professionName: "Dentist" }))
  await db.execute(sql`alter table audit_events_away rename to audit_events`)
  assert.equal((await db.select().from(s.claims)).length, before.length, "the claim wasn't kept")
  assert.equal((await db.select().from(s.professions)).length, 1, "the profession wasn't kept")
  assert.deepEqual(await events(), [])

  // --- a view counts once in 30 minutes, for each person and record ---
  const view = {
    practiceId,
    userId,
    clientId,
    eventType: "client_background.viewed",
    entityType: "client",
    entityId: clientId,
  } as const
  const views = async () =>
    (await db.select().from(s.auditEvents).where(eq(s.auditEvents.eventType, "client_background.viewed"))).length
  await recordAuditOnce(db, view)
  await recordAuditOnce(db, view)
  assert.equal(await views(), 1, "the same person and record count once")
  await recordAuditOnce(db, { ...view, userId: other!.userId })
  assert.equal(await views(), 2, "another person counts")
  await recordAuditOnce(db, { ...view, entityId: approvalId })
  assert.equal(await views(), 3, "another record counts")
  await db.execute(
    sql`update audit_events set created_at = now() - interval '29 minutes' where event_type = 'client_background.viewed'`
  )
  await recordAuditOnce(db, view)
  assert.equal(await views(), 3, "29 minutes later is still the same view")
  await db.execute(
    sql`update audit_events set created_at = now() - interval '31 minutes' where event_type = 'client_background.viewed'`
  )
  await recordAuditOnce(db, view)
  assert.equal(await views(), 4, "31 minutes later is a new view")
  await recordAudit(db, [])
  assert.equal(await views(), 4, "an empty list writes nothing")

  console.log("record.db.selftest.ts: ok")
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  }
)
