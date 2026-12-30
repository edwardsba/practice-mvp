import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { FindList } from "@/components/shared/record-list"
import { findList } from "@/lib/lists/find-lists"
import { LIST_SHOWN } from "@/lib/lists/shown"

export default async function SessionNotesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; client_id?: string }>
}) {
  const { filter, client_id: clientId } = await searchParams
  const first = await findList("sessionNotes", { filter, clientId, count: LIST_SHOWN })

  return (
    <AppShell>
      <PageBody page="/session-notes">
        <PageHeader page="/session-notes" title="Session notes" />
        <FindList first={first} />
      </PageBody>
    </AppShell>
  )
}
