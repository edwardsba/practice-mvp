/**
 * The real deleteRecord, run against an in-memory Postgres (DL.1, GU-10).
 * Nothing here imitates the delete.
 */

import assert from "node:assert/strict"

import { eq, sql } from "drizzle-orm"

import { startTestDb, testContext } from "@/lib/testing/real-db"
import { CHECK_FAILED } from "@/lib/delete/delete-wording"
import type { DeleteKind } from "@/lib/delete/delete-kinds"

async function main() {
  await startTestDb()
  const s = await import("@/db/schema")
  const { db } = await import("@/lib/db")
  const { deleteRecord, whyBlocked } = await import("@/lib/delete/delete-record")

  const [practice] = await db.insert(s.practices).values({ practiceName: "Test" }).returning()
  const [user] = await db.insert(s.users).values({ email: "test@example.com", fullName: "Test" }).returning()
  const [profile] = await db
    .insert(s.practitionerProfiles)
    .values({ userId: user!.userId, firstName: "Test", lastName: "Test" })
    .returning()
  testContext.userId = user!.userId
  testContext.practiceId = practice!.practiceId
  testContext.practitionerProfileId = profile!.practitionerProfileId
  testContext.email = "test@example.com"

  const practiceId = practice!.practiceId
  const userId = user!.userId

  async function audits(entityId: string) {
    return db.select().from(s.auditEvents).where(eq(s.auditEvents.entityId, entityId))
  }

  async function run(kind: DeleteKind, id: string, acknowledgeExtra = true) {
    return db.transaction((tx) =>
      deleteRecord({ kind, id, practiceId, userId, acknowledgeExtra }, tx)
    )
  }

  async function blocked(kind: DeleteKind, id: string) {
    return db.transaction((tx) => whyBlocked({ kind, id, practiceId }, tx))
  }

  // client allowed
  const [freeClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const clientGone = await run("client", freeClient!.clientId)
  assert.equal(clientGone.success, true)
  const [hiddenClient] = await db.select().from(s.clients).where(eq(s.clients.clientId, freeClient!.clientId))
  assert.equal(hiddenClient?.isActive, false)
  assert.equal((await audits(freeClient!.clientId)).length, 1)

  // client blocked by one active appointment, singular wording, nothing changed
  const [busyClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.appointments).values({
    practiceId,
    clientId: busyClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    appointmentDate: "2026-12-26",
    appointmentTime: "09:00",
    durationMinutes: 50,
  })
  const clientBlock = await blocked("client", busyClient!.clientId)
  assert.equal(clientBlock.blockedReason, "Cannot delete: client has 1 active appointment.")
  const clientDenied = await run("client", busyClient!.clientId)
  assert.equal(clientDenied.blockedReason, "Cannot delete: client has 1 active appointment.")
  const [stillClient] = await db.select().from(s.clients).where(eq(s.clients.clientId, busyClient!.clientId))
  assert.equal(stillClient?.isActive, true)
  assert.equal((await audits(busyClient!.clientId)).length, 0)

  // appointment allowed
  const [apptClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [freeAppt] = await db.insert(s.appointments).values({
    practiceId,
    clientId: apptClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    appointmentDate: "2026-12-27",
    appointmentTime: "10:00",
    durationMinutes: 50,
  }).returning()
  assert.equal((await run("appointment", freeAppt!.appointmentId)).success, true)
  const leftAppt = await db.select().from(s.appointments).where(eq(s.appointments.appointmentId, freeAppt!.appointmentId))
  assert.equal(leftAppt.length, 0)
  assert.equal((await audits(freeAppt!.appointmentId)).length, 1)

  // session note allowed and blocked when finalised
  const [noteClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [draftNote] = await db.insert(s.sessionNotes).values({
    practiceId,
    clientId: noteClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    sessionDate: "2026-12-26",
    status: "draft",
  }).returning()
  assert.equal((await run("session_note", draftNote!.sessionNoteId)).success, true)
  assert.equal((await audits(draftNote!.sessionNoteId)).length, 1)
  const [finalNote] = await db.insert(s.sessionNotes).values({
    practiceId,
    clientId: noteClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    sessionDate: "2026-12-26",
    status: "finalised",
  }).returning()
  const noteBlock = "Cannot delete: this session note has been finalised. Finalised notes are retained as part of the clinical record."
  assert.equal((await blocked("session_note", finalNote!.sessionNoteId)).blockedReason, noteBlock)
  assert.equal((await run("session_note", finalNote!.sessionNoteId)).blockedReason, noteBlock)
  const [stillNote] = await db.select().from(s.sessionNotes).where(eq(s.sessionNotes.sessionNoteId, finalNote!.sessionNoteId))
  assert.equal(stillNote?.isActive, true)

  // claim type, claim, funding approval
  const [claimType] = await db.insert(s.claimTypes).values({ practiceId, claimTypeName: "Test", code: "insurer" }).returning()
  const [claimClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [org] = await db.insert(s.professionalOrganisations).values({ practiceId, organisationName: "Test" }).returning()
  const [claim] = await db.insert(s.claims).values({
    practiceId,
    clientId: claimClient!.clientId,
    claimTypeId: claimType!.claimTypeId,
    insuranceOrganisationId: org!.organisationId,
  }).returning()
  assert.equal((await blocked("claim_type", claimType!.claimTypeId)).blockedReason, "Cannot delete: 1 active claim uses this type.")
  assert.equal((await run("claim_type", claimType!.claimTypeId)).blockedReason, "Cannot delete: 1 active claim uses this type.")
  const [approval] = await db.insert(s.fundingApprovals).values({
    practiceId,
    clientId: claimClient!.clientId,
    claimId: claim!.claimId,
  }).returning()
  assert.equal((await blocked("claim", claim!.claimId)).blockedReason, "Cannot delete: 1 active funding approval uses this claim.")
  assert.equal((await run("claim", claim!.claimId)).blockedReason, "Cannot delete: 1 active funding approval uses this claim.")
  const [stillClaim] = await db.select().from(s.claims).where(eq(s.claims.claimId, claim!.claimId))
  assert.equal(stillClaim?.isActive, true)

  const [apptOnApproval] = await db.insert(s.appointments).values({
    practiceId,
    clientId: claimClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    appointmentDate: "2026-12-28",
    appointmentTime: "11:00",
    durationMinutes: 50,
    fundingApprovalId: approval!.fundingApprovalId,
  }).returning()
  assert.equal(
    (await blocked("funding_approval", approval!.fundingApprovalId)).blockedReason,
    "Cannot delete: 1 active appointment uses this approval."
  )
  assert.equal((await run("funding_approval", approval!.fundingApprovalId)).blockedReason, "Cannot delete: 1 active appointment uses this approval.")
  const [stillApproval] = await db.select().from(s.fundingApprovals).where(eq(s.fundingApprovals.fundingApprovalId, approval!.fundingApprovalId))
  assert.equal(stillApproval?.isActive, true)
  await db.delete(s.appointments).where(eq(s.appointments.appointmentId, apptOnApproval!.appointmentId))
  await db.update(s.fundingApprovals).set({ isActive: false }).where(eq(s.fundingApprovals.fundingApprovalId, approval!.fundingApprovalId))
  assert.equal((await run("claim", claim!.claimId)).success, true)
  assert.equal((await audits(claim!.claimId)).length, 1)

  const [freeClaimType] = await db.insert(s.claimTypes).values({ practiceId, claimTypeName: "Free" }).returning()
  assert.equal((await run("claim_type", freeClaimType!.claimTypeId)).success, true)
  assert.equal((await audits(freeClaimType!.claimTypeId)).length, 1)

  const [approvalType] = await db.insert(s.fundingApprovalTypes).values({ practiceId, name: "Test" }).returning()
  const [typeClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.fundingApprovals).values({
    practiceId,
    clientId: typeClient!.clientId,
    fundingApprovalTypeId: approvalType!.fundingApprovalTypeId,
    approvalStatus: "active",
  })
  assert.equal(
    (await blocked("funding_approval_type", approvalType!.fundingApprovalTypeId)).blockedReason,
    "Cannot delete: 1 active funding approval uses this type."
  )
  const [freeApprovalType] = await db.insert(s.fundingApprovalTypes).values({ practiceId, name: "Free" }).returning()
  assert.equal((await run("funding_approval_type", freeApprovalType!.fundingApprovalTypeId)).success, true)

  const [apptType] = await db.insert(s.appointmentTypes).values({ practiceId, nickname: "Test", name: "Test" }).returning()
  const [typeApptClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.appointments).values({
    practiceId,
    clientId: typeApptClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    appointmentDate: "2026-12-29",
    appointmentTime: "12:00",
    durationMinutes: 50,
    appointmentTypeId: apptType!.appointmentTypeId,
  })
  assert.equal(
    (await blocked("appointment_type", apptType!.appointmentTypeId)).blockedReason,
    "Cannot delete: 1 active appointment uses this type."
  )
  const [freeApptType] = await db.insert(s.appointmentTypes).values({ practiceId, nickname: "Free", name: "Free" }).returning()
  assert.equal((await run("appointment_type", freeApptType!.appointmentTypeId)).success, true)

  const [reportType] = await db.insert(s.reportTypes).values({ practiceId, name: "Test report" }).returning()
  const [needType] = await db.insert(s.fundingApprovalTypes).values({ practiceId, name: "Needs report" }).returning()
  await db.insert(s.fundingApprovalTypeReports).values({
    fundingApprovalTypeId: needType!.fundingApprovalTypeId,
    appointmentNumber: 1,
    reportType: "Test report",
    reportTypeId: reportType!.reportTypeId,
  })
  assert.equal(
    (await blocked("report_type", reportType!.reportTypeId)).blockedReason,
    "Cannot delete: this report type is used in funding approval type requirements."
  )
  const [freeReportType] = await db.insert(s.reportTypes).values({ practiceId, name: "Free report" }).returning()
  assert.equal((await run("report_type", freeReportType!.reportTypeId)).success, true)
  assert.equal((await audits(freeReportType!.reportTypeId)).length, 1)

  // professional and organisation
  const [pro] = await db.insert(s.professionals).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [linkClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.clientMedicalContacts).values({
    practiceId,
    clientId: linkClient!.clientId,
    professionalId: pro!.professionalId,
  })
  assert.equal(
    (await blocked("professional", pro!.professionalId)).blockedReason,
    "Cannot delete: this professional is linked to 1 client."
  )
  const [freePro] = await db.insert(s.professionals).values({ practiceId, firstName: "Free", lastName: "Free" }).returning()
  assert.equal((await run("professional", freePro!.professionalId)).success, true)

  const [workOrg] = await db.insert(s.professionalOrganisations).values({ practiceId, organisationName: "Work" }).returning()
  const [worker] = await db.insert(s.professionals).values({ practiceId, firstName: "Work", lastName: "Work" }).returning()
  await db.insert(s.professionalOrganisationLinks).values({
    professionalId: worker!.professionalId,
    organisationId: workOrg!.organisationId,
  })
  assert.equal(
    (await blocked("organisation", workOrg!.organisationId)).blockedReason,
    "Cannot delete: 1 professional works at this organisation."
  )
  const [freeOrg] = await db.insert(s.professionalOrganisations).values({ practiceId, organisationName: "Free" }).returning()
  assert.equal((await run("organisation", freeOrg!.organisationId)).success, true)

  const [template] = await db.insert(s.emailTemplates).values({
    practiceId,
    name: "Custom",
    subject: "Hi",
    message: "Hi",
  }).returning()
  assert.equal((await run("email_template", template!.emailTemplateId)).success, true)
  const [system] = await db.insert(s.emailTemplates).values({
    practiceId,
    templateKey: "ad_hoc",
    name: "Ad hoc",
    subject: "Hi",
    message: "Hi",
  }).returning()
  assert.equal((await blocked("email_template", system!.emailTemplateId)).blockedReason, "This system template cannot be deleted.")
  assert.equal((await run("email_template", system!.emailTemplateId)).blockedReason, "This system template cannot be deleted.")

  const [membership] = await db.insert(s.practitionerPracticeMemberships).values({
    practiceId,
    practitionerProfileId: profile!.practitionerProfileId,
  }).returning()
  await db.insert(s.practitionerAvailabilityBlocks).values({
    membershipId: membership!.membershipId,
    dayOfWeek: 1,
    startTime: "09:00",
    endTime: "17:00",
  })
  assert.equal((await run("membership", membership!.membershipId)).success, true)
  const [hiddenMembership] = await db.select().from(s.practitionerPracticeMemberships).where(eq(s.practitionerPracticeMemberships.membershipId, membership!.membershipId))
  assert.equal(hiddenMembership?.isActive, false)
  const hours = await db.select().from(s.practitionerAvailabilityBlocks).where(eq(s.practitionerAvailabilityBlocks.membershipId, membership!.membershipId))
  assert.equal(hours[0]?.isActive, false)
  assert.equal((await audits(membership!.membershipId)).length, 1)

  const [contactClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [contact] = await db.insert(s.clientEmergencyContacts).values({
    practiceId,
    clientId: contactClient!.clientId,
    name: "Test",
  }).returning()
  assert.equal((await run("emergency_contact", contact!.contactId)).success, true)
  const leftContact = await db.select().from(s.clientEmergencyContacts).where(eq(s.clientEmergencyContacts.contactId, contact!.contactId))
  assert.equal(leftContact.length, 0)

  const [medClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [medPro] = await db.insert(s.professionals).values({ practiceId, firstName: "Med", lastName: "Med" }).returning()
  const [med] = await db.insert(s.clientMedicalContacts).values({
    practiceId,
    clientId: medClient!.clientId,
    professionalId: medPro!.professionalId,
  }).returning()
  assert.equal((await run("medical_contact", med!.medicalContactId)).success, true)

  const [reportClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [draftReport] = await db.insert(s.simpleReports).values({
    practiceId,
    clientId: reportClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    dateRangeStart: "2026-12-01",
    dateRangeEnd: "2026-12-26",
    reportStatus: "draft",
  }).returning()
  const [freeApproval] = await db.insert(s.fundingApprovals).values({
    practiceId,
    clientId: reportClient!.clientId,
  }).returning()
  await db.insert(s.fundingApprovalReportLinks).values({
    fundingApprovalId: freeApproval!.fundingApprovalId,
    appointmentNumber: 1,
    reportType: "progress",
    simpleReportId: draftReport!.simpleReportId,
  })
  assert.equal((await run("report", draftReport!.simpleReportId)).success, true)
  const leftReport = await db.select().from(s.simpleReports).where(eq(s.simpleReports.simpleReportId, draftReport!.simpleReportId))
  assert.equal(leftReport.length, 0)
  const [cleared] = await db.select().from(s.fundingApprovalReportLinks).where(eq(s.fundingApprovalReportLinks.fundingApprovalId, freeApproval!.fundingApprovalId))
  assert.equal(cleared?.simpleReportId, null)

  const [finalReport] = await db.insert(s.simpleReports).values({
    practiceId,
    clientId: reportClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    dateRangeStart: "2026-12-01",
    dateRangeEnd: "2026-12-26",
    reportStatus: "finalised",
  }).returning()
  const reportBlock = "Cannot delete: this report has been finalised. Finalised reports are retained as part of the clinical record."
  assert.equal((await blocked("report", finalReport!.simpleReportId)).blockedReason, reportBlock)
  assert.equal((await run("report", finalReport!.simpleReportId)).blockedReason, reportBlock)
  const [stillReport] = await db.select().from(s.simpleReports).where(eq(s.simpleReports.simpleReportId, finalReport!.simpleReportId))
  assert.equal(stillReport?.reportStatus, "finalised")

  const [planClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [treatment] = await db.insert(s.treatmentPlans).values({
    practiceId,
    clientId: planClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
  }).returning()
  assert.equal((await blocked("treatment_plan", treatment!.treatmentPlanId)).blockedReason, undefined)
  assert.equal((await run("treatment_plan", treatment!.treatmentPlanId)).success, true)

  const [crisis] = await db.insert(s.crisisPlans).values({
    practiceId,
    clientId: planClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    dateOfPlan: "2026-12-26",
  }).returning()
  assert.equal((await blocked("crisis_plan", crisis!.crisisPlanId)).blockedReason, undefined)
  assert.equal((await run("crisis_plan", crisis!.crisisPlanId)).success, true)

  const [freeApproval2] = await db.insert(s.fundingApprovals).values({
    practiceId,
    clientId: reportClient!.clientId,
  }).returning()
  assert.equal((await run("funding_approval", freeApproval2!.fundingApprovalId)).success, true)
  assert.equal((await audits(freeApproval2!.fundingApprovalId)).length, 1)

  // check itself fails: hide the appointments table, client delete is blocked
  const [checkClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.execute(sql`alter table appointments rename to appointments_hidden`)
  const failedCheck = await run("client", checkClient!.clientId)
  assert.equal(failedCheck.blockedReason, CHECK_FAILED)
  await db.execute(sql`alter table appointments_hidden rename to appointments`)
  const [afterFail] = await db.select().from(s.clients).where(eq(s.clients.clientId, checkClient!.clientId))
  assert.equal(afterFail?.isActive, true)
  assert.equal((await audits(checkClient!.clientId)).length, 0)

  // fails half way: hide the audit table, nothing stays saved
  const [halfClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.execute(sql`alter table audit_events rename to audit_events_hidden`)
  let halfFailed = false
  try {
    await run("client", halfClient!.clientId)
  } catch {
    halfFailed = true
  }
  await db.execute(sql`alter table audit_events_hidden rename to audit_events`)
  assert.equal(halfFailed, true)
  const [afterHalf] = await db.select().from(s.clients).where(eq(s.clients.clientId, halfClient!.clientId))
  assert.equal(afterHalf?.isActive, true)

  console.log("delete-record.db.selftest.ts: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
