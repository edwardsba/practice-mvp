import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"

export default async function AllCommunicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>
}) {
  const { filter } = await searchParams
  const first = await findList("communicationHistory", { filter, count: LIST_SHOWN })

  return (
    <AppShell>
      <PageBody page="/communications">
        <PageHeader page="/communications" title="Communications" />
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
