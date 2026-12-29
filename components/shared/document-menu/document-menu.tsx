"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { Menu } from "lucide-react"

import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { cardCornerIconLook } from "@/lib/ui/button-look"
import { ActionWithMessage } from "@/components/shared/messages"
import { readAfterSave } from "@/lib/ui/after-save"
import {
  emailFailedDownloadManually,
  emailSent,
  emailSentTo,
  savedPdfDownloading,
} from "@/lib/ui/message-words"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { CrisisPlanEmailVariables } from "@/lib/email/crisis-plan-templates"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import type { TreatmentPlanEmailVariables } from "@/lib/email/treatment-plan-templates"

/** Same hamburger as the Client details Summary card. Passes on every tap property. */
export function MenuTriggerButton({
  label,
  ...rest
}: { label: string } & Omit<React.ComponentProps<"button">, "children" | "className">) {
  return (
    <button
      {...rest}
      type="button"
      className={cardCornerIconLook}
      aria-label={label}
    >
      <Menu className="size-4" aria-hidden />
    </button>
  )
}

type SendConfig =
  | {
      kind: "treatment_plan"
      treatmentPlanId: string
      to: string
      templateVariables: TreatmentPlanEmailVariables
    }
  | {
      kind: "crisis_plan"
      crisisPlanId: string
      to: string
      templateVariables: CrisisPlanEmailVariables
    }
  | {
      kind: "report"
      reportId: string
      defaultTo: string
      addressOptions: { label: string; value: string }[]
      templateVariables: ReportEmailVariables
      sendEndpoint?: string
    }

/** Presses a download link, the same one as Download PDF in the menu. */
function downloadFile(href: string) {
  const link = document.createElement("a")
  link.href = href
  link.download = ""
  document.body.appendChild(link)
  link.click()
  link.remove()
}

export function DocumentMenu({
  label,
  downloadHref,
  previousHref,
  sendLabel,
  sendDisabledReason,
  send,
  sentMessage,
  failedMessage,
}: {
  label: string
  downloadHref?: string
  previousHref?: string
  sendLabel?: string
  sendDisabledReason?: string | null
  send?: SendConfig
  sentMessage?: (email: string) => string
  failedMessage?: string
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [statusIsError, setStatusIsError] = useState(false)

  const showSend = Boolean(sendLabel)
  const showDownload = Boolean(downloadHref)
  const showPrevious = Boolean(previousHref)
  const hasItems = showSend || showDownload || showPrevious

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(null), 8000)
    return () => window.clearTimeout(timer)
  }, [status])

  // A save that asked for more than showing the document finishes here (DP-10).
  const canSend = Boolean(send) && !sendDisabledReason
  useEffect(() => {
    // Next takes over the address just after a page first loads, so wait for it.
    queueMicrotask(() => {
      const asked = readAfterSave(window.location.href)
      if (!asked) return
      // Not the old state: Next reads that as its own change and would put the address back.
      window.history.replaceState(null, "", asked.clean)
      if (asked.next === "download" && downloadHref) {
        downloadFile(downloadHref)
        setStatusIsError(false)
        setStatus(savedPdfDownloading())
      }
      if (asked.next === "send" && canSend) setPanelOpen(true)
    })
  }, [downloadHref, canSend])

  if (!hasItems) return null

  function openSend() {
    setMenuOpen(false)
    setPanelOpen(true)
  }

  let panel: ReactNode = null
  if (send?.kind === "treatment_plan") {
    panel = (
      <SendEmailPanel
        kind="treatment_plan"
        open={panelOpen}
        onOpenChange={(open) => {
          setPanelOpen(open)
          if (!open) triggerRef.current?.focus()
        }}
        to={send.to}
        treatmentPlanId={send.treatmentPlanId}
        templateVariables={send.templateVariables}
        onSendComplete={({ sent }) => {
          setStatusIsError(!sent)
          setStatus(
            sent
              ? (sentMessage?.(send.to) ?? emailSentTo(send.to))
              : (failedMessage ?? emailFailedDownloadManually())
          )
        }}
      />
    )
  } else if (send?.kind === "crisis_plan") {
    panel = (
      <SendEmailPanel
        kind="crisis_plan"
        open={panelOpen}
        onOpenChange={(open) => {
          setPanelOpen(open)
          if (!open) triggerRef.current?.focus()
        }}
        to={send.to}
        crisisPlanId={send.crisisPlanId}
        templateVariables={send.templateVariables}
        onSendComplete={({ sent }) => {
          setStatusIsError(!sent)
          setStatus(
            sent
              ? (sentMessage?.(send.to) ?? emailSentTo(send.to))
              : (failedMessage ?? emailFailedDownloadManually())
          )
        }}
      />
    )
  } else if (send?.kind === "report") {
    panel = (
      <SendEmailPanel
        kind="report"
        open={panelOpen}
        onOpenChange={(open) => {
          setPanelOpen(open)
          if (!open) triggerRef.current?.focus()
        }}
        reportId={send.reportId}
        defaultTo={send.defaultTo}
        addressOptions={send.addressOptions}
        templateVariables={send.templateVariables}
        sendEndpoint={send.sendEndpoint}
        onSendComplete={({ sent }) => {
          setStatusIsError(!sent)
          setStatus(
            sent
              ? (sentMessage?.(send.defaultTo) ??
                (send.defaultTo ? emailSentTo(send.defaultTo) : emailSent()))
              : (failedMessage ?? emailFailedDownloadManually())
          )
        }}
      />
    )
  }

  return (
    <>
      <ActionWithMessage
        error={statusIsError ? status : null}
        status={!statusIsError ? status : null}
        control={
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild ref={triggerRef}>
          <MenuTriggerButton label={label} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-56">
          {showSend ? (
            <>
              <DropdownMenuItem
                disabled={Boolean(sendDisabledReason) || !send}
                onSelect={(event) => {
                  event.preventDefault()
                  if (!sendDisabledReason && send) openSend()
                }}
              >
                {sendLabel}
              </DropdownMenuItem>
              {sendDisabledReason ? (
                <p className="px-1.5 py-1 text-sm text-muted-foreground">{sendDisabledReason}</p>
              ) : null}
            </>
          ) : null}
          {showDownload ? (
            <DropdownMenuItem asChild>
              <a href={downloadHref} download>
                Download PDF
              </a>
            </DropdownMenuItem>
          ) : null}
          {showPrevious ? (
            <DropdownMenuItem asChild>
              <Link href={previousHref!}>View previous version</Link>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
        }
      />
      {panel}
    </>
  )
}
