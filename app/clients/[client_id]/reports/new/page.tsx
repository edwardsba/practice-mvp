import { notFound } from "next/navigation"
import { and, desc, eq } from "drizzle-orm"

import { ReportForm } from "@/app/clients/[client_id]/reports/new/report-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  clients,
  practitionerProfiles,
  practices,
  treatmentPlans,
} from "@/db/schema"
import { getClientFundingApprovalsForReport } from "@/lib/actions/funding"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import { getReportTypes } from "@/lib/actions/report-types"
import { listSageSrDiagnosticReportInstanceOptions } from "@/lib/assessment-summary/list-sage-sr-diagnostic-report-instance-options"
import {
  formatPractitionerFormalName,
  formatPractitionerName,
} from "@/lib/practitioner/format"
import { getSignatureAsDataUrl } from "@/lib/practitioner/signature"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { suicideAttemptItemsFromJson } from "@/lib/treatment-plans/serialize"

import "@/components/report/report-print.css"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function NewReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{
    fundingApprovalId?: string
    reportRequirementId?: string
  }>
}) {
  const { client_id: clientId } = await params
  const {
    fundingApprovalId: initialFundingApprovalId,
    reportRequirementId: initialRequirementId,
  } = await searchParams
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
      preferredName: clients.preferredName,
      dateOfBirth: clients.dateOfBirth,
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

  const [practitioner] = await db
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

  const [practice] = await db
    .select({
      practiceName: practices.practiceName,
      practiceAddress: practices.address,
    })
    .from(practices)
    .where(eq(practices.practiceId, context.practiceId))
    .limit(1)

  if (!practitioner || !practice) {
    notFound()
  }

  const [fundingApprovals, reportTypes, sageSrInstanceOptions] =
    await Promise.all([
      getClientFundingApprovalsForReport(clientId, context.practiceId),
      getReportTypes(context.practiceId),
      listSageSrDiagnosticReportInstanceOptions(clientId, context.practiceId),
    ])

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

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/reports/new">
        <div className="no-print">
          <PageHeader
            page="/clients/[client_id]/reports/new"
            data={{ clientId, clientName }}
            kicker="New report"
            title={asTyped(clientName)}
          />
        </div>

        <ReportForm
          clientId={clientId}
          fundingApprovals={fundingApprovals}
          reportTypes={reportTypes}
          sageSrInstanceOptions={sageSrInstanceOptions}
          initialFundingApprovalId={initialFundingApprovalId ?? null}
          initialRequirementId={initialRequirementId ?? null}
          initialSnapshot={{
            client: {
              firstName: client.firstName,
              lastName: client.lastName,
              dateOfBirth: client.dateOfBirth,
            },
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
            recipient: null,
            fundingApproval: null,
            therapeuticTarget: null,
            behaviouralTargets: [],
            assistEnabled: false,
            suicideAttempts: [],
            crisisPlanDate: null,
          }}
          existingDraftReportId={null}
          previousVersionId={null}
          therapeuticTarget={therapeuticTarget}
          behaviouralTargets={behaviouralTargets}
          assistEnabled={assistEnabled}
          suicideAttempts={suicideAttempts}
          crisisPlanDate={crisisPlanDate}
          navPage="/clients/[client_id]/reports/new"
          navData={{ clientId, clientName }}
          cancelHref={`/clients/${clientId}/reports`}
        />
      </PageBody>
    </AppShell>
  )
}
