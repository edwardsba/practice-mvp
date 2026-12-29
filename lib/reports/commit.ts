import { and, eq } from "drizzle-orm"

import { simpleReports } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { db } from "@/lib/db"
import { currentOf, draftOf, loadVersions } from "@/lib/documents/versions"
import type { ReportSnapshot } from "@/lib/reports/snapshot"
import type { LetterBodyDoc } from "@/lib/reports/letter-body-types"
import { UserMessage } from "@/lib/ui/user-message"

type ReportRowValues = {
  reportType: string
  reportTypeId: string | null
  reportDate: string
  dateRangeStart: string
  dateRangeEnd: string
  snapshot: ReportSnapshot
  clinicalSummaryText: string | null
  recommendationsText: string | null
  letterBodyJson: LetterBodyDoc | null
  recipientType: string | null
  fundingApprovalId: string | null
  reportRequirementId: string | null
}

export async function commitReportDraft({
  clientId,
  practiceId,
  practitionerProfileId,
  userId,
  existingDraftReportId,
  previousVersionId,
  values,
}: {
  clientId: string
  practiceId: string
  practitionerProfileId: string
  userId: string
  existingDraftReportId: string | null
  previousVersionId: string | null
  values: ReportRowValues
}): Promise<{ simpleReportId: string }> {
  const now = new Date()

  if (existingDraftReportId) {
    await db.transaction(async (tx) => {
      const [saved] = await tx
        .update(simpleReports)
        .set({
          reportType: values.reportType,
          reportTypeId: values.reportTypeId,
          reportDate: values.reportDate,
          dateRangeStart: values.dateRangeStart,
          dateRangeEnd: values.dateRangeEnd,
          valuesSnapshotJson: values.snapshot,
          clinicalSummaryText: values.clinicalSummaryText,
          recommendationsText: values.recommendationsText,
          letterBodyJson: values.letterBodyJson,
          recipientType: values.recipientType,
          fundingApprovalId: values.fundingApprovalId,
          reportRequirementId: values.reportRequirementId,
          updatedAt: now,
        })
        .where(
          and(
            eq(simpleReports.simpleReportId, existingDraftReportId),
            eq(simpleReports.practiceId, practiceId),
            eq(simpleReports.reportStatus, "draft")
          )
        )
        .returning({ simpleReportId: simpleReports.simpleReportId })
      if (!saved) throw new UserMessage("This report has been finalised. Open it and tap Edit to correct it.")
      await recordAudit(tx, {
        practiceId,
        userId,
        clientId,
        eventType: "report.updated",
        entityType: "simple_report",
        entityId: existingDraftReportId,
      })
    })

    return { simpleReportId: existingDraftReportId }
  }

  let newReportId!: string

  await db.transaction(async (tx) => {
    let versionNumber = 1
    if (previousVersionId) {
      // Two saves at once wait for each other here, so there is never a second draft.
      const [previous] = await tx
        .select({ versionNumber: simpleReports.versionNumber })
        .from(simpleReports)
        .where(
          and(
            eq(simpleReports.simpleReportId, previousVersionId),
            eq(simpleReports.practiceId, practiceId)
          )
        )
        .for("update")
      const versions = await loadVersions("report", { id: previousVersionId, clientId }, practiceId, tx)
      if (!previous || currentOf(versions)?.id !== previousVersionId || draftOf(versions)) {
        throw new UserMessage("Another version of this report has been started. Open it from the report's page.")
      }
      versionNumber = previous.versionNumber + 1
    }

    const [inserted] = await tx
      .insert(simpleReports)
      .values({
        clientId,
        practiceId,
        practitionerProfileId,
        reportType: values.reportType,
        reportTypeId: values.reportTypeId,
        reportDate: values.reportDate,
        dateRangeStart: values.dateRangeStart,
        dateRangeEnd: values.dateRangeEnd,
        valuesSnapshotJson: values.snapshot,
        clinicalSummaryText: values.clinicalSummaryText,
        recommendationsText: values.recommendationsText,
        letterBodyJson: values.letterBodyJson,
        reportStatus: "draft",
        recipientType: values.recipientType,
        fundingApprovalId: values.fundingApprovalId,
        reportRequirementId: values.reportRequirementId,
        versionNumber,
        isCurrentVersion: !previousVersionId,
        previousVersionId,
      })
      .returning({ simpleReportId: simpleReports.simpleReportId })

    newReportId = inserted.simpleReportId

    await recordAudit(tx, {
      practiceId,
      userId,
      clientId,
      eventType: "report.created",
      entityType: "simple_report",
      entityId: inserted.simpleReportId,
    })
  })

  return { simpleReportId: newReportId }
}
