"use client"

import { EmptyLine } from "@/components/shared/messages"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { AsqStatusBadge } from "@/components/session-notes/asq-status-badge"
import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import {
  DetailLine,
  DetailList,
  ValueLink,
} from "@/components/shared/details"
import { DocumentCorner } from "@/components/shared/document"
import type { DocumentPage } from "@/lib/documents/kinds"
import { SectionCard } from "@/components/shared/section-card"
import { formatDateWithWeekday, formatTime } from "@/lib/dates/format"

export function SessionNoteActions({
  page,
  writing,
  clientId,
  clientName,
  appointmentId,
  sessionDate,
  sessionTime,
  nextAppointment,
  preSessionBatterySentAt,
  psqBatteryStatus,
  asqCompleted,
}: {
  page: DocumentPage
  writing: boolean
  clientId: string
  clientName: string
  appointmentId: string | null
  sessionDate: string
  sessionTime: string | null
  nextAppointment: { appointmentId: string; label: string } | null
  preSessionBatterySentAt: Date | null
  psqBatteryStatus: string | null
  asqCompleted: boolean
}) {
  const sessionDateTime = (
    <>
      {formatDateWithWeekday(sessionDate)}
      {sessionTime ? `, ${formatTime(sessionTime)}` : ""}
    </>
  )

  return (
    <SectionCard
      title="Status"
      screenOnly
      corner={writing ? undefined : <DocumentCorner page={page} />}
    >
      <DetailList>
        <DetailLine
          label={DOCUMENT_WORDS.client}
          value={
            <ValueLink href={`/clients/${clientId}`}>{clientName}</ValueLink>
          }
        />
        <DetailLine label="Session note" value={page.summary} />
        <DetailLine
          label="Appointment"
          value={
            appointmentId ? (
              <ValueLink href={`/appointments/${appointmentId}`}>
                {sessionDateTime}
              </ValueLink>
            ) : (
              sessionDateTime
            )
          }
        />
        <DetailLine
          label={SESSION_NOTE_WORDS.next}
          value={
            nextAppointment ? (
              <ValueLink
                href={`/appointments/${nextAppointment.appointmentId}`}
              >
                {nextAppointment.label}
              </ValueLink>
            ) : (
              <EmptyLine>{SESSION_NOTE_WORDS.noNext}</EmptyLine>
            )
          }
          action={
            nextAppointment ? undefined : (
              <ValueLink href={`/calendar?view=month&clientId=${clientId}`}>
                Schedule appointment →
              </ValueLink>
            )
          }
        />
        <DetailLine
          label="PSQ"
          value={
            <PsqStatusBadge
              sentAt={preSessionBatterySentAt}
              psqBatteryStatus={psqBatteryStatus}
              empty="not-recorded"
            />
          }
        />
        <DetailLine
          label="ASQ"
          value={
            <AsqStatusBadge asqCompleted={asqCompleted} empty="not-recorded" />
          }
        />
      </DetailList>
    </SectionCard>
  )
}
