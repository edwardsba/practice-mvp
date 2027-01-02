/**
 * In-progress interview counts for the line at the top of Background, using the interview's own
 * counters. Pure: no database, no DOM.
 */

import type { FormAnswers } from "@/lib/assessments/form-rules"
import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  INTERVIEW_SECTIONS,
  isSectionConfirmed,
  type InterviewAnswersJson,
} from "@/lib/client-background/interview-answers"
import {
  buildInterviewStressorsSectionModel,
  extractClientStressorsAnswers,
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  prefillInterviewStressors,
} from "@/lib/client-background/interview-stressors"
import { formatHistoryCategoryFacts } from "@/lib/client-background/interview-facts"
import type { HistoryQuestionKey } from "@/lib/client-background/interview-history"
import {
  section12Warnings,
} from "@/lib/client-background/interview-section-12"
import { section5ConfirmCounts } from "@/lib/client-background/interview-section-5"
import {
  section8ConfirmCounts,
  section9ConfirmCounts,
} from "@/lib/client-background/interview-section-8"
import {
  type PartitionedSectionRows,
} from "@/lib/client-background/interview-section-rows"
import {
  type ClientRelationshipStatusValue,
  type EventRecord,
  type HistoryIssue,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"

/**
 * Compute aggregate "to answer" and "to check" counts across an in-progress interview,
 * using the exact same per-section counters the interview page displays.
 */
export function totalInProgressInterviewCounts(input: {
  sections1To10: Record<number, PartitionedSectionRows>
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null
  relationshipStatus: ClientRelationshipStatusValue
  blocks: readonly RelationshipBlock[]
  people: readonly RelationshipRecord[]
  issues: readonly HistoryIssue[]
  events: readonly EventRecord[]
  latestStressorsAnswers?: FormAnswers | null
  latestClientStressorsAnswers?: FormAnswers | null
}): { toAnswer: number; toCheck: number } {
  let toAnswer = 0
  let toCheck = 0

  for (let n = 1; n <= 10; n += 1) {
    if (isSectionConfirmed(input.answers, n)) continue
    const model = input.sections1To10[n]
    if (!model) continue
    toAnswer += model.toAnswer
    toCheck += model.toCheck
  }

  if (!isSectionConfirmed(input.answers, 11)) {
    const s11 = section5ConfirmCounts({
      answers: input.answers,
      suggestions: input.suggestions,
      recordedStatus: input.relationshipStatus,
      blocks: input.blocks,
      people: input.people,
    })
    toAnswer += s11.unanswered
    toCheck += s11.clientChanges
  }

  if (!isSectionConfirmed(input.answers, 12)) {
    toAnswer += section12Warnings({
      blocks: input.blocks,
      people: input.people,
    }).length
  }

  const historyHasEntries: Record<string, boolean> = {}
  for (const section of INTERVIEW_SECTIONS) {
    if (section.number !== 13 && section.number !== 14) continue
    const about = section.number === 13 ? "self" : "significant_other"
    for (const item of section.items) {
      const key = item.key.slice(3) as HistoryQuestionKey
      const has =
        formatHistoryCategoryFacts(key, [...input.issues], [...input.events], about).length > 0
      if (!has) continue
      historyHasEntries[key] = true
      historyHasEntries[item.key] = true
    }
  }

  if (!isSectionConfirmed(input.answers, 13)) {
    const s13 = section8ConfirmCounts(
      input.answers,
      input.suggestions,
      input.issues,
      historyHasEntries
    )
    toAnswer += s13.unanswered
    toCheck += s13.clientChanges
  }

  if (!isSectionConfirmed(input.answers, 14)) {
    const s14 = section9ConfirmCounts(
      input.answers,
      input.suggestions,
      historyHasEntries
    )
    toAnswer += s14.unanswered
    toCheck += s14.clientChanges
  }

  if (!isSectionConfirmed(input.answers, INTERVIEW_STRESSORS_SECTION_NUMBER)) {
    const s15 = buildInterviewStressorsSectionModel({
      state: prefillInterviewStressors(input.latestStressorsAnswers),
      clientAnswers: extractClientStressorsAnswers(input.latestClientStressorsAnswers),
    })
    toAnswer += s15.unansweredCount
    toCheck += s15.toCheck
  }

  return { toAnswer, toCheck }
}
