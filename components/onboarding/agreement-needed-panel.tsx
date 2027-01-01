"use client"

import { useEffect, useState } from "react"

import { SendOrOpenHere } from "@/components/onboarding/send-or-open-here"
import { Button } from "@/components/shared/buttons"
import { usePageMove } from "@/components/shared/leaving"
import { StatusLine } from "@/components/shared/messages"
import { SubHeading } from "@/components/shared/section-card/headings"
import { SidePanel } from "@/components/shared/side-panel"
import { loadAgreementNeeded, startWithoutAgreement } from "@/lib/onboarding/agreement-needed"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { couldNot, LOADING, STARTING } from "@/lib/ui/message-words"

type Loaded = NonNullable<Awaited<ReturnType<typeof loadAgreementNeeded>>>

/** Opens in place of a new session note while the client hasn't accepted the agreement (CP-14). */
export function AgreementNeededPanel({
  clientId,
  appointmentId,
  onClose,
}: {
  clientId: string
  appointmentId: string | null
  onClose: () => void
}) {
  const move = usePageMove()
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)

  useEffect(() => {
    let current = true
    loadAgreementNeeded(clientId)
      .then((found) => {
        if (!current) return
        if (!found) return setError(couldNot("find", { object: "this client", tryAgain: false }))
        // They accepted it since this was opened, so the note can start.
        if (found.accepted) return void move.instead(newSessionNoteHref(clientId, { appointmentId }))
        setLoaded(found)
      })
      .catch(() => {
        if (current) setError(couldNot("load", "the agreement"))
      })
    return () => {
      current = false
    }
  }, [clientId, appointmentId, move])

  async function startWithout() {
    setStarting(true)
    setError(null)
    const result = await startWithoutAgreement(clientId, appointmentId).catch(() => null)
    if (result && "href" in result) return void move.instead(result.href)
    setStarting(false)
    setError(result?.error ?? couldNot("start", "the session note"))
  }

  return (
    <SidePanel
      title="Agreement needed"
      onDismiss={onClose}
      saving={starting}
      error={error}
      footer={
        loaded ? (
          <SendOrOpenHere
            clientId={clientId}
            appointmentId={appointmentId}
            outstanding={loaded.outstanding}
            onSent={onClose}
          />
        ) : undefined
      }
    >
      {!loaded ? (
        error ? null : <StatusLine>{LOADING}</StatusLine>
      ) : (
        <div className="space-y-8">
          <p className="text-sm">{`${loaded.firstName} hasn't accepted the client agreement yet.`}</p>
          <div className="space-y-3 border-t pt-6">
            <SubHeading>Can&apos;t be accepted today</SubHeading>
            <p className="text-sm text-muted-foreground">
              For example, the client is too unwell. This is recorded in the activity log.
            </p>
            <Button
              kind="secondary"
              type="button"
              pending={starting}
              pendingWords={STARTING}
              onClick={() => void startWithout()}
            >
              Start without the agreement
            </Button>
          </div>
        </div>
      )}
    </SidePanel>
  )
}
