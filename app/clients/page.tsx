import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { getActiveClients } from "@/app/clients/actions"
import { ClientsTable } from "@/app/clients/clients-table"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function ClientsPage() {
  const clients = await getActiveClients()

  return (
    <AppShell>
      <PageBody page="/clients">
        <PageHeader
          page="/clients"
          title="Clients"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/clients", "new-client")}>+ Add client</Button>} />
          }
        />
        <ClientsTable clients={clients} />
      </PageBody>
    </AppShell>
  )
}
