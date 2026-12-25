import { SessionNotesFilter } from "@/app/session-notes/session-notes-filter"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { AsqStatusBadge } from "@/components/session-notes/asq-status-badge"
import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { formatClientNameLastFirst } from "@/lib/appointments/format"
import { requirePractitionerContext } from "@/lib/auth"
import { SESSION_NOTE_STATUS_CONFIG } from "@/lib/status"
import {
  SESSION_NOTE_FILTER_VALUES,
  type SessionNoteFilter,
} from "@/lib/session-notes/constants"
import {
  formatSessionNoteDate,
  formatSessionNoteTime,
} from "@/lib/session-notes/format"
import { loadSessionNotesForPractice } from "@/lib/session-notes/load"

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
    clientId
  )
  return (
    <AppShell>
      <PageHeader
        page="/session-notes"
        title="Session notes"
      />

      <div className="mb-6">
        <SessionNotesFilter currentFilter={filter} clientId={clientId} />
      </div>

      <RecordList
        page="/session-notes"
        empty="No session notes yet."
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
            client: formatClientNameLastFirst(
              note.clientFirstName,
              note.clientLastName
            ),
            date: formatSessionNoteDate(note.sessionDate),
            time: formatSessionNoteTime(note.sessionTime),
            status: (
              <StatusBadge
                status={note.status}
                statusMap={SESSION_NOTE_STATUS_CONFIG}
              />
            ),
            psq: (
              <PsqStatusBadge
                sentAt={note.preSessionBatterySentAt}
                psqBatteryStatus={note.psqBatteryStatus}
              />
            ),
            asq: <AsqStatusBadge asqCompleted={note.asqCompleted} />,
          },
        }))}
      />
    </AppShell>
  )
}
