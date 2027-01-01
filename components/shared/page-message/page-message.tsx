"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"

import { AppFrame } from "@/components/app-shell"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { StatusLine } from "@/components/shared/messages"
import { working } from "@/lib/ui/message-words"
import { titleWords } from "@/lib/ui/title-words"

/**
 * PG-10: a page that isn't there, a page that failed, and a page still on its way. One
 * frame for all three. A client's link page and the sign-in page have no app menu.
 */
function Frame({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? ""
  if (/^\/(q|login)(\/|$)/.test(pathname)) {
    return <main className="mx-auto w-full max-w-lg px-4 py-16">{children}</main>
  }
  return <AppFrame>{children}</AppFrame>
}

function Message({ title, words, buttons }: { title: string; words: string; buttons?: ReactNode }) {
  return (
    <div className="space-y-4 pt-8">
      <h1 className="text-2xl font-semibold tracking-tight">{titleWords(title)}</h1>
      <p className="text-sm">{words}</p>
      {buttons}
    </div>
  )
}

function useIsClientPage() {
  return /^\/q(\/|$)/.test(usePathname() ?? "")
}

export function PageNotFound() {
  const client = useIsClientPage()
  return (
    <Frame>
      <Message
        title="Page not found"
        words={
          client
            ? "The link may be wrong. Please contact the practice if you need a new one."
            : "It may have been deleted, or the link may be wrong."
        }
        buttons={client ? null : <ButtonRow main={<Button kind="main" href="/dashboard">Go to Home</Button>} />}
      />
    </Frame>
  )
}

export function PageFailed({ onTryAgain }: { onTryAgain: () => void }) {
  const client = useIsClientPage()
  return (
    <Frame>
      <Message
        title="This page couldn’t load"
        words={
          client
            ? "Try again. If it keeps happening, please contact the practice."
            : "Try again. If it keeps happening, go to Home."
        }
        buttons={
          <ButtonRow
            main={
              <Button kind="main" type="button" onClick={onTryAgain}>
                Try again
              </Button>
            }
            secondary={client ? undefined : <Button kind="secondary" href="/dashboard">Go to Home</Button>}
          />
        }
      />
    </Frame>
  )
}

/** The shape of a page, after a moment: a page that comes quickly shows nothing first. */
export function PageLoading() {
  return (
    <Frame>
      <div className="animate-[page-loading_200ms_ease-out_200ms_both] space-y-4 pt-8">
        <div aria-hidden className="h-8 w-1/2 max-w-xs rounded-md bg-muted" />
        <div aria-hidden className="h-24 rounded-xl bg-muted" />
        <div aria-hidden className="h-24 rounded-xl bg-muted" />
        <StatusLine>{working("Loading")}</StatusLine>
      </div>
    </Frame>
  )
}
