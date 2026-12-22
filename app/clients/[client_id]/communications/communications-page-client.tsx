"use client"

import { useEffect, useState } from "react"

import { CommunicationPreferencesCard } from "@/app/clients/[client_id]/communication-preferences-card"
import {
  DetailLine,
  DetailList,
  EmptyValue,
  LongTextValue,
} from "@/components/shared/details"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { statusColours } from "@/lib/ui/status-colours"
import { BackButton } from "@/components/ui/back-button"
import { Button } from "@/components/ui/button"
import { EntityPageHeader } from "@/components/ui/entity-page-header"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import {
  formatCommunicationStatus,
  formatCommunicationTemplateType,
} from "@/lib/communications/format"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"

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

function formatTableDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
}

function formatTitleDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function formatSentAt(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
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
      <div className="mb-6">
        <BackButton
          page="/clients/[client_id]/communications"
          data={{ clientId, clientName }}
        />
      </div>
      <EntityPageHeader
        kicker="Communications"
        name={clientName}
        subheading={`${communications.length} communication${communications.length === 1 ? "" : "s"}`}
        action={
          <Button
            type="button"
            onClick={() => setSendModalOpen(true)}
            disabled={!templateVariables}
          >
            Send Communication
          </Button>
        }
      />

      <CommunicationPreferencesCard clientId={clientId} preferences={preferences} />

      {statusMessage ? (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          {statusMessage}
        </p>
      ) : null}

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {communications.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-20 text-center text-muted-foreground"
                >
                  No communications recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              communications.map((communication) => (
                <TableRow
                  key={communication.communicationId}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => setSelectedCommunication(communication)}
                >
                  <TableCell>{formatTableDate(communication.sentAt)}</TableCell>
                  <TableCell>
                    {formatCommunicationTemplateType(communication.templateType)}
                  </TableCell>
                  <TableCell>{communication.toEmail}</TableCell>
                  <TableCell>{communication.subject}</TableCell>
                  <TableCell>
                    {formatCommunicationStatus(communication.status)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={selectedCommunication !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedCommunication(null)
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
          {selectedCommunication ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  Communication — {formatTitleDate(selectedCommunication.sentAt)}
                </DialogTitle>
              </DialogHeader>

              <div>
                <DetailList>
                  <DetailLine
                    label="Template type"
                    value={formatCommunicationTemplateType(
                      selectedCommunication.templateType
                    )}
                  />
                  <DetailLine
                    label="Sent at"
                    value={formatSentAt(selectedCommunication.sentAt)}
                  />
                  <DetailLine
                    label="Status"
                    value={formatCommunicationStatus(selectedCommunication.status)}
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
                </DetailList>
                <LongTextValue label="Message">
                  {selectedCommunication.messageText?.trim() ? (
                    selectedCommunication.messageText
                  ) : (
                    <EmptyValue />
                  )}
                </LongTextValue>
                {selectedCommunication.status === "failed" &&
                selectedCommunication.errorMessage?.trim() ? (
                  <DetailList>
                    <DetailLine
                      label="Error message"
                      value={
                        <span className={statusColours.problem.text}>
                          {selectedCommunication.errorMessage}
                        </span>
                      }
                    />
                  </DetailList>
                ) : null}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedCommunication(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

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
              setStatusMessage(`Email sent to ${email}`)
            }
          }}
        />
      ) : null}
    </>
  )
}
