import Link from "next/link"
import { notFound } from "next/navigation"

import { CrisisPlanToolbar } from "@/components/crisis-plan/crisis-plan-toolbar"
import { CrisisPlanView } from "@/components/crisis-plan/crisis-plan-view"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { formatDate } from "@/lib/dates/format"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import {
  loadCrisisPlanForPractice,
  loadCrisisPlanVersions,
  loadEmergencyContacts,
  verifyClientInPractice,
} from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"

const PLAN_STATUS_CONFIG = {
  active: { label: "Active", variant: "success" as const },
  inactive: { label: "Inactive", variant: "muted" as const },
}

function formatVersionDate(value: Date) {
  return value.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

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
    context.practiceId
  )
  if (!plan) {
    notFound()
  }

  const [contacts, versions, emailContext] = await Promise.all([
    loadEmergencyContacts(clientId, context.practiceId),
    loadCrisisPlanVersions(clientId, context.practiceId),
    getQuestionnaireEmailContext(
      context.practiceId,
      context.practitionerProfileId
    ),
  ])

  const clientName = `${client.firstName} ${client.lastName}`

  return (
    <AppShell>
      <PageHeader
                page="/clients/[client_id]/crisis-plan/[plan_id]"
                data={{ clientId, clientName, planId }}
                kicker="Crisis plan"
                title={clientName}
                summary={`Version ${plan.versionNumber} · ${formatDate(plan.createdAt)}`}
                badge={
                    <StatusBadge
                      status={plan.isActive ? "active" : "inactive"}
                      statusMap={PLAN_STATUS_CONFIG}
                    />
                  }
                action={<>{
                    plan.isActive ? (
                      <Button variant="outline" asChild>
                        <Link href={`/clients/${clientId}/crisis-plan/${planId}/edit`}>
                          Edit / Create new version
                        </Link>
                      </Button>
                    ) : undefined
                  }{
                    <CrisisPlanToolbar
                      crisisPlanId={planId}
                      clientEmail={client.email?.trim() || null}
                      templateVariables={{
                        client_first_name: client.firstName.trim() || "there",
                        practice_name: emailContext?.practiceName ?? "your practice",
                        practitioner_name:
                          emailContext?.practitionerName ?? "your practitioner",
                      }}
                      autoOpenSend={openSend === "1"}
                    />
                  }</>}
              />

      <CrisisPlanView plan={plan} contacts={contacts} clientName={clientName} />

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Version history</CardTitle>
        </CardHeader>
        <CardContent>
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
                  {formatVersionDate(version.createdAt)}
                  {version.isActive ? (
                    <span className="ml-2 font-medium text-foreground">
                      (Active)
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </AppShell>
  )
}
