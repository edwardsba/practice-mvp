import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { AssessmentsTable } from "@/app/clients/[client_id]/assessments/assessments-table"
import { AppShell } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { PageBody } from "@/components/shared/page-body"
import { ValueLink } from "@/components/shared/details"
import { PageHeader } from "@/components/shared/page-header"
import { clients } from "@/db/schema"
import { loadAssessmentResultsForClient } from "@/lib/assessments/load-results"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { addAssessmentHref } from "@/lib/navigation/panel-url"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClientAssessmentsPage({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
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

  if (!client) {
    notFound()
  }

  const results = await loadAssessmentResultsForClient(clientId, context.practiceId)
  const clientName = clientNameOnScreen(client)

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/assessments">
        <PageHeader
          page="/clients/[client_id]/assessments"
          data={{ clientId, clientName }}
          kicker="Assessments"
          title={asTyped(clientName)}
          summary={
            <>
              {`${results.length} result${results.length === 1 ? "" : "s"}`} ·{" "}
              <ValueLink href={`/clients/${clientId}/assessments/feedback`}>Feedback over time</ValueLink>
            </>
          }
          action={
            <ButtonRow
              main={
                <Button kind="main" href={addAssessmentHref(`/clients/${clientId}/assessments`, clientId)}>
                  + Add assessment
                </Button>
              }
            />
          }
        />

        <AssessmentsTable clientId={clientId} results={results} />
      </PageBody>
    </AppShell>
  )
}
