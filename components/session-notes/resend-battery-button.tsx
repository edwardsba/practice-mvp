"use client"

import { useState } from "react"

import { Button } from "@/components/shared/buttons"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { ActionWithMessage } from "@/components/shared/messages"
import { couldNot, questionnaireNoEmail, questionnaireOptedOut } from "@/lib/ui/message-words"

export function ResendBatteryButton({ appointmentId }: { appointmentId: string }) {
  const [modalOpen, setModalOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  return (
    <>
      <ActionWithMessage
        control={
          <Button kind="secondary" type="button" onClick={() => {
            setError(null)
            setModalOpen(true)
          }}
          >
            Resend questionnaire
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
