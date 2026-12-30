import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"

export default async function AllReportsPage() {
  const first = await findList("reports", { count: LIST_SHOWN })

  return (
    <AppShell>
      <PageBody page="/reports">
        <PageHeader page="/reports" title="Reports" />
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
