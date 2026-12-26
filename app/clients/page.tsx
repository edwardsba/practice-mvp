import Link from "next/link"
import { Suspense } from "react"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getActiveClients } from "@/app/clients/actions"
import { ClientPanelHost } from "@/components/clients/client-panel-host"
import { ClientsTable } from "@/app/clients/clients-table"
import { Button } from "@/components/ui/button"
import { newClientPanelHref } from "@/lib/appointments/panel-url"
import { requirePractitionerContext } from "@/lib/auth"

export default async function ClientsPage() {
  const [clients, context] = await Promise.all([
    getActiveClients(),
    requirePractitionerContext(),
  ])

  return (
    <AppShell>
      <PageBody page="/clients">
        <PageHeader
          page="/clients"
          title="Clients"
          action={
            <Button asChild>
              <Link href={newClientPanelHref()}>Add client</Link>
            </Button>
          }
        />
        <ClientsTable clients={clients} />
        <Suspense fallback={null}>
          <ClientPanelHost practiceId={context.practiceId} />
        </Suspense>
      </PageBody>
    </AppShell>
  )
}
