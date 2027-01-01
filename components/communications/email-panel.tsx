"use client"

import { useEffect, useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { DetailLine, DetailList, EmptyValue, LongTextValue } from "@/components/shared/details"
import { StatusLine } from "@/components/shared/messages"
import { SidePanel } from "@/components/shared/side-panel"
import { StatusBadge } from "@/components/ui/status-badge"
import { openEmail } from "@/lib/communications/open-email"
import { formatDate, formatDateTime } from "@/lib/dates/format"
import { emailTypeName } from "@/lib/email/email-types"
import { COMMUNICATION_STATUS_CONFIG } from "@/lib/status"
import { couldNot, LOADING } from "@/lib/ui/message-words"
import { statusColours } from "@/lib/ui/status-colours"

type Email = NonNullable<Awaited<ReturnType<typeof openEmail>>>

/** One email as it was sent, over any Communications list (PG-12). */
export function EmailPanel({ communicationId, onClose }: { communicationId: string; onClose: () => void }) {
  const [email, setEmail] = useState<Email | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    openEmail(communicationId)
      .then((found) => {
        if (!current) return
        if (found) setEmail(found)
        else setError(couldNot("find", { object: "this email", tryAgain: false }))
      })
      .catch(() => {
        if (current) setError(couldNot("open", "the email"))
      })
    return () => {
      current = false
    }
  }, [communicationId])

  return (
    <SidePanel
      title={email ? `Communication — ${formatDate(email.sentAt)}` : "Communication"}
      summary={email?.clientName}
      onDismiss={onClose}
      error={error}
      footer={
        <ButtonRow
          main={
            <Button kind="secondary" type="button" onClick={onClose}>
              Close
            </Button>
          }
        />
      }
    >
      {email ? (
        <DetailList>
          <DetailLine label="Type" value={emailTypeName(email.templateType)} />
          <DetailLine label="Date" value={formatDateTime(email.sentAt)} />
          <DetailLine
            label="Status"
            value={<StatusBadge status={email.status} statusMap={COMMUNICATION_STATUS_CONFIG} />}
          />
          <DetailLine label="To" value={email.toEmail} />
          {email.ccEmail?.trim() ? <DetailLine label="CC" value={email.ccEmail} /> : null}
          {email.bccEmail?.trim() ? <DetailLine label="BCC" value={email.bccEmail} /> : null}
          <DetailLine label="Subject" value={email.subject} />
          <LongTextValue label="Message">{email.words ?? <EmptyValue />}</LongTextValue>
          {email.status === "failed" && email.errorMessage?.trim() ? (
            <DetailLine
              label="Error message"
              value={<span className={statusColours.problem.text}>{email.errorMessage}</span>}
            />
          ) : null}
        </DetailList>
      ) : error ? null : (
        <StatusLine>{LOADING}</StatusLine>
      )}
    </SidePanel>
  )
}
