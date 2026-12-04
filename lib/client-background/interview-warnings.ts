/**
 * One warning helper for every section of the Background interview (FM-11).
 * Shared by the ConfirmDialog, section status pills ("Confirmed · N warnings"),
 * and server checks so all three always agree. Pure — no database.
 */

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import {
  INTERVIEW_SECTIONS,
  questionItemsInSection,
  type InterviewAnswersJson,
  type InterviewItemDef,
} from "@/lib/client-background/interview-answers"
import { pendingInPersonAsksForSection } from "@/lib/client-background/interview-in-person"
import { section12Warnings } from "@/lib/client-background/interview-section-12"
import { section5ConfirmCounts } from "@/lib/client-background/interview-section-5"
import {
  historyYnConfirmCounts,
  type HistoryYnEntriesMap,
  type HistoryYnSectionNumber,
} from "@/lib/client-background/interview-section-8"
import {
  buildInterviewStressorsSectionModel,
  emptyInterviewStressorsState,
  INTERVIEW_STRESSORS_SECTION_NUMBER,
  type ClientStressorsAnswers,
  type InterviewStressorsState,
} from "@/lib/client-background/interview-stressors"
import { DIFFERENT_FROM_CLIENT } from "@/lib/client-background/interview-yn-line"
import type {
  ClientRelationshipStatusValue,
  Demographics,
  HistoryIssue,
  RelationshipBlock,
  RelationshipRecord,
} from "@/lib/client-background/types"

export type InterviewWarningsInput = {
  sectionNumber: number
  answers: InterviewAnswersJson
  suggestions: ClientBackgroundSuggestions | null | undefined
  demographics?: Demographics
  extraItems?: readonly InterviewItemDef[]
  recordedStatus?: ClientRelationshipStatusValue
  blocks?: readonly RelationshipBlock[]
  people?: readonly RelationshipRecord[]
  issues?: readonly HistoryIssue[]
  historyHasEntries?: HistoryYnEntriesMap
  /**
   * Section 5: include a purple status line as a warning (used when the section
   * is already confirmed without accepting). Default false (Accept handles purple).
   */
  includePurpleStatus?: boolean
  /** Section 15 (Current stressors) on-screen state. */
  stressorsState?: InterviewStressorsState
  /** Section 15 client-completed Stressors answers (AS-9). */
  clientStressorsAnswers?: ClientStressorsAnswers | null
}

const EMPTY_STATUS: ClientRelationshipStatusValue = {
  relationshipStatus: "",
  relationshipStatusOther: "",
}

export function confirmWithWarningsTitle(count: number): string {
  return count === 1 ? "Confirm with 1 warning?" : `Confirm with ${count} warnings?`
}

/**
 * Short human-readable warnings for one interview section (sections 1 to 9).
 * Empty array means the section can confirm straight away with no warning dialog.
 */
export function interviewSectionWarnings(input: InterviewWarningsInput): string[] {
  const section = INTERVIEW_SECTIONS.find((item) => item.number === input.sectionNumber)
  if (!section) return []

  if (section.number === 11) {
    const counts = section5ConfirmCounts({
      answers: input.answers,
      suggestions: input.suggestions,
      recordedStatus: input.recordedStatus ?? EMPTY_STATUS,
      blocks: input.blocks ?? [],
      people: input.people ?? [],
    })
    return input.includePurpleStatus ? counts.warningsIncludingPurple : counts.warnings
  }

  if (section.number === 12) {
    return section12Warnings({
      blocks: input.blocks ?? [],
      people: input.people ?? [],
    })
  }

  if (section.number === INTERVIEW_STRESSORS_SECTION_NUMBER) {
    return buildInterviewStressorsSectionModel({
      state: input.stressorsState ?? emptyInterviewStressorsState(),
      clientAnswers: input.clientStressorsAnswers ?? null,
    }).warnings
  }

  if (section.number === 13 || section.number === 14) {
    const counts = historyYnConfirmCounts(
      section.number as HistoryYnSectionNumber,
      input.answers,
      input.suggestions,
      input.issues ?? [],
      input.historyHasEntries ?? {}
    )
    const labelByKey = new Map(section.items.map((item) => [item.key, item.label]))
    const warnings: string[] = []
    for (const row of counts.ynRows) {
      if (!row.model.needsAnswer) continue
      const rawLabel = labelByKey.get(row.itemKey) ?? row.itemKey
      const label = rawLabel.replace(/^\d+\.\s*/, "")
      if (row.model.note === DIFFERENT_FROM_CLIENT) {
        warnings.push(`${label}: different from the client`)
      } else if (row.model.leftText === "Client: I'd rather talk about it in person") {
        warnings.push(`${label}: client wants to talk in person`)
      } else {
        warnings.push(`${label}: not answered`)
      }
    }
    return warnings
  }

  const warnings: string[] = []
  for (const item of questionItemsInSection(section, input.extraItems ?? [])) {
    if (!input.answers.items[item.key]) {
      warnings.push(`${item.label}: not answered`)
    }
  }

  if (section.number === 9 && input.demographics) {
    const pending = pendingInPersonAsksForSection(9, input.suggestions, input.demographics).filter(
      (prompt) => prompt.blocksConfirm
    )
    for (let i = 0; i < pending.length; i += 1) {
      warnings.push("Financial hardship: client wants to talk in person")
    }
  }

  return warnings
}
