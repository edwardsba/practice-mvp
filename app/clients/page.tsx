import { AppShell } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function ClientsPage() {
  const first = await findList("clients", { count: LIST_SHOWN })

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
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
