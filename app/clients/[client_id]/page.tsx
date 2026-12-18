import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { and, eq } from "drizzle-orm"

import { ClientSummaryPanel } from "@/app/clients/[client_id]/client-summary-menu"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { ClientAgreementCard } from "@/components/clients/client-agreement-card"
import { ClientContactDetailsCard } from "@/components/clients/client-contact-details-card"
import {
  ClientPanel,
  ClientPanelField,
  ClientPanelFields,
} from "@/components/clients/client-panel"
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
import { buildBackgroundPanelSummary } from "@/lib/clients/background-summary"
import { buildEditDetailsHref } from "@/lib/clients/edit-details-panels"
import { formatClientDisplayName } from "@/lib/clients/display-name"
import {
  formatCrisisPlanSummary,
  formatEmergencyContactSummary,
} from "@/lib/clients/emergency-details-summary"
import { formatAustralianPhone } from "@/lib/format/phone"
import { buildReferralFundingQuickView } from "@/lib/funding/claims-page"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import { formatStressorsSummary } from "@/lib/clients/stressors-summary"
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
    : "Not recorded"
  const medication = background?.medication
  const supervisorIds = medication?.supervisingProfessionalIds ?? []
  const supervisorNames = supervisorIds
    .map((id) => {
      const row = medicalContacts.find((contact) => contact.professionalId === id)
      return row ? formatMedicalContactLabel(row.professional) : null
    })
    .filter((name): name is string => Boolean(name))
  const prescribingDoctorLine =
    supervisorNames.length > 0
      ? supervisorNames.join(", ")
      : medication?.takingMedication === "no"
        ? "No medication"
        : "Not recorded"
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
          <ClientPanelFields>
            <ClientPanelField label="Client status">
              <ClientStatusControl
                clientId={clientId}
                currentStatus={client.clientStatus}
              />
            </ClientPanelField>
            <ClientPanelField label="Next appointment">
              {nextAppointment ? (
                <Link
                  href={
                    `/appointments/${nextAppointment.appointmentId}`}
                  className="text-primary hover:underline"
                >
                  {formatAppointmentDate(nextAppointment.appointmentDate)} at{" "}
                  {formatAppointmentTime(nextAppointment.appointmentTime)}
                  {nextAppointment.location?.trim()
                    ? ` — ${nextAppointment.location.trim()}`
                    : ""}
                </Link>
              ) : (
                <span className="font-normal text-muted-foreground">
                  No upcoming appointment
                </span>
              )}
            </ClientPanelField>
            <ClientPanelField label="Attendance">
              <StatusBadge
                status={attendanceRisk.tier}
                statusMap={ATTENDANCE_RISK_CONFIG}
              />
            </ClientPanelField>
            <ClientPanelField label="Notes">
              <div className="max-h-24 overflow-y-auto rounded-md border bg-muted/30 p-2 text-sm font-normal whitespace-pre-wrap">
                {client.notes?.trim() || (
                  <span className="text-muted-foreground">None recorded</span>
                )}
              </div>
            </ClientPanelField>
          </ClientPanelFields>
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
          <ClientPanelFields>
            <ClientPanelField label="Emergency contacts">
              <span
                className={
                  emergencyContacts.length === 0
                    ? "font-normal text-muted-foreground"
                    : "whitespace-pre-line font-normal"
                }
              >
                {formatEmergencyContactSummary(
                  emergencyContacts.map((contact) => ({
                    ...contact,
                    phone: contact.phone?.trim()
                      ? formatAustralianPhone(contact.phone)
                      : contact.phone,
                  }))
                )}
              </span>
            </ClientPanelField>
            <ClientPanelField label="Main GP">
              <span
                className={
                  !mainMedicalContact
                    ? "font-normal text-muted-foreground"
                    : undefined
                }
              >
                {mainGpLine}
              </span>
            </ClientPanelField>
            <ClientPanelField label="Prescribing doctor">
              <span
                className={
                  supervisorNames.length === 0
                    ? "font-normal text-muted-foreground"
                    : undefined
                }
              >
                {prescribingDoctorLine}
              </span>
            </ClientPanelField>
            <ClientPanelField label="Crisis plan">
              {activeCrisisPlan ? (
                <Link
                  href={`/clients/${clientId}/crisis-plan/${activeCrisisPlan.crisisPlanId}`}
                  className="text-primary hover:underline"
                >
                  {crisisPlanLabel}
                </Link>
              ) : (
                <Link
                  href={`/clients/${clientId}/crisis-plan/new`}
                  className="font-normal text-primary hover:underline"
                >
                  Create crisis plan
                </Link>
              )}
            </ClientPanelField>
            <ClientPanelField label="Risk">
              {latestAsq ? (
                <span>
                  ASQ · {formatDate(latestAsq.assessmentDate)}
                  {latestAsq.score != null ? ` · ${latestAsq.score}` : ""}
                  {latestAsq.severity
                    ? ` · ${latestAsq.severity}`
                    : ""}
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">
                  No ASQ on file
                </span>
              )}
            </ClientPanelField>
          </ClientPanelFields>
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
          <ClientPanelFields>
            {(
              [
                ["Relationship", backgroundPanel.relationship],
                ["Children", backgroundPanel.children],
                ["Living situation", backgroundPanel.livingSituation],
                ["Occupation", backgroundPanel.occupation],
                ["History", backgroundPanel.history],
                ["Intake interview", backgroundPanel.intakeInterview],
              ] as const
            ).map(([label, value]) => (
              <ClientPanelField key={label} label={label}>
                <span
                  className={
                    value === "Not recorded" ||
                    value === "None recorded" ||
                    value === "Not yet completed"
                      ? "font-normal text-muted-foreground"
                      : undefined
                  }
                >
                  {value}
                </span>
              </ClientPanelField>
            ))}
          </ClientPanelFields>
        </ClientPanel>

        <ClientPanel
          title="Diagnosis and treatment plan"
          control="open"
          openHref={treatmentPlanHref}
          openLabel={activeTreatmentPlan ? "Open ›" : "Create ›"}
        >
          <ClientPanelFields>
            <ClientPanelField label="Diagnosis">
              <div className="rounded-md border border-dashed border-muted-foreground/40 bg-muted/20 px-3 py-2 text-sm font-normal text-muted-foreground">
                Diagnosis — coming soon
              </div>
            </ClientPanelField>
            {activeTreatmentPlan ? (
              <>
                <ClientPanelField label="Therapeutic target">
                  {activeTreatmentPlan.therapeuticTarget?.trim() || (
                    <span className="font-normal text-muted-foreground">
                      None recorded
                    </span>
                  )}
                </ClientPanelField>
                <ClientPanelField label="SMART goals">
                  {smartGoalsCount > 0 ? (
                    `${smartGoalsCount} goal${smartGoalsCount === 1 ? "" : "s"}`
                  ) : (
                    <span className="font-normal text-muted-foreground">
                      No SMART goals set
                    </span>
                  )}
                </ClientPanelField>
              </>
            ) : (
              <ClientPanelField label="Treatment plan">
                <span className="font-normal text-muted-foreground">
                  No treatment plan
                </span>
              </ClientPanelField>
            )}
          </ClientPanelFields>
        </ClientPanel>

        {/* Progress panel is a holding area for now; full Progress design comes later. */}
        <ClientPanel
          title="Progress"
          control="open"
          openHref={`/clients/${clientId}/assessments/feedback`}
        >
          <ClientPanelFields>
            <ClientPanelField label="Feedback">
              {latestPsf ? (
                <span>
                  PSF · {formatDate(latestPsf.assessmentDate)}
                  {latestPsf.severity
                    ? ` · ${latestPsf.severity}`
                    : ""}
                </span>
              ) : (
                <span className="font-normal text-muted-foreground">
                  No PSF on file
                </span>
              )}
            </ClientPanelField>
            <ClientPanelField label="Stressors">
              <span
                className={
                  stressorsLine === "None recorded"
                    ? "font-normal text-muted-foreground"
                    : "font-normal"
                }
              >
                {stressorsLine}
              </span>
            </ClientPanelField>
          </ClientPanelFields>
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
