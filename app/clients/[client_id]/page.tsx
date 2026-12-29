import { notFound } from "next/navigation"
import { Suspense } from "react"
import { and, eq } from "drizzle-orm"

import { ClientSummaryPanel } from "@/app/clients/[client_id]/client-summary-menu"
import { AppointmentPanelHost } from "@/components/appointments/appointment-panel-host"
import { ClientAgreementCard } from "@/components/clients/client-agreement-card"
import { ClientContactDetailsCard } from "@/components/clients/client-contact-details-card"
import { CardCornerLink, CardEditLink } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import { EmergencyContacts } from "@/components/emergency-contacts/emergency-contacts"
import { TreatingProfessionals } from "@/components/medical-contacts/treating-professionals"
import {
  DetailLine,
  DetailList,
  DetailStack,
  EmptyValue,
  LongTextValue,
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
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/ui/status-badge"
import { clients } from "@/db/schema"
import { buildSendAssessmentChips } from "@/lib/assessments/battery-defaults"
import { loadLatestAssessmentResultForClient } from "@/lib/assessments/load"
import { loadLatestPractitionerStressorsResult } from "@/lib/assessments/load-stressors"
import { loadSendableAssessments } from "@/lib/assessments/load-sendable-assessments"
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
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { loadPreviousAgreements } from "@/lib/documents/documents"
import { documentHref } from "@/lib/documents/kinds"
import { findClientPlan } from "@/lib/documents/versions"
import { formatCrisisPlanSummary } from "@/lib/clients/emergency-details-summary"
import { buildReferralFundingQuickView } from "@/lib/funding/claims-page"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import {
  STRESSORS_NONE_RECORDED,
  formatStressorsSummary,
} from "@/lib/clients/stressors-summary"
import { loadMedicalContactsForClient } from "@/lib/medical-contacts/load"
import { formatMedicalContactLabel } from "@/lib/medical-contacts/rules"
import { ATTENDANCE_RISK_CONFIG, CLIENT_STATUS_CONFIG } from "@/lib/status"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"
import { currentPracticeYear } from "@/lib/dates/practice-time"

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
        eq(clients.isActive, true),
      ),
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
      context.practitionerProfileId,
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
      calendarYear: currentPracticeYear(),
    },
  )

  const clientEmail = client.email?.trim() || null
  const estimatedExpiry = estimatedLinkExpiry()
  const questionnaireTemplateVariables = emailContext
    ? buildTemplateVariablesFromLinkResponse({
        clientFirstName: client.firstName,
        clientPreferredName: client.preferredName,
        practiceName: emailContext.practiceName,
        practitionerName: emailContext.practitionerName,
        expiresAt: estimatedExpiry,
      })
    : null

  const defaultBatteryAssessments = buildSendAssessmentChips(
    sendableAssessments,
    activeTreatmentPlan?.ongoingAssessmentsJson,
    activeTreatmentPlan?.smartGoalItems ?? [],
  )

  const [
    currentAgreement,
    latestAgreementAcceptance,
    needsAgreement,
    previousAgreements,
    crisisPlanId,
  ] =
    await Promise.all([
      loadCurrentAgreementVersion(context.practiceId),
      loadLatestAcceptance(clientId, context.practiceId),
      clientNeedsAgreement(clientId, context.practiceId),
      loadPreviousAgreements(clientId, context.practiceId),
      findClientPlan("crisis_plan", clientId, context.practiceId),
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
      : null,
  )
  const agreementSendChips = defaultBatteryAssessments.map((chip) => ({
    ...chip,
    selected: chip.code.toUpperCase() === "AGREEMENT",
  }))

  let emergencyContacts: Awaited<ReturnType<typeof loadEmergencyContacts>> = []
  try {
    emergencyContacts = await loadEmergencyContacts(
      clientId,
      context.practiceId,
    )
  } catch {
    emergencyContacts = []
  }

  const backgroundPanel = buildBackgroundPanelSummary(background)
  const medication = background?.medication
  const crisisPlanLabel = formatCrisisPlanSummary(activeCrisisPlan)

  const treatmentPlanHref = activeTreatmentPlan
    ? `/clients/${clientId}/treatment-plan/${activeTreatmentPlan.treatmentPlanId}`
    : `/clients/${clientId}/treatment-plan/new`

  const smartGoalsCount = activeTreatmentPlan?.smartGoalItems.length ?? 0
  const clientName = clientNameOnScreen({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]">
        <PageHeader
          page="/clients/[client_id]"
          data={{ clientId, clientName }}
          kicker="Client details"
          title={clientName}
          summary={`Date of birth: ${formatDate(client.dateOfBirth) || "—"}`}
          badge={
            <StatusBadge
              status={client.clientStatus}
              statusMap={CLIENT_STATUS_CONFIG}
            />
          }
        />

        <>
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
                    <ValueLink
                      href={`/appointments/${nextAppointment.appointmentId}`}
                    >
                      {formatDateWithWeekday(nextAppointment.appointmentDate)}{" "}
                      at{" "}
                      {formatTime(nextAppointment.appointmentTime)}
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
              previousAgreements={previousAgreements}
            />
          ) : null}

          <SectionCard
            title="Emergency details"
            corner={
              <CardEditLink
                href={buildEditDetailsHref(clientId, "emergency")}
              />
            }
          >
            <DetailStack>
              {emergencyContacts.length === 0 ? (
                <DetailList>
                  <DetailLine
                    label="Emergency contacts"
                    value={<EmptyValue list />}
                  />
                </DetailList>
              ) : (
                <div>
                  <p className="text-sm text-muted-foreground">
                    Emergency contacts
                  </p>
                  <EmergencyContacts contacts={emergencyContacts} />
                </div>
              )}
              <TreatingProfessionals
                contacts={medicalContacts.map((contact) => ({
                  id: contact.medicalContactId,
                  professionalId: contact.professionalId,
                  name: formatMedicalContactLabel(contact.professional),
                  isMain: contact.isMain,
                  organisationName: contact.organisationName,
                  phone: contact.phone,
                }))}
                medication={medication}
                scope="main-and-prescriber"
                facts="organisation"
              />
              <DetailList>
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
                      <ValueLink
                        href={
                          crisisPlanId
                            ? documentHref("crisis_plan", clientId, crisisPlanId)
                            : `/clients/${clientId}/crisis-plan/new`
                        }
                      >
                        {crisisPlanId ? "Open the draft" : "Create crisis plan"}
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
            </DetailStack>
          </SectionCard>

          <SectionCard
            title="Referrals and funding"
            corner={
              <CardCornerLink href={`/clients/${clientId}/claims`}>
                Open ›
              </CardCornerLink>
            }
          >
            <ReferralFundingQuickView
              clientId={clientId}
              lines={referralQuickViewLines}
            />
          </SectionCard>

          <SectionCard
            title="Background and history"
            corner={
              <CardCornerLink href={`/clients/${clientId}/background`}>
                Open ›
              </CardCornerLink>
            }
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
                    value === BACKGROUND_NOT_RECORDED ||
                    value === BACKGROUND_NONE_RECORDED ? (
                      <EmptyValue list={list} />
                    ) : (
                      value
                    )
                  }
                />
              ))}
            </DetailList>
          </SectionCard>

          <SectionCard
            title="Diagnosis and treatment plan"
            corner={
              <CardCornerLink href={treatmentPlanHref}>
                {activeTreatmentPlan ? "Open ›" : "Create ›"}
              </CardCornerLink>
            }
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
          </SectionCard>

          {/* Progress panel is a holding area for now; full Progress design comes later. */}
          <SectionCard
            title="Progress"
            corner={
              <CardCornerLink
                href={`/clients/${clientId}/assessments/feedback`}
              >
                Open ›
              </CardCornerLink>
            }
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
          </SectionCard>
        </>
        <Suspense fallback={null}>
          <AppointmentPanelHost practiceId={context.practiceId} />
        </Suspense>
      </PageBody>
    </AppShell>
  )
}
