import type { ReactNode } from "react"

import { AssessmentDetailsCard } from "@/components/assessments/form/assessment-details-card"
import { ImportedResultDetailsCard } from "@/components/assessments/answers/imported-result-details-card"
import { BackButton } from "@/components/ui/back-button"
import { completedByLabel } from "@/lib/assessments/completed-by-label"
import { practiceDayOf } from "@/lib/dates/practice-time"
import { titleWords } from "@/lib/ui/title-words"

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
  completedBy,
  corner,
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
  /** client when completed through a client link; practitioner otherwise. */
  completedBy: "client" | "practitioner"
  corner?: ReactNode
  /** e.g. session note line. */
  belowCard?: ReactNode
}) {
  const dateInput =
    assessmentDate == null
      ? ""
      : practiceDayOf(
          assessmentDate instanceof Date
            ? assessmentDate.toISOString()
            : String(assessmentDate)
        )
  const showFormal =
    formalName.trim().length > 0 &&
    formalName.trim().toLowerCase() !== nickname.trim().toLowerCase()
  const imported = template === "imported"
  const completedByText = completedByLabel({ template, completedBy })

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
          <h1 className="text-2xl font-semibold tracking-tight">{titleWords(nickname)}</h1>
          {showFormal ? (
            <p className="text-sm text-muted-foreground">{formalName}</p>
          ) : null}
        </div>
        {corner ? <div className="flex shrink-0 items-center">{corner}</div> : null}
      </div>

      {imported ? (
        <ImportedResultDetailsCard
          clientId={clientId}
          resultId={resultId}
          clientName={clientName}
          assessmentDate={dateInput}
          completedByLabel={completedByText}
        />
      ) : (
        <AssessmentDetailsCard
          clientName={clientName}
          assessmentDate={dateInput}
          completedByLabel={completedByText}
          readOnly
        />
      )}

      {belowCard ? (
        <div className="space-y-1 text-sm text-muted-foreground">{belowCard}</div>
      ) : null}
    </div>
  )
}
