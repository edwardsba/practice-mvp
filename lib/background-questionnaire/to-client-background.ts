/**
 * Map BACKGROUND_SR v2 → interview pre-fill suggestions (sections 3, 5, 7, 8, 9).
 * Section 6 caregiver trees are still deferred.
 */

import { LIVES_WITH_SELF_REPORT_LABELS } from "@/lib/assessments/definitions/background-sr"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import type { HistoryListEntry, PersonListEntry } from "@/lib/assessments/form-lists"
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
    sex?: AppliedAnswer<string>
    genderIdentity?: AppliedAnswer<string>
    pronouns?: AppliedAnswer<string>
    /** No longer suggested from BACKGROUND_SR v2; kept optional for typed Apply paths. */
    sexualOrientation?: AppliedAnswer<{ sexualOrientation: string; sexualOrientationOther: string }>
    raceEthnicity?: AppliedAnswer<string>
    religion?: AppliedAnswer<string>
    primaryLanguage?: AppliedAnswer<string>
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
  /** Section 5 — intimate relationships (AZ.4). */
  relationshipStatus?: AppliedAnswer<{
    relationshipStatus: string
    relationshipStatusOther: string
  }>
  /** True when the client chose "I'd rather talk about it in person" for relationship status. */
  relationshipStatusInPerson?: boolean
  /** Partner people from the self-report (first name / initials only). */
  partnerPeople?: PersonListEntry[]
  /** Past partner people, including CP-11 seed-title-only cards. */
  pastPartnerPeople?: PersonListEntry[]
  /** Children named on the self-report. */
  childPeople?: PersonListEntry[]
  /** FM-9 source for "Previous relationships". */
  hasPastRelationships?: { source: YnClientSource; answer?: AppliedAnswer<"yes" | "no"> }
  /** Drives the children yellow warning (yes / in_person). */
  hasChildren?: { source: YnClientSource; answer?: AppliedAnswer<"yes" | "no"> }
  numberOfChildren?: { label: string; count: number }
  /**
   * Sections 8–9 history (AZ.2 / AZ.3). Keys are screening keys
   * (`illness_injury`, `family_illness`, …). `source` drives the FM-9
   * Yes / No line; `entries` are hist_*_list rows for FM-10 tick / cross
   * (section 8 only).
   */
  history?: Partial<
    Record<
      string,
      {
        source: YnClientSource
        /** Yes/No with apply when the client answered Yes or No. */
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
  const identity: ClientBackgroundSuggestions["identity"] = {}
  const sex = textAnswer(report.sex ?? "")
  if (sex) identity.sex = sex
  if (report.genderDiffers === "yes") {
    const genderIdentity = textAnswer(report.genderIdentity)
    if (genderIdentity) identity.genderIdentity = genderIdentity
    const pronouns = textAnswer(report.pronouns)
    if (pronouns) identity.pronouns = pronouns
  }
  const raceEthnicity = textAnswer(report.culturalBackground)
  if (raceEthnicity) identity.raceEthnicity = raceEthnicity
  const religion = textAnswer(report.religion)
  if (religion) identity.religion = religion
  const primaryLanguage = textAnswer(report.language)
  if (primaryLanguage) identity.primaryLanguage = primaryLanguage
  const disability = yesNoDetail(report.disability, report.disabilityDetail)
  if (disability) identity.disability = disability
  const accessibilityNeeds = textAnswer(report.accessNeeds)
  if (accessibilityNeeds) identity.accessibilityNeeds = accessibilityNeeds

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
  const whoLivesWithLabel = formatWhoLivesWithClientLabel(report.livesWith, report.livesWithOthers)
  if (whoLivesWithLabel) living.whoLivesWithLabel = whoLivesWithLabel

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
    const list = (entries ?? []).filter((entry) => (entry.what ?? "").trim() || (entry.when ?? "").trim())
    history[screeningKey] = {
      source,
      ...(answer ? { answer } : {}),
      ...(list.length > 0 ? { entries: list } : {}),
    }
  }
  historyFrom("illness_injury", report.histPhysical, report.histPhysicalList)
  historyFrom("substance_use", report.histSubstance)
  historyFrom("emotional_problems", report.histMental, report.histMentalList)
  historyFrom("self_harm", report.histSelfharm)
  historyFrom("traumatic_events", report.histTrauma)
  // other_significant_events / family_self_harm are not on the self-report.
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

  const partnerPeople = report.partner.filter(
    (entry) => entry.firstName?.trim() || entry.seedTitle?.trim()
  )
  const pastPartnerPeople = report.previousRelationships.filter(
    (entry) => entry.firstName?.trim() || entry.seedTitle?.trim()
  )
  const childPeople = report.children.filter(
    (entry) => entry.firstName?.trim() || entry.seedTitle?.trim()
  )
  const hasPastRelationships = ynFrom(report.hasPastRelationships)
  const hasChildren = ynFrom(report.hasChildren)

  return {
    identity,
    education,
    occupation,
    living,
    history,
    ...(relationshipStatus ? { relationshipStatus } : {}),
    ...(relationshipStatusInPerson ? { relationshipStatusInPerson: true } : {}),
    ...(partnerPeople.length > 0 ? { partnerPeople } : {}),
    ...(pastPartnerPeople.length > 0 ? { pastPartnerPeople } : {}),
    ...(childPeople.length > 0 ? { childPeople } : {}),
    // Always expose these so section 5 can show yellow "blank" / in-person states.
    hasPastRelationships,
    hasChildren,
  }
}
