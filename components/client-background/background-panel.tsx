"use client"

import { useCallback, useEffect, useState } from "react"

import { ClientBackgroundPage } from "@/components/client-background/client-background-page"
import { ShownAgain } from "@/components/shared/leaving"
import { ActionWithMessage, StatusLine } from "@/components/shared/messages"
import { SidePanel } from "@/components/shared/side-panel"
import type { BackgroundPageData } from "@/lib/client-background/load-page"
import { BACKGROUND_TITLE } from "@/lib/client-background/background-title"
import { openBackground } from "@/lib/client-background/open-background"
import { couldNot, LOADING } from "@/lib/ui/message-words"

/**
 * The client's Background over another page, to read or bring up to date. It is the
 * Background page's own content: a change saves to the client's record straight away.
 */
export function BackgroundPanel({
  clientId,
  onClose,
}: {
  clientId: string
  onClose: () => void
}) {
  const [data, setData] = useState<BackgroundPageData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asked, setAsked] = useState(0)
  const askAgain = useCallback(() => setAsked((count) => count + 1), [])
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
  }, [clientId, asked])

  return (
    <SidePanel title={BACKGROUND_TITLE} summary={data?.clientName} onDismiss={onClose}>
      {error ? (
        <ActionWithMessage error={error} />
      ) : data ? (
        <ShownAgain ask={askAgain}>
          <ClientBackgroundPage {...data} />
        </ShownAgain>
      ) : (
        <StatusLine>{LOADING}</StatusLine>
      )}
    </SidePanel>
  )
}
