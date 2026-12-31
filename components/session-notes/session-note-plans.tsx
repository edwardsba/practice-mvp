import { EmptyLine } from "@/components/shared/messages"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard } from "@/components/shared/section-card"
import { formatScore } from "@/lib/assessments/format-score"
import { BTP_MAX_SCORE } from "@/lib/assessments/score-maximums"
import { CRISIS_PLAN_LINE, crisisPlanLine } from "@/lib/crisis-plans/sections"
import { formatDate } from "@/lib/dates/format"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { SCORE_WORDS } from "@/lib/score-table/score-table"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { emptyList, noTargetsThisSession, noTreatmentPlan } from "@/lib/ui/message-words"

const words = SESSION_NOTE_WORDS

/** The client's plans, and how the treatment plan's targets went this session. */
export function SessionNotePlans({
  listPage,
  clientId,
  context,
}: {
  listPage: PageRegistryKey
  clientId: string
  context: SessionNoteViewContext
}) {
  const { treatmentPlan, crisisPlan, btpTargets } = context
  return (
    <SectionCard title={words.plans}>
      <RecordList
        page={listPage}
        empty={emptyList("plans", { yet: false })}
        columns={[
          { id: "name", label: words.plan, part: "name" },
          { id: "version", label: DOCUMENT_WORDS.version, part: "fact" },
          { id: "target", label: words.target, part: "fact", labelled: true },
        ]}
        items={[
          {
            key: "treatment_plan",
            href: treatmentPlan
              ? `/clients/${clientId}/treatment-plan/${treatmentPlan.treatmentPlanId}`
              : undefined,
            cells: {
              name: words.treatmentPlan,
              version: treatmentPlan
                ? [`Version ${treatmentPlan.versionNumber}`, formatDate(treatmentPlan.startDate)]
                    .filter(Boolean)
                    .join(", ")
                : noTreatmentPlan(),
              target: treatmentPlan?.therapeuticTarget,
            },
          },
          {
            key: "crisis_plan",
            href: crisisPlan ? `/clients/${clientId}/crisis-plan/${crisisPlan.crisisPlanId}` : undefined,
            cells: {
              name: CRISIS_PLAN_LINE.label,
              version: crisisPlanLine(crisisPlan) ?? CRISIS_PLAN_LINE.empty,
              target: null,
            },
          },
        ]}
      />
      {btpTargets.length === 0 ? (
        <EmptyLine>{noTargetsThisSession()}</EmptyLine>
      ) : (
        <RecordList
          page={listPage}
          empty={noTargetsThisSession()}
          columns={[
            { id: "target", label: SCORE_WORDS.target, part: "name" },
            { id: "score", label: SCORE_WORDS.score, part: "fact" },
            { id: "rating", label: SCORE_WORDS.rating, part: "fact" },
          ]}
          items={btpTargets.map((row, index) => ({
            key: String(index),
            cells: {
              target: row.target,
              score: formatScore(row.score, BTP_MAX_SCORE),
              rating: row.ratingLabel,
            },
          }))}
        />
      )}
    </SectionCard>
  )
}
