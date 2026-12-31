import { AddButton } from "@/components/shared/buttons"
import { Notice } from "@/components/shared/messages"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard } from "@/components/shared/section-card"
import { formatScore } from "@/lib/assessments/format-score"
import { buildPractitionerEditHref } from "@/lib/assessments/practitioner-routes"
import { ASQ_MAX_SCORE } from "@/lib/assessments/score-maximums"
import { partsInCard, targetParts, type ResultPart } from "@/lib/assessments/several-scores"
import { CRISIS_PLAN_LINE, crisisPlanLine } from "@/lib/crisis-plans/sections"
import { formatDate, formatDateWithWeekday } from "@/lib/dates/format"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { SCORE_WORDS } from "@/lib/score-table/score-table"
import type { SessionNoteAssessmentResult, SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { lrampCompleted, SESSION_NOTE_WORDS } from "@/lib/session-notes/sections"
import { considerLramp, emptyList, notCompletedThisSession, noTreatmentPlan, thoughtsOfDeath } from "@/lib/ui/message-words"

const words = SESSION_NOTE_WORDS

/** The other questionnaires that are about mood. Any other goes under Treatment plan. */
const MOOD_CODES: readonly string[] = ["DASS21", "ASRM"]

type Row = {
  key: string
  name: string
  facts: (string | null | undefined)[]
  href?: string
  /** An assessment that isn't done opens Add assessment with it ticked (AS-7). */
  add?: string
  /** Each score of a result with several (LS-11). */
  parts?: readonly ResultPart[]
}

const completed = (at: string) => `Completed ${formatDateWithWeekday(at)}`

/** What each row of the note's four assessment sections says, in the order they are listed (DP-14). */
export function sessionNoteRows(
  clientId: string,
  context: SessionNoteViewContext
): { mood: Row[]; treatmentPlan: Row[]; risk: Row[]; mentalStatus: Row[] } {
  const { mseInstance: mse, asqResult: asq, lrampInstance: lramp, assistResult, treatmentPlan, crisisPlan } = context
  const result = (id: string | null | undefined) => (id ? `/clients/${clientId}/results/${id}` : undefined)
  /** Started and not finished: it opens where it was left. */
  const form = (instanceId: string) => buildPractitionerEditHref({ clientId, instanceId })
  const scored = (item: SessionNoteAssessmentResult): Row => ({
    key: item.code,
    name: item.name,
    facts: item.assessmentResultId
      ? [
          formatScore(item.score, item.maxScore),
          item.severity,
          item.functionalImpairmentLabel ? `${SCORE_WORDS.impairment}: ${item.functionalImpairmentLabel}` : null,
        ]
      : [],
    href: result(item.assessmentResultId),
    add: item.code,
  })
  const others = (mood: boolean): Row[] =>
    (context.otherResults ?? [])
      .filter((item) => MOOD_CODES.includes(item.code) === mood)
      .map((item) => ({
        key: item.code,
        name: item.name,
        // Its scores are in the card, or on its one line when there are too many (LS-11).
        facts: [partsInCard(item.parts).length > 0 ? completed(item.completedAt) : item.score, item.severity],
        parts: partsInCard(item.parts),
        href: result(item.assessmentResultId),
      }))
  const btp = context.preSession?.btp
  const rated = context.btpTargets.length > 0

  return {
    mood: [...context.assessments.map(scored), ...others(true)],
    treatmentPlan: [
      {
        key: "BTP",
        name: words.btp,
        facts: btp ? [completed(btp.completedAt)] : rated ? ["Completed"] : [],
        href: result(btp?.assessmentResultId),
        add: rated ? undefined : "BTP",
        parts: partsInCard(targetParts(context.btpTargets)),
      },
      ...(assistResult ? [scored(assistResult)] : []),
      ...others(false),
      {
        key: "treatment_plan",
        name: words.treatmentPlan,
        facts: treatmentPlan
          ? [
              [`Version ${treatmentPlan.versionNumber}`, formatDate(treatmentPlan.startDate)].filter(Boolean).join(", "),
              treatmentPlan.therapeuticTarget && `${words.target}: ${treatmentPlan.therapeuticTarget}`,
            ]
          : [noTreatmentPlan()],
        href: treatmentPlan ? `/clients/${clientId}/treatment-plan/${treatmentPlan.treatmentPlanId}` : undefined,
      },
    ],
    risk: [
      {
        key: "ASQ",
        name: "ASQ",
        facts: asq ? [formatScore(asq.score, ASQ_MAX_SCORE), asq.acuteRiskRating] : [],
        href: result(asq?.assessmentResultId),
        add: "ASQ",
      },
      {
        key: "LRAMP",
        name: words.lramp,
        facts: lramp ? [lrampCompleted(lramp), lramp.summaryLine] : [],
        href: lramp ? (result(lramp.assessmentResultId) ?? form(lramp.assessmentInstanceId)) : undefined,
        add: "LRAMP",
      },
      {
        key: "crisis_plan",
        name: CRISIS_PLAN_LINE.label,
        facts: [crisisPlanLine(crisisPlan) ?? CRISIS_PLAN_LINE.empty],
        href: crisisPlan ? `/clients/${clientId}/crisis-plan/${crisisPlan.crisisPlanId}` : undefined,
      },
    ],
    mentalStatus: [
      {
        key: "mse",
        name: "MSE",
        facts: mse ? [mse.sentence ?? "Completed"] : [],
        href: mse ? (result(mse.assessmentResultId) ?? form(mse.assessmentInstanceId)) : undefined,
        add: "mse",
      },
    ],
  }
}

type AddHref = (codes?: readonly string[]) => string

type Section = {
  listPage: PageRegistryKey
  clientId: string
  context: SessionNoteViewContext
  /** Add assessment for this note, with these ticked. Left out on a version that takes no results. */
  addHref?: AddHref
}

/**
 * A section's rows, the same kind as every other list (LS-1). An assessment that is done
 * opens its result. One that isn't opens Add assessment for this note.
 */
function Rows({ listPage, clientId, context, addHref, of }: Section & { of: keyof ReturnType<typeof sessionNoteRows> }) {
  return (
    <RecordList
      page={listPage}
      empty={emptyList("assessments", { yet: false })}
      columns={[
        { id: "name", label: words.name, part: "name" },
        { id: "facts", label: words.result, part: "fact" },
      ]}
      items={sessionNoteRows(clientId, context)[of].map((row) => ({
        key: row.key,
        href: row.href ?? (row.add ? addHref?.([row.add]) : undefined),
        parts: row.parts,
        cells: { name: row.name, facts: row.facts.filter(Boolean).join(" · ") || notCompletedThisSession() },
      }))}
    />
  )
}

export function SessionNoteMood(props: Section) {
  return (
    <SectionCard title={words.moodNow}>
      <Rows {...props} of="mood" />
    </SectionCard>
  )
}

export function SessionNoteTreatmentPlan(props: Section) {
  return (
    <SectionCard title={words.treatmentPlan}>
      <Rows {...props} of="treatmentPlan" />
    </SectionCard>
  )
}

export function SessionNoteRisk(props: Section) {
  const { context, addHref } = props
  const thoughts = context.preSession?.thoughts
  const consider = Boolean(addHref && context.asqResult && context.asqResult.score > 0 && !context.lrampInstance)
  return (
    <SectionCard title={words.riskNow}>
      {thoughts || consider ? (
        <Notice tone="attention">
          {thoughts ? <p>{thoughtsOfDeath(thoughts)}</p> : null}
          {consider ? <p>{considerLramp()}</p> : null}
        </Notice>
      ) : null}
      <Rows {...props} of="risk" />
    </SectionCard>
  )
}

/** The last of the assessments, so adding any other comes after it. */
export function SessionNoteMentalStatus(props: Section) {
  return (
    <SectionCard title={words.mentalStatus}>
      <Rows {...props} of="mentalStatus" />
      {props.addHref ? <AddButton href={props.addHref()}>+ Add assessment</AddButton> : null}
    </SectionCard>
  )
}
