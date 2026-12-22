"use client"

import { createNewSessionNoteVersionAction } from "@/app/session-notes/actions"
import { AsqStatusBadge } from "@/components/session-notes/asq-status-badge"
import { PsqStatusBadge } from "@/components/session-notes/psq-status-badge"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  ValueLink,
} from "@/components/shared/details"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  formatSessionNoteDate,
  formatSessionNoteTime,
} from "@/lib/session-notes/format"

export function SessionNoteActions({
  sessionNoteId,
  clientId,
  clientName,
  isFinalised,
  pdfStoragePath,
  appointmentId,
  sessionDate,
  sessionTime,
  nextAppointment,
  preSessionBatterySentAt,
  psqBatteryStatus,
  asqCompleted,
  versionNumber,
  previousVersionId,
}: {
  sessionNoteId: string
  clientId: string
  clientName: string
  status: string
  isFinalised: boolean
  pdfStoragePath: string | null
  appointmentId: string | null
  sessionDate: string
  sessionTime: string | null
  nextAppointment: { appointmentId: string; label: string } | null
  preSessionBatterySentAt: Date | null
  psqBatteryStatus: string | null
  asqCompleted: boolean
  versionNumber: number
  previousVersionId: string | null
}) {
  const sessionDateTime = (
    <>
      {formatSessionNoteDate(sessionDate)}
      {sessionTime ? `, ${formatSessionNoteTime(sessionTime)}` : ""}
    </>
  )

  return (
    <Card className="no-print">
      <CardHeader>
        <CardTitle>Status</CardTitle>
      </CardHeader>
      <CardContent>
        <DetailList>
          <DetailLine
            label="Client"
            value={<ValueLink href={`/clients/${clientId}`}>{clientName}</ValueLink>}
          />
          {isFinalised ? (
            <DetailLine
              label="Session note"
              value={
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" size="sm" asChild>
                      <a href={`/api/session-notes/${sessionNoteId}/pdf`} download>
                        Download PDF
                      </a>
                    </Button>
                    <form
                      action={createNewSessionNoteVersionAction.bind(
                        null,
                        sessionNoteId
                      )}
                    >
                      <Button variant="outline" size="sm" type="submit">
                        Edit / Create new version
                      </Button>
                    </form>
                  </div>
                  <p className="text-xs font-normal text-muted-foreground">
                    Version {versionNumber}
                    {previousVersionId ? (
                      <>
                        {" · "}
                        <ValueLink href={`/session-notes/${previousVersionId}`}>
                          View previous version
                        </ValueLink>
                      </>
                    ) : null}
                  </p>
                </div>
              }
            />
          ) : null}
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
            label="Next appointment"
            value={
              nextAppointment ? (
                <ValueLink href={`/appointments/${nextAppointment.appointmentId}`}>
                  {nextAppointment.label}
                </ValueLink>
              ) : (
                <EmptyValue />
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
            label="Questionnaires"
            value={
              <span className="flex flex-row flex-nowrap items-center gap-3">
                <span className="flex flex-row flex-nowrap items-center gap-1.5">
                  <span className="text-xs font-normal text-muted-foreground">PSQ</span>
                  <PsqStatusBadge
                    sentAt={preSessionBatterySentAt}
                    psqBatteryStatus={psqBatteryStatus}
                  />
                </span>
                <span className="flex flex-row flex-nowrap items-center gap-1.5">
                  <span className="text-xs font-normal text-muted-foreground">ASQ</span>
                  <AsqStatusBadge asqCompleted={asqCompleted} />
                </span>
              </span>
            }
          />
        </DetailList>
      </CardContent>
    </Card>
  )
}
