import Link from "next/link"

import { AnswerSections } from "@/components/assessments/answers/answer-sections"
import { ResultHeader } from "@/components/assessments/answers/result-header"
import { ResultSummaryBox } from "@/components/assessments/answers/result-summary-box"
import { CardEditLink } from "@/components/shared/card-corner"
import { buildAnswerSections } from "@/lib/assessments/answer-rows"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"
import { buildPractitionerEditHref } from "@/lib/assessments/practitioner-routes"
import type { ResultSummaryLine } from "@/lib/assessments/result-summaries"
import { formatDate } from "@/lib/dates/format"

export function SharedPractitionerResultView({
  clientId,
  displayName,
  formalName,
  template,
  clientName,
  assessmentDate,
  sessionNoteId,
  sessionDate,
  instanceId,
  resultId,
  summaryRows,
  elements,
  answers,
  completedBy = "practitioner",
  canEdit = true,
}: {
  clientId: string
  /** Nickname from the definition (AT-2). */
  displayName: string
  formalName: string
  template: string
  clientName: string
  assessmentDate: Date | string | null
  sessionNoteId: string | null
  sessionDate: string | null
  instanceId: string
  resultId: string
  summaryRows: ResultSummaryLine[] | null
  elements: FormElement[]
  answers: FormAnswers
  completedBy?: "client" | "practitioner"
  canEdit?: boolean
}) {
  const sections = buildAnswerSections(elements, answers)
  const editHref = buildPractitionerEditHref({
    clientId,
    instanceId,
  })

  return (
    <>
      <ResultHeader
        clientId={clientId}
        clientName={clientName}
        resultId={resultId}
        nickname={displayName}
        formalName={formalName}
        assessmentDate={assessmentDate}
        template={template}
        completedBy={completedBy}
        corner={canEdit ? <CardEditLink href={editHref} /> : null}
        belowCard={
          <>
            {sessionNoteId ? (
              <p>
                Session note:{" "}
                <Link
                  href={`/session-notes/${sessionNoteId}`}
                  className="font-medium text-primary hover:underline"
                >
                  {formatDate(sessionDate) || "—"}
                </Link>
              </p>
            ) : (
              <p>Session note: not attached</p>
            )}
          </>
        }
      />

      {summaryRows && summaryRows.length > 0 ? (
        <ResultSummaryBox rows={summaryRows} />
      ) : null}

      <AnswerSections sections={sections} />
    </>
  )
}
