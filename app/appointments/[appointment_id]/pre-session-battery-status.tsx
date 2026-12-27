"use client"

import { useState } from "react"

import { Button } from "@/components/shared/buttons"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { ActionWithMessage } from "@/components/shared/messages"
import { couldNot, questionnaireEmailSent, questionnaireNoEmail, questionnaireOptedOut } from "@/lib/ui/message-words"

export function PreSessionBatteryStatus({
  appointmentId,
  sentAtLabel,
  autoOpen = false,
}: {
  appointmentId: string
  sentAtLabel: string | null
  autoOpen?: boolean
}) {
  const [modalOpen, setModalOpen] = useState(autoOpen)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)

  if (sentAtLabel) return null

  return (
    <>
      <ActionWithMessage
        control={
          <Button kind="secondary" type="button" onClick={() => {
            setMessage(null)
            setModalOpen(true)
          }}
          >
            Send pre-session questionnaire
          </Button>
        }
        error={isError ? message : null}
        status={!isError ? message : null}
      />

      <SendEmailPanel
        kind="pre_session"
        open={modalOpen}
        onOpenChange={setModalOpen}
        appointmentId={appointmentId}
        onSendComplete={(result) => {
          if (result.sent) {
            setIsError(false)
            setMessage(questionnaireEmailSent())
          } else if (result.skipped && result.reason) {
            setIsError(true)
            setMessage(
              result.reason === "opted_out"
                ? questionnaireOptedOut()
                : questionnaireNoEmail()
            )
          } else {
            setIsError(true)
            setMessage(result.error ?? couldNot("send", "the email"))
          }
        }}
      />
    </>
  )
}
