"use client"

import type { ReactNode, Ref } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"

import { EmptyValue } from "@/components/shared/details/empty-value"
import { cn } from "@/lib/utils"

const cardClass =
  "flex min-h-11 w-full items-center gap-2 rounded-md border border-border px-3 py-2 text-left"

function factsLine(facts: readonly (string | null | undefined)[] | undefined): string {
  return (facts ?? []).map((fact) => fact?.trim() ?? "").filter(Boolean).join(" · ")
}

function hasName(name: ReactNode): boolean {
  return name != null && name !== false && name !== ""
}

/**
 * A person or contact (DP-6): optional role, name, key facts on one muted line,
 * and an arrow when the card opens something. An action sits beside the card,
 * never inside it. A screen reader reads role, name, then details.
 */
export function RecordCard({
  role,
  name,
  facts,
  href,
  onOpen,
  action,
  ariaLabel,
  buttonRef,
}: {
  /** What this person is to the client. Shown above the name, 12 px, muted. */
  role?: string
  name?: ReactNode
  facts?: readonly (string | null | undefined)[]
  href?: string
  onOpen?: () => void
  action?: ReactNode
  ariaLabel?: string
  /** Returns focus to the card after a panel it opened closes. */
  buttonRef?: Ref<HTMLButtonElement>
}) {
  const line = factsLine(facts)
  const opens = Boolean(href || onOpen)
  const roleText = role?.trim() ?? ""
  const body = (
    <>
      <span className="min-w-0 flex-1">
        {roleText ? (
          <span className="block text-xs font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
            {roleText}
          </span>
        ) : null}
        {hasName(name) ? (
          <span
            className={cn(
              "block text-sm font-semibold break-words [overflow-wrap:anywhere]",
              roleText && "mt-0.5"
            )}
          >
            {name}
          </span>
        ) : roleText ? (
          <span className="mt-0.5 block">
            <EmptyValue />
          </span>
        ) : null}
        {line ? (
          <span className="mt-0.5 block text-sm text-muted-foreground break-words [overflow-wrap:anywhere]">
            {line}
          </span>
        ) : null}
      </span>
      {opens ? (
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      ) : null}
    </>
  )

  const card = href ? (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cn(cardClass, "hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
    >
      {body}
    </Link>
  ) : onOpen ? (
    <button
      ref={buttonRef}
      type="button"
      aria-label={ariaLabel}
      onClick={onOpen}
      className={cn(cardClass, "hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}
    >
      {body}
    </button>
  ) : (
    <div className={cardClass}>{body}</div>
  )

  if (!action) return card

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">{card}</div>
      <div className="shrink-0">{action}</div>
    </div>
  )
}
