"use client"

import { useState } from "react"

import { Button } from "@/components/shared/buttons"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { ActionWithMessage } from "@/components/shared/messages"
import { couldNot, questionnaireNoEmail, questionnaireOptedOut } from "@/lib/ui/message-words"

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
  const [error, setError] = useState<string | null>(null)

  if (sentAtLabel) return null

  return (
    <>
      <ActionWithMessage
        control={
          <Button kind="secondary" type="button" onClick={() => {
            setError(null)
            setModalOpen(true)
          }}
          >
            Send pre-session questionnaire
          </Button>
        }
        error={error}
      />

      <SendEmailPanel
        kind="pre_session"
        open={modalOpen}
        onOpenChange={setModalOpen}
        appointmentId={appointmentId}
        onSendComplete={(result) => {
          if (result.sent) return
          if (result.skipped && result.reason) {
            setError(
              result.reason === "opted_out"
                ? questionnaireOptedOut()
                : questionnaireNoEmail()
            )
          } else {
            setError(result.error ?? couldNot("send", "the email"))
          }
        }}
      />
    </>
  )
}
