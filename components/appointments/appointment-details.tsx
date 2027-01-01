"use client"

import { usePageMove } from "@/components/shared/leaving"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"

import { useState } from "react"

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
import { LeadsAway, useOnItsOwnPage } from "@/components/shared/panel-place"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { CardEditLink } from "@/components/shared/card-corner"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { AddButton, Button, ButtonRow } from "@/components/shared/buttons"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import {
  APPOINTMENT_MODE_LABELS,
  type AppointmentMode,
} from "@/lib/appointments/constants"
import { resolveAppointmentLocationText } from "@/lib/appointments/location"
import type { getAppointmentDetails } from "@/lib/actions/appointments"
import { StatusBadge } from "@/components/ui/status-badge"
import { AGREEMENT_STATUS_CONFIG } from "@/lib/status"
import { WELCOME_TEMPLATE_KEY } from "@/lib/email/templates"
import { clientNameOnScreen } from "@/lib/clients/client-name"
import { formatDate, formatDateTime, formatDateTimeWithWeekday } from "@/lib/dates/format"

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

export function AppointmentDetails({
  details,
  page,
  autoOpenPreSession,
  offerWelcome = false,
  editHref,
}: {
  details: AppointmentDetailsData
  page: PageRegistryKey
  autoOpenPreSession: boolean
  offerWelcome?: boolean
  /** Given by its page. In the panel, Edit is at the bottom (PN-9). */
  editHref?: string
}) {
  const move = usePageMove()
  // Its page has the session note as the main button at the top.
  const inPanel = !useOnItsOwnPage()
  const [promptHidden, setPromptHidden] = useState(false)
  const [sendOpen, setSendOpen] = useState(false)
  const appointment = details.appointment
  const linkedSessionNote = details.linkedSessionNote
  const appointmentId = appointment.appointmentId
  const clientName = clientNameOnScreen({
    firstName: appointment.clientFirstName,
    preferredName: appointment.clientPreferredName,
    lastName: appointment.clientLastName,
  })
  const notes = appointment.notes?.trim() ?? ""
  const blockedReason = welcomeSendBlockedReason(details)
  const showWelcomePrompt =
    offerWelcome &&
    !promptHidden &&
    details.isFirstAppointment &&
    !details.welcomeEmailSentAt
  const showWelcomeAdmin = details.isFirstAppointment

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

      <SectionCards>
        <SectionCard
          title="Details"
          corner={editHref ? <CardEditLink href={editHref} /> : undefined}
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
              value={formatDateTimeWithWeekday(
                appointment.appointmentDate,
                appointment.appointmentTime,
              )}
            />
            {details.needsAgreement ? (
              <DetailLine
                label="Agreement"
                value={<StatusBadge status="needed" statusMap={AGREEMENT_STATUS_CONFIG} />}
              />
            ) : null}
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
            {inPanel && linkedSessionNote ? (
              <LeadsAway>
                <DetailLine
                  label="Session note"
                  value={
                    <ValueLink href={`/session-notes/${linkedSessionNote.sessionNoteId}`}>View session note</ValueLink>
                  }
                />
              </LeadsAway>
            ) : null}
          </DetailList>
          {inPanel && !linkedSessionNote ? (
            <LeadsAway>
              <AddButton href={newSessionNoteHref(appointment.clientId, { appointmentId })}>+ Add session note</AddButton>
            </LeadsAway>
          ) : null}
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
                  details.welcomeEmailSentAt
                    ? `Sent ${formatDate(details.welcomeEmailSentAt)}`
                    : "Not sent"
                }
                action={
                  details.welcomeEmailSentAt ? undefined : (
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

      {details.templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={sendOpen}
          onOpenChange={setSendOpen}
          practiceId={details.practiceId}
          clientId={appointment.clientId}
          clientEmail={appointment.clientEmail?.trim() || null}
          practitionerProfileId={details.practitionerProfileId}
          templateVariables={details.templateVariables}
          initialTemplateKey={WELCOME_TEMPLATE_KEY}
          appointmentId={appointmentId}
          onSendComplete={({ sent }) => {
            if (sent) move.refresh()
          }}
        />
      ) : null}
    </>
  )
}
