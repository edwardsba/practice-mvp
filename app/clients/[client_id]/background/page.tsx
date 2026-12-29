import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { ClientBackgroundPage } from "@/components/client-background/client-background-page"
import { StartBackgroundInterviewButton } from "@/components/client-background/start-background-interview-button"
import { clients } from "@/db/schema"
import { recordView } from "@/lib/audit/record-opened"
import { getReferralFundingCardData } from "@/lib/actions/funding"
import {
  loadLatestClientStressorsResult,
  loadLatestPractitionerStressorsResult,
} from "@/lib/assessments/load-stressors"
import { requirePractitionerContext } from "@/lib/auth"
import { backgroundSelfReportToClientBackground } from "@/lib/background-questionnaire/to-client-background"
import { assessAge, displayedAge } from "@/lib/dates/age"
import {
  buildSections1To10ForMode,
  totalInProgressInterviewCounts,
} from "@/lib/client-background/background-page-model"
import { dropMissingPerRecordAnswers } from "@/lib/client-background/interview-answers"
import { interviewClaimsFromModel } from "@/lib/client-background/interview-section-1-4-facts"
import {
  loadBackgroundInterviewCard,
  loadClientBackground,
  loadInProgressInterview,
  loadLatestBackgroundSelfReport,
  loadReasonSupport,
} from "@/lib/client-background/load"
import { ensureFamilyOfOrigin } from "@/lib/client-background/mutations"
import { parsePartialDate } from "@/lib/dates/partial-date"
import { professionalOptionLabel } from "@/lib/client-background/professionals"
import { emptyMedicationSupervision } from "@/lib/client-background/types"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { todayDateString, currentPracticeYear } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import { buildReferralFundingCardProps } from "@/lib/funding/referral-funding-card-props"
import { loadMedicalContactsWithSupervises } from "@/lib/medical-contacts/load"

export default async function ClientBackgroundRoute({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
      dateOfBirth: clients.dateOfBirth,
      email: clients.email,
      phone: clients.phone,
      address: clients.address,
      commsOptOut: clients.commsOptOut,
      reminderOptOut: clients.reminderOptOut,
      preSessionOptOut: clients.preSessionOptOut,
      postSessionOptOut: clients.postSessionOptOut,
      adminCommsOptOut: clients.adminCommsOptOut,
      onlineBookingPermitted: clients.onlineBookingPermitted,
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

  if (!client) notFound()

  await ensureFamilyOfOrigin({
    clientId,
    practiceId: context.practiceId,
    userId: context.userId,
  })

  const data = await loadClientBackground(clientId, context.practiceId)
  if (!data) notFound()

  const [
    interviewCard,
    inProgress,
    selfReport,
    reasonSupport,
    claimsPage,
    referralFundingData,
    medicalContacts,
    emergencyContacts,
    latestStressors,
    latestClientStressors,
  ] = await Promise.all([
    loadBackgroundInterviewCard(clientId, context.practiceId),
    loadInProgressInterview(clientId, context.practiceId),
    loadLatestBackgroundSelfReport(clientId, context.practiceId),
    loadReasonSupport(clientId, context.practiceId, null),
    loadClaimsPageForClient(clientId),
    getReferralFundingCardData(clientId),
    loadMedicalContactsWithSupervises(clientId, context.practiceId),
    loadEmergencyContacts(clientId, context.practiceId),
    loadLatestPractitionerStressorsResult(clientId, context.practiceId),
    loadLatestClientStressorsResult(clientId, context.practiceId),
  ])

  const referralCard = buildReferralFundingCardProps(
    context.practiceId,
    referralFundingData,
  )
  const claimsModel = claimsPage?.model ?? {
    referralsWithoutClaim: [],
    activeClaims: [],
    inactiveClaims: [],
    calendarYear: currentPracticeYear(),
  }
  const interviewClaims = interviewClaimsFromModel(claimsModel)

  const contactClient = {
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
  }

  const clientName = clientNameOnScreen({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })

  let inProgressCounts: { toAnswer: number; toCheck: number } | null = null
  if (inProgress) {
    const cleanedAnswers = dropMissingPerRecordAnswers(inProgress.answers, {
      emergencyContactIds: emergencyContacts.map((row) => row.contactId),
      medicalContactIds: medicalContacts.contacts.map(
        (row) => row.medicalContactId,
      ),
    })
    const suggestions = selfReport
      ? backgroundSelfReportToClientBackground(selfReport.report)
      : null
    const ageLabel = client.dateOfBirth
      ? displayedAge(
          assessAge(
            parsePartialDate(client.dateOfBirth),
            parsePartialDate(todayDateString()),
            "person",
          ),
        )
      : ""
    const interviewSections1To10 = buildSections1To10ForMode("interview", {
      contact: contactClient,
      clientDisplayName: clientName,
      ageLabel,
      claims: interviewClaims,
      emergencyContactCount: emergencyContacts.length,
      medicalContactCount: medicalContacts.contacts.length,
      medication: data.medication ?? emptyMedicationSupervision(),
      professionals: reasonSupport.professionals,
      demographics: data.demographics,
      relationships: data.relationships,
      selfReport: selfReport?.report ?? null,
      suggestions,
      decisions: cleanedAnswers.clientDecisions,
    })
    inProgressCounts = totalInProgressInterviewCounts({
      sections1To10: interviewSections1To10,
      answers: cleanedAnswers,
      suggestions,
      relationshipStatus: data.relationshipStatus,
      blocks: data.relationshipBlocks ?? [],
      people: data.relationships,
      issues: data.issues ?? [],
      events: data.events,
      latestStressorsAnswers: latestStressors?.answers ?? null,
      latestClientStressorsAnswers: latestClientStressors?.answers ?? null,
    })
  }

  recordView(context, {
    clientId,
    eventType: "client_background.viewed",
    entityType: "client",
    entityId: clientId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/background">
        <PageHeader
          page="/clients/[client_id]/background"
          data={{ clientId, clientName }}
          kicker="Client background"
          title={clientName}
          summary="Intake details, background and history"
          action={
            <StartBackgroundInterviewButton
              clientId={clientId}
              inProgress={Boolean(inProgress)}
            />
          }
        />
        <ClientBackgroundPage
          clientId={clientId}
          clientName={clientName}
          practiceId={context.practiceId}
          data={data}
          contactClient={contactClient}
          inProgressCounts={inProgressCounts}
          screening={interviewCard?.latest?.screening ?? {}}
          latestStressors={
            latestStressors
              ? {
                  assessmentResultId: latestStressors.assessmentResultId,
                  assessmentDate: latestStressors.assessmentDate.toISOString(),
                  answers: latestStressors.answers,
                }
              : null
          }
          reasonSupport={reasonSupport}
          medicalContacts={medicalContacts.contacts.map(
            (row) => row.professional,
          )}
          medicalContactItems={medicalContacts.contacts.map((contact) => ({
            medicalContactId: contact.medicalContactId,
            professionalId: contact.professionalId,
            isMain: contact.isMain,
            isResolvedMain: contact.isResolvedMain,
            notes: contact.notes,
            supervisesLine: contact.supervisesLine,
            professional: contact.professional,
          }))}
          medicalContactLines={medicalContacts.contacts.map((row) => ({
            id: row.medicalContactId,
            professionalId: row.professionalId,
            name: professionalOptionLabel(row.professional),
            professionName: row.professional.professionName,
            organisationName: row.organisationName ?? null,
            phone: row.phone ?? null,
            isMain: row.isMain,
          }))}
          emergencyContactRows={emergencyContacts}
          interviewClaims={interviewClaims}
          referralFormOptions={referralCard.formOptions}
        />
      </PageBody>
    </AppShell>
  )
}
