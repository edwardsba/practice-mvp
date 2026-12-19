import Link from "next/link"
import { Suspense } from "react"

import { AppShell } from "@/components/app-shell"
import { RecordPageVisit } from "@/components/ui/back-button"
import { getActiveClients } from "@/app/clients/actions"
import { ClientPanelHost } from "@/components/clients/client-panel-host"
import { ClientsTable } from "@/app/clients/clients-table"
import { Button } from "@/components/ui/button"
import { ListPageHeader } from "@/components/ui/list-page-header"
import { newClientPanelHref } from "@/lib/appointments/panel-url"
import { requirePractitionerContext } from "@/lib/auth"

export default async function ClientsPage() {
  const [clients, context] = await Promise.all([
    getActiveClients(),
    requirePractitionerContext(),
  ])

  return (
    <AppShell>
      <RecordPageVisit page="/clients" />
      <ListPageHeader
        heading="Clients"
        action={
          <Button asChild>
            <Link href={newClientPanelHref()}>Add Client</Link>
          </Button>
        }
      />
      <ClientsTable clients={clients} />
      <Suspense fallback={null}>
        <ClientPanelHost practiceId={context.practiceId} />
      </Suspense>
    </AppShell>
  )
}
