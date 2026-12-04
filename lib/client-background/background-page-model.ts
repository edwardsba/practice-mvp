/**
 * Pure helpers for the Client Background page in record mode (Round BR.4, IV-10):
 * - Mode switch ("interview" vs "record") for sections 1–10 (record strips client lines)
 * - Folded card summary per section
 * - `#check-…` anchor → target section map
 * - In-progress interview banner counts (reusing the interview's own counters)
 *
 * Pure — no database, no DOM.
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
import type { InterviewClaimFactInput } from "@/lib/client-background/interview-section-1-4-facts"
import {
  formatWhoRaisedYouSummary,
  section12Warnings,
} from "@/lib/client-background/interview-section-12"
import { section5ConfirmCounts } from "@/lib/client-background/interview-section-5"
import {
  section8ConfirmCounts,
  section9ConfirmCounts,
} from "@/lib/client-background/interview-section-8"
import {
  buildInterviewSections1To10,
  type BuildInterviewSections1To10Input,
  type PartitionedSectionRows,
} from "@/lib/client-background/interview-section-rows"
import { formatMedicationSupervisionValue } from "@/lib/client-background/medication"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import {
  CLIENT_RELATIONSHIP_STATUS_LABELS,
  WORK_STATUS_LABELS,
  type ClientRelationshipStatusValue,
  type Demographics,
  type EventRecord,
  type HistoryIssue,
  type MedicationSupervisionRecord,
  type RelationshipBlock,
  type RelationshipRecord,
} from "@/lib/client-background/types"

export type BackgroundViewMode = "interview" | "record"

export type BackgroundSectionTarget = number | "stressors"

/**
 * Build sections 1–10 for either mode.
 * In "record" mode (Background page), self-report client lines and decisions are
 * stripped so no purple/green/yellow/grey client lines show and every unrecorded
 * item gathers into "Still to ask".
 */
export function buildSections1To10ForMode(
  mode: BackgroundViewMode,
  input: BuildInterviewSections1To10Input
): Record<number, PartitionedSectionRows> {
  if (mode === "record") {
    return buildInterviewSections1To10({
      ...input,
      selfReport: null,
      suggestions: null,
      decisions: {},
    })
  }
  return buildInterviewSections1To10(input)
}

export type FoldedSummaryInput = {
  rows1To10: Record<number, PartitionedSectionRows>
  claims: readonly InterviewClaimFactInput[]
  emergencyContactCount: number
  medicalContactCount: number
  medication: MedicationSupervisionRecord
  professionals: readonly ProfessionalOption[]
  demographics: Demographics
  relationshipStatus: ClientRelationshipStatusValue
  blocks?: readonly RelationshipBlock[]
  people?: readonly RelationshipRecord[]
}

/**
 * Short grey summary shown on a folded Background page card (IV-10):
 * - "{n} still to ask" when anything isn't recorded;
 * - otherwise a key value (Contact details "Recorded", Funding claim names,
 *   Emergency contacts count, Disability detail, Education level, etc.);
 * - otherwise null (nothing).
 */
export function foldedSectionSummary(
  sectionNumber: number,
  input: FoldedSummaryInput
): string | null {
  if (sectionNumber <= 10) {
    const model = input.rows1To10[sectionNumber]
    if (!model) return null

    if (sectionNumber === 2) {
      const names = [...new Set(input.claims.map((c) => c.claimTypeName.trim()).filter(Boolean))]
      return names.length > 0 ? names.join(", ") : null
    }

    if (model.toAnswer > 0) {
      return `${model.toAnswer} still to ask`
    }

    switch (sectionNumber) {
      case 1:
        return "Recorded"
      case 3:
        return input.emergencyContactCount === 1
          ? "1 contact"
          : `${input.emergencyContactCount} contacts`
      case 4: {
        const med = formatMedicationSupervisionValue(input.medication, input.professionals)
        if (med) return `Medication: ${med}`
        return input.medicalContactCount > 0
          ? input.medicalContactCount === 1
            ? "1 professional"
            : `${input.medicalContactCount} professionals`
          : null
      }
      case 5: {
        const parts = [
          input.demographics.identity.sex.trim(),
          input.demographics.identity.pronouns.trim(),
        ].filter(Boolean)
        return parts.length > 0 ? parts.join(" · ") : null
      }
      case 6:
        return null
      case 7: {
        const id = input.demographics.identity
        if (id.disability === true) return id.disabilityDetail.trim() || "Yes"
        if (id.disability === false) return "No"
        return null
      }
      case 8:
        return input.demographics.education.level.trim() || null
      case 9: {
        const occ = input.demographics.occupation
        if (!occ.workStatus) return null
        return occ.workStatus === "other"
          ? occ.workStatusOther.trim() || WORK_STATUS_LABELS.other
          : WORK_STATUS_LABELS[occ.workStatus]
      }
      case 10:
        return input.demographics.livingSituation.housingType.trim() || null
      default:
        return null
    }
  }

  if (sectionNumber === 11) {
    const status = input.relationshipStatus.relationshipStatus
    if (!status) return null
    if (status === "other") {
      return (
        input.relationshipStatus.relationshipStatusOther.trim() ||
        CLIENT_RELATIONSHIP_STATUS_LABELS.other
      )
    }
    return CLIENT_RELATIONSHIP_STATUS_LABELS[status] ?? null
  }

  if (sectionNumber === 12 && input.blocks) {
    const warnings = section12Warnings({
      blocks: input.blocks,
      people: input.people ?? [],
    })
    if (warnings.length > 0) return `${warnings.length} still to ask`
    return formatWhoRaisedYouSummary(input.blocks)
  }

  return null
}

/**
 * Map `#check-…` and `#background-section-…` URL hashes to the matching section
 * number (1–14) or "stressors" so existing links (treatment plan, background report
 * worth-checking links) open and scroll to the right section.
 */
export function backgroundAnchorToSection(
  rawHash: string | null | undefined
): BackgroundSectionTarget | null {
  const hash = (rawHash ?? "").trim().replace(/^#/, "")
  if (!hash) return null

  const sectionMatch = /^(?:background|interview)-section-(\d+)$/.exec(hash)
  if (sectionMatch) {
    const num = Number(sectionMatch[1])
    return num >= 1 && num <= INTERVIEW_SECTIONS.length ? num : null
  }

  if (!hash.startsWith("check-")) return null
  const target = hash.slice("check-".length)

  if (target === "stressors") return "stressors"
  if (target === "contact") return 1
  if (target === "reason" || target === "funding") return 2
  if (target === "emergency" || target === "emergency-contacts") return 3
  if (
    target === "medication" ||
    target === "medical" ||
    target === "treating-professionals"
  ) {
    return 4
  }
  if (target === "identity" || target === "gender-sexuality" || target === "demographics") {
    return 5
  }
  if (target === "ethnicity" || target === "ethnicity-religion") return 6
  if (target === "disability") return 7
  if (target === "education") return 8
  if (target === "occupation" || target === "occupation-finance") return 9
  if (target === "living" || target === "living-situation") return 10
  if (
    target === "relationships" ||
    target === "relationships-intimate" ||
    target === "intimate"
  ) {
    return 11
  }
  if (target === "relationships-caregivers" || target === "caregivers") return 12
  if (target === "significant-other-history" || target.startsWith("history-family_")) {
    return 14
  }
  if (target === "history" || target === "client-history" || target.startsWith("history-")) {
    return 13
  }

  return null
}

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
