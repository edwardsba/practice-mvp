import { recordView } from "@/lib/audit/record-opened"
import { emptyList } from "@/lib/ui/message-words"
import { EmptyLine } from "@/components/shared/messages"
import Link from "next/link"
import { notFound } from "next/navigation"

import { TreatmentPlanView } from "@/components/treatment-plan/treatment-plan-view"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/ui/status-badge"
import { TREATMENT_PLAN_STATUS_CONFIG } from "@/lib/status"
import { clientNameToGreet } from "@/lib/clients/client-name"
import { formatDate } from "@/lib/dates/format"
import { SectionCard } from "@/components/shared/section-card"
import {
  loadTreatmentPlanForPractice,
  loadTreatmentPlanVersions,
  verifyClientInPractice,
} from "@/lib/treatment-plans/load"
import { loadActiveCrisisPlanSummary } from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import {
  formatTreatmentPlanMedicationLine,
  medicationSupervisionForTreatmentPlan,
} from "@/lib/client-background/medication"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import {
  loadMedicationSupervisionForClient,
  loadProfessionalsByIds,
} from "@/lib/medical-contacts/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"

export default async function TreatmentPlanViewPage({
  params,
  searchParams,
}: {
  params: Promise<{ client_id: string; plan_id: string }>
  searchParams: Promise<{ openSend?: string }>
}) {
  const { client_id: clientId, plan_id: planId } = await params
  const { openSend } = await searchParams
  const context = await requirePractitionerContext()

  const client = await verifyClientInPractice(clientId, context.practiceId)
  if (!client) {
    notFound()
  }

  const plan = await loadTreatmentPlanForPractice(
    planId,
    clientId,
    context.practiceId,
  )
  if (!plan) {
    notFound()
  }

  const [versions, emailContext, crisisPlanSummary, medication] =
    await Promise.all([
      loadTreatmentPlanVersions(clientId, context.practiceId),
      getQuestionnaireEmailContext(
        context.practiceId,
        context.practitionerProfileId,
      ),
      loadActiveCrisisPlanSummary(clientId, context.practiceId),
      plan.medicationSupervisionJson
        ? Promise.resolve(null)
        : loadMedicationSupervisionForClient(clientId, context.practiceId),
    ])
  const supervisingProfessionals =
    !plan.medicationSupervisionJson && medication
      ? await loadProfessionalsByIds(
          context.practiceId,
          medication.supervisingProfessionalId
            ? [medication.supervisingProfessionalId]
            : [],
        )
      : []
  const medicationSupervision =
    plan.medicationSupervisionJson ??
    medicationSupervisionForTreatmentPlan(medication, supervisingProfessionals)
  const medicationSupervisedLine = formatTreatmentPlanMedicationLine(
    medicationSupervision,
  )

  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  recordView(context, {
    clientId,
    eventType: "treatment_plan.viewed",
    entityType: "treatment_plan",
    entityId: planId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/treatment-plan/[plan_id]">
        <PageHeader
          page="/clients/[client_id]/treatment-plan/[plan_id]"
          data={{ clientId, clientName, planId }}
          kicker="Treatment plan"
          title={clientName}
          summary={`Version ${plan.versionNumber} · ${formatDate(plan.createdAt)}`}
          badge={
            <StatusBadge
              status={plan.isActive ? "active" : "superseded"}
              statusMap={TREATMENT_PLAN_STATUS_CONFIG}
            />
          }
        />

        <TreatmentPlanView
          plan={plan}
          clientId={clientId}
          crisisPlanSummary={crisisPlanSummary}
          medicationSupervisedLine={medicationSupervisedLine}
          editHref={
            plan.isActive
              ? `/clients/${clientId}/treatment-plan/${planId}/edit`
              : undefined
          }
          clientEmail={client.email?.trim() || null}
          templateVariables={{
            client_first_name: clientNameToGreet({
              firstName: client.firstName,
              preferredName: client.preferredName,
            }),
            practice_name: emailContext?.practiceName ?? "your practice",
            practitioner_name:
              emailContext?.practitionerName ?? "your practitioner",
          }}
          autoOpenSend={openSend === "1"}
        />

        <SectionCard title="Version history">
          {versions.length === 0 ? (
            <EmptyLine>{emptyList("versions found", { yet: false })}</EmptyLine>
          ) : (
            <ul className="space-y-2">
              {versions.map((version) => (
                <li key={version.treatmentPlanId}>
                  <Link
                    href={`/clients/${clientId}/treatment-plan/${version.treatmentPlanId}`}
                    className={`text-sm hover:underline ${
                      version.isActive
                        ? "font-semibold text-primary"
                        : "text-primary"
                    }`}
                  >
                    Version {version.versionNumber} —{" "}
                    {formatDate(version.createdAt)}
                    {version.isActive ? (
                      <span className="ml-2 font-medium text-foreground">
                        (Active)
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
