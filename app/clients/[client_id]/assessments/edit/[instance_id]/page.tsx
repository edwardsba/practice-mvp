import { and, desc, eq } from "drizzle-orm"
import { notFound, redirect } from "next/navigation"

import { PractitionerAssessmentForm } from "@/components/assessments/practitioner-assessment-form"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { assessmentResults, clients, practitionerProfiles } from "@/db/schema"
import { recordView } from "@/lib/audit/record-opened"
import { loadFormDefinitionByCode } from "@/lib/assessments/load-form-definition"
import { loadAssessmentInstanceForForm } from "@/lib/assessments/load-instance-for-form"
import { loadCompletedByForInstance } from "@/lib/assessments/load-stressors"
import { canCompleteInSharedForm } from "@/lib/assessments/practitioner-routes"
import { saveEditPractitionerAssessment } from "@/lib/assessments/save-practitioner-assessment"
import { requirePractitionerContext } from "@/lib/auth"
import { todayDateInput } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { formatPractitionerPreferredName } from "@/lib/practitioner/format"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function EditPractitionerAssessmentPage({
  params,
}: {
  params: Promise<{ client_id: string; instance_id: string }>
}) {
  const { client_id: clientId, instance_id: instanceId } = await params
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

  const instance = await loadAssessmentInstanceForForm({
    instanceId,
    clientId,
    practiceId: context.practiceId,
  })
  if (!instance) notFound()

  // AT-25: client-completed results cannot be edited — typing the URL redirects.
  const completedBy = await loadCompletedByForInstance(instanceId)
  if (completedBy === "client") {
    const [currentResult] = await db
      .select({ assessmentResultId: assessmentResults.assessmentResultId })
      .from(assessmentResults)
      .where(
        and(
          eq(assessmentResults.assessmentInstanceId, instanceId),
          eq(assessmentResults.clientId, clientId),
          eq(assessmentResults.practiceId, context.practiceId),
        ),
      )
      .orderBy(desc(assessmentResults.createdAt))
      .limit(1)

    if (currentResult) {
      redirect(
        `/clients/${clientId}/results/${currentResult.assessmentResultId}`,
      )
    }
    notFound()
  }

  const definition = await loadFormDefinitionByCode(instance.assessmentCode, { assessmentInstanceId: instanceId })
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

  const saveAction = saveEditPractitionerAssessment.bind(
    null,
    clientId,
    instanceId,
  )

  recordView(context, {
    clientId,
    eventType: "assessment.viewed",
    entityType: "assessment_instance",
    entityId: instanceId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/assessments/edit/[instance_id]">
        <PractitionerAssessmentForm
          mode="edit"
          clientId={clientId}
          clientName={clientName}
          practitionerName={practitionerName}
          assessmentCode={instance.assessmentCode}
          displayName={definition.displayName}
          template={definition.template}
          instructions={definition.instructions}
          elements={definition.elements}
          initialAnswers={instance.answers}
          initialAssessmentDate={instance.assessmentDate || todayDateInput()}
          sessionNoteId={instance.sessionNoteId}
          instanceId={instanceId}
          clientDateOfBirth={client.dateOfBirth}
          saveAction={saveAction}
        />
      </PageBody>
    </AppShell>
  )
}
