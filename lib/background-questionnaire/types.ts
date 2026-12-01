/**
 * BACKGROUND_SR v4 typed model (Round AY.7).
 * Built from shared-form response rows — not the old structuredScoreJson blob.
 */

import type { HistoryListEntry, PersonListEntry } from "@/lib/assessments/form-lists"
import type {
  ClientRelationshipStatus,
  SexOption,
  WorkStatus,
} from "@/lib/client-background/types"

export const BACKGROUND_ASSESSMENT_CODE = "BACKGROUND_SR"

export type YesNoInPerson = "yes" | "no" | "in_person"

/** Family-history radio answers (yes / no / not sure / in person). */
export type FamHistoryAnswer = "yes" | "no" | "not_sure" | "in_person"

export const LIVES_WITH_SELF_REPORT_VALUES = [
  "partner",
  "children",
  "parents",
  "siblings",
  "other_family",
  "flatmates_friends",
  "someone_else",
  "alone",
] as const
export type LivesWithSelfReportValue = (typeof LIVES_WITH_SELF_REPORT_VALUES)[number]

export const RAISED_BY_VALUES = [
  "biological_parents",
  "relatives",
  "adoptive_parents",
  "carers",
  "in_person",
] as const
export type RaisedByValue = (typeof RAISED_BY_VALUES)[number]

export const PARENTS_TOGETHER_VALUES = [
  "married",
  "defacto",
  "separated",
  "divorced",
  "never_together",
  "one_or_both_passed_away",
  "other",
  "not_sure",
  "in_person",
] as const
export type ParentsTogetherValue = (typeof PARENTS_TOGETHER_VALUES)[number]

export type BackgroundSelfReportV2 = {
  version: 2
  // 1. About you
  sex: SexOption | null
  genderDiffers: YesNoInPerson | null
  genderIdentity: string
  pronouns: string
  culturalBackground: string
  religion: string
  language: string
  disability: YesNoInPerson | null
  /** Removed in v3 — kept empty so the interview parser field stays stable. */
  disabilityDetail: string
  accessNeeds: string
  // 2. Study and work
  educationLevel: string | null
  fieldOfStudy: string
  currentlyStudying: YesNoInPerson | null
  studyingDetail: string
  studyInterrupted: YesNoInPerson | null
  /** Removed in v3 — kept empty for interview compatibility. */
  interruptedDetail: string
  workStatus: WorkStatus | null
  jobRole: string
  /** Removed in v3 — kept empty for interview compatibility. */
  employer: string
  recentJob: string
  workOther: string
  /** Yes / no / in person (v4). Necessity tick list moved to the interview. */
  hardToAfford: YesNoInPerson | null
  // 3. Your relationships
  relationshipStatus: ClientRelationshipStatus | "in_person" | null
  partner: PersonListEntry[]
  hasPastRelationships: YesNoInPerson | null
  previousRelationships: PersonListEntry[]
  hasChildren: YesNoInPerson | null
  children: PersonListEntry[]
  // 4. The family you grew up with
  raisedBy: RaisedByValue | null
  parents: PersonListEntry[]
  parentsTogether: ParentsTogetherValue | null
  hasSiblings: YesNoInPerson | null
  siblings: PersonListEntry[]
  // 5. Your home
  livesWith: LivesWithSelfReportValue[]
  /** Removed in v3 — kept empty for interview compatibility. */
  livesWithOthers: string
  housingType: string | null
  housingSecurity: string | null
  // 6. Your history
  histPhysical: YesNoInPerson | null
  histPhysicalList: HistoryListEntry[]
  histSubstance: YesNoInPerson | null
  histMental: YesNoInPerson | null
  histMentalList: HistoryListEntry[]
  histSelfharm: YesNoInPerson | null
  histTrauma: YesNoInPerson | null
  // 7. Family history
  famPhysical: FamHistoryAnswer | null
  famSubstance: FamHistoryAnswer | null
  famMental: FamHistoryAnswer | null
  famOtherEvents: FamHistoryAnswer | null
}

/**
 * Latest submitted BACKGROUND_SR result for a client.
 * `answers.familyHome.numberOfChildren` is a thin compatibility shim so
 * `lib/reports/load-background-report-source.ts` keeps compiling without edits.
 */
export type BackgroundSelfReport = {
  resultId: string
  assessmentDate: string
  report: BackgroundSelfReportV2
  answers: {
    familyHome: {
      numberOfChildren: number | null
    }
  }
}

export type BackgroundResponseRow = {
  elementKey: string
  responseValue: string
  responseOrder?: number | null
}
