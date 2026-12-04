/**
 * BACKGROUND_SR v5 typed model (Round BR.6).
 * Built from shared-form response rows — not the old structuredScoreJson blob.
 */

import type { HistoryListEntry } from "@/lib/assessments/form-lists"
import type {
  ClientRelationshipStatus,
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

export type BackgroundSelfReportV2 = {
  version: 2
  /**
   * 6 for v6 submissions (and default empty reports); 5 for v5 submissions with
   * retired history keys; 4 when parsed from a legacy v4 submission.
   */
  sourceVersion?: 4 | 5 | 6
  // 1. Ethnicity and religion
  bornInAustralia: YesNoInPerson | null
  countryOfBirth: string
  ageOnArrival: number | null
  aboriginalTorresStrait: YesNoInPerson | null
  culturalBackgroundYesNo: YesNoInPerson | null
  culturalBackground: string
  languageOtherThanEnglish: YesNoInPerson | null
  language: string
  religionYesNo: YesNoInPerson | null
  religion: string
  // 2. Disability
  disability: YesNoInPerson | null
  disabilityDetail: string
  accessNeedsYesNo: YesNoInPerson | null
  accessNeeds: string
  // 3. Education
  educationLevel: string | null
  fieldOfStudy: string
  currentlyStudying: YesNoInPerson | null
  studyingDetail: string
  studyInterrupted: YesNoInPerson | null
  /** Removed in v3 — kept empty for interview compatibility. */
  interruptedDetail: string
  // 4. Occupation and finance
  workStatus: WorkStatus | null
  jobRole: string
  /** Removed in v3 — kept empty for interview compatibility. */
  employer: string
  recentJob: string
  workOther: string
  hardToAfford: YesNoInPerson | null
  // 5. Relationships
  relationshipStatus: ClientRelationshipStatus | "in_person" | null
  marriedBefore: YesNoInPerson | null
  otherPastRelationships: YesNoInPerson | null
  hasChildren: YesNoInPerson | null
  // 6. Living situation
  livesWith: LivesWithSelfReportValue[]
  /** Removed in v3 — kept empty for interview compatibility. */
  livesWithOthers: string
  housingType: string | null
  housingSecurity: string | null
  // 7. Your history
  histPhysical: YesNoInPerson | null
  histPhysicalList: HistoryListEntry[]
  histSubstance: YesNoInPerson | null
  histMental: YesNoInPerson | null
  histMentalList: HistoryListEntry[]
  histSelfharm: YesNoInPerson | null
  histTrauma: YesNoInPerson | null
  // 8. Family history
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
