"use client"

import Link from "next/link"
import { ChevronDown } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { STRESSORS_ASSESSMENT_CODE } from "@/lib/assessments/definitions/stressors"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import {
  formatStressorsDate,
  stressorsYesItems,
} from "@/lib/assessments/stressors-summary"
import type { BackgroundViewMode } from "@/lib/client-background/background-page-model"
import { cn } from "@/lib/utils"

export type LatestStressorsSummary = {
  assessmentResultId: string
  /** ISO timestamp or YYYY-MM-DD string (serializable across Server → Client). */
  assessmentDate: string
  answers: FormAnswers
}

/**
 * Read-only "Current stressors" card at the end of the History part inside
 * BackgroundSectionsView (Round ST.1). No editing here; ST.2 builds the
 * interview part.
 */
export function CurrentStressorsSection({
  mode,
  clientId,
  latestStressors = null,
  open = false,
  onToggle,
}: {
  mode: BackgroundViewMode
  clientId: string
  latestStressors?: LatestStressorsSummary | null
  open?: boolean
  onToggle?: () => void
}) {
  const startHref = `/clients/${clientId}/assessments/start?preselect=${STRESSORS_ASSESSMENT_CODE}`
  const yesItems = latestStressors
    ? stressorsYesItems(latestStressors.answers)
    : []
  const dateLabel = latestStressors
    ? formatStressorsDate(latestStressors.assessmentDate)
    : null

  const foldedSummary = latestStressors
    ? yesItems.length === 0
      ? `None · ${dateLabel}`
      : `${yesItems.length} stressor${yesItems.length === 1 ? "" : "s"} · ${dateLabel}`
    : "None yet"

  const body = latestStressors ? (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Assessed {dateLabel}</p>
      {yesItems.length > 0 ? (
        <ul className="divide-y">
          {yesItems.map((item) => (
            <li key={item.key} className="py-2 first:pt-0 last:pb-0">
              <p className="text-sm font-medium text-foreground">{item.label}</p>
              {item.note ? (
                <p className="mt-0.5 text-sm text-muted-foreground whitespace-pre-wrap">
                  {item.note}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No current stressors recorded
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-2">
        <Link
          href={`/clients/${clientId}/results/${latestStressors.assessmentResultId}`}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          View results
        </Link>
        <Link
          href={startHref}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Start stressors assessment
        </Link>
      </div>
    </div>
  ) : (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        No stressors assessment yet
      </p>
      <div>
        <Link
          href={startHref}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Start stressors assessment
        </Link>
      </div>
    </div>
  )

  if (mode === "interview") {
    return (
      <Card id="check-stressors" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base">Current stressors</CardTitle>
        </CardHeader>
        <CardContent className="min-w-0">{body}</CardContent>
      </Card>
    )
  }

  return (
    <Card id="check-stressors" className="scroll-mt-24">
      <CardHeader>
        <button
          type="button"
          className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
          aria-expanded={open}
          onClick={onToggle}
        >
          <CardTitle className="min-w-0 flex-1 text-base">
            Current stressors
          </CardTitle>
          {!open && foldedSummary ? (
            <span className="max-w-[45%] truncate text-xs font-normal text-muted-foreground">
              {foldedSummary}
            </span>
          ) : null}
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
            aria-hidden
          />
        </button>
      </CardHeader>
      <CardContent className={cn("min-w-0", !open && "hidden")}>
        {body}
      </CardContent>
    </Card>
  )
}
