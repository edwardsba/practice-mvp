"use client"

import { useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { usePageMove } from "@/components/shared/leaving"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import type { ClientSendSetup } from "@/lib/email/client-send-setup"
import { couldNot, working } from "@/lib/ui/message-words"

export type OutstandingSend = {
  send: ClientSendSetup
  /** What is left: the intake, the agreement, or both. */
  codes: readonly string[]
  /** Set when the welcome email still has to go: the appointment it is about. */
  welcomeFor: string | null
}

/**
 * The two ways a client fills in what is left (CP-14): on their own phone, or here on this
 * device. The Onboarding card, the Agreement card and the Agreement needed panel all use it.
 */
export function SendOrOpenHere({
  outstanding,
  clientId,
  appointmentId = null,
  onSent,
}: {
  outstanding: OutstandingSend
  clientId: string
  /** Where the practitioner goes afterwards, and the session it belongs to. */
  appointmentId?: string | null
  onSent?: () => void
}) {
  const move = usePageMove()
  const [sendOpen, setSendOpen] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { send, codes, welcomeFor } = outstanding

  async function openHere() {
    setOpening(true)
    setError(null)
    const result = await fetch("/api/assessments/open-here", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, appointmentId }),
    })
      .then(async (response) => (await response.json()) as { ok?: boolean; error?: string })
      .catch(() => null)
    if (result?.ok) return void move.handOver("/q")
    setOpening(false)
    setError(result?.error ?? couldNot("open", "the form"))
  }

  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">
        Open here is for the client to use this device. It signs you out until you enter your password.
      </p>
      <ButtonRow
        error={error}
        pending={opening}
        main={
          <Button
            kind="main"
            type="button"
            pending={opening}
            pendingWords={working("Opening")}
            onClick={() => void openHere()}
          >
            Open here
          </Button>
        }
        secondary={
          send.templateVariables ? (
            <Button kind="secondary" type="button" onClick={() => setSendOpen(true)}>
              Send to client
            </Button>
          ) : undefined
        }
      />
      {send.templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={sendOpen}
          onOpenChange={setSendOpen}
          practiceId={send.practiceId}
          clientId={send.clientId}
          clientEmail={send.clientEmail}
          practitionerProfileId={send.practitionerProfileId}
          templateVariables={send.templateVariables}
          appointmentId={welcomeFor ?? appointmentId ?? undefined}
          defaultAssessments={send.defaultAssessments.map((item) => ({
            ...item,
            selected: codes.includes(item.code.toUpperCase()),
          }))}
          initialTemplateKey={welcomeFor ? "welcome" : "send_assessment"}
          onSendComplete={({ sent }) => {
            if (!sent) return
            move.refresh()
            onSent?.()
          }}
        />
      ) : null}
    </>
  )
}
