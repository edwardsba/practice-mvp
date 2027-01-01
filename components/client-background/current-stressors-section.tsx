"use client"

import { addAssessmentHref } from "@/lib/navigation/panel-url"
import { emptyList } from "@/lib/ui/message-words"

import { LeadsAway } from "@/components/shared/panel-place"
import { EmptyLine } from "@/components/shared/messages"

import { Link } from "@/components/shared/page-link"

import { FoldingCard, SectionCard } from "@/components/shared/section-card"
import { STRESSORS_ASSESSMENT_CODE } from "@/lib/assessments/definitions/stressors"
import type { FormAnswers } from "@/lib/assessments/form-rules"
import { stressorsYesItems } from "@/lib/assessments/stressors-summary"
import type { BackgroundViewMode } from "@/lib/client-background/background-page-model"
import { formatDate } from "@/lib/dates/format"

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
  const page = `/clients/${clientId}/background${mode === "interview" ? "/interview" : ""}`
  const startHref = addAssessmentHref(page, clientId, { preselect: STRESSORS_ASSESSMENT_CODE })
  const yesItems = latestStressors
    ? stressorsYesItems(latestStressors.answers)
    : []
  const dateLabel = latestStressors
    ? formatDate(latestStressors.assessmentDate)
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
            </li>
          ))}
        </ul>
      ) : (
        <EmptyLine>{emptyList("current stressors recorded", { yet: false })}</EmptyLine>
      )}
      <LeadsAway>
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
      </LeadsAway>
    </div>
  ) : (
    <div className="space-y-2">
      <EmptyLine>{emptyList("stressors assessments")}</EmptyLine>
      <LeadsAway>
      <div>
        <Link
          href={startHref}
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline"
        >
          Start stressors assessment
        </Link>
      </div>
      </LeadsAway>
    </div>
  )

  if (mode === "interview") {
    return (
      <SectionCard id="check-stressors" title="Current stressors">
        {body}
      </SectionCard>
    )
  }

  return (
    <FoldingCard
      page="/clients/[client_id]/background"
      id="check-stressors"
      title="Current stressors"
      summary={foldedSummary}
      open={open}
      onOpenChange={() => onToggle?.()}
    >
      {body}
    </FoldingCard>
  )
}
