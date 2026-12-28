import { and, asc, eq, sql } from "drizzle-orm"
import { notFound } from "next/navigation"

import {
  StartAssessmentList,
  type StartAssessmentListItem,
} from "@/app/clients/[client_id]/assessments/start/start-assessment-list"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import {
  assessmentDefinitions,
  assessmentElements,
  clients,
  sessionNotes,
} from "@/db/schema"
import { sharedElementsOnly } from "@/lib/assessments/element-scope"
import { nicknameOf } from "@/lib/assessments/assessment-names"
import { buildPractitionerStartHref } from "@/lib/assessments/practitioner-routes"
import {
  BACKGROUND_INTERVIEW_START_CODE,
  BACKGROUND_INTERVIEW_START_NAME,
  backgroundInterviewStatusLabel,
  buildStartAssessmentList,
  chooseTodaysSessionNote,
  parsePreselectCode,
  startAttachmentLine,
} from "@/lib/assessments/start-list"
import { requirePractitionerContext } from "@/lib/auth"
import { loadBackgroundInterviewCard } from "@/lib/client-background/load"
import { todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function StartAssessmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string }>
  searchParams: Promise<{ preselect?: string | string[] }>
}) {
  const { client_id: clientId } = await params
  const { preselect } = await searchParams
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

  if (!client) notFound()

  const [definitions, notes, interviewCard] = await Promise.all([
    db
      .select({
        assessmentCode: assessmentDefinitions.assessmentCode,
        nickname: assessmentDefinitions.nickname,
        clientCompletable: assessmentDefinitions.clientCompletable,
        practitionerCompletable: assessmentDefinitions.practitionerCompletable,
        isActive: assessmentDefinitions.isActive,
        elementCount: sql<number>`count(${assessmentElements.assessmentElementId})::int`,
      })
      .from(assessmentDefinitions)
      .leftJoin(
        assessmentElements,
        and(
          eq(
            assessmentElements.assessmentDefinitionId,
            assessmentDefinitions.assessmentDefinitionId,
          ),
          sharedElementsOnly(),
          eq(assessmentElements.isActive, true),
        ),
      )
      .groupBy(
        assessmentDefinitions.assessmentDefinitionId,
        assessmentDefinitions.assessmentCode,
        assessmentDefinitions.nickname,
        assessmentDefinitions.clientCompletable,
        assessmentDefinitions.practitionerCompletable,
        assessmentDefinitions.isActive,
      )
      .orderBy(asc(assessmentDefinitions.assessmentCode)),
    db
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
      ),
    loadBackgroundInterviewCard(clientId, context.practiceId),
  ])

  const { practitioner, client: clientDefs } = buildStartAssessmentList(
    definitions.map((row) => ({
      assessmentCode: row.assessmentCode,
      assessmentName: nicknameOf(row),
      clientCompletable: row.clientCompletable,
      practitionerCompletable: row.practitionerCompletable,
      isActive: row.isActive,
      elementCount: Number(row.elementCount) || 0,
    })),
  )

  const today = todayDateString()
  const todaysNote = chooseTodaysSessionNote(notes, today)
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  const backgroundInterviewInProgress = Boolean(interviewCard?.inProgress)
  const backgroundInterviewStatus = backgroundInterviewStatusLabel({
    inProgress: backgroundInterviewInProgress,
    lastCompletedAt: interviewCard?.lastCompletedAt ?? null,
  })

  const practitionerRows: StartAssessmentListItem[] = [
    {
      assessmentCode: BACKGROUND_INTERVIEW_START_CODE,
      assessmentName: BACKGROUND_INTERVIEW_START_NAME,
      enabled: true,
      status: backgroundInterviewStatus,
    },
    ...practitioner.map(
      (row): StartAssessmentListItem => ({
        assessmentCode: row.assessmentCode,
        assessmentName: row.assessmentName,
        enabled: true,
        href: buildPractitionerStartHref({
          clientId,
          assessmentCode: row.assessmentCode,
          sessionNoteId: todaysNote?.sessionNoteId ?? null,
        }),
      }),
    ),
  ]

  const clientRows: StartAssessmentListItem[] = clientDefs.map(
    (row): StartAssessmentListItem => ({
      assessmentCode: row.assessmentCode,
      assessmentName: row.assessmentName,
      enabled: row.enabled,
      disabledNote: row.disabledNote,
      href: row.enabled
        ? buildPractitionerStartHref({
            clientId,
            assessmentCode: row.assessmentCode,
            sessionNoteId: todaysNote?.sessionNoteId ?? null,
          })
        : undefined,
    }),
  )

  const initialPreselect = parsePreselectCode(preselect, [
    ...practitionerRows,
    ...clientRows,
  ])

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/assessments/start">
        <PageHeader
          page="/clients/[client_id]/assessments/start"
          data={{ clientId, clientName }}
          kicker="Start assessment"
          title={clientName}
        />

        <p className="mb-6 text-sm text-muted-foreground">
          {startAttachmentLine(todaysNote, today)}
        </p>

        <StartAssessmentList
          clientId={clientId}
          practitionerRows={practitionerRows}
          clientRows={clientRows}
          backgroundInterviewInProgress={backgroundInterviewInProgress}
          initialPreselect={initialPreselect}
        />
      </PageBody>
    </AppShell>
  )
}
