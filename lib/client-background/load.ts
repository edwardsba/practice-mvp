import "server-only"

import { and, asc, desc, eq, sql } from "drizzle-orm"

import {
  assessmentDefinitions,
  assessmentElements,
  assessmentInstances,
  assessmentResponses,
  assessmentResults,
  clientBackgroundInterviews,
  clientBackgrounds,
  clientMedicalContacts,
  clientEventRecords,
  clientHistoryIssues,
  clientRelationshipBlocks,
  clientRelationshipRecords,
  clients,
  practitionerProfiles,
  professionalOrganisations,
  professionals,
  professions,
} from "@/db/schema"
import {
  hasBackgroundSelfReportV2Rows,
  parseBackgroundSelfReport,
} from "@/lib/background-questionnaire/parse"
import { BACKGROUND_ASSESSMENT_CODE, type BackgroundSelfReport } from "@/lib/background-questionnaire/types"
import { db } from "@/lib/db"
import { settleEventDates } from "@/lib/client-background/age"
import {
  answeredInterviewCount,
  interviewAnswerTotal,
  sanitizeScreening,
  type BackgroundInterviewAnswerSource,
} from "@/lib/client-background/interview-history"
import { sanitizeInterviewAnswers } from "@/lib/client-background/interview-answers"
import { toBlockAnswers, toClientRelationshipStatus, toEvent, toHistoryIssue, toRelationship, toRelationshipBlock } from "@/lib/client-background/map"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import {
  demographicsFromStored,
  sanitizeStressors,
} from "@/lib/client-background/sanitize"
import {
  sortProfessionals,
  type OrganisationOption,
  type ProfessionOption,
  type ProfessionalOption,
} from "@/lib/client-background/professionals"
import {
  emptyDemographics,
  emptyClientRelationshipStatus,
  emptyStressors,
  type ClientBackgroundData,
} from "@/lib/client-background/types"

async function clientInPractice(clientId: string, practiceId: string) {
  const [client] = await db
    .select({
      clientId: clients.clientId,
      dateOfBirth: clients.dateOfBirth,
      backgroundCapturedAt: clients.backgroundCapturedAt,
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)
  return client ?? null
}

export async function loadClientBackground(
  clientId: string,
  practiceId: string
): Promise<ClientBackgroundData | null> {
  const client = await clientInPractice(clientId, practiceId)
  if (!client) return null

  const [background] = await db
    .select()
    .from(clientBackgrounds)
    .where(
      and(
        eq(clientBackgrounds.clientId, clientId),
        eq(clientBackgrounds.practiceId, practiceId)
      )
    )
    .limit(1)

  const relationshipRows = await db
    .select()
    .from(clientRelationshipRecords)
    .where(
      and(
        eq(clientRelationshipRecords.clientId, clientId),
        eq(clientRelationshipRecords.practiceId, practiceId)
      )
    )
    .orderBy(asc(clientRelationshipRecords.displayOrder))

  const blockRows = await db
    .select()
    .from(clientRelationshipBlocks)
    .where(
      and(
        eq(clientRelationshipBlocks.clientId, clientId),
        eq(clientRelationshipBlocks.practiceId, practiceId)
      )
    )
    .orderBy(asc(clientRelationshipBlocks.displayOrder))

  const eventRows = await db
    .select()
    .from(clientEventRecords)
    .where(
      and(
        eq(clientEventRecords.clientId, clientId),
        eq(clientEventRecords.practiceId, practiceId)
      )
    )
    .orderBy(asc(clientEventRecords.displayOrder))

  const issueRows = await db
    .select()
    .from(clientHistoryIssues)
    .where(and(eq(clientHistoryIssues.clientId, clientId), eq(clientHistoryIssues.practiceId, practiceId)))
    .orderBy(asc(clientHistoryIssues.displayOrder))

  return {
    dateOfBirth: client.dateOfBirth,
    backgroundCapturedAt: client.backgroundCapturedAt
      ? client.backgroundCapturedAt.toISOString()
      : null,
    relationshipStatus: background
      ? toClientRelationshipStatus(background)
      : emptyClientRelationshipStatus(),
    demographics: background
      ? demographicsFromStored(background)
      : emptyDemographics(),
    medication: sanitizeMedicationSupervision(
      background?.medicationJson,
      (
        await db
          .select({ professionalId: clientMedicalContacts.professionalId })
          .from(clientMedicalContacts)
          .where(
            and(
              eq(clientMedicalContacts.clientId, clientId),
              eq(clientMedicalContacts.practiceId, practiceId)
            )
          )
      ).map((row) => row.professionalId)
    ),
    stressors: background ? sanitizeStressors(background.stressorsJson) : emptyStressors(),
    relationships: relationshipRows.map(toRelationship),
    relationshipBlocks: blockRows.map(toRelationshipBlock),
    blockAnswers: toBlockAnswers(background ?? null),
    events: eventRows.map((row) => settleEventDates(toEvent(row), client.dateOfBirth)),
    issues: issueRows.map(toHistoryIssue),
  }
}

export async function loadClientBackgroundSummary(
  clientId: string,
  practiceId: string
): Promise<{
  relationshipCount: number
  eventCount: number
  backgroundCapturedAt: Date | null
} | null> {
  const client = await clientInPractice(clientId, practiceId)
  if (!client) return null

  const [relationships] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(clientRelationshipRecords)
    .where(
      and(
        eq(clientRelationshipRecords.clientId, clientId),
        eq(clientRelationshipRecords.practiceId, practiceId)
      )
    )

  const [events] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(clientEventRecords)
    .where(
      and(
        eq(clientEventRecords.clientId, clientId),
        eq(clientEventRecords.practiceId, practiceId)
      )
    )

  return {
    relationshipCount: relationships?.count ?? 0,
    eventCount: events?.count ?? 0,
    backgroundCapturedAt: client.backgroundCapturedAt,
  }
}

export type BackgroundInterviewCardData = {
  inProgress: { startedAt: string; answered: number; total: number } | null
  lastCompletedAt: string | null
  completed: { interviewId: string; completedAt: string; practitionerName: string }[]
  latest: BackgroundInterviewAnswerSource | null
}

function interviewDate(value: Date) {
  return value.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Australia/Sydney",
  })
}

function practitionerName(row: { preferredName: string | null; firstName: string; lastName: string }) {
  const given = row.preferredName?.trim() || row.firstName.trim()
  return [given, row.lastName.trim()].filter(Boolean).join(" ")
}

export async function loadBackgroundInterviewCard(
  clientId: string,
  practiceId: string
): Promise<BackgroundInterviewCardData | null> {
  const client = await clientInPractice(clientId, practiceId)
  if (!client) return null

  const rows = await db
    .select({
      interviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
      status: clientBackgroundInterviews.status,
      startedAt: clientBackgroundInterviews.startedAt,
      completedAt: clientBackgroundInterviews.completedAt,
      screeningJson: clientBackgroundInterviews.screeningJson,
      preferredName: practitionerProfiles.preferredName,
      firstName: practitionerProfiles.firstName,
      lastName: practitionerProfiles.lastName,
    })
    .from(clientBackgroundInterviews)
    .innerJoin(
      practitionerProfiles,
      eq(practitionerProfiles.practitionerProfileId, clientBackgroundInterviews.practitionerProfileId)
    )
    .where(
      and(
        eq(clientBackgroundInterviews.clientId, clientId),
        eq(clientBackgroundInterviews.practiceId, practiceId)
      )
    )
    .orderBy(desc(clientBackgroundInterviews.startedAt))

  const eventRows = await db
    .select()
    .from(clientEventRecords)
    .where(and(eq(clientEventRecords.clientId, clientId), eq(clientEventRecords.practiceId, practiceId)))
  const events = eventRows.map((row) => toEvent(row))
  const issueRows = await db
    .select()
    .from(clientHistoryIssues)
    .where(and(eq(clientHistoryIssues.clientId, clientId), eq(clientHistoryIssues.practiceId, practiceId)))
  const issues = issueRows.map(toHistoryIssue)

  const [background] = await db
    .select({
      stressorsJson: clientBackgrounds.stressorsJson,
    })
    .from(clientBackgrounds)
    .where(and(eq(clientBackgrounds.clientId, clientId), eq(clientBackgrounds.practiceId, practiceId)))
    .limit(1)
  const stressors = sanitizeStressors(background?.stressorsJson)

  const inProgress = rows.find((row) => row.status === "in_progress") ?? null
  const completed = rows
    .filter((row) => row.status === "completed" && row.completedAt)
    .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
  const latestRow = rows.find((row) => row.status === "in_progress" || row.status === "completed") ?? null

  return {
    inProgress: inProgress
      ? {
          startedAt: interviewDate(inProgress.startedAt),
          answered: answeredInterviewCount(
            sanitizeScreening(inProgress.screeningJson),
            events,
            client.dateOfBirth,
            stressors,
            issues
          ),
          total: interviewAnswerTotal(issues.length),
        }
      : null,
    latest: latestRow
      ? {
          status: latestRow.status === "in_progress" ? "in_progress" : "completed",
          dateLabel: interviewDate(
            latestRow.status === "completed" && latestRow.completedAt ? latestRow.completedAt : latestRow.startedAt
          ),
          screening: sanitizeScreening(latestRow.screeningJson),
        }
      : null,
    lastCompletedAt: completed[0]?.completedAt ? interviewDate(completed[0].completedAt) : null,
    completed: completed.flatMap((row) =>
      row.completedAt
        ? [
            {
              interviewId: row.interviewId,
              completedAt: interviewDate(row.completedAt),
              practitionerName: practitionerName(row),
            },
          ]
        : []
    ),
  }
}

export async function loadInProgressInterview(clientId: string, practiceId: string) {
  const client = await clientInPractice(clientId, practiceId)
  if (!client) return null
  const [row] = await db
    .select({
      interviewId: clientBackgroundInterviews.clientBackgroundInterviewId,
      screeningJson: clientBackgroundInterviews.screeningJson,
      answersJson: clientBackgroundInterviews.answersJson,
    })
    .from(clientBackgroundInterviews)
    .where(
      and(
        eq(clientBackgroundInterviews.clientId, clientId),
        eq(clientBackgroundInterviews.practiceId, practiceId),
        eq(clientBackgroundInterviews.status, "in_progress")
      )
    )
    .limit(1)
  if (!row) return null
  return {
    interviewId: row.interviewId,
    screening: sanitizeScreening(row.screeningJson),
    answers: sanitizeInterviewAnswers(row.answersJson),
  }
}

/** The client's most recent BACKGROUND_SR v2 result, or null when they have none. */
export async function loadLatestBackgroundSelfReport(
  clientId: string,
  practiceId: string
): Promise<BackgroundSelfReport | null> {
  const client = await clientInPractice(clientId, practiceId)
  if (!client) return null
  const candidates = await db
    .select({
      resultId: assessmentResults.assessmentResultId,
      assessmentDate: assessmentResults.assessmentDate,
      assessmentInstanceId: assessmentResults.assessmentInstanceId,
    })
    .from(assessmentResults)
    .innerJoin(
      assessmentInstances,
      eq(assessmentInstances.assessmentInstanceId, assessmentResults.assessmentInstanceId)
    )
    .innerJoin(
      assessmentDefinitions,
      eq(assessmentDefinitions.assessmentDefinitionId, assessmentInstances.assessmentDefinitionId)
    )
    .where(
      and(
        eq(assessmentResults.clientId, clientId),
        eq(assessmentResults.practiceId, practiceId),
        eq(assessmentInstances.practiceId, practiceId),
        eq(assessmentDefinitions.assessmentCode, BACKGROUND_ASSESSMENT_CODE)
      )
    )
    .orderBy(desc(assessmentResults.assessmentDate), desc(assessmentResults.createdAt))

  for (const row of candidates) {
    const responseRows = await db
      .select({
        elementKey: assessmentElements.elementKey,
        responseValue: assessmentResponses.responseValue,
        responseOrder: assessmentResponses.responseOrder,
      })
      .from(assessmentResponses)
      .innerJoin(
        assessmentElements,
        eq(assessmentResponses.assessmentElementId, assessmentElements.assessmentElementId)
      )
      .where(
        and(
          eq(assessmentResponses.assessmentInstanceId, row.assessmentInstanceId),
          eq(assessmentResponses.clientId, clientId),
          eq(assessmentResponses.practiceId, practiceId)
        )
      )
      .orderBy(asc(assessmentElements.displayOrder), asc(assessmentResponses.responseOrder))

    if (!hasBackgroundSelfReportV2Rows(responseRows)) continue
    const { report } = parseBackgroundSelfReport(responseRows)
    return {
      resultId: row.resultId,
      assessmentDate: row.assessmentDate.toISOString(),
      report,
      answers: {
        familyHome: {
          numberOfChildren: null,
        },
      },
    }
  }
  return null
}

export type ReasonSupport = {
  professionals: ProfessionalOption[]
  professions: ProfessionOption[]
  organisations: OrganisationOption[]
}

function toProfessionalOption(row: {
  professionalId: string
  title: string | null
  firstName: string
  lastName: string
  professionName: string | null
}): ProfessionalOption {
  return row
}

/** Active professionals in the practice, plus a selected professional who is no longer active. */
export async function loadReasonSupport(
  _clientId: string,
  practiceId: string,
  selectedProfessionalId: string | null
): Promise<ReasonSupport> {
  const listed = await db
    .select({
      professionalId: professionals.professionalId,
      title: professionals.title,
      firstName: professionals.firstName,
      lastName: professionals.lastName,
      professionName: professions.professionName,
    })
    .from(professionals)
    .leftJoin(professions, eq(professionals.professionId, professions.professionId))
    .where(and(eq(professionals.practiceId, practiceId), eq(professionals.isActive, true)))
    .orderBy(asc(professionals.lastName), asc(professionals.firstName))

  let options = listed.map(toProfessionalOption)
  if (selectedProfessionalId && !options.some((item) => item.professionalId === selectedProfessionalId)) {
    const [selected] = await db
      .select({
        professionalId: professionals.professionalId,
        title: professionals.title,
        firstName: professionals.firstName,
        lastName: professionals.lastName,
        professionName: professions.professionName,
      })
      .from(professionals)
      .leftJoin(professions, eq(professionals.professionId, professions.professionId))
      .where(
        and(eq(professionals.professionalId, selectedProfessionalId), eq(professionals.practiceId, practiceId))
      )
      .limit(1)
    if (selected) options = sortProfessionals([...options, selected])
  }

  const professionRows = await db
    .select({
      professionId: professions.professionId,
      professionName: professions.professionName,
    })
    .from(professions)
    .where(and(eq(professions.practiceId, practiceId), eq(professions.isActive, true)))
    .orderBy(asc(professions.professionName))

  const organisationRows = await db
    .select({
      organisationId: professionalOrganisations.organisationId,
      organisationName: professionalOrganisations.organisationName,
    })
    .from(professionalOrganisations)
    .where(
      and(eq(professionalOrganisations.practiceId, practiceId), eq(professionalOrganisations.isActive, true))
    )
    .orderBy(asc(professionalOrganisations.organisationName))

  return {
    professionals: options,
    professions: professionRows,
    organisations: organisationRows,
  }
}
