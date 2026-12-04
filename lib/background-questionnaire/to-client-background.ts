/**
 * Map BACKGROUND_SR v5 → interview pre-fill suggestions (sections 6–11, 13–14).
 * Section 5 (Gender and sexuality) and Section 12 (Caregivers) have no self-report answers.
 */

import { LIVES_WITH_SELF_REPORT_LABELS } from "@/lib/assessments/definitions/background-sr"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import type { HistoryListEntry } from "@/lib/assessments/form-lists"
import type { PromptOnlyAnswer } from "@/lib/client-background/interview-in-person"
import type { YnClientSource } from "@/lib/client-background/interview-yn-line"
import {
  CLIENT_RELATIONSHIP_STATUS_LABELS,
  EMPLOYED_WORK_STATUSES,
  WORK_STATUS_LABELS,
  type ClientRelationshipStatus,
  type WorkStatus,
} from "@/lib/client-background/types"

/**
 * One client answer the interview can show.
 * `label` is the text after "Client: ".
 * `apply` is what Use writes. Prompt-only answers omit it (see PromptOnlyAnswer).
 */
export type AppliedAnswer<T> = {
  label: string
  apply: T
}

export type { PromptOnlyAnswer }

export type YesNoDetailApply = {
  value: boolean
  detail: string
}

export type ClientBackgroundSuggestions = {
  identity: {
    /** No longer suggested from BACKGROUND_SR v5; kept optional for typed Apply paths. */
    sex?: AppliedAnswer<string>
    genderIdentity?: AppliedAnswer<string>
    pronouns?: AppliedAnswer<string>
    sexualOrientation?: AppliedAnswer<{ sexualOrientation: string; sexualOrientationOther: string }>
    bornInAustralia?: AppliedAnswer<boolean>
    countryOfBirth?: AppliedAnswer<string>
    ageOnArrival?: AppliedAnswer<number>
    aboriginalTorresStrait?: AppliedAnswer<"yes" | "no">
    raceEthnicity?: AppliedAnswer<YesNoDetailApply>
    primaryLanguage?: AppliedAnswer<YesNoDetailApply>
    religion?: AppliedAnswer<YesNoDetailApply>
    disability?: AppliedAnswer<YesNoDetailApply>
    accessibilityNeeds?: AppliedAnswer<string>
  }
  education: {
    level?: AppliedAnswer<string>
    fieldOfStudy?: AppliedAnswer<string>
    currentlyStudying?: AppliedAnswer<YesNoDetailApply>
    disruption?: AppliedAnswer<YesNoDetailApply>
  }
  occupation: {
    workStatus?: AppliedAnswer<{ workStatus: WorkStatus; workStatusOther: string }>
    role?: AppliedAnswer<string>
    previousJob?: AppliedAnswer<{ role: string }>
    /** Yes / No with apply, or prompt-only when the client chose "in person". */
    financialConcerns?: AppliedAnswer<boolean> | PromptOnlyAnswer
  }
  living: {
    housingType?: AppliedAnswer<string>
    housingStability?: AppliedAnswer<string>
    /** Display-only who-lives-with line — no Use client's / Keep. */
    whoLivesWithLabel?: string
  }
  /** Section 11 — intimate relationships and children. */
  relationshipStatus?: AppliedAnswer<{
    relationshipStatus: string
    relationshipStatusOther: string
  }>
  /** True when the client chose "I'd rather talk about it in person" for relationship status. */
  relationshipStatusInPerson?: boolean
  /** v5: "Have you been married before?" (omitted on legacy v4 reports). */
  marriedBefore?: { source: YnClientSource; answer?: AppliedAnswer<"yes" | "no"> }
  /** v5: "Have you had any other significant past relationships?" (omitted on legacy v4 reports). */
  otherPastRelationships?: { source: YnClientSource; answer?: AppliedAnswer<"yes" | "no"> }
  /** "Do you have any children?" */
  hasChildren?: { source: YnClientSource; answer?: AppliedAnswer<"yes" | "no"> }
  /**
   * Sections 13–14 history. Keys are screening keys (`illness_injury`, `family_illness`, …).
   */
  history?: Partial<
    Record<
      string,
      {
        source: YnClientSource
        answer?: AppliedAnswer<"yes" | "no">
        entries?: HistoryListEntry[]
      }
    >
  >
  medication?: {
    currentlyTaking?: AppliedAnswer<"yes" | "no">
    previouslyTaken?: AppliedAnswer<"yes" | "no">
    everAdmitted?: AppliedAnswer<"yes" | "no">
    previousTherapy?: AppliedAnswer<"yes" | "no">
    everMedication?: AppliedAnswer<"yes" | "no">
  }
  stressors?: Partial<Record<string, AppliedAnswer<"yes" | "no">>> & {
    mainReason?: AppliedAnswer<string>
  }
}

function textAnswer(value: string): AppliedAnswer<string> | undefined {
  const text = value.trim()
  if (!text) return undefined
  return { label: text, apply: text }
}

function yesNoDetail(
  value: "yes" | "no" | "in_person" | null,
  detail: string
): AppliedAnswer<YesNoDetailApply> | undefined {
  if (value === "yes") {
    const text = detail.trim()
    return {
      label: text ? `Yes — ${text}` : "Yes",
      apply: { value: true, detail: text },
    }
  }
  if (value === "no") return { label: "No", apply: { value: false, detail: "" } }
  return undefined
}

function employed(status: WorkStatus | null): status is WorkStatus {
  return status !== null && (EMPLOYED_WORK_STATUSES as readonly string[]).includes(status)
}

/** Build the display-only "who lives with you" client line. */
export function formatWhoLivesWithClientLabel(
  livesWith: BackgroundSelfReportV2["livesWith"],
  livesWithOthers: string
): string | undefined {
  if (livesWith.length === 0) return undefined
  const others = livesWithOthers.trim()
  const parts = livesWith.map((key) => {
    const base = LIVES_WITH_SELF_REPORT_LABELS[key] ?? key
    if (
      others &&
      (key === "other_family" || key === "flatmates_friends" || key === "someone_else")
    ) {
      return `${base} (${others})`
    }
    return base
  })
  return parts.join(", ")
}

export function backgroundSelfReportToClientBackground(
  report: BackgroundSelfReportV2
): ClientBackgroundSuggestions {
  const isV4Legacy = report.sourceVersion === 4

  const identity: ClientBackgroundSuggestions["identity"] = {}
  // Section 5 (sex, gender, pronouns) removed from BACKGROUND_SR in v5.

  // Section 6: Ethnicity and religion (v5 Yes/No + follow-up keys)
  if (report.bornInAustralia === "yes") {
    identity.bornInAustralia = { label: "Yes", apply: true }
  } else if (report.bornInAustralia === "no") {
    identity.bornInAustralia = { label: "No", apply: false }
    const country = textAnswer(report.countryOfBirth)
    if (country) identity.countryOfBirth = country
    if (report.ageOnArrival != null) {
      identity.ageOnArrival = {
        label: String(report.ageOnArrival),
        apply: report.ageOnArrival,
      }
    }
  }

  if (report.aboriginalTorresStrait === "yes") {
    identity.aboriginalTorresStrait = { label: "Yes", apply: "yes" }
  } else if (report.aboriginalTorresStrait === "no") {
    identity.aboriginalTorresStrait = { label: "No", apply: "no" }
  }

  const raceEthnicity = yesNoDetail(
    report.culturalBackgroundYesNo,
    report.culturalBackground
  )
  if (raceEthnicity) identity.raceEthnicity = raceEthnicity

  const primaryLanguage = yesNoDetail(
    report.languageOtherThanEnglish,
    report.language
  )
  if (primaryLanguage) identity.primaryLanguage = primaryLanguage

  const religion =
    yesNoDetail(report.religionYesNo, report.religion) ??
    (report.religion.trim()
      ? {
          label: report.religion.trim(),
          apply: { value: true, detail: report.religion.trim() },
        }
      : undefined)
  if (religion) identity.religion = religion

  // Section 7: Disability and access needs
  const disability = yesNoDetail(report.disability, report.disabilityDetail)
  if (disability) identity.disability = disability

  if (report.accessNeedsYesNo === "yes") {
    const detail = report.accessNeeds.trim()
    identity.accessibilityNeeds = detail
      ? { label: `Yes — ${detail}`, apply: detail }
      : { label: "Yes", apply: "Yes" }
  } else if (report.accessNeedsYesNo === "no") {
    identity.accessibilityNeeds = { label: "No", apply: "None" }
  } else if (report.accessNeeds.trim()) {
    const detail = report.accessNeeds.trim()
    identity.accessibilityNeeds = { label: detail, apply: detail }
  }

  // Section 8: Education
  const education: ClientBackgroundSuggestions["education"] = {}
  if (report.educationLevel) {
    education.level = { label: report.educationLevel, apply: report.educationLevel }
  }
  const fieldOfStudy = textAnswer(report.fieldOfStudy)
  if (fieldOfStudy) education.fieldOfStudy = fieldOfStudy
  const currentlyStudying = yesNoDetail(report.currentlyStudying, report.studyingDetail)
  if (currentlyStudying) education.currentlyStudying = currentlyStudying
  const disruption = yesNoDetail(report.studyInterrupted, report.interruptedDetail)
  if (disruption) education.disruption = disruption

  // Section 9: Occupation and finance
  const occupation: ClientBackgroundSuggestions["occupation"] = {}
  if (report.workStatus) {
    const other = report.workStatus === "other" ? report.workOther.trim() : ""
    occupation.workStatus = {
      label:
        report.workStatus === "other"
          ? other || "Other"
          : WORK_STATUS_LABELS[report.workStatus],
      apply: { workStatus: report.workStatus, workStatusOther: other },
    }
  }
  if (employed(report.workStatus)) {
    const role = textAnswer(report.jobRole)
    if (role) occupation.role = role
  }
  if (report.workStatus === "unemployed" || report.workStatus === "unable_to_work") {
    const role = report.recentJob.trim()
    if (role) {
      occupation.previousJob = {
        label: role,
        apply: { role },
      }
    }
  }
  if (report.hardToAfford === "yes") {
    occupation.financialConcerns = { label: "Yes", apply: true }
  } else if (report.hardToAfford === "no") {
    occupation.financialConcerns = { label: "No", apply: false }
  } else if (report.hardToAfford === "in_person") {
    occupation.financialConcerns = { label: "I'd rather talk about it in person" }
  }

  // Section 10: Living situation
  const living: ClientBackgroundSuggestions["living"] = {}
  if (report.housingType) {
    living.housingType = { label: report.housingType, apply: report.housingType }
  }
  if (report.housingSecurity) {
    living.housingStability = {
      label: report.housingSecurity,
      apply: report.housingSecurity,
    }
  }
  const whoLivesWithLabel = formatWhoLivesWithClientLabel(
    report.livesWith,
    report.livesWithOthers
  )
  if (whoLivesWithLabel) living.whoLivesWithLabel = whoLivesWithLabel

  // Sections 13–14: History
  const history: NonNullable<ClientBackgroundSuggestions["history"]> = {}
  function historyFrom(
    screeningKey: string,
    value: "yes" | "no" | "not_sure" | "in_person" | null,
    entries?: HistoryListEntry[]
  ) {
    let source: YnClientSource
    let answer: AppliedAnswer<"yes" | "no"> | undefined
    if (value === "yes") {
      source = { kind: "yes" }
      answer = { label: "Yes", apply: "yes" }
    } else if (value === "no") {
      source = { kind: "no" }
      answer = { label: "No", apply: "no" }
    } else if (value === "not_sure") {
      source = { kind: "not_sure" }
    } else if (value === "in_person") {
      source = { kind: "in_person" }
    } else {
      source = { kind: "blank" }
    }
    const list = (entries ?? []).filter(
      (entry) => (entry.what ?? "").trim() || (entry.when ?? "").trim()
    )
    history[screeningKey] = {
      source,
      ...(answer ? { answer } : {}),
      ...(list.length > 0 ? { entries: list } : {}),
    }
  }
  historyFrom("illness_injury", report.histPhysical, report.histPhysicalList)
  historyFrom("substance_use", report.histSubstance)
  historyFrom("emotional_problems", report.histMental, report.histMentalList)
  // v6 retired self-harm and trauma from the client form; still map older v4/v5 responses.
  const includeRetiredHistory =
    report.sourceVersion === 4 || report.sourceVersion === 5
  if (report.histSelfharm != null || includeRetiredHistory) {
    historyFrom("self_harm", report.histSelfharm)
  }
  if (report.histTrauma != null || includeRetiredHistory) {
    historyFrom("traumatic_events", report.histTrauma)
  }
  historyFrom("family_illness", report.famPhysical)
  historyFrom("family_substance_use", report.famSubstance)
  historyFrom("family_emotional_problems", report.famMental)
  historyFrom("family_significant_events", report.famOtherEvents)

  function ynFrom(value: "yes" | "no" | "in_person" | null): {
    source: YnClientSource
    answer?: AppliedAnswer<"yes" | "no">
  } {
    if (value === "yes") return { source: { kind: "yes" }, answer: { label: "Yes", apply: "yes" } }
    if (value === "no") return { source: { kind: "no" }, answer: { label: "No", apply: "no" } }
    if (value === "in_person") return { source: { kind: "in_person" } }
    return { source: { kind: "blank" } }
  }

  // Section 11: Relationships (status + Married before + Other past relationships + Children)
  let relationshipStatus: ClientBackgroundSuggestions["relationshipStatus"]
  let relationshipStatusInPerson = false
  if (report.relationshipStatus === "in_person") {
    relationshipStatusInPerson = true
  } else if (report.relationshipStatus) {
    const status = report.relationshipStatus as ClientRelationshipStatus
    const label =
      status === "other"
        ? "Other"
        : CLIENT_RELATIONSHIP_STATUS_LABELS[status] ?? status
    relationshipStatus = {
      label,
      apply: { relationshipStatus: status, relationshipStatusOther: "" },
    }
  }

  const marriedBefore = isV4Legacy ? undefined : ynFrom(report.marriedBefore)
  const otherPastRelationships = isV4Legacy
    ? undefined
    : ynFrom(report.otherPastRelationships)
  const hasChildren = ynFrom(report.hasChildren)

  return {
    identity,
    education,
    occupation,
    living,
    history,
    ...(relationshipStatus ? { relationshipStatus } : {}),
    ...(relationshipStatusInPerson ? { relationshipStatusInPerson: true } : {}),
    ...(marriedBefore ? { marriedBefore } : {}),
    ...(otherPastRelationships ? { otherPastRelationships } : {}),
    hasChildren,
  }
}
