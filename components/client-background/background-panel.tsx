"use client"

import { useEffect, useState } from "react"

import { ClientBackgroundPage } from "@/components/client-background/client-background-page"
import { ActionWithMessage, StatusLine } from "@/components/shared/messages"
import { SidePanel } from "@/components/shared/side-panel"
import type { BackgroundPageData } from "@/lib/client-background/load-page"
import { openBackground } from "@/lib/client-background/open-background"
import { couldNot, LOADING } from "@/lib/ui/message-words"

/**
 * The client's Background over another page, to read or bring up to date. It is the
 * Background page's own content: a change saves to the client's record straight away.
 */
export function BackgroundPanel({
  clientId,
  title,
  onClose,
  returnFocusRef,
}: {
  clientId: string
  title: string
  onClose: () => void
  returnFocusRef: React.RefObject<HTMLElement | null>
}) {
  const [data, setData] = useState<BackgroundPageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    let current = true
    openBackground(clientId)
      .catch(() => null)
      .then((found) => {
        if (!current) return
        if (found) setData(found)
        else setError(couldNot("open", "the background"))
      })
    return () => {
      current = false
    }
  }, [clientId])

  return (
    <SidePanel title={title} summary={data?.clientName} onDismiss={onClose} returnFocusRef={returnFocusRef}>
      {error ? (
        <ActionWithMessage error={error} />
      ) : data ? (
        <ClientBackgroundPage {...data} />
      ) : (
        <StatusLine>{LOADING}</StatusLine>
      )}
    </SidePanel>
  )
}
