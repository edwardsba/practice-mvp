import { notFound } from "next/navigation"
import { and, eq } from "drizzle-orm"

import { createDraftSessionNote } from "@/app/session-notes/actions"
import { AsqStatusBadge } from "@/components/session-notes/asq-status-badge"
import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import { SessionNotePdfDownloadLink } from "@/components/session-notes/session-note-pdf-download-link"
import { AppShell } from "@/components/app-shell"
import { PageHeader } from "@/components/shared/page-header"
import { RecordList } from "@/components/shared/record-list"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import {
  formatSessionNoteDate,
  formatSessionNoteTime,
} from "@/lib/session-notes/format"
import { loadSessionNotesForPractice } from "@/lib/session-notes/load"
import { SESSION_NOTE_STATUS_CONFIG } from "@/lib/status"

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
    })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) {
    notFound()
  }

  const notes = await loadSessionNotesForPractice(
    context.practiceId,
    "all",
    clientId
  )
  const clientName = `${client.firstName} ${client.lastName}`

  return (
    <AppShell>
      <PageHeader
        page="/clients/[client_id]/session-notes"
        data={{ clientId, clientName }}
        kicker="Session notes"
        title={clientName}
        summary={`${notes.length} session note${notes.length === 1 ? "" : "s"}`}
        action={
          <form
            action={createDraftSessionNote.bind(null, clientId, null)}
          >
            <Button type="submit">Add session note</Button>
          </form>
        }
      />

      <RecordList
        page="/clients/[client_id]/session-notes"
        empty="No session notes yet."
        columns={[
          { id: "date", label: "Date", part: "name" },
          { id: "time", label: "Time", part: "name" },
          { id: "status", label: "Status", part: "status" },
          { id: "psq", label: "PSQ", part: "hidden" },
          { id: "asq", label: "ASQ", part: "hidden" },
          { id: "pdf", label: "PDF", part: "hidden" },
        ]}
        items={notes.map((note) => ({
          key: note.sessionNoteId,
          href: `/session-notes/${note.sessionNoteId}`,
          cells: {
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
            pdf:
              note.status === "finalised" && note.pdfStoragePath ? (
                <SessionNotePdfDownloadLink sessionNoteId={note.sessionNoteId} />
              ) : (
                "—"
              ),
          },
        }))}
      />
    </AppShell>
  )
}
