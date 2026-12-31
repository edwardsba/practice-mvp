"use client"

import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { PageHeader } from "@/components/shared/page-header"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { PreSessionBatteryStatus } from "@/app/appointments/[appointment_id]/pre-session-battery-status"
import { AppointmentClaim, AppointmentFees } from "@/components/appointments/appointment-funding"
import { AppointmentStatusControl } from "@/components/appointments/appointment-status-control"
import { couldNot } from "@/lib/ui/message-words"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
  ValueLink,
} from "@/components/shared/details"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { CardEditButton } from "@/components/shared/card-corner"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  APPOINTMENT_MODE_LABELS,
  type AppointmentMode,
} from "@/lib/appointments/constants"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import { getAppointmentDetails } from "@/lib/actions/appointments"
import { WELCOME_TEMPLATE_KEY } from "@/lib/email/templates"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate, formatDateTime, formatTime } from "@/lib/dates/format"

export type AppointmentDetailsData = NonNullable<
  Awaited<ReturnType<typeof getAppointmentDetails>>
>

function welcomeSendBlockedReason(
  details: AppointmentDetailsData,
): string | null {
  if (!details.appointment.clientEmail?.trim()) return "No email on file."
  if (details.appointment.commsOptOut) {
    return "This client has opted out of communications."
  }
  if (!details.templateVariables) return couldNot("prepare", "the email")
  return null
}

function formatAppointmentDateTime(date: string, time: string): string {
  return `${formatDate(date)} at ${formatTime(time)}`
}

export function AppointmentDetails({
  details,
  page,
  autoOpenPreSession,
  offerWelcome = false,
  onEdit,
}: {
  details: AppointmentDetailsData
  page: PageRegistryKey
  autoOpenPreSession: boolean
  offerWelcome?: boolean
  onEdit: () => void
}) {
  const router = useRouter()
  const [seenDetails, setSeenDetails] = useState(details)
  const [refreshed, setRefreshed] = useState<AppointmentDetailsData | null>(
    null,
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
  const clientName = clientNameOnScreen({
    firstName: appointment.clientFirstName,
    preferredName: appointment.clientPreferredName,
    lastName: appointment.clientLastName,
  })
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
          <ButtonRow
        main={
          <Button kind="main" type="button" disabled={Boolean(blockedReason)} onClick={openWelcomeSend}>
              Send welcome email
            </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={() => setPromptHidden(true)}>
              Not now
            </Button>
          </>
        }
      />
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
          appointment.appointmentTime,
        )}
        action={
          linkedSessionNote ? (
            <ButtonRow main={<Button kind="main" href={`/session-notes/${linkedSessionNote.sessionNoteId}`}>View session note</Button>} />
          ) : (
            <ButtonRow
              main={
                <Button kind="main" href={newSessionNoteHref(appointment.clientId, { appointmentId })}>
                  + Add session note
                </Button>
              }
            />
          )
        }
      />

      <SectionCards>
        <SectionCard
          title="Details"
          corner={<CardEditButton onClick={onEdit} />}
        >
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
                appointment.appointmentTime,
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
                      appointment.practiceName ?? "",
                    )
              }
            />
          </DetailList>
        </SectionCard>

        <SectionCard title="Fees">
          <AppointmentFees appointment={appointment} page={page} />
        </SectionCard>

        <SectionCard title="Claim">
          <AppointmentClaim appointment={appointment} page={page} />
        </SectionCard>

        <SectionCard title="Admin">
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
                value={`${formatDateTime(appointment.cancelledAt)}${
                  appointment.cancellationSource
                    ? ` (${appointment.cancellationSource})`
                    : ""
                }`}
              />
            ) : null}
            <LongTextValue label="Notes">
              {notes || <EmptyValue />}
            </LongTextValue>
            <DetailLine
              label="Reminder"
              value={
                appointment.reminderSentAt
                  ? `Reminder sent: ${formatDateTime(appointment.reminderSentAt)}`
                  : "Reminder not yet sent"
              }
            />
            <DetailLine
              label="Pre-session battery"
              value={
                appointment.preSessionBatterySentAt
                  ? `Pre-session battery sent: ${formatDateTime(appointment.preSessionBatterySentAt)}`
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
                  ? `Post-session feedback sent: ${formatDateTime(appointment.postSessionSentAt)}`
                  : "Post-session feedback not yet sent"
              }
            />
            {showWelcomeAdmin ? (
              <DetailLine
                label="Welcome email"
                value={
                  current.welcomeEmailSentAt
                    ? `Sent ${formatDate(current.welcomeEmailSentAt)}`
                    : "Not sent"
                }
                action={
                  current.welcomeEmailSentAt ? undefined : (
                    <div className="space-y-1">
                      <Button kind="secondary" type="button" disabled={Boolean(blockedReason)} onClick={openWelcomeSend}>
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
        </SectionCard>
      </SectionCards>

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
