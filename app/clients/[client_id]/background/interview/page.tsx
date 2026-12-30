import { notFound, redirect } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { InterviewPage } from "@/components/client-background/interview-page"
import { clients, sessionNotes } from "@/db/schema"
import { recordView } from "@/lib/audit/record-opened"
import { getReferralFundingCardData } from "@/lib/actions/funding"
import {
  loadLatestClientStressorsResult,
  loadLatestPractitionerStressorsResult,
  loadStressorsResultById,
} from "@/lib/assessments/load-stressors"
import { buildPractitionerStartHref } from "@/lib/assessments/practitioner-routes"
import { chooseTodaysSessionNote } from "@/lib/assessments/start-list"
import { requirePractitionerContext } from "@/lib/auth"
import { loadIntakeLinkStateAction } from "@/lib/actions/intake-link"
import {
  loadClientBackground,
  loadInProgressInterview,
  loadLatestBackgroundSelfReport,
} from "@/lib/client-background/load"
import { ensureFamilyOfOrigin } from "@/lib/client-background/mutations"
import { loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { todayDateString, currentPracticeYear } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { loadClaimsPageForClient } from "@/lib/funding/load-claims-page"
import {
  anyReferralRecorded,
  buildReferralFundingCardProps,
} from "@/lib/funding/referral-funding-card-props"
import { interviewClaimsFromModel } from "@/lib/client-background/interview-section-1-4-facts"
import { professionalOptionLabel } from "@/lib/client-background/professionals"
import {
  loadClientProfessionals,
  loadMedicalContactsWithSupervises,
} from "@/lib/medical-contacts/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function BackgroundInterviewRoute({
  params,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()

  const [client] = await db
    .select({
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
      phone: clients.phone,
      email: clients.email,
      address: clients.address,
      dateOfBirth: clients.dateOfBirth,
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

  const interview = await loadInProgressInterview(clientId, context.practiceId)
  if (!interview) redirect(`/clients/${clientId}/background`)

  await ensureFamilyOfOrigin({
    clientId,
    practiceId: context.practiceId,
    userId: context.userId,
  })

  const data = await loadClientBackground(clientId, context.practiceId)
  if (!data) notFound()

  const interviewStressorsResultId =
    interview.answers.sections["15"]?.stressorsResultId ?? null
  const [
    selfReport,
    professionals,
    claimsPage,
    referralFundingData,
    medicalContacts,
    emergencyContacts,
    latestStressors,
    latestClientStressors,
  ] = await Promise.all([
    loadLatestBackgroundSelfReport(clientId, context.practiceId),
    loadClientProfessionals(clientId, context.practiceId),
    loadClaimsPageForClient(clientId),
    getReferralFundingCardData(clientId),
    loadMedicalContactsWithSupervises(clientId, context.practiceId),
    loadEmergencyContacts(clientId, context.practiceId),
    interviewStressorsResultId
      ? loadStressorsResultById(
          interviewStressorsResultId,
          clientId,
          context.practiceId,
        ).then(
          (found) =>
            found ??
            loadLatestPractitionerStressorsResult(clientId, context.practiceId),
        )
      : loadLatestPractitionerStressorsResult(clientId, context.practiceId),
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

  const today = todayDateString()
  const notes = await db
    .select({
      sessionNoteId: sessionNotes.sessionNoteId,
      sessionDate: sessionNotes.sessionDate,
    })
    .from(sessionNotes)
    .where(
      and(
        eq(sessionNotes.clientId, clientId),
        eq(sessionNotes.practiceId, context.practiceId),
        eq(sessionNotes.isActive, true),
      ),
    )
  const todaysNote = chooseTodaysSessionNote(notes, today)
  const lrampStartHref = buildPractitionerStartHref({
    clientId,
    assessmentCode: "LRAMP",
    sessionNoteId: todaysNote?.sessionNoteId ?? null,
  })

  recordView(context, {
    clientId,
    eventType: "client_background.viewed",
    entityType: "client",
    entityId: clientId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/background/interview">
        <InterviewPage
          clientId={clientId}
          practiceId={context.practiceId}
          clientName={clientNameOnScreen({
            firstName: client.firstName,
            preferredName: client.preferredName,
            lastName: client.lastName,
          })}
          data={data}
          screening={interview.screening}
          answers={interview.answers}
          selfReport={selfReport}
          professionals={professionals}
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
          contactClient={{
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
          referralFormOptions={referralCard.formOptions}
          referralRecorded={anyReferralRecorded(referralFundingData.approvals)}
          lrampStartHref={lrampStartHref}
          latestStressors={
            latestStressors
              ? {
                  assessmentResultId: latestStressors.assessmentResultId,
                  assessmentDate: latestStressors.assessmentDate.toISOString(),
                  answers: latestStressors.answers,
                }
              : null
          }
          intakeLinkItems={(await loadIntakeLinkStateAction(clientId)).items}
          latestClientStressors={
            latestClientStressors
              ? {
                  assessmentResultId: latestClientStressors.assessmentResultId,
                  assessmentDate:
                    latestClientStressors.assessmentDate.toISOString(),
                  answers: latestClientStressors.answers,
                }
              : null
          }
        />
      </PageBody>
    </AppShell>
  )
}
