import Link from "next/link"
import { notFound } from "next/navigation"

import { CrisisPlanView } from "@/components/crisis-plan/crisis-plan-view"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { StatusBadge } from "@/components/ui/status-badge"
import { recordView } from "@/lib/audit/record-opened"
import { CRISIS_PLAN_STATUS_CONFIG } from "@/lib/status"
import { formatDate } from "@/lib/dates/format"
import { SectionCard } from "@/components/shared/section-card"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import {
  loadCrisisPlanForPractice,
  loadCrisisPlanVersions,
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import {
  clientNameOnRecord,
  clientNameOnScreen,
  clientNameToGreet,
} from "@/lib/clients/client-name"

export default async function CrisisPlanViewPage({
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

  const plan = await loadCrisisPlanForPractice(
    planId,
    clientId,
    context.practiceId,
  )
  if (!plan) {
    notFound()
  }

  const [contacts, versions, emailContext] = await Promise.all([
    loadEmergencyContacts(clientId, context.practiceId),
    loadCrisisPlanVersions(clientId, context.practiceId),
    getQuestionnaireEmailContext(
      context.practiceId,
      context.practitionerProfileId,
    ),
  ])

  const clientName = clientNameOnScreen({
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
  })
  const clientRecordName = clientNameOnRecord({
    firstName: client.firstName,
    lastName: client.lastName,
  })

  recordView(context, {
    clientId,
    eventType: "crisis_plan.viewed",
    entityType: "crisis_plan",
    entityId: planId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/crisis-plan/[plan_id]">
        <PageHeader
          page="/clients/[client_id]/crisis-plan/[plan_id]"
          data={{ clientId, clientName, planId }}
          kicker="Crisis plan"
          title={clientName}
          summary={`Version ${plan.versionNumber} · ${formatDate(plan.createdAt)}`}
          badge={
            <StatusBadge
              status={plan.isActive ? "active" : "inactive"}
              statusMap={CRISIS_PLAN_STATUS_CONFIG}
            />
          }
        />

        <CrisisPlanView
          plan={plan}
          contacts={contacts}
          clientName={clientRecordName}
          editHref={
            plan.isActive
              ? `/clients/${clientId}/crisis-plan/${planId}/edit`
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
          <ul className="space-y-2">
            {versions.map((version) => (
              <li key={version.crisisPlanId}>
                <Link
                  href={`/clients/${clientId}/crisis-plan/${version.crisisPlanId}`}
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
        </SectionCard>
      </PageBody>
    </AppShell>
  )
}
