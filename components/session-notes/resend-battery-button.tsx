"use client"

import { useState } from "react"

import { Button } from "@/components/shared/buttons"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { ActionError, StatusLine } from "@/components/shared/messages"
import { couldNot } from "@/lib/ui/message-words"

export function ResendBatteryButton({ appointmentId }: { appointmentId: string }) {
  const [modalOpen, setModalOpen] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)

  return (
    <div className="flex items-center gap-3">
      <Button kind="secondary" type="button" onClick={() => {
          setMessage(null)
          setModalOpen(true)
        }}
      >
        Resend questionnaire
      </Button>
      {message ? (
        isError ? <ActionError>{message}</ActionError> : <StatusLine>{message}</StatusLine>
      ) : null}

      <SendEmailPanel
        kind="pre_session"
        open={modalOpen}
        onOpenChange={setModalOpen}
        appointmentId={appointmentId}
        onSendComplete={(result) => {
          if (result.sent) {
            setIsError(false)
            setMessage("Questionnaire email sent.")
          } else if (result.skipped && result.reason) {
            setIsError(true)
            setMessage(
              result.reason === "opted_out"
                ? "Not sent — this client has opted out of pre-session questionnaires."
                : "Not sent — this client has no email address on file."
            )
          } else {
            setIsError(true)
            setMessage(result.error ?? couldNot("send", "the email"))
          }
        }}
      />
    </div>
  )
}
