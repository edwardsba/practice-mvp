import { notFound } from "next/navigation"
import { Suspense } from "react"
import { and, eq } from "drizzle-orm"

import { ClientSummaryPanel } from "@/app/clients/[client_id]/client-summary-menu"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { ClientAgreementCard } from "@/components/clients/client-agreement-card"
import { ClientContactDetailsCard } from "@/components/clients/client-contact-details-card"
import { ClientPanel } from "@/components/clients/client-panel"
import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  RecordCard,
  ValueLink,
} from "@/components/shared/details"
import { agreementCardModel } from "@/lib/agreement/card-state"
import {
  clientNeedsAgreement,
  loadCurrentAgreementVersion,
  loadLatestAcceptance,
} from "@/lib/agreement/load"
import { ClientStatusControl } from "@/components/clients/client-status-control"
import { ReferralFundingQuickView } from "@/components/clients/referral-funding-quick-view"
import { AppShell } from "@/components/app-shell"
import { BackButton } from "@/components/ui/back-button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import { StatusBadge } from "@/components/ui/status-badge"
import { clients } from "@/db/schema"
import { buildSendAssessmentChips } from "@/lib/assessments/battery-defaults"
import { loadLatestAssessmentResultForClient } from "@/lib/assessments/load"
import { loadLatestPractitionerStressorsResult } from "@/lib/assessments/load-stressors"
import { loadSendableAssessments } from "@/lib/assessments/load-sendable-assessments"
import {
  formatAppointmentDate,
  formatAppointmentTime,
} from "@/lib/appointments/format"
import {
  loadNextAppointmentForClient,
  loadAttendanceRiskForClient,
} from "@/lib/appointments/load"
import {
  loadActiveCrisisPlanSummary,
  loadEmergencyContacts,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { loadClientBackground } from "@/lib/client-background/load"
import { emptyIdentity } from "@/lib/client-background/types"
import {
  BACKGROUND_NONE_RECORDED,
  BACKGROUND_NOT_RECORDED,
  buildBackgroundPanelSummary,
} from "@/lib/clients/background-summary"
import { buildEditDetailsHref } from "@/lib/clients/edit-details-panels"
import { formatClientDisplayName } from "@/lib/clients/display-name"
import { formatCrisisPlanSummary } from "@/lib/clients/emergency-details-summary"
import { formatAustralianPhone } from "@/lib/format/phone"
import { buildReferralFundingQuickView } from "@/lib/funding/claims-page"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import {
  STRESSORS_NONE_RECORDED,
  formatStressorsSummary,
} from "@/lib/clients/stressors-summary"
import { loadMedicalContactsForClient } from "@/lib/medical-contacts/load"
import {
  formatMedicalContactLabel,
  resolveMainMedicalContact,
} from "@/lib/medical-contacts/rules"
import {
  ATTENDANCE_RISK_CONFIG,
  CLIENT_STATUS_CONFIG,
} from "@/lib/status"

function formatDate(value: Date | string | null) {
  if (!value) return "—"
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function estimatedLinkExpiry(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select()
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
    notFound()
  }

  const [
    activeTreatmentPlan,
    activeCrisisPlan,
    emailContext,
    nextAppointment,
    claimsPage,
    attendanceRisk,
    latestAsq,
    latestPsf,
    latestStressors,
    background,
    medicalContacts,
    sendableAssessments,
  ] = await Promise.all([
    loadActiveTreatmentPlanSummary(clientId, context.practiceId),
    loadActiveCrisisPlanSummary(clientId, context.practiceId),
    getQuestionnaireEmailContext(
      context.practiceId,
      context.practitionerProfileId
    ),
    loadNextAppointmentForClient(clientId, context.practiceId),
    loadClaimsPageForClient(clientId),
    loadAttendanceRiskForClient(clientId, context.practiceId),
    loadLatestAssessmentResultForClient(clientId, context.practiceId, "ASQ"),
    loadLatestAssessmentResultForClient(clientId, context.practiceId, "PSF"),
    loadLatestPractitionerStressorsResult(clientId, context.practiceId),
    loadClientBackground(clientId, context.practiceId),
    loadMedicalContactsForClient(clientId, context.practiceId),
    loadSendableAssessments(),
  ])

  const stressorsLine = formatStressorsSummary(latestStressors)

  const referralQuickViewLines = buildReferralFundingQuickView(
    claimsPage?.model ?? {
      referralsWithoutClaim: [],
      activeClaims: [],
      inactiveClaims: [],
      calendarYear: new Date().getFullYear(),
    }
  )

  const clientEmail = client.email?.trim() || null
  const estimatedExpiry = estimatedLinkExpiry()
  const questionnaireTemplateVariables = emailContext
    ? buildTemplateVariablesFromLinkResponse({
        clientFirstName: client.firstName,
        practiceName: emailContext.practiceName,
        practitionerName: emailContext.practitionerName,
        expiresAt: estimatedExpiry,
      })
    : null

  const defaultBatteryAssessments = buildSendAssessmentChips(
    sendableAssessments,
    activeTreatmentPlan?.ongoingAssessmentsJson,
    activeTreatmentPlan?.smartGoalItems ?? []
  )

  const [currentAgreement, latestAgreementAcceptance, needsAgreement] =
    await Promise.all([
      loadCurrentAgreementVersion(context.practiceId),
      loadLatestAcceptance(clientId, context.practiceId),
      clientNeedsAgreement(clientId, context.practiceId),
    ])
  const agreementCard = agreementCardModel(
    currentAgreement
      ? {
          currentVersionNumber: currentAgreement.versionNumber,
          currentIsDraft: currentAgreement.isDraft,
          currentAccepted: !needsAgreement,
          latestAcceptance: latestAgreementAcceptance
            ? {
                agreementAcceptanceId:
                  latestAgreementAcceptance.agreementAcceptanceId,
                versionNumber: latestAgreementAcceptance.versionNumber,
                acceptedAt: latestAgreementAcceptance.acceptedAt,
              }
            : null,
        }
      : null
  )
  const agreementSendChips = defaultBatteryAssessments.map((chip) => ({
    ...chip,
    selected: chip.code.toUpperCase() === "AGREEMENT",
  }))

  let emergencyContacts: Awaited<ReturnType<typeof loadEmergencyContacts>> = []
  try {
    emergencyContacts = await loadEmergencyContacts(
      clientId,
      context.practiceId
    )
  } catch {
    emergencyContacts = []
  }

  const backgroundPanel = buildBackgroundPanelSummary(background)
  const mainMedicalContact = resolveMainMedicalContact(medicalContacts)
  const mainGpLine = mainMedicalContact
    ? [
        formatMedicalContactLabel(mainMedicalContact.professional),
        mainMedicalContact.organisationName?.trim(),
      ]
        .filter(Boolean)
        .join(" · ")
    : null
  const medication = background?.medication
  const supervisorIds = medication?.supervisingProfessionalIds ?? []
  const supervisorNames = supervisorIds
    .map((id) => {
      const row = medicalContacts.find((contact) => contact.professionalId === id)
      return row ? formatMedicalContactLabel(row.professional) : null
    })
    .filter((name): name is string => Boolean(name))
  const crisisPlanLabel = formatCrisisPlanSummary(activeCrisisPlan)

  const treatmentPlanHref = activeTreatmentPlan
    ? `/clients/${clientId}/treatment-plan/${activeTreatmentPlan.treatmentPlanId}`
    : `/clients/${clientId}/treatment-plan/new`

  const smartGoalsCount = activeTreatmentPlan?.smartGoalItems.length ?? 0
  const clientName = formatClientDisplayName(
    client.firstName,
    client.preferredName,
    client.lastName
  )

  return (
    <AppShell>
      <div className="mb-6">
        <BackButton
          page="/clients/[client_id]"
          data={{ clientId, clientName }}
        />
      </div>
      <EntityPageHeader
        kicker="Client details"
        name={clientName}
        subheading={`Date of birth: ${formatDate(client.dateOfBirth)}`}
        badge={
          <StatusBadge
            status={client.clientStatus}
            statusMap={CLIENT_STATUS_CONFIG}
          />
        }
      />

      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <ClientSummaryPanel
          clientId={clientId}
          clientEmail={clientEmail}
          practiceId={context.practiceId}
          practitionerProfileId={context.practitionerProfileId}
          templateVariables={questionnaireTemplateVariables}
          defaultAssessments={defaultBatteryAssessments}
        >
          <DetailList>
            <DetailLine
              label="Client status"
              value={
                <ClientStatusControl
                  clientId={clientId}
                  currentStatus={client.clientStatus}
                />
              }
            />
            <DetailLine
              label="Next appointment"
              value={
                nextAppointment ? (
                  <ValueLink href={`/appointments/${nextAppointment.appointmentId}`}>
                    {formatAppointmentDate(nextAppointment.appointmentDate)} at{" "}
                    {formatAppointmentTime(nextAppointment.appointmentTime)}
                    {nextAppointment.location?.trim()
                      ? ` — ${nextAppointment.location.trim()}`
                      : ""}
                  </ValueLink>
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Attendance"
              value={
                <StatusBadge
                  status={attendanceRisk.tier}
                  statusMap={ATTENDANCE_RISK_CONFIG}
                />
              }
            />
            <LongTextValue label="Notes">{client.notes}</LongTextValue>
          </DetailList>
        </ClientSummaryPanel>

        <ClientContactDetailsCard
          clientId={clientId}
          contact={{
            firstName: client.firstName,
            preferredName: client.preferredName,
            lastName: client.lastName,
            dateOfBirth: client.dateOfBirth,
            email: client.email,
            phone: client.phone,
            address: client.address,
            commsOptOut: client.commsOptOut,
            reminderOptOut: client.reminderOptOut,
            preSessionOptOut: client.preSessionOptOut,
            postSessionOptOut: client.postSessionOptOut,
            adminCommsOptOut: client.adminCommsOptOut,
            onlineBookingPermitted: client.onlineBookingPermitted,
          }}
          identity={background?.demographics.identity ?? emptyIdentity()}
        />

        {agreementCard ? (
          <ClientAgreementCard
            model={agreementCard}
            practiceId={context.practiceId}
            clientId={clientId}
            clientEmail={client.email?.trim() || null}
            practitionerProfileId={context.practitionerProfileId}
            templateVariables={questionnaireTemplateVariables}
            agreementChips={agreementSendChips}
          />
        ) : null}

        <ClientPanel
          title="Emergency details"
          control="edit"
          openHref={buildEditDetailsHref(clientId, "emergency")}
        >
          {emergencyContacts.length === 0 ? (
            <DetailList>
              <DetailLine
                label="Emergency contacts"
                value={<EmptyValue list />}
              />
            </DetailList>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Emergency contacts</p>
              {emergencyContacts.map((contact) => (
                <RecordCard
                  key={contact.contactId}
                  name={contact.name}
                  facts={[
                    contact.role,
                    contact.phone?.trim()
                      ? formatAustralianPhone(contact.phone)
                      : null,
                    contact.email,
                  ]}
                />
              ))}
            </div>
          )}
          <DetailList>
            <DetailLine
              label="Main GP"
              value={mainGpLine ?? <EmptyValue />}
            />
            <DetailLine
              label="Prescribing doctor"
              value={
                supervisorNames.length > 0 ? (
                  <AnswerList items={supervisorNames} />
                ) : medication?.takingMedication === "no" ? (
                  "No medication"
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Crisis plan"
              value={
                activeCrisisPlan ? (
                  <ValueLink
                    href={`/clients/${clientId}/crisis-plan/${activeCrisisPlan.crisisPlanId}`}
                  >
                    {crisisPlanLabel}
                  </ValueLink>
                ) : (
                  <EmptyValue />
                )
              }
              action={
                activeCrisisPlan ? undefined : (
                  <ValueLink href={`/clients/${clientId}/crisis-plan/new`}>
                    Create crisis plan
                  </ValueLink>
                )
              }
            />
            <DetailLine
              label="Risk"
              value={
                latestAsq ? (
                  <span>
                    ASQ · {formatDate(latestAsq.assessmentDate)}
                    {latestAsq.score != null ? ` · ${latestAsq.score}` : ""}
                    {latestAsq.severity ? ` · ${latestAsq.severity}` : ""}
                  </span>
                ) : (
                  <EmptyValue />
                )
              }
            />
          </DetailList>
        </ClientPanel>

        <ClientPanel
          title="Referrals and funding"
          control="open"
          openHref={`/clients/${clientId}/claims`}
          openLabel="Open ›"
        >
          <ReferralFundingQuickView
            clientId={clientId}
            lines={referralQuickViewLines}
          />
        </ClientPanel>

        <ClientPanel
          title="Background and history"
          control="open"
          openHref={`/clients/${clientId}/background`}
        >
          <DetailList>
            {(
              [
                ["Relationship", backgroundPanel.relationship, false],
                ["Children", backgroundPanel.children, false],
                ["Living situation", backgroundPanel.livingSituation, false],
                ["Occupation", backgroundPanel.occupation, false],
                ["History", backgroundPanel.history, true],
                ["Intake interview", backgroundPanel.intakeInterview, false],
              ] as const
            ).map(([label, value, list]) => (
              <DetailLine
                key={label}
                label={label}
                value={
                  value === BACKGROUND_NOT_RECORDED || value === BACKGROUND_NONE_RECORDED ? (
                    <EmptyValue list={list} />
                  ) : (
                    value
                  )
                }
              />
            ))}
          </DetailList>
        </ClientPanel>

        <ClientPanel
          title="Diagnosis and treatment plan"
          control="open"
          openHref={treatmentPlanHref}
          openLabel={activeTreatmentPlan ? "Open ›" : "Create ›"}
        >
          <DetailList>
            <DetailLine
              label="Diagnosis"
              value={
                <span className="font-normal text-muted-foreground">
                  Diagnosis — coming soon
                </span>
              }
            />
            {activeTreatmentPlan ? (
              <>
                <DetailLine
                  label="Therapeutic target"
                  value={
                    activeTreatmentPlan.therapeuticTarget?.trim() || (
                      <EmptyValue />
                    )
                  }
                />
                <DetailLine
                  label="SMART goals"
                  value={
                    smartGoalsCount > 0 ? (
                      `${smartGoalsCount} goal${smartGoalsCount === 1 ? "" : "s"}`
                    ) : (
                      <EmptyValue list />
                    )
                  }
                />
              </>
            ) : (
              <DetailLine label="Treatment plan" value={<EmptyValue />} />
            )}
          </DetailList>
        </ClientPanel>

        {/* Progress panel is a holding area for now; full Progress design comes later. */}
        <ClientPanel
          title="Progress"
          control="open"
          openHref={`/clients/${clientId}/assessments/feedback`}
        >
          <DetailList>
            <DetailLine
              label="Feedback"
              value={
                latestPsf ? (
                  <span>
                    PSF · {formatDate(latestPsf.assessmentDate)}
                    {latestPsf.severity ? ` · ${latestPsf.severity}` : ""}
                  </span>
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Stressors"
              value={
                stressorsLine === STRESSORS_NONE_RECORDED ? (
                  <EmptyValue list />
                ) : (
                  stressorsLine
                )
              }
            />
          </DetailList>
          <p className="mt-3 text-xs text-muted-foreground">
            Holding area for now. The full Progress design comes later.
          </p>
        </ClientPanel>
      </div>
      <Suspense fallback={null}>
        <AppointmentPanelHost practiceId={context.practiceId} />
      </Suspense>
    </AppShell>
  )
}
