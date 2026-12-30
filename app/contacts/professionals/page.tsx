import { AppShell } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"
import { panelHref } from "@/lib/navigation/panel-url"

export default async function ProfessionalsPage() {
  const first = await findList("professionals", { count: LIST_SHOWN })

  return (
    <AppShell>
      <PageBody page="/contacts/professionals">
        <PageHeader
          page="/contacts/professionals"
          title="Professionals"
          action={
            <ButtonRow main={<Button kind="main" href={panelHref("/contacts/professionals", "new-professional")}>+ Add professional</Button>} />
          }
        />
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
