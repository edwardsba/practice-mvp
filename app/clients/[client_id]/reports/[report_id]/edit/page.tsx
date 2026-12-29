import { notFound, redirect } from "next/navigation"
import { and, desc, eq } from "drizzle-orm"

import { ReportForm } from "@/app/clients/[client_id]/reports/new/report-form"
import { deleteReport } from "@/app/clients/[client_id]/reports/[report_id]/edit/actions"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import {
  clients,
  practitionerProfiles,
  practices,
  simpleReports,
  treatmentPlans,
} from "@/db/schema"
import { recordView } from "@/lib/audit/record-opened"
import { getClientFundingApprovalsForReport } from "@/lib/actions/funding"
import { getReportTypes } from "@/lib/actions/report-types"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { loadDocumentPage } from "@/lib/documents/documents"
import { documentHref } from "@/lib/documents/kinds"
import { savesAsDraft } from "@/lib/ui/message-words"
import {
  loadBackgroundInterviewCard,
  loadClientBackground,
  loadLatestBackgroundSelfReport,
} from "@/lib/client-background/load"
import type { BackgroundCheckInput } from "@/lib/client-background/checks"
import { parseReportSnapshot } from "@/lib/reports/snapshot"
import { parseLetterBodyJson } from "@/lib/reports/letter-body-types"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import { suicideAttemptItemsFromJson } from "@/lib/treatment-plans/serialize"
import {
  formatPractitionerFormalName,
  formatPractitionerName,
} from "@/lib/practitioner/format"
import { getSignatureAsDataUrl } from "@/lib/practitioner/signature"

import "@/components/report/report-print.css"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function EditReportPage({
  params,
}: {
  params: Promise<{ client_id: string; report_id: string }>
}) {
  const { client_id: clientId, report_id: reportId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true),
      ),
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const [report] = await db
    .select({
      reportStatus: simpleReports.reportStatus,
      versionNumber: simpleReports.versionNumber,
      previousVersionId: simpleReports.previousVersionId,
      valuesSnapshotJson: simpleReports.valuesSnapshotJson,
      reportTypeId: simpleReports.reportTypeId,
      fundingApprovalId: simpleReports.fundingApprovalId,
      reportRequirementId: simpleReports.reportRequirementId,
      recipientType: simpleReports.recipientType,
      reportDate: simpleReports.reportDate,
      dateRangeStart: simpleReports.dateRangeStart,
      dateRangeEnd: simpleReports.dateRangeEnd,
      clinicalSummaryText: simpleReports.clinicalSummaryText,
      recommendationsText: simpleReports.recommendationsText,
      letterBodyJson: simpleReports.letterBodyJson,
    })
    .from(simpleReports)
    .where(
      and(
        eq(simpleReports.simpleReportId, reportId),
        eq(simpleReports.clientId, clientId),
        eq(simpleReports.practiceId, context.practiceId),
      ),
    )
    .limit(1)

  if (!report) {
    notFound()
  }
  // Edit always works on the one draft (DP-11). A replaced version is only read.
  const page = await loadDocumentPage("report", reportId, context.practiceId)
  if (!page || page.status === "replaced") {
    redirect(documentHref("report", clientId, reportId))
  }
  if (page.draftId) {
    redirect(`${documentHref("report", clientId, page.draftId)}/edit`)
  }

  const snapshot = parseReportSnapshot(report.valuesSnapshotJson)
  if (!snapshot) {
    notFound()
  }

  const initialLetterBodyJson = parseLetterBodyJson(report.letterBodyJson)
  const snapshotForForm = initialLetterBodyJson
    ? { ...snapshot, letterBodyJson: initialLetterBodyJson }
    : snapshot

  const [fundingApprovals, reportTypes, practitioner, practice] =
    await Promise.all([
      getClientFundingApprovalsForReport(clientId, context.practiceId),
      getReportTypes(context.practiceId),
      db
        .select({
          title: practitionerProfiles.title,
          firstName: practitionerProfiles.firstName,
          preferredName: practitionerProfiles.preferredName,
          lastName: practitionerProfiles.lastName,
          reportSignature: practitionerProfiles.reportSignature,
          signatureImagePath: practitionerProfiles.signatureImagePath,
        })
        .from(practitionerProfiles)
        .where(
          eq(
            practitionerProfiles.practitionerProfileId,
            context.practitionerProfileId,
          ),
        )
        .limit(1)
        .then((rows) => rows[0] ?? null),
      db
        .select({
          practiceName: practices.practiceName,
          practiceAddress: practices.address,
        })
        .from(practices)
        .where(eq(practices.practiceId, context.practiceId))
        .limit(1)
        .then((rows) => rows[0] ?? null),
    ])

  if (!practitioner || !practice) {
    notFound()
  }

  const signatureDataUrl = practitioner.signatureImagePath
    ? await getSignatureAsDataUrl(practitioner.signatureImagePath)
    : null

  const [activePlan, activeCrisisPlan] = await Promise.all([
    db
      .select({
        therapeuticTarget: treatmentPlans.therapeuticTarget,
        smartGoalsJson: treatmentPlans.smartGoalsJson,
        ongoingAssessmentsJson: treatmentPlans.ongoingAssessmentsJson,
        suicideAttemptsJson: treatmentPlans.suicideAttemptsJson,
      })
      .from(treatmentPlans)
      .where(
        and(
          eq(treatmentPlans.clientId, clientId),
          eq(treatmentPlans.practiceId, context.practiceId),
          eq(treatmentPlans.isActive, true),
        ),
      )
      .orderBy(desc(treatmentPlans.versionNumber))
      .limit(1)
      .then((rows) => rows[0] ?? null),
    loadActiveCrisisPlanSummary(clientId, context.practiceId),
  ])

  const therapeuticTarget = activePlan?.therapeuticTarget ?? null
  // Report's own internal field name (behaviouralTargets) is unchanged — this just
  // fixes the read from the treatment plan, which renamed its column to
  // smartGoalsJson (2026-09 layout update).
  const behaviouralTargets =
    (activePlan?.smartGoalsJson as { items?: string[] } | null)?.items ?? []
  const assistEnabled =
    (activePlan?.ongoingAssessmentsJson as { assist?: boolean } | null)
      ?.assist ?? false
  const suicideAttempts = suicideAttemptItemsFromJson(
    activePlan?.suicideAttemptsJson,
  )
  const crisisPlanDate = activeCrisisPlan?.dateOfPlan ?? null

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const isFinalised = report.reportStatus === "finalised"
  const existingDraftReportId = isFinalised ? null : reportId
  const previousVersionId = isFinalised ? reportId : report.previousVersionId
  const showBackgroundNotice =
    !isFinalised && snapshot.templateKey === "background_report"
  let backgroundCheckInput: BackgroundCheckInput | null = null
  if (showBackgroundNotice) {
    const [background, interview, selfReport] = await Promise.all([
      loadClientBackground(clientId, context.practiceId),
      loadBackgroundInterviewCard(clientId, context.practiceId),
      loadLatestBackgroundSelfReport(clientId, context.practiceId),
    ])
    if (background) {
      backgroundCheckInput = {
        data: background,
        numberOfChildren:
          selfReport?.answers.familyHome.numberOfChildren ?? null,
        screening: interview?.latest?.screening ?? null,
        // Card agent will load from funding; keep quiet until then when snapshot already has referral.
        referralRecorded: Boolean(
          snapshot.background?.referral?.referrer ||
            snapshot.background?.referral?.referralSource,
        ),
      }
    }
  }

  recordView(context, {
    clientId,
    eventType: "report.viewed",
    entityType: "simple_report",
    entityId: reportId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/reports/[report_id]/edit">
        <PageHeader
          page="/clients/[client_id]/reports/[report_id]/edit"
          data={{ clientId, clientName, reportId }}
          kicker="Edit report"
          title={clientName}
          summary={isFinalised ? savesAsDraft(page.versionNumber) : page.summary}
        />

        <ReportForm
          clientId={clientId}
          fundingApprovals={fundingApprovals}
          reportTypes={reportTypes}
          initialFundingApprovalId={report.fundingApprovalId ?? null}
          initialRequirementId={report.reportRequirementId ?? null}
          initialReportTypeId={report.reportTypeId ?? null}
          initialReportDate={
            report.reportDate ? String(report.reportDate) : undefined
          }
          initialRecipientType={report.recipientType ?? "client"}
          initialSelectedAppointmentIds={snapshot.selectedAppointmentIds ?? []}
          initialDateRangeStart={
            report.dateRangeStart ? String(report.dateRangeStart) : undefined
          }
          initialDateRangeEnd={
            report.dateRangeEnd ? String(report.dateRangeEnd) : undefined
          }
          initialClinicalSummary={report.clinicalSummaryText ?? ""}
          initialRecommendations={report.recommendationsText ?? ""}
          initialLetterBodyJson={initialLetterBodyJson}
          initialSnapshot={{
            client: snapshotForForm.client,
            practitioner: {
              title: practitioner.title,
              fullName: formatPractitionerName(practitioner),
              displayName: formatPractitionerFormalName(practitioner),
              signatureDataUrl,
            },
            practice: {
              practiceName: practice.practiceName,
              practiceAddress: practice.practiceAddress ?? null,
            },
            recipient: snapshotForForm.recipient,
            fundingApproval: snapshotForForm.fundingApproval,
            therapeuticTarget: snapshotForForm.therapeuticTarget ?? null,
            behaviouralTargets: snapshotForForm.behaviouralTargets ?? [],
            assistEnabled: snapshotForForm.assistEnabled ?? false,
            suicideAttempts: snapshotForForm.suicideAttempts ?? [],
            crisisPlanDate: snapshotForForm.crisisPlanDate ?? null,
            background: snapshot.background,
            backgroundOmissions: snapshot.backgroundOmissions ?? [],
          }}
          backgroundCheckInput={backgroundCheckInput}
          showBackgroundNotice={showBackgroundNotice}
          existingDraftReportId={existingDraftReportId}
          previousVersionId={previousVersionId}
          openedSavedAt={page.savedAt}
          therapeuticTarget={therapeuticTarget}
          behaviouralTargets={behaviouralTargets}
          assistEnabled={assistEnabled}
          suicideAttempts={suicideAttempts}
          crisisPlanDate={crisisPlanDate}
          navPage="/clients/[client_id]/reports/[report_id]/edit"
          navData={{ clientId, clientName, reportId }}
          cancelHref={`/clients/${clientId}/reports/${reportId}`}
        />

        {!isFinalised ? (
          <EntityDeleteSection
            kind="report"
            id={reportId}
            deleteAction={deleteReport.bind(null, reportId, context.practiceId)}
          />
        ) : null}
      </PageBody>
    </AppShell>
  )
}
