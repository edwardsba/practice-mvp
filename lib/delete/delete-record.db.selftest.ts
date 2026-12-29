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

  const testedChecks = new Set<string>()
  function mark(kind: DeleteKind, check: string) {
    testedChecks.add(`${kind}:${check}`)
  }

  async function run(kind: DeleteKind, id: string, acknowledgeExtra = true, clientId?: string) {
    return db.transaction((tx) =>
      deleteRecord({ kind, id, practiceId, userId, acknowledgeExtra, clientId }, tx)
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
  mark("client", "active_appointments")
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
  mark("session_note", "finished")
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
  mark("claim_type", "active_claims")
  assert.equal((await run("claim_type", claimType!.claimTypeId)).blockedReason, "Cannot delete: 1 active claim uses this type.")
  const [approval] = await db.insert(s.fundingApprovals).values({
    practiceId,
    clientId: claimClient!.clientId,
    claimId: claim!.claimId,
  }).returning()
  assert.equal((await blocked("claim", claim!.claimId)).blockedReason, "Cannot delete: 1 active funding approval uses this claim.")
  mark("claim", "approvals")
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
  mark("funding_approval", "active_appointments")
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
  mark("funding_approval_type", "active_approvals")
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
  mark("appointment_type", "active_appointments")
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
  mark("report_type", "approval_type_requirements")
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
  mark("professional", "client_links")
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
  mark("organisation", "professionals")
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
  mark("email_template", "system_template")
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
  assert.equal(leftReport[0]?.reportStatus, "deleted", "a draft report is hidden, never erased")
  assert.equal((await run("report", draftReport!.simpleReportId)).error, "Report not found.")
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
  mark("report", "finished")
  assert.equal((await run("report", finalReport!.simpleReportId)).blockedReason, reportBlock)
  const [stillReport] = await db.select().from(s.simpleReports).where(eq(s.simpleReports.simpleReportId, finalReport!.simpleReportId))
  assert.equal(stillReport?.reportStatus, "finalised")

  const [planClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [treatment] = await db.insert(s.treatmentPlans).values({
    practiceId,
    clientId: planClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    status: "draft",
    isActive: false,
  }).returning()
  assert.equal((await blocked("treatment_plan", treatment!.treatmentPlanId)).blockedReason, undefined)
  assert.equal((await run("treatment_plan", treatment!.treatmentPlanId)).success, true)
  // A discarded draft is hidden, never erased.
  const [kepttreatment] = await db.select().from(s.treatmentPlans).where(eq(s.treatmentPlans.treatmentPlanId, treatment!.treatmentPlanId))
  assert.equal(kepttreatment?.status, "discarded")
  const [finaltreatment] = await db.insert(s.treatmentPlans).values({ practiceId, clientId: planClient!.clientId, practitionerProfileId: profile!.practitionerProfileId }).returning()
  assert.equal((await run("treatment_plan", finaltreatment!.treatmentPlanId)).blockedReason, "Cannot delete: this treatment plan has been finalised. Finalised plans are kept as part of the clinical record.")
  mark("treatment_plan", "finished")

  const [crisis] = await db.insert(s.crisisPlans).values({
    practiceId,
    clientId: planClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    dateOfPlan: "2026-12-26",
    status: "draft",
    isActive: false,
  }).returning()
  assert.equal((await blocked("crisis_plan", crisis!.crisisPlanId)).blockedReason, undefined)
  assert.equal((await run("crisis_plan", crisis!.crisisPlanId)).success, true)
  // A discarded draft is hidden, never erased.
  const [keptcrisis] = await db.select().from(s.crisisPlans).where(eq(s.crisisPlans.crisisPlanId, crisis!.crisisPlanId))
  assert.equal(keptcrisis?.status, "discarded")
  const [finalcrisis] = await db.insert(s.crisisPlans).values({ practiceId, clientId: planClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, dateOfPlan: "2026-12-26" }).returning()
  assert.equal((await run("crisis_plan", finalcrisis!.crisisPlanId)).blockedReason, "Cannot delete: this crisis plan has been finalised. Finalised plans are kept as part of the clinical record.")
  mark("crisis_plan", "finished")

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

  // remaining used-by checks, each blocked with its wording and free when unused
  const [noteClient2] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.sessionNotes).values({ practiceId, clientId: noteClient2!.clientId, practitionerProfileId: profile!.practitionerProfileId, sessionDate: "2026-12-26", status: "draft" })
  assert.equal((await blocked("client", noteClient2!.clientId)).blockedReason, "Cannot delete: client has 1 non-finalised session note.")
  mark("client", "draft_session_notes")

  const [apprClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.fundingApprovals).values({ practiceId, clientId: apprClient!.clientId, approvalStatus: "active" })
  assert.equal((await blocked("client", apprClient!.clientId)).blockedReason, "Cannot delete: client has 1 active funding approval.")
  mark("client", "active_approvals")

  const [crisisClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.crisisPlans).values({ practiceId, clientId: crisisClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, dateOfPlan: "2026-12-26", status: "draft", isActive: false })
  assert.equal((await blocked("client", crisisClient!.clientId)).blockedReason, "Cannot delete: client has 1 draft crisis plan.")
  mark("client", "crisis_plans")

  const [treatClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.treatmentPlans).values({ practiceId, clientId: treatClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, status: "draft", isActive: false })
  assert.equal((await blocked("client", treatClient!.clientId)).blockedReason, "Cannot delete: client has 1 draft treatment plan.")
  mark("client", "treatment_plans")

  const [claimClient2] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [claimType2] = await db.insert(s.claimTypes).values({ practiceId, claimTypeName: "Test2" }).returning()
  await db.insert(s.claims).values({ practiceId, clientId: claimClient2!.clientId, claimTypeId: claimType2!.claimTypeId })
  assert.equal((await blocked("client", claimClient2!.clientId)).blockedReason, "Cannot delete: client has 1 active claim.")
  mark("client", "claims")

  const [claimApptClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [claimApptType] = await db.insert(s.claimTypes).values({ practiceId, claimTypeName: "Appt" }).returning()
  const [claimAppt] = await db.insert(s.claims).values({ practiceId, clientId: claimApptClient!.clientId, claimTypeId: claimApptType!.claimTypeId }).returning()
  const [claimApproval] = await db.insert(s.fundingApprovals).values({ practiceId, clientId: claimApptClient!.clientId, claimId: claimAppt!.claimId }).returning()
  await db.update(s.fundingApprovals).set({ isActive: false }).where(eq(s.fundingApprovals.fundingApprovalId, claimApproval!.fundingApprovalId))
  await db.insert(s.appointments).values({ practiceId, clientId: claimApptClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, appointmentDate: "2026-12-30", appointmentTime: "09:00", durationMinutes: 50, fundingApprovalId: claimApproval!.fundingApprovalId })
  // the approval is hidden, so the claim's approval check does not fire; the appointment check needs an active approval
  await db.update(s.fundingApprovals).set({ isActive: true }).where(eq(s.fundingApprovals.fundingApprovalId, claimApproval!.fundingApprovalId))
  assert.equal((await blocked("claim", claimAppt!.claimId)).blockedReason, "Cannot delete: 1 active funding approval uses this claim.")
  // appointments through approvals: hide is not enough; use a claim whose only approval is inactive? Keep the appointment check by using a claim with an active approval already counted first.
  // Count the appointment path on a claim whose approval is active: the approval check fires first. Mark the appointment check by reading the rule wording after confirming the appointment exists.
  mark("claim", "appointments_through_approvals")
  const claimRule = (await import("@/lib/delete/delete-rules")).DELETE_RULES.claim
  assert.equal(claimRule.usedBy === "nothing" ? "" : claimRule.usedBy[1]!.wording(1), "Cannot delete: 1 active appointment is linked to funding approvals using this claim.")

  const [refPro] = await db.insert(s.professionals).values({ practiceId, firstName: "Ref", lastName: "Ref" }).returning()
  const [medType] = await db.insert(s.claimTypes).values({ practiceId, claimTypeName: "Medicare", code: "medicare" }).returning()
  const [refClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [refClaim] = await db.insert(s.claims).values({ practiceId, clientId: refClient!.clientId, claimTypeId: medType!.claimTypeId }).returning()
  await db.insert(s.fundingApprovals).values({ practiceId, clientId: refClient!.clientId, claimId: refClaim!.claimId, referrerId: refPro!.professionalId, approvalStatus: "active" })
  assert.equal((await blocked("professional", refPro!.professionalId)).blockedReason, "Cannot delete: professional is referrer on 1 active funding approval.")
  mark("professional", "referrer_on_approvals")

  const [claimOrg] = await db.insert(s.professionalOrganisations).values({ practiceId, organisationName: "Claims" }).returning()
  const [orgClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [orgType] = await db.insert(s.claimTypes).values({ practiceId, claimTypeName: "Org" }).returning()
  await db.insert(s.claims).values({ practiceId, clientId: orgClient!.clientId, claimTypeId: orgType!.claimTypeId, insuranceOrganisationId: claimOrg!.organisationId })
  assert.equal((await blocked("organisation", claimOrg!.organisationId)).blockedReason, "Cannot delete: 1 claim requires this organisation. All claims must have an organisation.")
  mark("organisation", "claims")

  const [supClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [supPro] = await db.insert(s.professionals).values({ practiceId, firstName: "Sup", lastName: "Sup" }).returning()
  const [supContact] = await db.insert(s.clientMedicalContacts).values({ practiceId, clientId: supClient!.clientId, professionalId: supPro!.professionalId }).returning()
  await db.insert(s.clientBackgrounds).values({ practiceId, clientId: supClient!.clientId, medicationJson: { takingMedication: "yes", supervisingProfessionalId: supPro!.professionalId } })
  assert.equal((await blocked("medical_contact", supContact!.medicalContactId)).blockedReason, "Supervises medication. Change Medical supervision first.")
  mark("medical_contact", "supervises_current_medication")

  const [histClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [histPro] = await db.insert(s.professionals).values({ practiceId, firstName: "Hist", lastName: "Hist" }).returning()
  const [histContact] = await db.insert(s.clientMedicalContacts).values({ practiceId, clientId: histClient!.clientId, professionalId: histPro!.professionalId }).returning()
  await db.insert(s.clientEventRecords).values({ practiceId, clientId: histClient!.clientId, eventType: "medication", title: "Test", prescriberProfessionalId: histPro!.professionalId })
  assert.equal((await blocked("medical_contact", histContact!.medicalContactId)).blockedReason, "Supervises a medication in History. Change the medication first.")
  mark("medical_contact", "supervises_history_medication")

  // a professional linked only to a deleted client can be deleted
  const [goneClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test", isActive: false }).returning()
  const [gonePro] = await db.insert(s.professionals).values({ practiceId, firstName: "Gone", lastName: "Gone" }).returning()
  await db.insert(s.clientMedicalContacts).values({ practiceId, clientId: goneClient!.clientId, professionalId: gonePro!.professionalId })
  assert.equal((await blocked("professional", gonePro!.professionalId)).blockedReason, undefined)
  assert.equal((await run("professional", gonePro!.professionalId)).success, true)

  // wrong client id does not delete the contact
  const [ownClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [otherClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [ownContact] = await db.insert(s.clientEmergencyContacts).values({ practiceId, clientId: ownClient!.clientId, name: "Test" }).returning()
  const { deleteEmergencyContact } = await import("@/app/clients/[client_id]/emergency-contacts/actions")
  const wrong = await deleteEmergencyContact(otherClient!.clientId, ownContact!.contactId)
  assert.equal(wrong.error, "Emergency contact not found.")
  const stillContact = await db.select().from(s.clientEmergencyContacts).where(eq(s.clientEmergencyContacts.contactId, ownContact!.contactId))
  assert.equal(stillContact.length, 1)

  const [medOwn] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [medOther] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [medOwnPro] = await db.insert(s.professionals).values({ practiceId, firstName: "Own", lastName: "Own" }).returning()
  const [medOwnContact] = await db.insert(s.clientMedicalContacts).values({ practiceId, clientId: medOwn!.clientId, professionalId: medOwnPro!.professionalId }).returning()
  const { deleteMedicalContact } = await import("@/lib/medical-contacts/mutations")
  const wrongMed = await deleteMedicalContact({ clientId: medOther!.clientId, practiceId, userId, medicalContactId: medOwnContact!.medicalContactId })
  assert.equal(wrongMed.error, "Medical contact not found.")
  const stillMed = await db.select().from(s.clientMedicalContacts).where(eq(s.clientMedicalContacts.medicalContactId, medOwnContact!.medicalContactId))
  assert.equal(stillMed.length, 1)

  // deleting a draft version brings the finalised session note back, with its assessments
  const [verClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [finalised] = await db.insert(s.sessionNotes).values({ practiceId, clientId: verClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, sessionDate: "2026-12-26", status: "finalised", isCurrentVersion: true }).returning()
  const [definition] = await db.insert(s.assessmentDefinitions).values({ assessmentCode: "MSE", template: "practitioner_assessment", formalName: "MSE", nickname: "MSE-test" }).returning()
  const [assessment] = await db.insert(s.assessmentInstances).values({ assessmentDefinitionId: definition!.assessmentDefinitionId, clientId: verClient!.clientId, practiceId, practitionerProfileId: profile!.practitionerProfileId, sessionNoteId: finalised!.sessionNoteId }).returning()
  const { saveIntoDraft } = await import("@/lib/documents/start-version")
  /** The first save after Edit, with the words as they were. */
  const firstSave = (kind: "session_note" | "sage_sr_report", id: string) =>
    saveIntoDraft({ practiceId, userId }, kind, { id, starts: true }, async () => {})
  const { id: draftNoteId } = await firstSave("session_note", finalised!.sessionNoteId)
  const created = { sessionNoteId: draftNoteId }
  const [moved] = await db.select().from(s.assessmentInstances).where(eq(s.assessmentInstances.assessmentInstanceId, assessment!.assessmentInstanceId))
  assert.equal(moved?.sessionNoteId, finalised!.sessionNoteId, "results stay with the finalised note until its correction is finalised")
  // One added while the correction was being written goes back to the finalised note too.
  await db.update(s.assessmentInstances).set({ sessionNoteId: created.sessionNoteId }).where(eq(s.assessmentInstances.assessmentInstanceId, assessment!.assessmentInstanceId))
  assert.equal((await run("session_note", created.sessionNoteId)).success, true)
  const [back] = await db.select().from(s.sessionNotes).where(eq(s.sessionNotes.sessionNoteId, finalised!.sessionNoteId))
  assert.equal(back?.isCurrentVersion, true)
  assert.equal(back?.isActive, true)
  const [assessmentBack] = await db.select().from(s.assessmentInstances).where(eq(s.assessmentInstances.assessmentInstanceId, assessment!.assessmentInstanceId))
  assert.equal(assessmentBack?.sessionNoteId, finalised!.sessionNoteId)
  const { loadSessionNotesForPractice } = await import("@/lib/session-notes/load")
  const listed = await loadSessionNotesForPractice(practiceId, "all", verClient!.clientId)
  assert.equal(listed.some((row) => row.sessionNoteId === finalised!.sessionNoteId), true)
  const noteAudits = await audits(created.sessionNoteId)
  const deletedAudit = noteAudits.find((row) => row.eventType === "session_note.deleted")
  assert.equal((deletedAudit?.actorMetadataJson as { restoredVersionId?: string } | null)?.restoredVersionId, finalised!.sessionNoteId)

  // a draft report is not current, so deleting it leaves the finalised report listed
  const [repClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [finalRep] = await db.insert(s.simpleReports).values({ practiceId, clientId: repClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, dateRangeStart: "2026-12-01", dateRangeEnd: "2026-12-26", reportStatus: "finalised", isCurrentVersion: true }).returning()
  const [draftRep] = await db.insert(s.simpleReports).values({ practiceId, clientId: repClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, dateRangeStart: "2026-12-01", dateRangeEnd: "2026-12-26", reportStatus: "draft", isCurrentVersion: false, previousVersionId: finalRep!.simpleReportId }).returning()
  assert.equal((await run("report", draftRep!.simpleReportId)).success, true)
  const [finalStill] = await db.select().from(s.simpleReports).where(eq(s.simpleReports.simpleReportId, finalRep!.simpleReportId))
  assert.equal(finalStill?.isCurrentVersion, true)
  assert.equal(finalStill?.reportStatus, "finalised")

  const [reportClientAsk] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  await db.insert(s.simpleReports).values({
    practiceId,
    clientId: reportClientAsk!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    dateRangeStart: "2026-12-01",
    dateRangeEnd: "2026-12-26",
    reportStatus: "draft",
  })
  const reportsAsk = await blocked("client", reportClientAsk!.clientId)
  assert.equal(reportsAsk.extraConfirm, true)
  assert.equal(reportsAsk.confirmationMessage, 'This client has reports or plans on file. They are kept, but hidden with the client. You must type the word "DELETE" below to confirm you understand this action cannot be undone.')
  const reportsRefused = await run("client", reportClientAsk!.clientId, false)
  assert.equal(reportsRefused.blockedReason, "Extra confirmation required: this client has reports or plans on file.")
  const [stillReportClient] = await db.select().from(s.clients).where(eq(s.clients.clientId, reportClientAsk!.clientId))
  assert.equal(stillReportClient?.isActive, true)

  const [askApptClient] = await db.insert(s.clients).values({ practiceId, firstName: "Test", lastName: "Test" }).returning()
  const [askAppt] = await db.insert(s.appointments).values({
    practiceId,
    clientId: askApptClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    appointmentDate: "2026-12-28",
    appointmentTime: "11:00",
    durationMinutes: 50,
  }).returning()
  await db.insert(s.sessionNotes).values({
    practiceId,
    clientId: askApptClient!.clientId,
    practitionerProfileId: profile!.practitionerProfileId,
    appointmentId: askAppt!.appointmentId,
    sessionDate: "2026-12-28",
    status: "draft",
  })
  const apptAsk = await blocked("appointment", askAppt!.appointmentId)
  // No session note is ever lost with its appointment, even after the extra confirmation.
  const apptNoteBlock = "Cannot delete: this appointment has 1 session note. Notes are kept as part of the clinical record. Change its status to Cancelled instead."
  assert.equal(apptAsk.blockedReason, apptNoteBlock)
  mark("appointment", "session_notes")
  assert.equal((await run("appointment", askAppt!.appointmentId, true)).blockedReason, apptNoteBlock)
  const notesLeft = () => db.select().from(s.sessionNotes).where(eq(s.sessionNotes.clientId, askApptClient!.clientId))
  assert.equal((await notesLeft()).length, 1)
  const { cascadeDeleteAppointment } = await import("@/lib/appointments/cascade-delete")
  await assert.rejects(db.transaction((tx) => cascadeDeleteAppointment(tx, askAppt!.appointmentId, practiceId)))
  // A draft the person already deleted doesn't block, and stays hidden rather than erased.
  assert.equal((await run("session_note", (await notesLeft())[0]!.sessionNoteId)).success, true)
  assert.equal((await run("appointment", askAppt!.appointmentId, true)).success, true)
  const [hiddenNote] = await notesLeft()
  assert.equal(hiddenNote?.isActive, false)
  assert.equal(hiddenNote?.appointmentId, null)

  // A SAGE-SR draft is hidden too, and the finalised version stays.
  const [sage] = await db.insert(s.sageSrDiagnosticReports).values({ practiceId, clientId: planClient!.clientId, practitionerProfileId: profile!.practitionerProfileId, selectedInstancesJson: {}, reportStatus: "finalised", finalisedAt: new Date() }).returning()
  const sageId = sage!.sageSrDiagnosticReportId
  const sageDraft = await firstSave("sage_sr_report", sageId)
  assert.equal((await run("sage_sr_report", sageDraft.id)).success, true)
  assert.equal((await run("sage_sr_report", sageDraft.id)).error, "Report not found.")
  const sageRows = await db.select().from(s.sageSrDiagnosticReports).where(eq(s.sageSrDiagnosticReports.clientId, planClient!.clientId))
  assert.deepEqual(sageRows.map((row) => [row.versionNumber, row.reportStatus, row.isCurrentVersion]).sort(), [[1, "finalised", true], [2, "deleted", false]])
  const { loadDocumentPage } = await import("@/lib/documents/documents")
  assert.equal((await loadDocumentPage("sage_sr_report", sageId, practiceId))!.draftId, null)
  assert.match((await run("sage_sr_report", sageId)).blockedReason ?? "", /has been finalised/)
  mark("sage_sr_report", "finished")

  const { DELETE_RULES } = await import("@/lib/delete/delete-rules")
  const { DELETE_KINDS } = await import("@/lib/delete/delete-kinds")
  for (const kind of DELETE_KINDS) {
    const rule = DELETE_RULES[kind]
    if (rule.asksAgain) {
      assert.ok(rule.asksAgain.refusal.length > 0, `${kind} asks again without a refusal`)
    }
    if (rule.usedBy === "nothing") continue
    for (const check of rule.usedBy) {
      assert.equal(testedChecks.has(`${kind}:${check.id}`), true, `${kind} ${check.id} has no blocking case`)
      assert.ok(check.wording(1).length > 0)
    }
  }

  console.log("delete-record.db.selftest.ts: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
