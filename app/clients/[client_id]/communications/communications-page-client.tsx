"use client"

import { PageHeader } from "@/components/shared/page-header"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"

import { CommunicationPreferencesCard } from "@/app/clients/[client_id]/communication-preferences-card"
import { ActionWithMessage } from "@/components/shared/messages"
import { emailSentTo } from "@/lib/ui/message-words"
import { emptyList } from "@/lib/ui/message-words"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
} from "@/components/shared/details"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { RecordList } from "@/components/shared/record-list"
import { StatusBadge } from "@/components/ui/status-badge"
import { COMMUNICATION_STATUS_CONFIG } from "@/lib/status"
import { statusColours } from "@/lib/ui/status-colours"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SidePanel } from "@/components/shared/side-panel"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import { emailTypeName, emailWordsForScreen } from "@/lib/email/email-types"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"
import { formatDate, formatDateTime } from "@/lib/dates/format"

type CommunicationRow = {
  communicationId: string
  sentAt: string
  templateType: string
  toEmail: string
  ccEmail: string | null
  bccEmail: string | null
  subject: string
  messageText: string | null
  status: string
  errorMessage: string | null
}

export function CommunicationsPageClient({
  clientId,
  clientName,
  clientEmail,
  practiceId,
  practitionerProfileId,
  templateVariables,
  defaultAssessments,
  communications,
  preferences,
}: {
  clientId: string
  clientName: string
  clientEmail: string | null
  practiceId: string
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables | null
  defaultAssessments: BatteryAssessmentChip[]
  communications: CommunicationRow[]
  preferences: {
    commsOptOut: boolean
    reminderOptOut: boolean
    preSessionOptOut: boolean
    postSessionOptOut: boolean
    adminCommsOptOut: boolean
    onlineBookingPermitted: boolean
  }
}) {
  const [sendModalOpen, setSendModalOpen] = useState(false)
  const [selectedCommunication, setSelectedCommunication] =
    useState<CommunicationRow | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!statusMessage) return
    const timer = window.setTimeout(() => setStatusMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [statusMessage])

  return (
    <>
      <PageHeader
        page="/clients/[client_id]/communications"
        data={{ clientId, clientName }}
        kicker="Communications"
        title={clientName}
        summary={`${communications.length} communication${communications.length === 1 ? "" : "s"}`}
        action={
          <ActionWithMessage
            status={statusMessage}
            control={
              <ButtonRow
                main={
                  <Button kind="main" type="button" onClick={() => setSendModalOpen(true)} disabled={!templateVariables}>
                    Send communication
                  </Button>
                }
              />
            }
          />
        }
      />

      <CommunicationPreferencesCard clientId={clientId} preferences={preferences} />

      <RecordList
        page="/clients/[client_id]/communications"
        empty={emptyList("communications")}
        columns={[
          { id: "date", label: "Date", part: "name" },
          { id: "type", label: "Type", part: "fact" },
          { id: "to", label: "To", part: "hidden" },
          { id: "subject", label: "Subject", part: "hidden" },
          { id: "status", label: "Status", part: "status" },
        ]}
        items={communications.map((communication) => ({
          key: communication.communicationId,
          onOpen: () => setSelectedCommunication(communication),
          cells: {
            date: formatDateTime(communication.sentAt),
            type: emailTypeName(communication.templateType),
            to: communication.toEmail,
            subject: communication.subject,
            status: {
              status: communication.status,
              statusMap: COMMUNICATION_STATUS_CONFIG,
            },
          },
        }))}
      />

      {selectedCommunication && typeof document !== "undefined"
        ? createPortal(
            <SidePanel
              title={`Communication — ${formatDate(selectedCommunication.sentAt)}`}
              onDismiss={() => setSelectedCommunication(null)}
              footer={
                <ButtonRow
                  main={
                    <Button kind="secondary" type="button" onClick={() => setSelectedCommunication(null)}>
                      Close
                    </Button>
                  }
                />
              }
            >
              <div>
                <DetailList>
                  <DetailLine
                    label="Type"
                    value={emailTypeName(
                      selectedCommunication.templateType
                    )}
                  />
                  <DetailLine
                    label="Date"
                    value={formatDateTime(selectedCommunication.sentAt)}
                  />
                  <DetailLine
                    label="Status"
                    value={
                      <StatusBadge
                        status={selectedCommunication.status}
                        statusMap={COMMUNICATION_STATUS_CONFIG}
                      />
                    }
                  />
                  <DetailLine
                    label="To"
                    value={
                      selectedCommunication.toEmail?.trim() ? (
                        selectedCommunication.toEmail
                      ) : (
                        <EmptyValue />
                      )
                    }
                  />
                  {selectedCommunication.ccEmail?.trim() ? (
                    <DetailLine label="CC" value={selectedCommunication.ccEmail} />
                  ) : null}
                  {selectedCommunication.bccEmail?.trim() ? (
                    <DetailLine label="BCC" value={selectedCommunication.bccEmail} />
                  ) : null}
                  <DetailLine
                    label="Subject"
                    value={
                      selectedCommunication.subject?.trim() ? (
                        selectedCommunication.subject
                      ) : (
                        <EmptyValue />
                      )
                    }
                  />
                  <LongTextValue label="Message">
                    {selectedCommunication.messageText?.trim() ? (
                      emailWordsForScreen(
                        selectedCommunication.templateType,
                        selectedCommunication.messageText
                      )
                    ) : (
                      <EmptyValue />
                    )}
                  </LongTextValue>
                  {selectedCommunication.status === "failed" &&
                  selectedCommunication.errorMessage?.trim() ? (
                    <DetailLine
                      label="Error message"
                      value={
                        <span className={statusColours.problem.text}>
                          {selectedCommunication.errorMessage}
                        </span>
                      }
                    />
                  ) : null}
                </DetailList>
              </div>
            </SidePanel>,
            document.body
          )
        : null}

      {templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={sendModalOpen}
          onOpenChange={setSendModalOpen}
          practiceId={practiceId}
          clientId={clientId}
          clientEmail={clientEmail}
          practitionerProfileId={practitionerProfileId}
          templateVariables={templateVariables}
          defaultAssessments={defaultAssessments}
          onSendComplete={({ sent, email }) => {
            if (sent) {
              setStatusMessage(emailSentTo(email))
            }
          }}
        />
      ) : null}
    </>
  )
}
