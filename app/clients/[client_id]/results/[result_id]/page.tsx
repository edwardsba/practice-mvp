import { Link } from "@/components/shared/page-link"
import { notFound } from "next/navigation"

import { AppShell } from "@/components/app-shell"
import { AnswerSections } from "@/components/assessments/answers/answer-sections"
import { ResultHeader } from "@/components/assessments/answers/result-header"
import { ResultInstructions } from "@/components/assessments/answers/result-instructions"
import { ResultSummaryBox } from "@/components/assessments/answers/result-summary-box"
import { CardEditLink } from "@/components/shared/card-corner"
import { PageBody } from "@/components/shared/page-body"
import { recordView } from "@/lib/audit/record-opened"
import { loadResultPage } from "@/lib/assessments/load-result-page"
import { requirePractitionerContext } from "@/lib/auth"
import { formatDate } from "@/lib/dates/format"
import { noticeSeen } from "@/lib/onboarding/notices"

/**
 * One layout for every result (AT-23): details, Summary, Instructions, answers. What each
 * assessment shows comes from the registry in lib/assessments/result-summaries.
 */
export default async function AssessmentResultDetailPage({
  params,
}: {
  params: Promise<{ client_id: string; result_id: string }>
}) {
  const { client_id: clientId, result_id: resultId } = await params
  const context = await requirePractitionerContext()
  const result = await loadResultPage({
    clientId,
    resultId,
    practiceId: context.practiceId,
  })
  if (!result) notFound()

  recordView(context, {
    clientId,
    eventType: "assessment_result.viewed",
    entityType: "assessment_result",
    entityId: resultId,
  })
  noticeSeen(context, { clientId, resultId })

  return (
    <AppShell>
      <PageBody page="/clients/[client_id]/results/[result_id]">
        <ResultHeader
          clientId={clientId}
          clientName={result.clientName}
          resultId={resultId}
          nickname={result.nickname}
          formalName={result.formalName}
          assessmentDate={result.assessmentDate}
          template={result.template}
          completedBy={result.completedBy}
          corner={result.editHref ? <CardEditLink href={result.editHref} /> : null}
          belowCard={
            result.sessionNote ? (
              <p>
                Session note:{" "}
                <Link
                  href={`/session-notes/${result.sessionNote.sessionNoteId}`}
                  className="font-medium text-primary hover:underline"
                >
                  {formatDate(result.sessionNote.sessionDate) || "—"}
                </Link>
              </p>
            ) : null
          }
        />
        <ResultSummaryBox rows={result.summary} />
        <ResultInstructions instructions={result.instructions} />
        <AnswerSections sections={result.sections} />
      </PageBody>
    </AppShell>
  )
}
