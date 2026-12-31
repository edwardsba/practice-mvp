import { AddButton } from "@/components/shared/buttons"
import { Notice } from "@/components/shared/messages"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard } from "@/components/shared/section-card"
import { formatScore } from "@/lib/assessments/format-score"
import { buildPractitionerEditHref } from "@/lib/assessments/practitioner-routes"
import { ASQ_MAX_SCORE } from "@/lib/assessments/score-maximums"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { addAssessmentHref, type AssessmentNote } from "@/lib/navigation/panel-url"
import { SCORE_WORDS } from "@/lib/score-table/score-table"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { lrampCompleted, SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { considerLramp, emptyList, notCompletedThisSession } from "@/lib/ui/message-words"

type Row = { code: string; name: string; facts: (string | null | undefined)[]; href?: string }

/** What each assessment of the session says on its row, in the order they are listed. */
export function sessionAssessmentRows(clientId: string, context: SessionNoteViewContext): Row[] {
  const { mseInstance: mse, asqResult: asq, lrampInstance: lramp, assessments, assistResult } = context
  const result = (id: string | null | undefined) => (id ? `/clients/${clientId}/results/${id}` : undefined)
  /** Started and not finished: it opens where it was left. */
  const form = (instanceId: string) => buildPractitionerEditHref({ clientId, instanceId })
  return [
    {
      code: "mse",
      name: "MSE",
      facts: mse ? [mse.sentence ?? "Completed"] : [],
      href: mse ? (result(mse.assessmentResultId) ?? form(mse.assessmentInstanceId)) : undefined,
    },
    {
      code: "ASQ",
      name: "ASQ",
      facts: asq ? [formatScore(asq.score, ASQ_MAX_SCORE), asq.acuteRiskRating] : [],
      href: result(asq?.assessmentResultId),
    },
    {
      code: "LRAMP",
      name: "LRAMP",
      facts: lramp ? [lrampCompleted(lramp), lramp.summaryLine] : [],
      href: lramp ? (result(lramp.assessmentResultId) ?? form(lramp.assessmentInstanceId)) : undefined,
    },
    ...[...assessments, ...(assistResult ? [assistResult] : [])].map((item) => ({
      code: item.code,
      name: item.name,
      facts: item.assessmentResultId
        ? [
            formatScore(item.score, item.maxScore),
            item.severity,
            item.functionalImpairmentLabel ? `${SCORE_WORDS.impairment}: ${item.functionalImpairmentLabel}` : null,
          ]
        : [],
      href: result(item.assessmentResultId),
    })),
  ]
}

/**
 * Every assessment of the session, each on the same kind of row (AS-7). One that is done
 * opens its result. One that isn't opens Add assessment, with it ticked, for this note.
 */
export function SessionNoteAssessments({
  listPage,
  address,
  clientId,
  context,
  takesResults,
  note,
}: {
  listPage: PageRegistryKey
  /** This page, for the panel to open over. */
  address: string
  clientId: string
  context: SessionNoteViewContext
  takesResults: boolean
  note: AssessmentNote
}) {
  const [path, query] = address.split("?") as [string, string?]
  const add = (preselect?: string) => addAssessmentHref(path, clientId, { preselect, note, current: query })
  const positive = Boolean(context.asqResult && context.asqResult.score > 0)
  return (
    <SectionCard title={SESSION_NOTE_WORDS.assessments}>
      {takesResults && positive && !context.lrampInstance ? (
        <Notice tone="attention">{considerLramp()}</Notice>
      ) : null}
      <RecordList
        page={listPage}
        empty={emptyList("assessments", { yet: false })}
        columns={[
          { id: "name", label: SCORE_WORDS.assessment, part: "name" },
          { id: "facts", label: SCORE_WORDS.score, part: "fact" },
        ]}
        items={sessionAssessmentRows(clientId, context).map((row) => ({
          key: row.code,
          href: row.href ?? (takesResults ? add(row.code) : undefined),
          cells: { name: row.name, facts: row.facts.filter(Boolean).join(" · ") || notCompletedThisSession() },
        }))}
      />
      {takesResults ? <AddButton href={add()}>+ Add assessment</AddButton> : null}
    </SectionCard>
  )
}
