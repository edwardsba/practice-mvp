"use client"

import { PageHeader } from "@/components/shared/page-header"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { PreSessionBatteryStatus } from "@/app/appointments/[appointment_id]/pre-session-battery-status"
import { createDraftSessionNote } from "@/app/session-notes/actions"
import { AppointmentStatusControl } from "@/components/appointments/appointment-status-control"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  ValueLink,
} from "@/components/shared/details"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import { getAppointmentDetails } from "@/lib/actions/appointments"
import { PRACTICE_TIMEZONE } from "@/lib/dates/practice-time"
import { WELCOME_TEMPLATE_KEY } from "@/lib/email/templates"
import {
  formatApprovalProgress,
  formatDisplayDate,
} from "@/lib/funding/format"

export type AppointmentDetailsData = NonNullable<
  Awaited<ReturnType<typeof getAppointmentDetails>>
>

function formatWelcomeSentDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const datePart = date.toLocaleDateString("en-CA", {
    timeZone: PRACTICE_TIMEZONE,
  })
  return formatDisplayDate(datePart)
}

function welcomeSendBlockedReason(details: AppointmentDetailsData): string | null {
  if (!details.appointment.clientEmail?.trim()) return "No email on file."
  if (details.appointment.commsOptOut) {
    return "This client has opted out of communications."
  }
  if (!details.templateVariables) return "Unable to prepare email."
  return null
}

function formatAppointmentDateTime(date: string, time: string): string {
  return `${formatDisplayDate(date)} at ${formatAppointmentTime(time)}`
}

export function AppointmentDetails({
  details,
  autoOpenPreSession,
  offerWelcome = false,
  onEdit,
}: {
  details: AppointmentDetailsData
  autoOpenPreSession: boolean
  offerWelcome?: boolean
  onEdit: () => void
}) {
  const router = useRouter()
  const [seenDetails, setSeenDetails] = useState(details)
  const [refreshed, setRefreshed] = useState<AppointmentDetailsData | null>(
    null
  )
  const [promptHidden, setPromptHidden] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  if (details !== seenDetails) {
    setSeenDetails(details)
    setRefreshed(null)
  }
  const current = refreshed ?? details

  const appointment = current.appointment
  const linkedSessionNote = current.linkedSessionNote
  const appointmentId = appointment.appointmentId
  const clientName = formatClientNameLastFirst(
    appointment.clientFirstName,
    appointment.clientLastName
  )
  const notes = appointment.notes?.trim() ?? ""
  const blockedReason = welcomeSendBlockedReason(current)
  const showWelcomePrompt =
    offerWelcome &&
    !promptHidden &&
    current.isFirstAppointment &&
    !current.welcomeEmailSentAt
  const showWelcomeAdmin = current.isFirstAppointment

  async function refreshDetails() {
    const next = await getAppointmentDetails(appointmentId)
    if (next) setRefreshed(next)
    router.refresh()
  }

  function openWelcomeSend() {
    if (blockedReason) return
    setSendOpen(true)
  }

  return (
    <>
      {showWelcomePrompt ? (
        <div className="mb-6 space-y-3">
          <p className="text-sm">
            First appointment for {appointment.clientFirstName}. Send welcome
            email?
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              onClick={() => setPromptHidden(true)}
            >
              Not now
            </Button>
            <Button
              type="button"
              className="min-h-11 w-full sm:w-auto"
              disabled={Boolean(blockedReason)}
              onClick={openWelcomeSend}
            >
              Send welcome email
            </Button>
          </div>
          {blockedReason ? (
            <p className="text-sm text-muted-foreground">{blockedReason}</p>
          ) : null}
        </div>
      ) : null}

      <PageHeader
              page="/appointments/[appointment_id]"
              data={{
                clientId: appointment.clientId,
                appointmentId,
                appointmentDate: appointment.appointmentDate,
              }}
              kicker="Appointment"
              title={clientName}
              summary={formatAppointmentDateTime(
                appointment.appointmentDate,
                appointment.appointmentTime
              )}
              action={
                linkedSessionNote ? (
                  <Button asChild variant="default">
                    <Link
                      href={`/session-notes/${linkedSessionNote.sessionNoteId}`}
                    >
                      View session note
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
                      Add session note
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
          <DetailList>
            <DetailLine
              label="Client"
              value={
                <ValueLink href={`/clients/${appointment.clientId}`}>
                  {clientName}
                </ValueLink>
              }
            />
            <DetailLine
              label="Date & time"
              value={formatAppointmentDateTime(
                appointment.appointmentDate,
                appointment.appointmentTime
              )}
            />
            <DetailLine
              label="Mode"
              value={
                APPOINTMENT_MODE_LABELS[appointment.mode as AppointmentMode] ??
                appointment.mode
              }
            />
            <DetailLine
              label="Location"
              value={
                appointment.mode === "online"
                  ? "Online"
                  : resolveAppointmentLocationText(
                      appointment.location,
                      appointment.practiceLocationNickname ?? null,
                      appointment.practiceAddress ?? null,
                      appointment.practiceName ?? ""
                    )
              }
            />
          </DetailList>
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
          <DetailList>
            <DetailLine
              label="Status"
              value={
                <AppointmentStatusControl
                  appointmentId={appointmentId}
                  currentStatus={appointment.status}
                />
              }
            />
            {appointment.cancelledAt ? (
              <DetailLine
                label="Cancelled"
                value={`${formatAutomationTimestamp(appointment.cancelledAt)}${
                  appointment.cancellationSource
                    ? ` (${appointment.cancellationSource})`
                    : ""
                }`}
              />
            ) : null}
            <LongTextValue label="Notes">{notes || <EmptyValue />}</LongTextValue>
            <DetailLine
              label="Reminder"
              value={
                appointment.reminderSentAt
                  ? `Reminder sent: ${formatAutomationTimestamp(appointment.reminderSentAt)}`
                  : "Reminder not yet sent"
              }
            />
            <DetailLine
              label="Pre-session battery"
              value={
                appointment.preSessionBatterySentAt
                  ? `Pre-session battery sent: ${formatAutomationTimestamp(appointment.preSessionBatterySentAt)}`
                  : "Pre-session battery not yet sent"
              }
              action={
                appointment.preSessionBatterySentAt ? undefined : (
                  <PreSessionBatteryStatus
                    appointmentId={appointmentId}
                    sentAtLabel={null}
                    autoOpen={autoOpenPreSession}
                  />
                )
              }
            />
            <DetailLine
              label="Post-session feedback"
              value={
                appointment.postSessionSentAt
                  ? `Post-session feedback sent: ${formatAutomationTimestamp(appointment.postSessionSentAt)}`
                  : "Post-session feedback not yet sent"
              }
            />
            {showWelcomeAdmin ? (
              <DetailLine
                label="Welcome email"
                value={
                  current.welcomeEmailSentAt ? (
                    `Sent ${formatWelcomeSentDate(current.welcomeEmailSentAt)}`
                  ) : (
                    "Not sent"
                  )
                }
                action={
                  current.welcomeEmailSentAt ? undefined : (
                    <div className="space-y-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={Boolean(blockedReason)}
                        onClick={openWelcomeSend}
                      >
                        Send welcome email
                      </Button>
                      {blockedReason ? (
                        <p className="text-sm text-muted-foreground">
                          {blockedReason}
                        </p>
                      ) : null}
                    </div>
                  )
                }
              />
            ) : null}
          </DetailList>
        </CardContent>
      </Card>

      {current.templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={sendOpen}
          onOpenChange={setSendOpen}
          practiceId={current.practiceId}
          clientId={appointment.clientId}
          clientEmail={appointment.clientEmail?.trim() || null}
          practitionerProfileId={current.practitionerProfileId}
          templateVariables={current.templateVariables}
          initialTemplateKey={WELCOME_TEMPLATE_KEY}
          appointmentId={appointmentId}
          onSendComplete={({ sent }) => {
            if (sent) void refreshDetails()
          }}
        />
      ) : null}
    </>
  )
}
