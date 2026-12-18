"use client"

import Link from "next/link"

import { PreSessionBatteryStatus } from "@/app/appointments/[appointment_id]/pre-session-battery-status"
import { createDraftSessionNote } from "@/app/session-notes/actions"
import { AppointmentStatusControl } from "@/components/appointments/appointment-status-control"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCurrency } from "@/lib/appointment-types/format"
import {
  APPOINTMENT_MODE_LABELS,
  type AppointmentMode,
} from "@/lib/appointments/constants"
import {
  formatAppointmentTime,
  formatAutomationTimestamp,
  formatClientNameLastFirst,
} from "@/lib/appointments/format"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import type { loadAppointmentForPractice } from "@/lib/appointments/load"
import {
  formatApprovalProgress,
  formatDisplayDate,
} from "@/lib/funding/format"
import type { loadSessionNoteForAppointment } from "@/lib/session-notes/load"

export type AppointmentDetailsAppointment = NonNullable<
  Awaited<ReturnType<typeof loadAppointmentForPractice>>
>

export type AppointmentDetailsSessionNote = Awaited<
  ReturnType<typeof loadSessionNoteForAppointment>
>

function formatAppointmentDateTime(date: string, time: string): string {
  return `${formatDisplayDate(date)} at ${formatAppointmentTime(time)}`
}

export function AppointmentDetails({
  appointment,
  linkedSessionNote,
  autoOpenPreSession,
  onEdit,
}: {
  appointment: AppointmentDetailsAppointment
  linkedSessionNote: AppointmentDetailsSessionNote
  autoOpenPreSession: boolean
  onEdit: () => void
}) {
  const appointmentId = appointment.appointmentId
  const clientName = formatClientNameLastFirst(
    appointment.clientFirstName,
    appointment.clientLastName
  )
  const notes = appointment.notes?.trim() ?? ""

  return (
    <>
      <EntityPageHeader
        kicker="Appointment"
        name={clientName}
        subheading={formatAppointmentDateTime(
          appointment.appointmentDate,
          appointment.appointmentTime
        )}
        action={
          linkedSessionNote ? (
            <Button asChild variant="default">
              <Link
                href={`/session-notes/${linkedSessionNote.sessionNoteId}`}
              >
                View Session Note
              </Link>
            </Button>
          ) : (
            <form
              action={createDraftSessionNote.bind(
                null,
                appointment.clientId,
                appointmentId
              )}
            >
              <Button type="submit" variant="default">
                Create Session Note
              </Button>
            </form>
          )
        }
      />

      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Details</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={onEdit}>
            Edit
          </Button>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Client</dt>
              <dd className="font-medium">
                <Link
                  href={`/clients/${appointment.clientId}`}
                  className="text-primary hover:underline"
                >
                  {clientName}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Date &amp; time</dt>
              <dd className="font-medium">
                {formatAppointmentDateTime(
                  appointment.appointmentDate,
                  appointment.appointmentTime
                )}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Mode</dt>
              <dd className="font-medium">
                {APPOINTMENT_MODE_LABELS[
                  appointment.mode as AppointmentMode
                ] ?? appointment.mode}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Location</dt>
              <dd className="font-medium">
                {appointment.mode === "online"
                  ? "Online"
                  : resolveAppointmentLocationText(
                      appointment.location,
                      appointment.practiceLocationNickname ?? null,
                      appointment.practiceAddress ?? null,
                      appointment.practiceName ?? ""
                    )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Fees</CardTitle>
        </CardHeader>
        <CardContent>
          {!appointment.appointmentTypeId ? (
            <p className="text-sm text-muted-foreground">
              No appointment type selected.
            </p>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Fee</TableHead>
                    <TableHead>Tax</TableHead>
                    <TableHead>Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>
                      {appointment.appointmentTypeNickname ?? "—"}
                    </TableCell>
                    <TableCell>
                      {appointment.appointmentTypeReferenceNumber?.trim() || "—"}
                    </TableCell>
                    <TableCell>
                      {formatCurrency(appointment.appointmentTypeFee)}
                    </TableCell>
                    <TableCell>
                      {formatCurrency(appointment.appointmentTypeTax)}
                    </TableCell>
                    <TableCell>
                      {formatCurrency(appointment.appointmentTypeTotal)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Claim</CardTitle>
        </CardHeader>
        <CardContent>
          {!appointment.fundingApprovalId ? (
            <p className="text-sm text-muted-foreground">
              No funding approval linked to this appointment.
            </p>
          ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Claim</TableHead>
                    <TableHead>Approval</TableHead>
                    <TableHead>Progress</TableHead>
                    <TableHead>Start</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell>{appointment.claimTypeName ?? "—"}</TableCell>
                    <TableCell>{appointment.approvalTypeName ?? "—"}</TableCell>
                    <TableCell>
                      {formatApprovalProgress(
                        appointment.appointmentsAttended ?? 0,
                        appointment.appointmentsApproved
                      )}
                    </TableCell>
                    <TableCell>
                      {formatDisplayDate(appointment.fundingApprovalStartDate)}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Admin</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">Status</dt>
              <dd className="font-medium">
                <AppointmentStatusControl
                  appointmentId={appointmentId}
                  currentStatus={appointment.status}
                />
              </dd>
            </div>
            {appointment.cancelledAt ? (
              <div>
                <dt className="text-sm text-muted-foreground">Cancelled</dt>
                <dd className="font-medium">
                  {formatAutomationTimestamp(appointment.cancelledAt)}
                  {appointment.cancellationSource
                    ? ` (${appointment.cancellationSource})`
                    : ""}
                </dd>
              </div>
            ) : null}
            <div className={notes.length > 80 ? "sm:col-span-2" : undefined}>
              <dt className="text-sm text-muted-foreground">Notes</dt>
              <dd className="font-medium whitespace-pre-wrap">
                {notes || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Reminder</dt>
              <dd className="font-medium">
                {appointment.reminderSentAt
                  ? `Reminder sent: ${formatAutomationTimestamp(appointment.reminderSentAt)}`
                  : "Reminder not yet sent"}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                Pre-session battery
              </dt>
              <dd>
                <PreSessionBatteryStatus
                  appointmentId={appointmentId}
                  sentAtLabel={
                    appointment.preSessionBatterySentAt
                      ? `Pre-session battery sent: ${formatAutomationTimestamp(appointment.preSessionBatterySentAt)}`
                      : null
                  }
                  autoOpen={
                    autoOpenPreSession && !appointment.preSessionBatterySentAt
                  }
                />
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                Post-session feedback
              </dt>
              <dd className="font-medium">
                {appointment.postSessionSentAt
                  ? `Post-session feedback sent: ${formatAutomationTimestamp(appointment.postSessionSentAt)}`
                  : "Post-session feedback not yet sent"}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </>
  )
}
