"use server"

import { recordAudit } from "@/lib/audit/record"
import { UserMessage, messageForUser } from "@/lib/ui/user-message"
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { couldNot, enter, choose } from "@/lib/ui/message-words"
import {
  appointments,
  assessmentDefinitions,
  assessmentInstances,
  assessmentResults,
  batteryInstances,
  claimTypes,
  claims,
  clients,
  clientRelationshipRecords,
  fundingApprovalReportLinks,
  fundingApprovalTypeReports,
  fundingApprovalTypes,
  fundingApprovals,
  professionalOrganisationLinks,
  professionalOrganisations,
  professionals,
  professions,
  reportTypes,
  sessionNotes,
  simpleReports,
} from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { rangeError } from "@/lib/dates/range"
import { db } from "@/lib/db"
import {
  ADDABLE_RELATIONSHIP_ROLES,
  type RelationshipToClient,
} from "@/lib/client-background/types"
import {
  findConflictingActiveMedicareOrNdisClaim,
  formatApprovalDropdownLabel,
  isMedicareClaim,
  parseMedicareExpiryFromForm,
} from "@/lib/funding/format"
import {
  CREATE_PRIVATE_CLAIM,
  PRIVATE_CLAIM_TYPE_NAME,
  REFERRAL_SOURCES,
  sortApprovalsMostRecent,
  type ReferralSource,
} from "@/lib/funding/referral"
import type { ReferralFundingCardData } from "@/lib/funding/referral-funding-card-props"
import {
  getReportingOverallStatusForApproval,
  getReportingRequirementsForApproval,
} from "@/lib/funding/reporting-requirements"
import type {
  ReportingOverallStatus,
  ReportingRequirementStatus,
} from "@/lib/funding/reporting-status"
import { runDelete } from "@/lib/delete/run-delete"

export type FundingFormState = {
  error?: string
  success?: boolean
  claimId?: string
  fundingApprovalId?: string
  fundingApprovalTypeId?: string
}

async function verifyPracticeId(practiceId: string) {
  const context = await requirePractitionerContext()
  if (context.practiceId !== practiceId) {
    throw new UserMessage("Unauthorized practice access.")
  }
  return context
}

async function countAppointmentsAttended(fundingApprovalId: string) {
  const [row] = await db
    .select({ total: count() })
    .from(appointments)
    .where(
      and(
        eq(appointments.fundingApprovalId, fundingApprovalId),
        eq(appointments.status, "completed")
      )
    )

  return Number(row?.total ?? 0)
}

export async function getClaimTypes(practiceId: string) {
  await verifyPracticeId(practiceId)

  return db
    .select()
    .from(claimTypes)
    .where(
      and(eq(claimTypes.practiceId, practiceId), eq(claimTypes.isActive, true))
    )
    .orderBy(asc(claimTypes.claimTypeName))
}

export async function upsertClaimType(
  practiceId: string,
  claimTypeId: string | undefined,
  _prevState: unknown,
  formData: FormData
) {
  const context = await verifyPracticeId(practiceId)

  const claimTypeName = String(formData.get("claim_type_name") ?? "").trim()
  if (!claimTypeName) {
    return { error: enter("a claim type name") }
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    const [saved] = claimTypeId
      ? await tx
          .update(claimTypes)
          .set({ claimTypeName, updatedAt: now })
          .where(
            and(
              eq(claimTypes.claimTypeId, claimTypeId),
              eq(claimTypes.practiceId, practiceId)
            )
          )
          .returning({ claimTypeId: claimTypes.claimTypeId })
      : await tx
          .insert(claimTypes)
          .values({ practiceId, claimTypeName, updatedAt: now })
          .returning({ claimTypeId: claimTypes.claimTypeId })
    if (!saved) return
    await recordAudit(tx, {
      practiceId,
      userId: context.userId,
      clientId: null,
      eventType: claimTypeId ? "claim_type.updated" : "claim_type.created",
      entityType: "claim_type",
      entityId: saved.claimTypeId,
    })
  })

  revalidatePath("/funding/claim-types")
  return { success: true as const }
}

export async function getFundingApprovalTypes(practiceId: string) {
  await verifyPracticeId(practiceId)

  return db
    .select({
      fundingApprovalTypeId: fundingApprovalTypes.fundingApprovalTypeId,
      name: fundingApprovalTypes.name,
      claimTypeId: fundingApprovalTypes.claimTypeId,
      claimTypeName: claimTypes.claimTypeName,
      durationMonths: fundingApprovalTypes.durationMonths,
      appointmentsApproved: fundingApprovalTypes.appointmentsApproved,
    })
    .from(fundingApprovalTypes)
    .leftJoin(
      claimTypes,
      eq(fundingApprovalTypes.claimTypeId, claimTypes.claimTypeId)
    )
    .where(
      and(
        eq(fundingApprovalTypes.practiceId, practiceId),
        eq(fundingApprovalTypes.isActive, true)
      )
    )
    .orderBy(asc(fundingApprovalTypes.name))
}

export async function getFundingApprovalTypeById(
  practiceId: string,
  fundingApprovalTypeId: string
) {
  await verifyPracticeId(practiceId)

  const [type] = await db
    .select({
      fundingApprovalTypeId: fundingApprovalTypes.fundingApprovalTypeId,
      name: fundingApprovalTypes.name,
      claimTypeId: fundingApprovalTypes.claimTypeId,
      claimTypeName: claimTypes.claimTypeName,
      durationMonths: fundingApprovalTypes.durationMonths,
      appointmentsApproved: fundingApprovalTypes.appointmentsApproved,
    })
    .from(fundingApprovalTypes)
    .leftJoin(
      claimTypes,
      eq(fundingApprovalTypes.claimTypeId, claimTypes.claimTypeId)
    )
    .where(
      and(
        eq(
          fundingApprovalTypes.fundingApprovalTypeId,
          fundingApprovalTypeId
        ),
        eq(fundingApprovalTypes.practiceId, practiceId),
        eq(fundingApprovalTypes.isActive, true)
      )
    )
    .limit(1)

  if (!type) return null

  const reports = await db
    .select()
    .from(fundingApprovalTypeReports)
    .where(
      eq(
        fundingApprovalTypeReports.fundingApprovalTypeId,
        fundingApprovalTypeId
      )
    )
    .orderBy(asc(fundingApprovalTypeReports.appointmentNumber))

  return { ...type, reports }
}

export async function upsertFundingApprovalType(
  practiceId: string,
  fundingApprovalTypeId: string | undefined,
  _prevState: unknown,
  formData: FormData
) {
  const context = await verifyPracticeId(practiceId)

  const name = String(formData.get("name") ?? "").trim()
  const claimTypeId =
    String(formData.get("claim_type_id") ?? "").trim() || null
  const durationRaw = String(formData.get("duration_months") ?? "").trim()
  const durationMonths =
    durationRaw === "" || durationRaw === "none" ? null : Number(durationRaw)
  const appointmentsApprovedRaw = String(
    formData.get("appointments_approved") ?? ""
  ).trim()
  const appointmentsApproved = appointmentsApprovedRaw
    ? Number(appointmentsApprovedRaw)
    : null
  const reportsRaw = String(formData.get("reporting_requirements") ?? "").trim()

  if (!name) {
    return { error: enter("a name") }
  }

  let reports: Array<{
    appointmentNumber: number
    reportType: string
    reportTypeId?: string | null
  }> = []
  if (reportsRaw) {
    try {
      reports = JSON.parse(reportsRaw)
    } catch {
      return { error: "Invalid reporting requirements." }
    }
  }

  const now = new Date()
  let savedTypeId = fundingApprovalTypeId

  try {
    await db.transaction(async (tx) => {
      if (fundingApprovalTypeId) {
        const [updated] = await tx
          .update(fundingApprovalTypes)
          .set({
            name,
            claimTypeId,
            durationMonths,
            appointmentsApproved,
            updatedAt: now,
          })
          .where(
            and(
              eq(
                fundingApprovalTypes.fundingApprovalTypeId,
                fundingApprovalTypeId
              ),
              eq(fundingApprovalTypes.practiceId, practiceId)
            )
          )
          .returning({ fundingApprovalTypeId: fundingApprovalTypes.fundingApprovalTypeId })
        if (!updated) throw new UserMessage("Funding approval type not found.")
      } else {
        const [created] = await tx
          .insert(fundingApprovalTypes)
          .values({
            practiceId,
            name,
            claimTypeId,
            durationMonths,
            appointmentsApproved,
            updatedAt: now,
          })
          .returning({
            fundingApprovalTypeId: fundingApprovalTypes.fundingApprovalTypeId,
          })
        savedTypeId = created.fundingApprovalTypeId
      }

      if (!savedTypeId) {
        throw new UserMessage(couldNot("save", "the funding approval type"))
      }

      const existing = await tx
        .select({
          reportRequirementId: fundingApprovalTypeReports.reportRequirementId,
          appointmentNumber: fundingApprovalTypeReports.appointmentNumber,
        })
        .from(fundingApprovalTypeReports)
        .where(eq(fundingApprovalTypeReports.fundingApprovalTypeId, savedTypeId))

      const existingByAppointmentNumber = new Map(
        existing.map((row) => [row.appointmentNumber, row.reportRequirementId])
      )
      const incomingNumbers = new Set(reports.map((r) => r.appointmentNumber))

      const toRemove = existing
        .filter((row) => !incomingNumbers.has(row.appointmentNumber))
        .map((row) => row.reportRequirementId)
      if (toRemove.length > 0) {
        await tx
          .delete(fundingApprovalTypeReports)
          .where(inArray(fundingApprovalTypeReports.reportRequirementId, toRemove))
      }

      for (const report of reports) {
        const existingId = existingByAppointmentNumber.get(report.appointmentNumber)
        if (existingId) {
          await tx
            .update(fundingApprovalTypeReports)
            .set({
              reportType: report.reportType,
              reportTypeId: report.reportTypeId ?? null,
              updatedAt: now,
            })
            .where(eq(fundingApprovalTypeReports.reportRequirementId, existingId))
        } else {
          await tx.insert(fundingApprovalTypeReports).values({
            fundingApprovalTypeId: savedTypeId!,
            appointmentNumber: report.appointmentNumber,
            reportType: report.reportType,
            reportTypeId: report.reportTypeId ?? null,
            updatedAt: now,
          })
        }
      }

      await recordAudit(tx, {
        practiceId,
        userId: context.userId,
        clientId: null,
        eventType: fundingApprovalTypeId
          ? "funding_approval_type.updated"
          : "funding_approval_type.created",
        entityType: "funding_approval_type",
        entityId: savedTypeId,
      })
    })
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the funding approval type")) }
  }

  revalidatePath("/funding/approval-types")
  revalidatePath(`/funding/approval-types/${savedTypeId}`)
  return { success: true, fundingApprovalTypeId: savedTypeId }
}

export async function getClaims(practiceId: string) {
  await verifyPracticeId(practiceId)

  return db
    .select({
      claimId: claims.claimId,
      clientId: claims.clientId,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      claimTypeId: claims.claimTypeId,
      claimTypeName: claimTypes.claimTypeName,
      claimTypeCode: claimTypes.code,
      startDate: claims.startDate,
      endDate: claims.endDate,
    })
    .from(claims)
    .innerJoin(clients, eq(claims.clientId, clients.clientId))
    .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .where(
      and(eq(claims.practiceId, practiceId), eq(claims.isActive, true))
    )
    .orderBy(desc(claims.startDate), asc(clients.lastName))
}

export async function getClaimsByClientId(clientId: string) {
  const context = await requirePractitionerContext()

  return db
    .select({
      claimId: claims.claimId,
      claimTypeName: claimTypes.claimTypeName,
      startDate: claims.startDate,
      endDate: claims.endDate,
    })
    .from(claims)
    .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .where(
      and(
        eq(claims.clientId, clientId),
        eq(claims.practiceId, context.practiceId),
        eq(claims.isActive, true)
      )
    )
    .orderBy(desc(claims.startDate))
}

export async function getClaimById(claimId: string) {
  const context = await requirePractitionerContext()

  const [claim] = await db
    .select({
      claimId: claims.claimId,
      clientId: claims.clientId,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      claimTypeId: claims.claimTypeId,
      claimTypeName: claimTypes.claimTypeName,
      claimTypeCode: claimTypes.code,
      medicareCardNumber: claims.medicareCardNumber,
      medicareIrn: claims.medicareIrn,
      medicareExpiry: claims.medicareExpiry,
      insuranceOrganisationId: claims.insuranceOrganisationId,
      insuranceOrganisationName: professionalOrganisations.organisationName,
      insuranceReferenceNumber: claims.insuranceReferenceNumber,
      planManagement: claims.planManagement,
      startDate: claims.startDate,
      endDate: claims.endDate,
    })
    .from(claims)
    .innerJoin(clients, eq(claims.clientId, clients.clientId))
    .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .leftJoin(
      professionalOrganisations,
      eq(claims.insuranceOrganisationId, professionalOrganisations.organisationId)
    )
    .where(
      and(
        eq(claims.claimId, claimId),
        eq(claims.practiceId, context.practiceId),
        eq(claims.isActive, true)
      )
    )
    .limit(1)

  if (!claim) return null

  const approvals = await getFundingApprovalsByClientId(claim.clientId)
  const claimApprovals = approvals.filter((item) => item.claimId === claimId)

  const reports = await db
    .selectDistinct({
      simpleReportId: simpleReports.simpleReportId,
      reportTypeName: reportTypes.name,
      reportStatus: simpleReports.reportStatus,
      createdAt: simpleReports.createdAt,
    })
    .from(fundingApprovalReportLinks)
    .innerJoin(
      fundingApprovals,
      eq(
        fundingApprovalReportLinks.fundingApprovalId,
        fundingApprovals.fundingApprovalId
      )
    )
    .innerJoin(
      simpleReports,
      eq(fundingApprovalReportLinks.simpleReportId, simpleReports.simpleReportId)
    )
    .leftJoin(
      reportTypes,
      eq(simpleReports.reportTypeId, reportTypes.reportTypeId)
    )
    .where(
      and(
        eq(fundingApprovals.claimId, claimId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(simpleReports.practiceId, context.practiceId)
      )
    )
    .orderBy(desc(simpleReports.createdAt))

  const linkedAppointments = await db
    .select({
      appointmentId: appointments.appointmentId,
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      location: appointments.location,
      status: appointments.status,
      fundingApprovalId: appointments.fundingApprovalId,
    })
    .from(appointments)
    .innerJoin(
      fundingApprovals,
      eq(appointments.fundingApprovalId, fundingApprovals.fundingApprovalId)
    )
    .where(
      and(
        eq(fundingApprovals.claimId, claimId),
        eq(fundingApprovals.practiceId, context.practiceId)
      )
    )
    .orderBy(asc(appointments.appointmentDate), asc(appointments.appointmentTime))

  return {
    ...claim,
    fundingApprovals: claimApprovals,
    reports,
    linkedAppointments,
  }
}

export async function upsertClaim(
  claimId: string | undefined,
  _prevState: unknown,
  formData: FormData
) {
  const context = await requirePractitionerContext()

  let clientId = String(formData.get("client_id") ?? "").trim()
  const claimTypeId = String(formData.get("claim_type_id") ?? "").trim()
  const medicareCardNumber =
    String(formData.get("medicare_card_number") ?? "").trim() || null
  const medicareIrn =
    String(formData.get("medicare_irn") ?? "").trim() || null
  const insuranceOrganisationId =
    String(formData.get("insurance_organisation_id") ?? "").trim() || null
  const insuranceReferenceNumber =
    String(formData.get("insurance_reference_number") ?? "").trim() || null
  const planManagementRaw = String(formData.get("plan_management") ?? "").trim()
  const planManagement =
    planManagementRaw === "plan_managed" || planManagementRaw === "self_managed"
      ? planManagementRaw
      : null
  const startDate = String(formData.get("start_date") ?? "").trim() || null
  const endDate = String(formData.get("end_date") ?? "").trim() || null
  const medicareExpiry = parseMedicareExpiryFromForm(formData)

  if (!claimTypeId) {
    return { error: choose("a claim type") }
  }

  const claimRangeError = rangeError(startDate, endDate)
  if (claimRangeError) {
    return { error: claimRangeError }
  }

  const [claimTypeRow] = await db
    .select({ code: claimTypes.code })
    .from(claimTypes)
    .where(
      and(
        eq(claimTypes.claimTypeId, claimTypeId),
        eq(claimTypes.practiceId, context.practiceId),
        eq(claimTypes.isActive, true)
      )
    )
    .limit(1)

  if (!claimTypeRow) {
    return { error: "Claim type not found." }
  }

  const now = new Date()
  let savedClaimId = claimId

  try {
    if (claimId) {
      if (!clientId) {
        const [existing] = await db
          .select({ clientId: claims.clientId })
          .from(claims)
          .where(
            and(
              eq(claims.claimId, claimId),
              eq(claims.practiceId, context.practiceId)
            )
          )
          .limit(1)
        if (!existing) {
          return { error: "Claim not found." }
        }
        clientId = existing.clientId
      }

      const activeClaimsForClient = await db
        .select({
          claimId: claims.claimId,
          clientId: claims.clientId,
          isActive: claims.isActive,
          claimTypeCode: claimTypes.code,
        })
        .from(claims)
        .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
        .where(
          and(
            eq(claims.clientId, clientId),
            eq(claims.practiceId, context.practiceId),
            eq(claims.isActive, true)
          )
        )

      const conflict = findConflictingActiveMedicareOrNdisClaim({
        clientId,
        claimId,
        claimTypeCode: claimTypeRow.code,
        existingActiveClaims: activeClaimsForClient,
      })
      if (conflict.conflict) {
        return { error: conflict.message }
      }

      await db.transaction(async (tx) => {
        const [updated] = await tx
          .update(claims)
          .set({
            claimTypeId,
            medicareCardNumber,
            medicareIrn,
            medicareExpiry,
            insuranceOrganisationId:
              claimTypeRow.code === "ndis" && planManagement !== "plan_managed"
                ? null
                : insuranceOrganisationId,
            insuranceReferenceNumber,
            planManagement: claimTypeRow.code === "ndis" ? planManagement : null,
            startDate,
            endDate,
            updatedAt: now,
          })
          .where(
            and(
              eq(claims.claimId, claimId),
              eq(claims.practiceId, context.practiceId)
            )
          )
          .returning({ claimId: claims.claimId, clientId: claims.clientId })
        if (!updated) return
        await recordAudit(tx, {
          practiceId: context.practiceId,
          userId: context.userId,
          clientId: updated.clientId,
          eventType: "claim.updated",
          entityType: "claim",
          entityId: updated.claimId,
        })
      })
    } else {
      if (!clientId) {
        return { error: choose("a client") }
      }

      const activeClaimsForClient = await db
        .select({
          claimId: claims.claimId,
          clientId: claims.clientId,
          isActive: claims.isActive,
          claimTypeCode: claimTypes.code,
        })
        .from(claims)
        .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
        .where(
          and(
            eq(claims.clientId, clientId),
            eq(claims.practiceId, context.practiceId),
            eq(claims.isActive, true)
          )
        )

      const conflict = findConflictingActiveMedicareOrNdisClaim({
        clientId,
        claimTypeCode: claimTypeRow.code,
        existingActiveClaims: activeClaimsForClient,
      })
      if (conflict.conflict) {
        return { error: conflict.message }
      }

      savedClaimId = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(claims)
          .values({
            practiceId: context.practiceId,
            clientId,
            claimTypeId,
            medicareCardNumber,
            medicareIrn,
            medicareExpiry,
            insuranceOrganisationId:
              claimTypeRow.code === "ndis" && planManagement !== "plan_managed"
                ? null
                : insuranceOrganisationId,
            insuranceReferenceNumber,
            planManagement: claimTypeRow.code === "ndis" ? planManagement : null,
            startDate,
            endDate,
            updatedAt: now,
          })
          .returning({ claimId: claims.claimId })
        await recordAudit(tx, {
          practiceId: context.practiceId,
          userId: context.userId,
          clientId: clientId,
          eventType: "claim.created",
          entityType: "claim",
          entityId: created.claimId,
        })
        return created.claimId
      })
    }
  } catch {
    return { error: couldNot("save", "the claim") }
  }

  revalidatePath("/funding/claims")
  revalidatePath(`/funding/claims/${savedClaimId}`)
  revalidatePath(`/clients/${clientId}`)
  return { success: true, claimId: savedClaimId }
}

export async function getFundingApprovals(practiceId: string) {
  await verifyPracticeId(practiceId)

  const rows = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      fundingApprovalTypeId: fundingApprovals.fundingApprovalTypeId,
      clientId: fundingApprovals.clientId,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      approvalTypeName: fundingApprovalTypes.name,
      startDate: fundingApprovals.startDate,
      endDate: fundingApprovals.endDate,
      appointmentsApproved: fundingApprovals.appointmentsApproved,
      approvalStatus: fundingApprovals.approvalStatus,
    })
    .from(fundingApprovals)
    .innerJoin(clients, eq(fundingApprovals.clientId, clients.clientId))
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .where(
      and(
        eq(fundingApprovals.practiceId, practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .orderBy(desc(fundingApprovals.startDate), asc(clients.lastName))

  return Promise.all(
    rows.map(async (row) => {
      const appointmentsAttended = await countAppointmentsAttended(
        row.fundingApprovalId
      )

      let reportingOverallStatus: ReportingOverallStatus | null = null

      if (row.fundingApprovalTypeId) {
        reportingOverallStatus = await getReportingOverallStatusForApproval(
          row.fundingApprovalId,
          row.fundingApprovalTypeId,
          appointmentsAttended
        )
      }

      const { fundingApprovalTypeId: _typeId, ...rest } = row

      return {
        ...rest,
        appointmentsAttended,
        reportingOverallStatus,
      }
    })
  )
}

export async function getFundingApprovalsByClientId(clientId: string) {
  const context = await requirePractitionerContext()

  const rows = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      claimId: fundingApprovals.claimId,
      approvalTypeName: fundingApprovalTypes.name,
      startDate: fundingApprovals.startDate,
      endDate: fundingApprovals.endDate,
      appointmentsApproved: fundingApprovals.appointmentsApproved,
      approvalStatus: fundingApprovals.approvalStatus,
    })
    .from(fundingApprovals)
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .where(
      and(
        eq(fundingApprovals.clientId, clientId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .orderBy(desc(fundingApprovals.startDate))

  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      appointmentsAttended: await countAppointmentsAttended(
        row.fundingApprovalId
      ),
    }))
  )
}

export async function getClientFundingApprovalsForReport(
  clientId: string,
  practiceId: string
): Promise<
  Array<{
    fundingApprovalId: string
    label: string
    referrerId: string | null
    referrerName: string | null
    referrerFirstName: string | null
    referrerTitle: string | null
    organisationName: string | null
    streetAddress: string | null
    postalAddress: string | null
    startDate: string | null
    appointmentsApproved: number | null
    appointmentsAttended: number
    requirements: Array<{
      reportRequirementId: string
      appointmentNumber: number
      reportType: string
      reportTypeId: string | null
      label: string
    }>
    appointments: Array<{
      appointmentId: string
      appointmentDate: string
      appointmentTime: string
      status: string
      preSessionBatterySentAt: Date | null
      psqBatteryStatus: string | null
      asqCompleted: boolean
      sessionNoteStatus: string | null
    }>
  }>
> {
  const context = await requirePractitionerContext()
  if (context.practiceId !== practiceId) {
    return []
  }

  const rows = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      fundingApprovalTypeId: fundingApprovals.fundingApprovalTypeId,
      approvalTypeName: fundingApprovalTypes.name,
      startDate: fundingApprovals.startDate,
      appointmentsApproved: fundingApprovals.appointmentsApproved,
      referrerId: fundingApprovals.referrerId,
      referrerFirstName: professionals.firstName,
      referrerLastName: professionals.lastName,
      referrerTitle: professionals.title,
      organisationName: professionalOrganisations.organisationName,
      streetAddress: professionalOrganisations.streetAddress,
      postalAddress: professionalOrganisations.postalAddress,
    })
    .from(fundingApprovals)
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .leftJoin(
      professionals,
      eq(fundingApprovals.referrerId, professionals.professionalId)
    )
    .leftJoin(
      professionalOrganisationLinks,
      and(
        eq(professionalOrganisationLinks.professionalId, professionals.professionalId),
        eq(professionalOrganisationLinks.isActive, true)
      )
    )
    .leftJoin(
      professionalOrganisations,
      eq(
        professionalOrganisationLinks.organisationId,
        professionalOrganisations.organisationId
      )
    )
    .where(
      and(
        eq(fundingApprovals.clientId, clientId),
        eq(fundingApprovals.practiceId, practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .orderBy(desc(fundingApprovals.startDate))

  const byApprovalId = new Map<
    string,
    {
      fundingApprovalId: string
      fundingApprovalTypeId: string | null
      label: string
      referrerId: string | null
      referrerName: string | null
      referrerFirstName: string | null
      referrerTitle: string | null
      organisationName: string | null
      streetAddress: string | null
      postalAddress: string | null
      startDate: string | null
      appointmentsApproved: number | null
    }
  >()

  for (const row of rows) {
    if (byApprovalId.has(row.fundingApprovalId)) {
      continue
    }

    const approvalTypeName = row.approvalTypeName?.trim() || "Funding approval"
    const referrerLabel = [row.referrerTitle, row.referrerLastName]
      .filter(Boolean)
      .join(" ")
      .trim()
    const label = referrerLabel
      ? `${approvalTypeName} — ${referrerLabel}`
      : approvalTypeName

    byApprovalId.set(row.fundingApprovalId, {
      fundingApprovalId: row.fundingApprovalId,
      fundingApprovalTypeId: row.fundingApprovalTypeId,
      label,
      referrerId: row.referrerId,
      referrerFirstName: row.referrerFirstName ?? null,
      referrerName: row.referrerLastName,
      referrerTitle: row.referrerTitle,
      organisationName: row.organisationName,
      streetAddress: row.streetAddress,
      postalAddress: row.postalAddress,
      startDate: row.startDate,
      appointmentsApproved: row.appointmentsApproved,
    })
  }

  return Promise.all(
    [...byApprovalId.values()].map(async (approval) => {
      let requirements: Array<{
        reportRequirementId: string
        appointmentNumber: number
        reportType: string
        reportTypeId: string | null
        label: string
      }> = []

      if (approval.fundingApprovalTypeId) {
        const requirementRows = await db
          .select({
            reportRequirementId: fundingApprovalTypeReports.reportRequirementId,
            appointmentNumber: fundingApprovalTypeReports.appointmentNumber,
            reportType: fundingApprovalTypeReports.reportType,
            reportTypeId: fundingApprovalTypeReports.reportTypeId,
            simpleReportId: fundingApprovalReportLinks.simpleReportId,
          })
          .from(fundingApprovalTypeReports)
          .leftJoin(
            fundingApprovalReportLinks,
            and(
              eq(
                fundingApprovalReportLinks.fundingApprovalId,
                approval.fundingApprovalId
              ),
              eq(
                fundingApprovalReportLinks.appointmentNumber,
                fundingApprovalTypeReports.appointmentNumber
              )
            )
          )
          .where(
            eq(
              fundingApprovalTypeReports.fundingApprovalTypeId,
              approval.fundingApprovalTypeId
            )
          )
          .orderBy(asc(fundingApprovalTypeReports.appointmentNumber))

        requirements = requirementRows
          .filter((r) => !r.simpleReportId)
          .map((r) => ({
            reportRequirementId: r.reportRequirementId,
            appointmentNumber: r.appointmentNumber,
            reportType: r.reportType,
            reportTypeId: r.reportTypeId,
            label: `Report at appointment ${r.appointmentNumber}`,
          }))
      }

      const { fundingApprovalTypeId: _typeId, ...rest } = approval

      const baseAppts = await db
        .select({
          appointmentId: appointments.appointmentId,
          appointmentDate: appointments.appointmentDate,
          appointmentTime: appointments.appointmentTime,
          status: appointments.status,
          preSessionBatterySentAt: appointments.preSessionBatterySentAt,
        })
        .from(appointments)
        .where(eq(appointments.fundingApprovalId, approval.fundingApprovalId))
        .orderBy(
          asc(appointments.appointmentDate),
          asc(appointments.appointmentTime)
        )

      const apptIds = baseAppts.map((a) => a.appointmentId)

      const psqRows = apptIds.length
        ? await db
            .select({
              appointmentId: assessmentInstances.appointmentId,
              status: batteryInstances.status,
            })
            .from(batteryInstances)
            .innerJoin(
              assessmentInstances,
              eq(
                batteryInstances.phq9InstanceId,
                assessmentInstances.assessmentInstanceId
              )
            )
            .innerJoin(
              assessmentDefinitions,
              eq(
                assessmentInstances.assessmentDefinitionId,
                assessmentDefinitions.assessmentDefinitionId
              )
            )
            .where(
              and(
                inArray(assessmentInstances.appointmentId, apptIds),
                eq(assessmentDefinitions.assessmentCode, "PHQ9")
              )
            )
        : []

      const psqByAppt = new Map<string, string | null>()
      for (const row of psqRows) {
        if (row.appointmentId) psqByAppt.set(row.appointmentId, row.status)
      }

      const asqRows = apptIds.length
        ? await db
            .selectDistinct({
              appointmentId: sessionNotes.appointmentId,
            })
            .from(assessmentInstances)
            .innerJoin(
              assessmentDefinitions,
              eq(
                assessmentInstances.assessmentDefinitionId,
                assessmentDefinitions.assessmentDefinitionId
              )
            )
            .innerJoin(
              assessmentResults,
              eq(
                assessmentResults.assessmentInstanceId,
                assessmentInstances.assessmentInstanceId
              )
            )
            .innerJoin(
              sessionNotes,
              eq(sessionNotes.sessionNoteId, assessmentInstances.sessionNoteId)
            )
            .where(
              and(
                inArray(sessionNotes.appointmentId, apptIds),
                eq(assessmentDefinitions.assessmentCode, "ASQ")
              )
            )
        : []

      const asqByAppt = new Set<string>()
      for (const row of asqRows) {
        if (row.appointmentId) asqByAppt.add(row.appointmentId)
      }

      const snRows = apptIds.length
        ? await db
            .select({
              appointmentId: sessionNotes.appointmentId,
              status: sessionNotes.status,
            })
            .from(sessionNotes)
            .where(
              and(
                inArray(sessionNotes.appointmentId, apptIds),
                eq(sessionNotes.isCurrentVersion, true)
              )
            )
        : []

      const snByAppt = new Map<string, string | null>()
      for (const row of snRows) {
        if (row.appointmentId) snByAppt.set(row.appointmentId, row.status)
      }

      const apptRows = baseAppts.map((a) => ({
        appointmentId: a.appointmentId,
        appointmentDate: a.appointmentDate,
        appointmentTime: a.appointmentTime,
        status: a.status,
        preSessionBatterySentAt: a.preSessionBatterySentAt,
        psqBatteryStatus: psqByAppt.get(a.appointmentId) ?? null,
        asqCompleted: asqByAppt.has(a.appointmentId),
        sessionNoteStatus: snByAppt.get(a.appointmentId) ?? null,
      }))

      return {
        ...rest,
        appointmentsAttended: await countAppointmentsAttended(
          approval.fundingApprovalId
        ),
        requirements,
        appointments: apptRows,
      }
    })
  )
}

export async function getFundingPanelByClientId(clientId: string) {
  const context = await requirePractitionerContext()

  const rows = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      claimId: fundingApprovals.claimId,
      fundingApprovalTypeId: fundingApprovals.fundingApprovalTypeId,
      claimTypeName: claimTypes.claimTypeName,
      approvalTypeName: fundingApprovalTypes.name,
      startDate: fundingApprovals.startDate,
      endDate: fundingApprovals.endDate,
      appointmentsApproved: fundingApprovals.appointmentsApproved,
      approvalStatus: fundingApprovals.approvalStatus,
      referrerId: fundingApprovals.referrerId,
      referrerTitle: professionals.title,
      referrerFirstName: professionals.firstName,
      referrerLastName: professionals.lastName,
      referrerProfessionName: professions.professionName,
      referralDate: fundingApprovals.referralDate,
      referrerComments: fundingApprovals.referrerComments,
      referralSource: fundingApprovals.referralSource,
      referrerRelationshipId: fundingApprovals.referrerRelationshipId,
      referrerOther: fundingApprovals.referrerOther,
      createdAt: fundingApprovals.createdAt,
    })
    .from(fundingApprovals)
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .leftJoin(claims, eq(fundingApprovals.claimId, claims.claimId))
    .leftJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .leftJoin(
      professionals,
      eq(fundingApprovals.referrerId, professionals.professionalId)
    )
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(
      and(
        eq(fundingApprovals.clientId, clientId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .orderBy(desc(fundingApprovals.startDate), desc(fundingApprovals.createdAt))

  const enriched = await Promise.all(
    rows.map(async (row) => {
      const appointmentsAttended = await countAppointmentsAttended(
        row.fundingApprovalId
      )

      let reportingRequirements: Array<{
        appointmentNumber: number
        reportType: string
        status: ReportingRequirementStatus
      }> = []

      if (row.fundingApprovalTypeId) {
        const reqs = await getReportingRequirementsForApproval(
          row.fundingApprovalId,
          row.fundingApprovalTypeId,
          appointmentsAttended
        )

        reportingRequirements = reqs.map((req) => ({
          appointmentNumber: req.appointmentNumber,
          reportType: req.reportTypeName,
          status: req.status,
        }))
      }

      return {
        ...row,
        appointmentsAttended,
        reportingRequirements,
      }
    })
  )

  return sortApprovalsMostRecent(enriched)
}

export async function getReferralFundingCardData(
  clientId: string
): Promise<ReferralFundingCardData> {
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      clientId: clients.clientId,
      firstName: clients.firstName,
      lastName: clients.lastName, preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) {
    throw new UserMessage("Client not found.")
  }

  const [
    approvals,
    approvalTypes,
    claimRows,
    referrers,
    relationshipRows,
    professionRows,
    organisationRows,
    privateClaimType,
  ] = await Promise.all([
    getFundingPanelByClientId(clientId),
    getFundingApprovalTypesForForm(context.practiceId),
    getClaimsForClientDropdown(clientId),
    getReferrersForDropdown(context.practiceId),
    db
      .select({
        relationshipRecordId: clientRelationshipRecords.relationshipRecordId,
        givenName: clientRelationshipRecords.givenName,
        relationshipToClient: clientRelationshipRecords.relationshipToClient,
        blockRole: clientRelationshipRecords.blockRole,
        blockRoleType: clientRelationshipRecords.blockRoleType,
      })
      .from(clientRelationshipRecords)
      .where(
        and(
          eq(clientRelationshipRecords.clientId, clientId),
          eq(clientRelationshipRecords.practiceId, context.practiceId)
        )
      )
      .orderBy(asc(clientRelationshipRecords.displayOrder)),
    db
      .select({
        professionId: professions.professionId,
        professionName: professions.professionName,
      })
      .from(professions)
      .where(
        and(
          eq(professions.practiceId, context.practiceId),
          eq(professions.isActive, true)
        )
      )
      .orderBy(asc(professions.professionName)),
    db
      .select({
        organisationId: professionalOrganisations.organisationId,
        organisationName: professionalOrganisations.organisationName,
      })
      .from(professionalOrganisations)
      .where(
        and(
          eq(professionalOrganisations.practiceId, context.practiceId),
          eq(professionalOrganisations.isActive, true)
        )
      )
      .orderBy(asc(professionalOrganisations.organisationName)),
    db
      .select({ claimTypeId: claimTypes.claimTypeId })
      .from(claimTypes)
      .where(
        and(
          eq(claimTypes.practiceId, context.practiceId),
          eq(claimTypes.isActive, true),
          eq(claimTypes.claimTypeName, PRIVATE_CLAIM_TYPE_NAME)
        )
      )
      .limit(1),
  ])

  return {
    approvals,
    clients: [client],
    approvalTypes,
    claims: claimRows.map((claim) => ({
      claimId: claim.claimId,
      claimTypeId: claim.claimTypeId,
      claimTypeName: claim.claimTypeName,
      startDate: claim.startDate,
    })),
    privateClaimTypeId: privateClaimType[0]?.claimTypeId ?? null,
    referrers,
    relationships: relationshipRows.map((row) => ({
      relationshipRecordId: row.relationshipRecordId,
      givenName: row.givenName ?? "",
      relationshipToClient: row.relationshipToClient,
      blockRole: row.blockRole,
      blockRoleType: row.blockRoleType,
    })),
    professions: professionRows,
    organisations: organisationRows,
  }
}

export async function getFundingApprovalById(fundingApprovalId: string) {
  const context = await requirePractitionerContext()

  const [approval] = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      clientId: fundingApprovals.clientId,
      clientFirstName: clients.firstName,
      clientLastName: clients.lastName,
       clientPreferredName: clients.preferredName,
      claimId: fundingApprovals.claimId,
      fundingApprovalTypeId: fundingApprovals.fundingApprovalTypeId,
      approvalTypeName: fundingApprovalTypes.name,
      referrerId: fundingApprovals.referrerId,
      referrerTitle: professionals.title,
      referrerFirstName: professionals.firstName,
      referrerLastName: professionals.lastName,
      referrerProfessionName: professions.professionName,
      referralDate: fundingApprovals.referralDate,
      referrerComments: fundingApprovals.referrerComments,
      referralSource: fundingApprovals.referralSource,
      referrerRelationshipId: fundingApprovals.referrerRelationshipId,
      referrerOther: fundingApprovals.referrerOther,
      startDate: fundingApprovals.startDate,
      endDate: fundingApprovals.endDate,
      appointmentsApproved: fundingApprovals.appointmentsApproved,
      approvalStatus: fundingApprovals.approvalStatus,
      claimTypeName: claimTypes.claimTypeName,
      claimTypeCode: claimTypes.code,
      medicareCardNumber: claims.medicareCardNumber,
      medicareIrn: claims.medicareIrn,
      insuranceOrganisationId: claims.insuranceOrganisationId,
      insuranceReferenceNumber: claims.insuranceReferenceNumber,
    })
    .from(fundingApprovals)
    .innerJoin(clients, eq(fundingApprovals.clientId, clients.clientId))
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .leftJoin(
      professionals,
      eq(fundingApprovals.referrerId, professionals.professionalId)
    )
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .leftJoin(claims, eq(fundingApprovals.claimId, claims.claimId))
    .leftJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .where(
      and(
        eq(fundingApprovals.fundingApprovalId, fundingApprovalId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .limit(1)

  if (!approval) return null

  let referrerOrganisationName: string | null = null
  if (approval.referrerId) {
    const [referrerOrg] = await db
      .select({ organisationName: professionalOrganisations.organisationName })
      .from(professionalOrganisationLinks)
      .innerJoin(
        professionalOrganisations,
        eq(
          professionalOrganisationLinks.organisationId,
          professionalOrganisations.organisationId
        )
      )
      .where(
        and(
          eq(professionalOrganisationLinks.professionalId, approval.referrerId),
          eq(professionalOrganisationLinks.isActive, true)
        )
      )
      .limit(1)
    referrerOrganisationName = referrerOrg?.organisationName ?? null
  }

  let insuranceOrganisationName: string | null = null
  if (approval.insuranceOrganisationId) {
    const [insuranceOrg] = await db
      .select({ organisationName: professionalOrganisations.organisationName })
      .from(professionalOrganisations)
      .where(
        eq(
          professionalOrganisations.organisationId,
          approval.insuranceOrganisationId
        )
      )
      .limit(1)
    insuranceOrganisationName = insuranceOrg?.organisationName ?? null
  }

  const appointmentsAttended = await countAppointmentsAttended(fundingApprovalId)

  const linkedAppointments = await db
    .select({
      appointmentId: appointments.appointmentId,
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      location: appointments.location,
      status: appointments.status,
      preSessionBatterySentAt: appointments.preSessionBatterySentAt,
      psqBatteryStatus: sql<string | null>`(
        SELECT
          CASE
            WHEN EXISTS (
              SELECT 1
              FROM battery_instances bi
              JOIN assessment_instances ai ON bi.phq9_instance_id = ai.assessment_instance_id
              WHERE ai.appointment_id = ${appointments.appointmentId}
              AND (
                bi.status = 'submitted'
                OR (
                  EXISTS (SELECT 1 FROM assessment_results r WHERE r.assessment_instance_id = bi.phq9_instance_id)
                  AND EXISTS (SELECT 1 FROM assessment_results r WHERE r.assessment_instance_id = bi.gad7_instance_id)
                  AND (bi.btp_instance_id IS NULL OR EXISTS (SELECT 1 FROM assessment_results r WHERE r.assessment_instance_id = bi.btp_instance_id))
                  AND (bi.assist_instance_id IS NULL OR EXISTS (SELECT 1 FROM assessment_results r WHERE r.assessment_instance_id = bi.assist_instance_id))
                )
              )
            ) THEN 'submitted'
            ELSE (
              SELECT bi2.status
              FROM battery_instances bi2
              JOIN assessment_instances ai2 ON bi2.phq9_instance_id = ai2.assessment_instance_id
              WHERE ai2.appointment_id = ${appointments.appointmentId}
              ORDER BY bi2.created_at DESC
              LIMIT 1
            )
          END
      )`.as("psq_battery_status"),
      sessionNoteStatus: sessionNotes.status,
    })
    .from(appointments)
    .leftJoin(
      sessionNotes,
      and(
        eq(sessionNotes.appointmentId, appointments.appointmentId),
        eq(sessionNotes.isActive, true)
      )
    )
    .where(eq(appointments.fundingApprovalId, fundingApprovalId))
    .orderBy(asc(appointments.appointmentDate), asc(appointments.appointmentTime))

  const reportLinks = await db
    .select({
      linkId: fundingApprovalReportLinks.linkId,
      appointmentNumber: fundingApprovalReportLinks.appointmentNumber,
      reportType: fundingApprovalReportLinks.reportType,
      simpleReportId: fundingApprovalReportLinks.simpleReportId,
      reportStatus: simpleReports.reportStatus,
      createdAt: simpleReports.createdAt,
    })
    .from(fundingApprovalReportLinks)
    .leftJoin(
      simpleReports,
      eq(fundingApprovalReportLinks.simpleReportId, simpleReports.simpleReportId)
    )
    .where(eq(fundingApprovalReportLinks.fundingApprovalId, fundingApprovalId))
    .orderBy(desc(fundingApprovalReportLinks.appointmentNumber))

  const typeReports = approval.fundingApprovalTypeId
    ? await db
        .select()
        .from(fundingApprovalTypeReports)
        .where(
          eq(
            fundingApprovalTypeReports.fundingApprovalTypeId,
            approval.fundingApprovalTypeId
          )
        )
        .orderBy(asc(fundingApprovalTypeReports.appointmentNumber))
    : []

  return {
    ...approval,
    referrerOrganisationName,
    insuranceOrganisationName,
    appointmentsAttended,
    linkedAppointments,
    reportLinks,
    typeReports,
  }
}

async function findOrCreatePrivateClaim(
  practiceId: string,
  clientId: string,
  userId: string
): Promise<{ claimId: string } | { error: string }> {
  const [existing] = await db
    .select({
      claimId: claims.claimId,
    })
    .from(claims)
    .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .where(
      and(
        eq(claims.practiceId, practiceId),
        eq(claims.clientId, clientId),
        eq(claims.isActive, true),
        eq(claimTypes.claimTypeName, PRIVATE_CLAIM_TYPE_NAME)
      )
    )
    .orderBy(desc(claims.startDate))
    .limit(1)

  if (existing) return { claimId: existing.claimId }

  const [privateType] = await db
    .select({ claimTypeId: claimTypes.claimTypeId })
    .from(claimTypes)
    .where(
      and(
        eq(claimTypes.practiceId, practiceId),
        eq(claimTypes.isActive, true),
        eq(claimTypes.claimTypeName, PRIVATE_CLAIM_TYPE_NAME)
      )
    )
    .limit(1)

  if (!privateType) {
    return { error: "Private claim type is not configured for this practice." }
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(claims)
      .values({
        practiceId,
        clientId,
        claimTypeId: privateType.claimTypeId,
        updatedAt: new Date(),
      })
      .returning({ claimId: claims.claimId })
    await recordAudit(tx, {
      practiceId,
      userId,
      clientId,
      eventType: "claim.created",
      entityType: "claim",
      entityId: row.claimId,
    })
    return row
  })

  return { claimId: created.claimId }
}

function parseReferralSource(raw: string): ReferralSource | null {
  if ((REFERRAL_SOURCES as readonly string[]).includes(raw)) {
    return raw as ReferralSource
  }
  return null
}

export async function upsertFundingApproval(
  fundingApprovalId: string | undefined,
  _prevState: unknown,
  formData: FormData
) {
  const context = await requirePractitionerContext()

  const clientId = String(formData.get("client_id") ?? "").trim()
  const fundingApprovalTypeId =
    String(formData.get("funding_approval_type_id") ?? "").trim() || null
  let claimId = String(formData.get("claim_id") ?? "").trim() || null
  const referrerId = String(formData.get("referrer_id") ?? "").trim() || null
  const startDate = String(formData.get("start_date") ?? "").trim() || null
  const endDate = String(formData.get("end_date") ?? "").trim() || null
  const appointmentsApprovedRaw = String(
    formData.get("appointments_approved") ?? ""
  ).trim()
  const appointmentsApproved = appointmentsApprovedRaw
    ? Number(appointmentsApprovedRaw)
    : null
  const approvalStatus =
    String(formData.get("approval_status") ?? "active").trim() || "active"
  const referralDate =
    String(formData.get("referral_date") ?? "").trim() || null
  const referrerComments =
    String(formData.get("referrer_comments") ?? "").trim() || null
  let referralSource = parseReferralSource(
    String(formData.get("referral_source") ?? "").trim()
  )
  let referrerRelationshipId =
    String(formData.get("referrer_relationship_id") ?? "").trim() || null
  let referrerOther =
    String(formData.get("referrer_other") ?? "").trim() || null

  if (!clientId) {
    return { error: choose("a client") }
  }

  const approvalRangeError = rangeError(startDate, endDate)
  if (approvalRangeError) {
    return { error: approvalRangeError }
  }

  if (claimId === CREATE_PRIVATE_CLAIM) {
    const privateClaim = await findOrCreatePrivateClaim(
      context.practiceId,
      clientId,
      context.userId
    )
    if ("error" in privateClaim) return privateClaim
    claimId = privateClaim.claimId
  }

  if (referrerId) {
    referralSource = null
    referrerRelationshipId = null
    referrerOther = null
  } else if (referralSource === "self") {
    referrerRelationshipId = null
    referrerOther = null
  } else if (referralSource === "family_or_friend") {
    if (referrerRelationshipId === "other") {
      referrerRelationshipId = null
    } else if (referrerRelationshipId) {
      referrerOther = null
    }
  } else if (referralSource !== "other") {
    referrerRelationshipId = null
    referrerOther = null
  }

  let claimTypeCode: string | null = null
  if (claimId) {
    const [claimRow] = await db
      .select({ code: claimTypes.code })
      .from(claims)
      .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
      .where(
        and(
          eq(claims.claimId, claimId),
          eq(claims.practiceId, context.practiceId),
          eq(claims.isActive, true)
        )
      )
      .limit(1)
    claimTypeCode = claimRow?.code ?? null
  }

  if (isMedicareClaim(claimTypeCode) && !referrerId) {
    return { error: choose("a referrer") }
  }

  const now = new Date()
  let savedApprovalId = fundingApprovalId
  let approvalClientId = clientId

  const referralFields = {
    referralDate,
    referrerComments,
    referralSource,
    referrerRelationshipId,
    referrerOther,
  }

  try {
    await db.transaction(async (tx) => {
      if (fundingApprovalId) {
        const [updated] = await tx
          .update(fundingApprovals)
          .set({
            fundingApprovalTypeId,
            claimId,
            referrerId,
            startDate,
            endDate,
            appointmentsApproved,
            approvalStatus,
            ...referralFields,
            updatedAt: now,
          })
          .where(
            and(
              eq(fundingApprovals.fundingApprovalId, fundingApprovalId),
              eq(fundingApprovals.practiceId, context.practiceId)
            )
          )
          .returning({ clientId: fundingApprovals.clientId })
        if (!updated) throw new UserMessage("Funding approval not found.")
        approvalClientId = updated.clientId
      } else {
        const [created] = await tx
          .insert(fundingApprovals)
          .values({
            practiceId: context.practiceId,
            clientId,
            fundingApprovalTypeId,
            claimId,
            referrerId,
            startDate,
            endDate,
            appointmentsApproved,
            approvalStatus,
            ...referralFields,
            updatedAt: now,
          })
          .returning({
            fundingApprovalId: fundingApprovals.fundingApprovalId,
          })
        savedApprovalId = created.fundingApprovalId
      }

      if (!savedApprovalId) {
        throw new UserMessage(couldNot("save", "the funding approval"))
      }

      if (fundingApprovalTypeId) {
        const requirements = await tx
          .select({
            appointmentNumber: fundingApprovalTypeReports.appointmentNumber,
            reportType: fundingApprovalTypeReports.reportType,
            reportTypeId: fundingApprovalTypeReports.reportTypeId,
          })
          .from(fundingApprovalTypeReports)
          .where(
            eq(
              fundingApprovalTypeReports.fundingApprovalTypeId,
              fundingApprovalTypeId
            )
          )

        const existingLinks = await tx
          .select({
            appointmentNumber: fundingApprovalReportLinks.appointmentNumber,
            simpleReportId: fundingApprovalReportLinks.simpleReportId,
          })
          .from(fundingApprovalReportLinks)
          .where(eq(fundingApprovalReportLinks.fundingApprovalId, savedApprovalId))

        const existingByNumber = new Map(
          existingLinks.map((row) => [row.appointmentNumber, row.simpleReportId])
        )
        const requirementNumbers = new Set(
          requirements.map((r) => r.appointmentNumber)
        )

        const staleUnlinked = existingLinks.filter(
          (row) =>
            !requirementNumbers.has(row.appointmentNumber) && !row.simpleReportId
        )
        for (const row of staleUnlinked) {
          await tx
            .delete(fundingApprovalReportLinks)
            .where(
              and(
                eq(fundingApprovalReportLinks.fundingApprovalId, savedApprovalId),
                eq(
                  fundingApprovalReportLinks.appointmentNumber,
                  row.appointmentNumber
                )
              )
            )
        }

        for (const req of requirements) {
          if (!existingByNumber.has(req.appointmentNumber)) {
            await tx.insert(fundingApprovalReportLinks).values({
              fundingApprovalId: savedApprovalId!,
              appointmentNumber: req.appointmentNumber,
              reportType: req.reportType,
              reportTypeId: req.reportTypeId,
              simpleReportId: null,
              updatedAt: now,
            })
          }
        }
      } else {
        await tx
          .delete(fundingApprovalReportLinks)
          .where(eq(fundingApprovalReportLinks.fundingApprovalId, savedApprovalId))
      }

      await recordAudit(tx, {
        practiceId: context.practiceId,
        userId: context.userId,
        clientId: approvalClientId,
        eventType: fundingApprovalId ? "funding_approval.updated" : "funding_approval.created",
        entityType: "funding_approval",
        entityId: savedApprovalId,
      })
    })
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the funding approval")) }
  }

  revalidatePath("/funding/approvals")
  revalidatePath(`/funding/approvals/${savedApprovalId}`)
  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/background`)
  revalidatePath(`/clients/${clientId}/background/interview`)
  return { success: true, fundingApprovalId: savedApprovalId }
}

export async function createUnplacedReferrerPerson(
  clientId: string,
  input: { givenName: string; relationshipToClient: string }
): Promise<{ relationshipRecordId: string } | { error: string }> {
  const context = await requirePractitionerContext()

  const givenName = input.givenName.trim()
  const relationshipToClient = input.relationshipToClient.trim()

  if (!givenName) {
    return { error: enter("a given name") }
  }
  if (
    !(ADDABLE_RELATIONSHIP_ROLES as readonly string[]).includes(
      relationshipToClient
    )
  ) {
    return { error: "Choose a relationship." }
  }

  const [client] = await db
    .select({ clientId: clients.clientId })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) {
    return { error: "Client not found." }
  }

  const orderRows = await db
    .select({ displayOrder: clientRelationshipRecords.displayOrder })
    .from(clientRelationshipRecords)
    .where(
      and(
        eq(clientRelationshipRecords.clientId, clientId),
        eq(clientRelationshipRecords.practiceId, context.practiceId)
      )
    )
  const displayOrder =
    orderRows.reduce((max, row) => Math.max(max, row.displayOrder), -1) + 1

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(clientRelationshipRecords)
      .values({
        clientId,
        practiceId: context.practiceId,
        givenName,
        relationshipToClient: relationshipToClient as RelationshipToClient,
        displayOrder,
        placementReview: "unplaced",
        updatedAt: new Date(),
      })
      .returning({
        relationshipRecordId: clientRelationshipRecords.relationshipRecordId,
      })
    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId: clientId,
      eventType: "client_relationship.created",
      entityType: "client_relationship",
      entityId: row.relationshipRecordId,
    })
    return row
  })

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/background`)
  revalidatePath(`/clients/${clientId}/background/interview`)

  return { relationshipRecordId: created.relationshipRecordId }
}

export async function getFundingApprovalsForDropdown(clientId: string) {
  const context = await requirePractitionerContext()

  const rows = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      approvalTypeName: fundingApprovalTypes.name,
      appointmentsApproved: fundingApprovals.appointmentsApproved,
      approvalStatus: fundingApprovals.approvalStatus,
      claimTypeId: claims.claimTypeId,
    })
    .from(fundingApprovals)
    .leftJoin(
      fundingApprovalTypes,
      eq(
        fundingApprovals.fundingApprovalTypeId,
        fundingApprovalTypes.fundingApprovalTypeId
      )
    )
    .leftJoin(claims, eq(fundingApprovals.claimId, claims.claimId))
    .where(
      and(
        eq(fundingApprovals.clientId, clientId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .orderBy(desc(fundingApprovals.startDate))

  return Promise.all(
    rows.map(async (row) => {
      const attended = await countAppointmentsAttended(row.fundingApprovalId)
      const typeName = row.approvalTypeName ?? "Funding approval"
      return {
        fundingApprovalId: row.fundingApprovalId,
        label: formatApprovalDropdownLabel(
          typeName,
          attended,
          row.appointmentsApproved
        ),
        approvalStatus: row.approvalStatus,
        claimTypeId: row.claimTypeId,
        isInactive:
          row.approvalStatus === "expired" ||
          row.approvalStatus === "exhausted",
      }
    })
  )
}

export async function getFundingApprovalTypesForForm(practiceId: string) {
  const types = await getFundingApprovalTypes(practiceId)

  return Promise.all(
    types.map(async (type) => {
      const detail = await getFundingApprovalTypeById(
        practiceId,
        type.fundingApprovalTypeId
      )
      return {
        fundingApprovalTypeId: type.fundingApprovalTypeId,
        name: type.name,
        claimTypeId: type.claimTypeId,
        durationMonths: type.durationMonths,
        appointmentsApproved: type.appointmentsApproved,
        reports: detail?.reports ?? [],
      }
    })
  )
}

export async function getClaimsForClientDropdown(
  clientId: string,
  claimTypeId?: string | null
) {
  const context = await requirePractitionerContext()

  const conditions = [
    eq(claims.clientId, clientId),
    eq(claims.practiceId, context.practiceId),
    eq(claims.isActive, true),
  ]

  if (claimTypeId) {
    conditions.push(eq(claims.claimTypeId, claimTypeId))
  }

  return db
    .select({
      claimId: claims.claimId,
      claimTypeId: claims.claimTypeId,
      claimTypeName: claimTypes.claimTypeName,
      claimTypeCode: claimTypes.code,
      startDate: claims.startDate,
      endDate: claims.endDate,
    })
    .from(claims)
    .innerJoin(claimTypes, eq(claims.claimTypeId, claimTypes.claimTypeId))
    .where(and(...conditions))
    .orderBy(desc(claims.startDate))
}

export async function getReferrersForDropdown(practiceId: string) {
  await verifyPracticeId(practiceId)

  const rows = await db
    .select({
      professionalId: professionals.professionalId,
      title: professionals.title,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      professionName: professions.professionName,
      organisationName: professionalOrganisations.organisationName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .leftJoin(
      professionalOrganisationLinks,
      and(
        eq(
          professionalOrganisationLinks.professionalId,
          professionals.professionalId
        ),
        eq(professionalOrganisationLinks.isActive, true)
      )
    )
    .leftJoin(
      professionalOrganisations,
      eq(
        professionalOrganisationLinks.organisationId,
        professionalOrganisations.organisationId
      )
    )
    .where(
      and(
        eq(professionals.practiceId, practiceId),
        eq(professionals.isActive, true)
      )
    )
    .orderBy(asc(professionals.lastName), asc(professionals.firstName))

  const byProfessional = new Map<
    string,
    {
      professionalId: string
      title: string | null
      firstName: string
      lastName: string
      professionName: string | null
      organisationName: string | null
    }
  >()

  for (const row of rows) {
    if (!byProfessional.has(row.professionalId)) {
      byProfessional.set(row.professionalId, {
        professionalId: row.professionalId,
        title: row.title,
        firstName: row.firstName,
        lastName: row.lastName,
        professionName: row.professionName,
        organisationName: row.organisationName,
      })
    }
  }

  return Array.from(byProfessional.values())
}

export async function deleteClaimType(
  claimTypeId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "claim_type",
    id: claimTypeId,
    practiceId,
    unable: couldNot("delete", "the claim type"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) return { error: result.error ?? couldNot("delete", "the claim type") }

  revalidatePath("/funding/claim-types")
  revalidatePath(`/funding/claim-types/${claimTypeId}`)
  redirect("/funding/claim-types")
}

export async function deleteFundingApprovalType(
  fundingApprovalTypeId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "funding_approval_type",
    id: fundingApprovalTypeId,
    practiceId,
    unable: couldNot("delete", "the funding approval type"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? couldNot("delete", "the funding approval type") }
  }

  revalidatePath("/funding/approval-types")
  revalidatePath(`/funding/approval-types/${fundingApprovalTypeId}`)
  redirect("/funding/approval-types")
}

export async function deleteClaim(
  claimId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "claim",
    id: claimId,
    practiceId,
    unable: couldNot("delete", "the claim"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) return { error: result.error ?? couldNot("delete", "the claim") }

  revalidatePath("/funding/claims")
  revalidatePath(`/funding/claims/${claimId}`)
  redirect("/funding/claims")
}

export async function deleteFundingApproval(
  fundingApprovalId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "funding_approval",
    id: fundingApprovalId,
    practiceId,
    unable: couldNot("delete", "the funding approval"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? couldNot("delete", "the funding approval") }
  }

  revalidatePath("/funding/approvals")
  revalidatePath(`/funding/approvals/${fundingApprovalId}`)
  redirect("/funding/approvals")
}

/**
 * Attach a referral/approval that has no claim to one of the client's claims.
 * Verifies the approval and claim both belong to the same client and practice.
 * Nothing is written until this action runs (Save).
 */
export async function attachFundingApprovalToClaim(
  _prevState: FundingFormState,
  formData: FormData
): Promise<FundingFormState> {
  const context = await requirePractitionerContext()

  const clientId = String(formData.get("client_id") ?? "").trim()
  const fundingApprovalId = String(
    formData.get("funding_approval_id") ?? ""
  ).trim()
  const claimId = String(formData.get("claim_id") ?? "").trim()

  if (!clientId || !fundingApprovalId || !claimId) {
    return { error: "Choose a claim to attach." }
  }

  const [approval] = await db
    .select({
      fundingApprovalId: fundingApprovals.fundingApprovalId,
      clientId: fundingApprovals.clientId,
      claimId: fundingApprovals.claimId,
    })
    .from(fundingApprovals)
    .where(
      and(
        eq(fundingApprovals.fundingApprovalId, fundingApprovalId),
        eq(fundingApprovals.clientId, clientId),
        eq(fundingApprovals.practiceId, context.practiceId),
        eq(fundingApprovals.isActive, true)
      )
    )
    .limit(1)

  if (!approval) {
    return { error: "Referral or funding approval not found for this client." }
  }

  const [claim] = await db
    .select({
      claimId: claims.claimId,
      clientId: claims.clientId,
    })
    .from(claims)
    .where(
      and(
        eq(claims.claimId, claimId),
        eq(claims.clientId, clientId),
        eq(claims.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!claim) {
    return { error: "Claim not found for this client." }
  }

  await db.transaction(async (tx) => {
    await tx
      .update(fundingApprovals)
      .set({ claimId, updatedAt: new Date() })
      .where(
        and(
          eq(fundingApprovals.fundingApprovalId, fundingApprovalId),
          eq(fundingApprovals.practiceId, context.practiceId),
          eq(fundingApprovals.clientId, clientId)
        )
      )
    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId: clientId,
      eventType: "funding_approval.updated",
      entityType: "funding_approval",
      entityId: fundingApprovalId,
    })
  })

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/claims`)
  revalidatePath(`/funding/approvals/${fundingApprovalId}`)
  revalidatePath(`/funding/claims/${claimId}`)

  return { success: true, fundingApprovalId }
}
