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
import { CardCorner } from "@/components/shared/card-corner"
import { DocumentMenu } from "@/components/shared/document-menu"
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
        {isFinalised ? (
          <CardCorner>
            <form
              action={createNewSessionNoteVersionAction.bind(
                null,
                sessionNoteId
              )}
            >
              <Button variant="outline" size="sm" type="submit" className="min-h-11">
                Edit / Create new version
              </Button>
            </form>
            <DocumentMenu
              label="Session note menu"
              downloadHref={`/api/session-notes/${sessionNoteId}/pdf`}
              previousHref={
                previousVersionId ? `/session-notes/${previousVersionId}` : undefined
              }
            />
          </CardCorner>
        ) : null}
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
              value={`Version ${versionNumber}`}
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
            value={<AsqStatusBadge asqCompleted={asqCompleted} empty="not-recorded" />}
          />
        </DetailList>
      </CardContent>
    </Card>
  )
}
