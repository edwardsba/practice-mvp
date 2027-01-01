"use client"

import type { ReactNode, Ref } from "react"
import { Link } from "@/components/shared/page-link"
import { ChevronRight } from "lucide-react"

import { DetailLine, DetailList } from "@/components/shared/details/detail-line"
import { EmptyValue } from "@/components/shared/details/empty-value"
import { NameWithStatus } from "@/components/shared/details/name-with-status"
import { RecordStatusLine } from "@/components/shared/details/record-status-line"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

const rowClass = "flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left"
const boxClass = "rounded-md border border-border"

/** One line inside a card, under its dividing line (LS-11). */
export type RecordPart = { label: string; value: string }

function factText(fact: ReactNode): string {
  if (typeof fact === "string") return fact.trim()
  if (typeof fact === "number") return String(fact)
  return ""
}

function factsLine(facts: readonly ReactNode[] | undefined): ReactNode {
  const kept = (facts ?? []).filter((fact) => {
    if (fact == null || fact === false || fact === "") return false
    if (typeof fact === "string") return fact.trim() !== ""
    return true
  })
  if (kept.length === 0) return null
  if (kept.every((fact) => typeof fact === "string" || typeof fact === "number")) {
    return kept.map((fact) => factText(fact)).filter(Boolean).join(" · ")
  }
  return kept.map((fact, index) => (
    <span key={index}>
      {index > 0 ? " · " : null}
      {fact}
    </span>
  ))
}

function hasName(name: ReactNode): boolean {
  return name != null && name !== false && name !== ""
}

type RecordSummaryProps = {
  /** What this person is to the client. Shown above the name, 12 px, muted. */
  role?: string
  name?: ReactNode
  facts?: readonly ReactNode[]
  status?: ReactNode
  /** Extra statuses, each on its own line with its label. */
  secondStatuses?: readonly { label: string; status: ReactNode }[]
  /** A problem state. The words use the shared problem colour. */
  problem?: boolean
}

/** The words of a person or contact. A small card and a full panel both use them. */
export function RecordSummary({
  role,
  name,
  facts,
  status,
  secondStatuses,
  problem,
}: RecordSummaryProps) {
  const line = factsLine(facts)
  const roleText = role?.trim() ?? ""
  return (
    <span className="block min-w-0 flex-1">
      {roleText ? (
        <span className="block text-xs font-normal text-muted-foreground break-words [overflow-wrap:anywhere]">
          {roleText}
        </span>
      ) : null}
      {hasName(name) ? (
        <span className={cn(roleText && "mt-0.5", "block")}>
          <NameWithStatus
            name={
              <span
                className={cn(
                  "block text-sm font-semibold break-words [overflow-wrap:break-word]",
                  problem && statusColours.problem.text
                )}
              >
                {name}
              </span>
            }
            status={status}
          />
        </span>
      ) : roleText ? (
        <span className="mt-0.5 block">
          <NameWithStatus name={<EmptyValue />} status={status} />
        </span>
      ) : status ? (
        <NameWithStatus name={null} status={status} />
      ) : null}
      {line ? (
        <span
          className={cn(
            "mt-0.5 block text-sm text-muted-foreground break-words [overflow-wrap:anywhere]",
            problem && statusColours.problem.text
          )}
        >
          {line}
        </span>
      ) : null}
      {(secondStatuses ?? []).map((line) => (
        <RecordStatusLine key={line.label} label={line.label} status={line.status} />
      ))}
    </span>
  )
}

/** The arrow on anything that opens something. */
export function OpensArrow() {
  return (
    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
  )
}

/**
 * A person or contact in a list (DP-6): optional role, name, key facts on one muted line,
 * and an arrow when the card opens something. An action sits beside the card,
 * never inside it. A screen reader reads role, name, then details.
 * Always inside a RecordCardList. One person alone on a page is a SectionCard.
 * The item's own status sits beside the name. Each extra status is its own line, with its label.
 * `parts` are what one item is made of, such as each score of a result with several (LS-11):
 * the same card, a dividing line, then a detail line for each. Without any it is the ordinary card.
 */
export function RecordCard({
  role,
  name,
  facts,
  status,
  secondStatuses,
  problem,
  href,
  onOpen,
  action,
  ariaLabel,
  buttonRef,
  parts = [],
}: RecordSummaryProps & {
  href?: string
  onOpen?: () => void
  action?: ReactNode
  ariaLabel?: string
  /** Returns focus to the card after a panel it opened closes. */
  buttonRef?: Ref<HTMLButtonElement>
  parts?: readonly RecordPart[]
}) {
  const opens = Boolean(href || onOpen)
  const body = (
    <>
      <RecordSummary
        role={role}
        name={name}
        facts={facts}
        status={status}
        secondStatuses={secondStatuses}
        problem={problem}
      />
      {opens ? <OpensArrow /> : null}
    </>
  )

  const box = parts.length === 0 && boxClass
  const look = cn(
    rowClass,
    box,
    problem && statusColours.problem.soft,
    "hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  )

  const top = href ? (
    <Link href={href} aria-label={ariaLabel} className={look}>
      {body}
    </Link>
  ) : onOpen ? (
    <button
      ref={buttonRef}
      type="button"
      aria-label={ariaLabel}
      onClick={onOpen}
      className={look}
    >
      {body}
    </button>
  ) : (
    <div className={cn(rowClass, box, problem && statusColours.problem.soft)}>{body}</div>
  )

  const card =
    parts.length === 0 ? (
      top
    ) : (
      <div className={cn(boxClass, "overflow-hidden")}>
        {top}
        <div className="mx-3 border-t py-2.5">
          <DetailList>
            {parts.map((part, index) => (
              <DetailLine key={index} label={part.label} value={part.value} />
            ))}
          </DetailList>
        </div>
      </div>
    )

  if (!action) return card

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1">{card}</div>
      <div
        className="shrink-0"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
      >
        {action}
      </div>
    </div>
  )
}
