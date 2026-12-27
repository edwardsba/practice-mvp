"use client"

import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react"

import { ActionError } from "@/components/shared/messages/action-error"
import {
  useInCardCorner,
  useMessagePlace,
  usePlacedMessage,
} from "@/components/shared/messages/message-place"
import { StatusLine } from "@/components/shared/messages/status-line"
import { linkTextClass } from "@/lib/ui/status-colours"

/**
 * A control that is not in a ButtonRow, with its error or status line (MS-2, MS-5).
 * The error wins over the status line.
 * In a card corner the message is the first line of the card body.
 * In a page header it is a full-width line under the header.
 * Beside any other control it sits directly under that control.
 * With no control, the error or status line is drawn on its own.
 * `next` is one link under the message, another way forward (BT-5).
 */
export function ActionWithMessage({
  control,
  error,
  status,
  pending = false,
  next,
}: {
  control?: ReactNode
  error?: string | null
  status?: string | null
  pending?: boolean
  next?: ReactElement
}) {
  const showError = !pending && Boolean(error?.trim())
  const showStatus = !showError && Boolean(status?.trim())
  const link =
    next && isValidElement(next)
      ? cloneElement(next as ReactElement<{ className?: string }>, { className: linkTextClass })
      : null
  const body = (
    <>
      {showError ? <ActionError>{error}</ActionError> : null}
      {showStatus ? <StatusLine>{status}</StatusLine> : null}
      {link && (showError || showStatus) ? <div className="mt-3 min-w-0">{link}</div> : null}
    </>
  )
  const message = showError || showStatus ? body : null

  const place = useMessagePlace()
  const inCorner = useInCardCorner()
  const useSlot = Boolean(place && (place.kind === "header" || inCorner))
  const messageKey = `${showError ? "e" : showStatus ? "s" : ""}:${error ?? ""}:${status ?? ""}:${pending ? "1" : "0"}:${link ? "n" : ""}`
  usePlacedMessage(message, useSlot, messageKey)

  if (useSlot) return <>{control}</>

  if (!control) return message

  return (
    <>
      {control}
      {message ? <div className="mt-3 min-w-0">{message}</div> : null}
    </>
  )
}
