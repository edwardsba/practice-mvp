import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { deleteClient } from "@/app/clients/actions"
import { ClientSummaryPanel } from "@/app/clients/[client_id]/client-summary-menu"
import { AppShell } from "@/components/app-shell"
import { ClientAgreement } from "@/components/clients/client-agreement"
import { ClientStatusControl } from "@/components/clients/client-status-control"
import { ContactAndAdminCard } from "@/components/clients/contact-and-admin-card"
import { ReferralFundingQuickView } from "@/components/clients/referral-funding-quick-view"
import { EntityDeleteSection } from "@/components/entity-delete-section"
import { OnboardingCard } from "@/components/onboarding/onboarding-card"
import type { OutstandingSend } from "@/components/onboarding/send-or-open-here"
import { CardCornerLink } from "@/components/shared/card-corner"
import { DetailLine, DetailList, EmptyValue, ValueLink } from "@/components/shared/details"
import { PreviousVersions } from "@/components/shared/document"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { CardGroup, CardLine, CardLines, SectionCard } from "@/components/shared/section-card"
import { StatusBadge } from "@/components/ui/status-badge"
import { clients } from "@/db/schema"
import { agreementCardModel } from "@/lib/agreement/card-state"
import {
  clientNeedsAgreement,
  loadCurrentAgreementVersion,
  loadLatestAcceptance,
} from "@/lib/agreement/load"
import { loadAttendanceRiskForClient, loadNextAppointmentForClient } from "@/lib/appointments/load"
import { loadFirstAndLatestScores, loadLatestAssessmentResultForClient } from "@/lib/assessments/load"
import { requirePractitionerContext } from "@/lib/auth"
import {
  BACKGROUND_PARTS,
  backgroundPartHref,
  backgroundPartSummaries,
} from "@/lib/client-background/background-parts"
import { loadBackgroundInterviewCard, loadClientBackground } from "@/lib/client-background/load"
import { fundingLine, progressLine, riskLine, treatmentPlanLine } from "@/lib/clients/client-lines"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { contactOf } from "@/lib/clients/contact-columns"
import { loadActiveCrisisPlanSummary, loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { assessAge, displayedAge } from "@/lib/dates/age"
import { formatDateTimeWithWeekday } from "@/lib/dates/format"
import { parsePartialDate } from "@/lib/dates/partial-date"
import { currentPracticeYear, todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { loadPreviousAgreements } from "@/lib/documents/documents"
import { documentHref } from "@/lib/documents/kinds"
import { findClientPlan } from "@/lib/documents/versions"
import { loadClientSendSetup } from "@/lib/email/client-send-setup"
import { buildReferralFundingQuickView } from "@/lib/funding/claims-page"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import { isUuid } from "@/lib/is-uuid"
import { loadMedicalContactsForClient } from "@/lib/medical-contacts/load"
import { treatingProfessionalsOf } from "@/lib/medical-contacts/treating-professionals"
import { loadOnboarding } from "@/lib/onboarding/load"
import { noticeSeen } from "@/lib/onboarding/notices"
import { ATTENDANCE_RISK_CONFIG } from "@/lib/status"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClientDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  /** `notice`: opened from that line of Notifications (PG-11). */
  searchParams: Promise<{ notice?: string }>
}) {
  const { client_id: clientId } = await params
  const { notice: noticeId } = await searchParams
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
    nextAppointment,
    claimsPage,
    attendanceRisk,
    latestAsq,
    scores,
    background,
    interview,
    medicalContacts,
    emergencyContacts,
  ] = await Promise.all([
    loadActiveTreatmentPlanSummary(clientId, context.practiceId),
    loadActiveCrisisPlanSummary(clientId, context.practiceId),
    loadNextAppointmentForClient(clientId, context.practiceId),
    loadClaimsPageForClient(clientId),
    loadAttendanceRiskForClient(clientId, context.practiceId),
    loadLatestAssessmentResultForClient(clientId, context.practiceId, "ASQ"),
    loadFirstAndLatestScores(clientId, context.practiceId),
    loadClientBackground(clientId, context.practiceId),
    loadBackgroundInterviewCard(clientId, context.practiceId),
    loadMedicalContactsForClient(clientId, context.practiceId),
    loadEmergencyContacts(clientId, context.practiceId),
  ])

  const funding = buildReferralFundingQuickView(
    claimsPage?.model ?? {
      referralsWithoutClaim: [],
      activeClaims: [],
      inactiveClaims: [],
      calendarYear: currentPracticeYear(),
    },
  )

  const send = await loadClientSendSetup({
    clientId,
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    client,
    plan: activeTreatmentPlan,
  })
  const { templateVariables: questionnaireTemplateVariables, ...sendSetup } = send

  const [
    currentAgreement,
    latestAgreementAcceptance,
    needsAgreement,
    previousAgreements,
    crisisPlanId,
    treatmentPlanId,
    onboarding,
  ] =
    await Promise.all([
      loadCurrentAgreementVersion(context.practiceId),
      loadLatestAcceptance(clientId, context.practiceId),
      clientNeedsAgreement(clientId, context.practiceId),
      loadPreviousAgreements(clientId, context.practiceId),
      findClientPlan("crisis_plan", clientId, context.practiceId),
      findClientPlan("treatment_plan", clientId, context.practiceId),
      loadOnboarding(clientId, context.practiceId),
    ])
  if (isUuid(noticeId)) noticeSeen(context, { clientId, noticeId })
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
  const outstanding = (codes: readonly string[]): OutstandingSend => ({
    send,
    codes,
    // The welcome email is about a session, so it needs one to be booked.
    welcomeFor:
      codes.includes("INTAKE") && !onboarding?.welcomeSent ? (nextAppointment?.appointmentId ?? null) : null,
  })

  const clientName = clientNameOnScreen({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })
  const age = displayedAge(
    assessAge(parsePartialDate(client.dateOfBirth ?? ""), parsePartialDate(todayDateString()), "person")
  )
  const backgroundLines = backgroundPartSummaries(background, interview?.latest?.screening ?? {})
  const planHref = (kind: "treatment_plan" | "crisis_plan", planId: string | null) =>
    planId
      ? documentHref(kind, clientId, planId)
      : `/clients/${clientId}/${kind === "crisis_plan" ? "crisis-plan" : "treatment-plan"}/new`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]">
        <PageHeader
          page="/clients/[client_id]"
          data={{ clientId, clientName }}
          kicker="Client details"
          title={asTyped(clientName)}
          badge={<ClientStatusControl clientId={clientId} currentStatus={client.clientStatus} />}
        />

        {onboarding ? (
          <OnboardingCard
            clientId={clientId}
            onboarding={onboarding}
            outstanding={outstanding(onboarding.codes)}
            intakeResultId={onboarding.intakeResultId}
          />
        ) : null}

        <ClientSummaryPanel
          clientId={clientId}
          clientEmail={sendSetup.clientEmail}
          practiceId={context.practiceId}
          practitionerProfileId={context.practitionerProfileId}
          templateVariables={questionnaireTemplateVariables}
          defaultAssessments={sendSetup.defaultAssessments}
        >
          <DetailList>
            <DetailLine label="Age" value={age} />
            <DetailLine
              label="Next appointment"
              value={
                nextAppointment ? (
                  <ValueLink href={`/appointments/${nextAppointment.appointmentId}`}>
                    {formatDateTimeWithWeekday(nextAppointment.appointmentDate, nextAppointment.appointmentTime)}
                    {nextAppointment.location?.trim() ? ` — ${nextAppointment.location.trim()}` : ""}
                  </ValueLink>
                ) : (
                  <EmptyValue />
                )
              }
            />
            <DetailLine
              label="Attendance"
              value={<StatusBadge status={attendanceRisk.tier} statusMap={ATTENDANCE_RISK_CONFIG} />}
            />
          </DetailList>
        </ClientSummaryPanel>

        <ContactAndAdminCard
          clientId={clientId}
          contact={contactOf(client)}
          emergencyContacts={emergencyContacts}
          treatingProfessionals={treatingProfessionalsOf(medicalContacts)}
          fundingSummary={fundingLine(funding, agreementCard?.status ?? null)}
          funding={
            <>
              <CardGroup
                title="Funding"
                corner={<CardCornerLink href={`/clients/${clientId}/claims`}>Open ›</CardCornerLink>}
              >
                <ReferralFundingQuickView clientId={clientId} lines={funding} />
              </CardGroup>
              {agreementCard ? (
                <ClientAgreement
                  model={agreementCard}
                  clientId={clientId}
                  outstanding={onboarding && !agreementCard.accepted ? null : outstanding(["AGREEMENT"])}
                />
              ) : null}
            </>
          }
        />

        <SectionCard title="Treatment">
          <CardLines>
            <CardLine
              title="Treatment plan"
              summary={treatmentPlanLine(activeTreatmentPlan, Boolean(treatmentPlanId))}
              href={planHref("treatment_plan", treatmentPlanId)}
            />
            <CardLine
              title="Progress"
              summary={progressLine(scores)}
              href={`/clients/${clientId}/assessments`}
            />
            <CardLine
              title="Risk"
              summary={riskLine(latestAsq, activeCrisisPlan, Boolean(crisisPlanId))}
              href={planHref("crisis_plan", crisisPlanId)}
            />
          </CardLines>
        </SectionCard>

        <SectionCard title="Background">
          <CardLines>
            {BACKGROUND_PARTS.map((part) => (
              <CardLine
                key={part.id}
                title={part.title}
                summary={backgroundLines[part.id]}
                href={backgroundPartHref(clientId, part.id)}
              />
            ))}
          </CardLines>
        </SectionCard>

        <PreviousVersions
          page="/clients/[client_id]"
          kind="agreement"
          clientId={clientId}
          versions={previousAgreements}
        />

        <EntityDeleteSection kind="client" id={clientId} deleteAction={deleteClient.bind(null, clientId)} />
      </PageBody>
    </AppShell>
  )
}
