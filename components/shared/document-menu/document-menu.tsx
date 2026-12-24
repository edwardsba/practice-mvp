"use client"

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { Menu } from "lucide-react"

import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { Button } from "@/components/ui/button"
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
}: { label: string } & Omit<
  React.ComponentProps<typeof Button>,
  "children" | "className" | "variant" | "size"
>) {
  return (
    <Button
      {...rest}
      type="button"
      variant="outline"
      size="icon-sm"
      className="relative size-7 shrink-0 after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']"
      aria-label={label}
    >
      <Menu className="size-4" aria-hidden />
    </Button>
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

export function DocumentMenu({
  label,
  downloadHref,
  previousHref,
  sendLabel,
  sendDisabledReason,
  send,
  autoOpenSend = false,
  sentMessage,
  failedMessage,
}: {
  label: string
  downloadHref?: string
  previousHref?: string
  sendLabel?: string
  sendDisabledReason?: string | null
  send?: SendConfig
  autoOpenSend?: boolean
  sentMessage?: (email: string) => string
  failedMessage?: string
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [panelOpen, setPanelOpen] = useState(Boolean(autoOpenSend && send && !sendDisabledReason))
  const [status, setStatus] = useState<string | null>(null)
  const [statusHost, setStatusHost] = useState<HTMLElement | null>(null)

  const showSend = Boolean(sendLabel)
  const showDownload = Boolean(downloadHref)
  const showPrevious = Boolean(previousHref)
  const hasItems = showSend || showDownload || showPrevious

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(null), 4000)
    return () => window.clearTimeout(timer)
  }, [status])

  useLayoutEffect(() => {
    if (!hasItems) return
    const card = triggerRef.current?.closest("[data-slot='card']")
    if (!(card instanceof HTMLElement) || !card.parentElement) return
    const host = document.createElement("div")
    card.insertAdjacentElement("afterend", host)
    setStatusHost(host)
    return () => {
      host.remove()
      setStatusHost(null)
    }
  }, [hasItems])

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
          setStatus(
            sent
              ? (sentMessage?.(send.to) ?? `Email sent to ${send.to}`)
              : (failedMessage ?? "Email failed — try Download PDF and send manually.")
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
          setStatus(
            sent
              ? (sentMessage?.(send.to) ?? `Email sent to ${send.to}`)
              : (failedMessage ?? "Email failed — try Download PDF and send manually.")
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
          setStatus(
            sent
              ? (sentMessage?.(send.defaultTo) ??
                (send.defaultTo ? `Email sent to ${send.defaultTo}` : "Email sent."))
              : (failedMessage ?? "Email failed — try Download PDF and send manually.")
          )
        }}
      />
    )
  }

  const statusLine = status ? (
    <p className="mt-2 px-1 text-sm text-muted-foreground" role="status">
      {status}
    </p>
  ) : null

  return (
    <>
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
      {panel}
      {statusLine && statusHost ? createPortal(statusLine, statusHost) : statusLine}
    </>
  )
}
