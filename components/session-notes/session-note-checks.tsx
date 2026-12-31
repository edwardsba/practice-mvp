import { AddButton } from "@/components/shared/buttons"
import { DetailLine, DetailList, ValueLink } from "@/components/shared/details"
import { EmptyLine, Notice } from "@/components/shared/messages"
import { RecordList } from "@/components/shared/record-list"
import { ScoreTable } from "@/components/shared/score-table"
import { CardGroup, FoldingCard } from "@/components/shared/section-card"
import { formatScore } from "@/lib/assessments/format-score"
import { buildPractitionerEditHref } from "@/lib/assessments/practitioner-routes"
import { ASQ_MAX_SCORE } from "@/lib/assessments/score-maximums"
import { CRISIS_PLAN_LINE, crisisPlanLine } from "@/lib/crisis-plans/sections"
import { formatDate, formatDateWithWeekday } from "@/lib/dates/format"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { sessionNotePageTables } from "@/lib/score-table/session-note-score-tables"
import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { lrampCompleted, SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import {
  completedOn,
  considerLramp,
  emptyList,
  HIGHER_IS_BETTER,
  LOWER_IS_BETTER,
  notCompletedThisSession,
  noTreatmentPlan,
  targetsMoved,
  thoughtsOfDeath,
} from "@/lib/ui/message-words"

const words = SESSION_NOTE_WORDS
/** Both of a session note's pages have the same kind of label, so both may fold (PG-9). */
const PAGE = "/session-notes/[session_note_id]"

export type SessionChecks = {
  listPage: PageRegistryKey
  clientId: string
  context: SessionNoteViewContext
  /** Add assessment, with these ticked, for this note. Left out on a version that takes no results. */
  addHref?: (codes?: readonly string[]) => string
}

const resultHref = (clientId: string, id: string) => `/clients/${clientId}/results/${id}`

/** A result opens. One that isn't done opens Add assessment with it ticked (AS-7). */
const opens =
  ({ clientId, addHref }: SessionChecks) =>
  (code: string, id: string | null | undefined) =>
    id ? resultHref(clientId, id) : addHref?.([code])

/** The PHQ-9 and GAD-7, last time and now. */
export function SessionNoteMood(props: SessionChecks) {
  const { context, addHref } = props
  const { mood } = sessionNotePageTables(context, opens(props))
  const done = context.assessments.filter((item) => item.assessmentResultId)
  return (
    <FoldingCard
      page={PAGE}
      title={words.moodNow}
      summary={
        done.map((item) => `${item.name} ${formatScore(item.score, item.maxScore)}`).join(" · ") ||
        notCompletedThisSession()
      }
    >
      <ScoreTable table={mood} />
      <DetailList>
        {done
          .filter((item) => item.functionalImpairmentLabel)
          .map((item) => (
            <DetailLine
              key={item.code}
              label={`${item.name}, ${words.impairment.toLowerCase()}`}
              value={item.functionalImpairmentLabel}
            />
          ))}
      </DetailList>
      <p className="text-sm text-muted-foreground">{LOWER_IS_BETTER}</p>
      {addHref ? <AddButton href={addHref()}>+ Add assessment</AddButton> : null}
    </FoldingCard>
  )
}

/** The treatment plan's targets as the BTP rates them, and the ASSIST. */
export function SessionNoteTargets(props: SessionChecks) {
  const { context, clientId } = props
  const { treatmentPlan, progress, assistResult } = context
  const { targets, assist } = sessionNotePageTables(context, opens(props))
  const on = (when: string | null | undefined) => (when ? formatDateWithWeekday(when) : null)
  const btp = progress?.btp
  const back = context.btpTargets.length > 0
  return (
    <FoldingCard
      page={PAGE}
      title={words.targets}
      summary={back ? targetsMoved(progress?.targets ?? []) : notCompletedThisSession()}
    >
      <DetailList>
        <DetailLine
          label={words.target}
          value={treatmentPlan ? treatmentPlan.therapeuticTarget : <EmptyLine>{noTreatmentPlan()}</EmptyLine>}
        />
      </DetailList>
      <CardGroup title={btp?.name ?? words.btp}>
        {btp?.assessmentResultId ? (
          <p className="text-sm">
            <ValueLink href={resultHref(clientId, btp.assessmentResultId)}>{completedOn(on(btp.completedAt))}</ValueLink>
          </p>
        ) : back ? null : (
          <EmptyLine>{completedOn(null)}</EmptyLine>
        )}
        <ScoreTable table={targets} />
        {targets.rows.length > 0 ? <p className="text-sm text-muted-foreground">{HIGHER_IS_BETTER}</p> : null}
      </CardGroup>
      {assist ? (
        <CardGroup title={assistResult!.name}>
          {assistResult!.assessmentResultId && !progress ? null : (
            <p className="text-sm text-muted-foreground">
              {completedOn(assistResult!.assessmentResultId ? on(progress?.assistCompletedAt) : null)}
            </p>
          )}
          <ScoreTable table={assist} />
          <p className="text-sm text-muted-foreground">{LOWER_IS_BETTER}</p>
        </CardGroup>
      ) : null}
      {treatmentPlan ? (
        <CardGroup>
          <DetailLine
            label={words.treatmentPlan}
            value={
              <ValueLink href={`/clients/${clientId}/treatment-plan/${treatmentPlan.treatmentPlanId}`}>
                {[`Version ${treatmentPlan.versionNumber}`, formatDate(treatmentPlan.startDate)].filter(Boolean).join(", ")}
              </ValueLink>
            }
          />
        </CardGroup>
      ) : null}
    </FoldingCard>
  )
}

/** The ASQ, the LRAMP and the crisis plan. What needs attention shows with the card closed. */
export function SessionNoteRisk(props: SessionChecks) {
  const { listPage, clientId, context, addHref } = props
  const { asqResult: asq, lrampInstance: lramp, crisisPlan } = context
  const open = opens(props)
  const outcome = asq ? [formatScore(asq.score, ASQ_MAX_SCORE), asq.acuteRiskRating].filter(Boolean).join(" · ") : null
  const thoughts = context.progress?.thoughts
  const consider = Boolean(addHref && asq && asq.score > 0 && !lramp)
  return (
    <FoldingCard
      page={PAGE}
      title={words.riskNow}
      summary={outcome ? `ASQ ${outcome}` : `ASQ: ${notCompletedThisSession().toLowerCase()}`}
      always={
        thoughts || consider ? (
          <Notice tone="attention">
            {thoughts ? <p>{thoughtsOfDeath(thoughts)}</p> : null}
            {consider ? <p>{considerLramp()}</p> : null}
          </Notice>
        ) : null
      }
    >
      <RecordList
        page={listPage}
        empty={emptyList("assessments", { yet: false })}
        columns={[
          { id: "name", label: words.assessment, part: "name" },
          { id: "facts", label: words.result, part: "fact" },
        ]}
        items={[
          {
            key: "ASQ",
            href: open("ASQ", asq?.assessmentResultId),
            cells: { name: "ASQ", facts: outcome ?? notCompletedThisSession() },
          },
          {
            key: "LRAMP",
            // Started and not finished: it opens where it was left.
            href:
              lramp && !lramp.assessmentResultId
                ? buildPractitionerEditHref({ clientId, instanceId: lramp.assessmentInstanceId })
                : open("LRAMP", lramp?.assessmentResultId),
            cells: {
              name: words.lramp,
              facts: lramp
                ? [lrampCompleted(lramp), lramp.summaryLine].filter(Boolean).join(" · ")
                : notCompletedThisSession(),
            },
          },
          {
            key: "crisis_plan",
            href: crisisPlan ? `/clients/${clientId}/crisis-plan/${crisisPlan.crisisPlanId}` : undefined,
            cells: { name: CRISIS_PLAN_LINE.label, facts: crisisPlanLine(crisisPlan) ?? CRISIS_PLAN_LINE.empty },
          },
        ]}
      />
    </FoldingCard>
  )
}

/** The MSE, which is done during the session or just after it. */
export function SessionNoteMentalState(props: SessionChecks) {
  const { listPage, clientId, context } = props
  const mse = context.mseInstance
  const says = mse ? (mse.sentence ?? "Completed") : notCompletedThisSession()
  return (
    <FoldingCard page={PAGE} title={words.mentalState} summary={says}>
      <RecordList
        page={listPage}
        empty={emptyList("assessments", { yet: false })}
        columns={[
          { id: "name", label: words.assessment, part: "name" },
          { id: "facts", label: words.result, part: "fact" },
        ]}
        items={[
          {
            key: "mse",
            href:
              mse && !mse.assessmentResultId
                ? buildPractitionerEditHref({ clientId, instanceId: mse.assessmentInstanceId })
                : opens(props)("mse", mse?.assessmentResultId),
            cells: { name: "MSE", facts: says },
          },
        ]}
      />
    </FoldingCard>
  )
}
