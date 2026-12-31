import { and, eq } from "drizzle-orm"
import { notFound } from "next/navigation"

import { PractitionerAssessmentForm } from "@/components/assessments/practitioner-assessment-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { clients, practitionerProfiles } from "@/db/schema"
import { defaultAnswersFromElements } from "@/lib/assessments/form-rules"
import { loadNewForm } from "@/lib/assessments/load-new-form"
import { canCompleteInSharedForm } from "@/lib/assessments/practitioner-routes"
import { saveNewPractitionerAssessment } from "@/lib/assessments/save-practitioner-assessment"
import { requirePractitionerContext } from "@/lib/auth"
import { todayDateInput } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { formatPractitionerPreferredName } from "@/lib/practitioner/format"
import { isUuid } from "@/lib/is-uuid"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import type { NewNote } from "@/lib/session-notes/new-note"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function NewPractitionerAssessmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string; assessment_code: string }>
  searchParams: Promise<{ session_note_id?: string; new_note?: string; appointment_id?: string }>
}) {
  const { client_id: clientId, assessment_code: assessmentCodeParam } =
    await params
  const query = await searchParams
  const assessmentCode = decodeURIComponent(assessmentCodeParam)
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

  if (!client) notFound()

  const form = await loadNewForm(assessmentCode, clientId, context.practiceId)
  const definition = form?.definition
  if (
    !definition ||
    !canCompleteInSharedForm({
      assessmentCode: definition.assessmentCode,
      clientCompletable: definition.clientCompletable,
      practitionerCompletable: definition.practitionerCompletable,
      isActive: definition.isActive,
      hasActiveElements: definition.elements.length > 0,
    })
  ) {
    notFound()
  }

  const sessionNoteId = query.session_note_id?.trim() || null
  let newNote: NewNote | null = null
  if (sessionNoteId) {
    if (!isUuid(sessionNoteId)) notFound()
    const note = await loadSessionNoteForPractice(
      sessionNoteId,
      context.practiceId,
    )
    if (note ? note.clientId !== clientId : query.new_note !== "1") notFound()
    const appointmentId = query.appointment_id || null
    if (appointmentId && !isUuid(appointmentId)) notFound()
    if (!note) newNote = { id: sessionNoteId, clientId, appointmentId }
  }

  const [practitioner] = await db
    .select({
      firstName: practitionerProfiles.firstName,
      preferredName: practitionerProfiles.preferredName,
      lastName: practitionerProfiles.lastName,
    })
    .from(practitionerProfiles)
    .where(
      eq(
        practitionerProfiles.practitionerProfileId,
        context.practitionerProfileId,
      ),
    )
    .limit(1)

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`
  const practitionerName = practitioner
    ? formatPractitionerPreferredName(practitioner)
    : "Practitioner"

  const saveAction = saveNewPractitionerAssessment.bind(
    null,
    clientId,
    assessmentCode,
    newNote,
    form.ownQuestions,
  )

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/assessments/new/[assessment_code]">
        <PractitionerAssessmentForm
          mode="new"
          clientId={clientId}
          clientName={clientName}
          practitionerName={practitionerName}
          assessmentCode={assessmentCode}
          displayName={definition.displayName}
          template={definition.template}
          instructions={definition.instructions}
          elements={definition.elements}
          initialAnswers={defaultAnswersFromElements(definition.elements)}
          initialAssessmentDate={todayDateInput()}
          sessionNoteId={sessionNoteId}
          startedFrom={newNote ? newSessionNoteHref(clientId, newNote) : undefined}
          clientDateOfBirth={client.dateOfBirth}
          saveAction={saveAction}
        />
      </PageBody>
    </AppShell>
  )
}
