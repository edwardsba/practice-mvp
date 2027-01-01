import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { emptyList } from "@/lib/ui/message-words"
import { asqListStatus, psqListStatus } from "@/lib/session-notes/format"
import { loadSessionNotesForPractice } from "@/lib/session-notes/load"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"
import { asTyped } from "@/lib/ui/title-words"

export default async function ClientSessionNotesPage({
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

  const notes = await loadSessionNotesForPractice(
    context.practiceId,
    "all",
    clientId,
  )
  const clientName = `${clientNameOnScreen({ firstName: client.firstName, preferredName: client.preferredName, lastName: client.lastName })}`

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/session-notes">
        <PageHeader
          page="/clients/[client_id]/session-notes"
          data={{ clientId, clientName }}
          kicker="Session notes"
          title={asTyped(clientName)}
          summary={`${notes.length} session note${notes.length === 1 ? "" : "s"}`}
          action={
            <ButtonRow main={<Button kind="main" href={newSessionNoteHref(clientId)}>+ Add session note</Button>} />
          }
        />

        <RecordList
          page="/clients/[client_id]/session-notes"
          empty={emptyList("session notes")}
          columns={[
            { id: "date", label: "Date", part: "name" },
            { id: "time", label: "Time", part: "name" },
            { id: "status", label: "Status", part: "status" },
            { id: "psq", label: "PSQ", part: "hidden" },
            { id: "asq", label: "ASQ", part: "hidden" },
          ]}
          items={notes.map((note) => ({
            key: note.sessionNoteId,
            href: `/session-notes/${note.sessionNoteId}`,
            cells: {
              date: formatDateWithWeekday(note.sessionDate),
              time: formatTime(note.sessionTime) || "—",
              status: {
                status: note.status,
                statusMap: DOCUMENT_STATUS_CONFIG,
              },
              psq: psqListStatus(
                note.preSessionBatterySentAt,
                note.psqBatteryStatus,
              ),
              asq: asqListStatus(note.asqCompleted),
            },
          }))}
        />
      </PageBody>
    </AppShell>
  )
}
