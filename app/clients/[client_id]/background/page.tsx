import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { ClientBackgroundPage } from "@/components/client-background/client-background-page"
import { StartBackgroundInterviewButton } from "@/components/client-background/start-background-interview-button"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { recordView } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { loadBackgroundPage } from "@/lib/client-background/load-page"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClientBackgroundRoute({
  params,
}: {
  params: Promise<{ client_id: string }>
}) {
  const { client_id: clientId } = await params
  const context = await requirePractitionerContext()
  const data = await loadBackgroundPage(clientId, context)
  if (!data) notFound()
  const clientName = data.clientName ?? ""

  recordView(context, {
    clientId,
    eventType: "client_background.viewed",
    entityType: "client",
    entityId: clientId,
  })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/background">
        <PageHeader
          page="/clients/[client_id]/background"
          data={{ clientId, clientName }}
          kicker="Client background"
          title={asTyped(clientName)}
          summary="Intake details, background and history"
          action={
            <StartBackgroundInterviewButton
              clientId={clientId}
              inProgress={Boolean(data.inProgressCounts)}
            />
          }
        />
        <ClientBackgroundPage {...data} />
      </PageBody>
    </AppShell>
  )
}
