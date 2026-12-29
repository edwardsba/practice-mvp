import { SessionNotesFilter } from "@/app/session-notes/session-notes-filter"
import { AppShell } from "@/components/app-shell"
import { PageBody } from "@/components/shared/page-body"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { DOCUMENT_STATUS_CONFIG } from "@/lib/documents/kinds"
import { requirePractitionerContext } from "@/lib/auth"
import { emptyList } from "@/lib/ui/message-words"
import {
  SESSION_NOTE_FILTER_VALUES,
  type SessionNoteFilter,
} from "@/lib/session-notes/constants"
import { asqListStatus, psqListStatus } from "@/lib/session-notes/format"
import { loadSessionNotesForPractice } from "@/lib/session-notes/load"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"

function parseFilter(value: string | undefined): SessionNoteFilter {
  if (
    value &&
    SESSION_NOTE_FILTER_VALUES.includes(value as SessionNoteFilter)
  ) {
    return value as SessionNoteFilter
  }
  return "all"
}

export default async function SessionNotesPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; client_id?: string }>
}) {
  const { filter: filterParam, client_id: clientIdParam } = await searchParams
  const filter = parseFilter(filterParam)
  const clientId = clientIdParam?.trim() || undefined
  const context = await requirePractitionerContext()

  const notes = await loadSessionNotesForPractice(
    context.practiceId,
    filter,
    clientId,
  )
  return (
    <AppShell>
      <PageBody page="/session-notes">
        <PageHeader page="/session-notes" title="Session notes" />

        <div className="mb-6">
          <SessionNotesFilter currentFilter={filter} clientId={clientId} />
        </div>

        <RecordList
          page="/session-notes"
          empty={emptyList("session notes")}
          columns={[
            { id: "client", label: "Client", part: "name" },
            { id: "date", label: "Date", part: "fact" },
            { id: "time", label: "Time", part: "fact" },
            { id: "status", label: "Status", part: "status" },
            { id: "psq", label: "PSQ", part: "hidden" },
            { id: "asq", label: "ASQ", part: "hidden" },
          ]}
          items={notes.map((note) => ({
            key: note.sessionNoteId,
            href: `/session-notes/${note.sessionNoteId}`,
            cells: {
              client: clientNameOnScreen({
                firstName: note.clientFirstName,
                preferredName: note.clientPreferredName,
                lastName: note.clientLastName,
              }),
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
