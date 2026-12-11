import type { ReactNode } from "react"

import { AssessmentDetailsCard } from "@/components/assessments/form/assessment-details-card"
import { ImportedResultDetailsCard } from "@/components/assessments/answers/imported-result-details-card"
import { BackButton } from "@/components/ui/back-button"
import { formatDateForInput } from "@/lib/dates/practice-time"

/**
 * Shared results page header (AT-23): back, nickname, formal name, details card.
 */
export function ResultHeader({
  clientId,
  clientName,
  resultId,
  nickname,
  formalName,
  assessmentDate,
  template,
  actions,
  belowCard,
}: {
  clientId: string
  clientName: string
  resultId: string
  nickname: string
  formalName: string
  assessmentDate: Date | string | null
  /** AT-1 template; Imported cards are editable. */
  template: string
  actions?: ReactNode
  /** e.g. "Completed by client", session note line. */
  belowCard?: ReactNode
}) {
  const dateInput =
    assessmentDate == null
      ? ""
      : formatDateForInput(
          assessmentDate instanceof Date
            ? assessmentDate.toISOString()
            : String(assessmentDate)
        )
  const showFormal =
    formalName.trim().length > 0 &&
    formalName.trim().toLowerCase() !== nickname.trim().toLowerCase()
  const imported = template === "imported"

  return (
    <div className="space-y-4">
      <BackButton
        page="/clients/[client_id]/results/[result_id]"
        data={{
          clientId,
          clientName,
          resultId,
          resultDate: assessmentDate,
        }}
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">{nickname}</h1>
          {showFormal ? (
            <p className="text-sm text-muted-foreground">{formalName}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-3">{actions}</div>
        ) : null}
      </div>

      {imported ? (
        <ImportedResultDetailsCard
          clientId={clientId}
          resultId={resultId}
          clientName={clientName}
          assessmentDate={dateInput}
        />
      ) : (
        <AssessmentDetailsCard
          clientName={clientName}
          assessmentDate={dateInput}
          readOnly
        />
      )}

      {belowCard ? (
        <div className="space-y-1 text-sm text-muted-foreground">{belowCard}</div>
      ) : null}
    </div>
  )
}
