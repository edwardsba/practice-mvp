import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { FeedbackOverTimeTable } from "@/app/clients/[client_id]/assessments/feedback/feedback-over-time-table"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { clients } from "@/db/schema"
import { loadPsfFeedbackForClient } from "@/lib/assessments/load-psf-feedback"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClientFeedbackPage({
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

  const { sessions, completedAppointments } = await loadPsfFeedbackForClient(
    clientId,
    context.practiceId,
  )
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/assessments/feedback">
        <PageHeader
          page="/clients/[client_id]/assessments/feedback"
          data={{ clientId, clientName }}
          kicker="Feedback"
          title={asTyped(clientName)}
          summary="Post-session feedback over time"
        />

        <FeedbackOverTimeTable
          clientId={clientId}
          sessions={sessions}
          completedAppointments={completedAppointments}
        />
      </PageBody>
    </AppShell>
  )
}
