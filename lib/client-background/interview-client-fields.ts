/**
 * Self-report vs file comparison for Background interview sections 1–4 and 7
 * (Round AR). Field keys are stable clientDecisions keys.
 * Pure — no database.
 */

import type { ClientBackgroundSuggestions } from "@/lib/background-questionnaire/to-client-background"
import { hasClientApply } from "@/lib/client-background/interview-in-person"
import {
  EMPLOYED_WORK_STATUSES,
  type Demographics,
  type IdentityFields,
} from "@/lib/client-background/types"
import {
  sanitizeEducation,
  sanitizeIdentity,
  sanitizeLivingSituation,
  sanitizeOccupation,
} from "@/lib/client-background/sanitize"

export type ClientDecisionChoice = "used" | "kept"

export type ClientFieldDecision = {
  choice: ClientDecisionChoice
  at: string
}

export type ClientFieldStateKind = "same" | "empty" | "different" | "none"

export type ClientFieldState = {
  fieldKey: ClientFieldKey
  /** Text after "Client: " */
  label: string
  /** How the client's answer compares with the file right now. */
  kind: ClientFieldStateKind
  /** Interview item that owns this field (for section grouping). */
  itemKey: string
  /** Use client's / Keep already recorded for this field. */
  decision: ClientDecisionChoice | null
  /** Empty or different with no decision yet: shows Use client's / Keep and counts as a client change. */
  waiting: boolean
}

/** Fine-grained fields the self-report can suggest for overview rows. */
export const CLIENT_FIELD_KEYS = [
  "identity.sex",
  "identity.genderIdentity",
  "identity.pronouns",
  "identity.sexualOrientation",
  "identity.bornInAustralia",
  "identity.countryOfBirth",
  "identity.ageOnArrival",
  "identity.aboriginalTorresStrait",
  "identity.raceEthnicity",
  "identity.religion",
  "identity.primaryLanguage",
  "identity.disability",
  "identity.accessibilityNeeds",
  "education.level",
  "education.fieldOfStudy",
  "education.currentlyStudying",
  "education.disruption",
  "occupation.workStatus",
  "occupation.role",
  "occupation.previousJob",
  "occupation.financialConcerns",
  "living.housingType",
  "living.housingStability",
] as const

export type ClientFieldKey = (typeof CLIENT_FIELD_KEYS)[number]

const ITEM_FOR_FIELD: Record<ClientFieldKey, string> = {
  "identity.sex": "s3_identity",
  "identity.genderIdentity": "s3_identity",
  "identity.pronouns": "s3_identity",
  "identity.sexualOrientation": "s3_identity",
  "identity.bornInAustralia": "s6_ethnicity",
  "identity.countryOfBirth": "s6_ethnicity",
  "identity.ageOnArrival": "s6_ethnicity",
  "identity.aboriginalTorresStrait": "s6_ethnicity",
  "identity.raceEthnicity": "s6_ethnicity",
  "identity.religion": "s6_ethnicity",
  "identity.primaryLanguage": "s6_ethnicity",
  "identity.disability": "s3_disability",
  "identity.accessibilityNeeds": "s3_disability",
  "education.level": "s3_education",
  "education.fieldOfStudy": "s3_education",
  "education.currentlyStudying": "s3_education",
  "education.disruption": "s3_education",
  "occupation.workStatus": "s3_occupation",
  "occupation.role": "s3_occupation",
  "occupation.previousJob": "s3_occupation",
  "occupation.financialConcerns": "s3_financial",
  "living.housingType": "s7_housing_type",
  "living.housingStability": "s7_housing_security",
}

const SECTION_FOR_FIELD: Record<ClientFieldKey, number> = {
  "identity.sex": 5,
  "identity.genderIdentity": 5,
  "identity.pronouns": 5,
  "identity.sexualOrientation": 5,
  "identity.bornInAustralia": 6,
  "identity.countryOfBirth": 6,
  "identity.ageOnArrival": 6,
  "identity.aboriginalTorresStrait": 6,
  "identity.raceEthnicity": 6,
  "identity.religion": 6,
  "identity.primaryLanguage": 6,
  "identity.disability": 7,
  "identity.accessibilityNeeds": 7,
  "education.level": 8,
  "education.fieldOfStudy": 8,
  "education.currentlyStudying": 8,
  "education.disruption": 8,
  "occupation.workStatus": 9,
  "occupation.role": 9,
  "occupation.previousJob": 9,
  "occupation.financialConcerns": 9,
  "living.housingType": 10,
  "living.housingStability": 10,
}

export function isClientFieldKey(value: unknown): value is ClientFieldKey {
  return typeof value === "string" && (CLIENT_FIELD_KEYS as readonly string[]).includes(value)
}

export function interviewItemKeyForClientField(fieldKey: string): string | null {
  return isClientFieldKey(fieldKey) ? ITEM_FOR_FIELD[fieldKey] : null
}

export function interviewSectionNumberForClientField(fieldKey: string): number | null {
  return isClientFieldKey(fieldKey) ? SECTION_FOR_FIELD[fieldKey] : null
}

export function clientFieldsForItem(itemKey: string): ClientFieldKey[] {
  return CLIENT_FIELD_KEYS.filter((key) => ITEM_FOR_FIELD[key] === itemKey)
}

export function sectionNumbersForClientFields(): number[] {
  return [5, 6, 7, 8, 9, 10]
}

function fileEmptyString(value: string | null | undefined): boolean {
  return !value?.trim()
}

function yesNoDetailMatches(
  file: { flag: boolean | null; detail: string },
  apply: { value: boolean; detail: string }
): boolean {
  if (file.flag !== apply.value) return false
  if (!apply.value) return true
  return file.detail.trim() === apply.detail.trim()
}

/**
 * Compare one self-report suggestion to the living demographics file.
 * Returns null when there is no client answer for that field.
 * Stale keys (e.g. occupation.necessities, occupation.employer) are not in
 * CLIENT_FIELD_KEYS and never reach here.
 */
export function compareClientField(
  fieldKey: ClientFieldKey,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  demographics: Demographics
): { label: string; kind: Exclude<ClientFieldStateKind, "none"> } | null {
  if (!suggestions) return null
  const identity = demographics.identity
  const education = demographics.education
  const occupation = demographics.occupation
  const living = demographics.livingSituation

  switch (fieldKey) {
    case "identity.sex": {
      const s = suggestions.identity.sex
      if (!s) return null
      if (fileEmptyString(identity.sex)) return { label: s.label, kind: "empty" }
      return { label: s.label, kind: identity.sex === s.apply ? "same" : "different" }
    }
    case "identity.genderIdentity": {
      const s = suggestions.identity.genderIdentity
      if (!s) return null
      if (fileEmptyString(identity.genderIdentity)) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: identity.genderIdentity === s.apply ? "same" : "different",
      }
    }
    case "identity.pronouns": {
      const s = suggestions.identity.pronouns
      if (!s) return null
      const file =
        identity.pronouns === "Other" ? identity.pronounsOther.trim() || "Other" : identity.pronouns.trim()
      if (!file) return { label: s.label, kind: "empty" }
      return { label: s.label, kind: file === s.apply ? "same" : "different" }
    }
    case "identity.sexualOrientation": {
      const s = suggestions.identity.sexualOrientation
      if (!s) return null
      if (!identity.sexualOrientation) return { label: s.label, kind: "empty" }
      const same =
        identity.sexualOrientation === s.apply.sexualOrientation &&
        (s.apply.sexualOrientation !== "another" ||
          identity.sexualOrientationOther.trim() === s.apply.sexualOrientationOther.trim())
      return { label: s.label, kind: same ? "same" : "different" }
    }
    case "identity.bornInAustralia": {
      const s = suggestions.identity.bornInAustralia
      if (!s) return null
      if (identity.bornInAustralia === null) return { label: s.label, kind: "empty" }
      return { label: s.label, kind: identity.bornInAustralia === s.apply ? "same" : "different" }
    }
    case "identity.countryOfBirth": {
      const s = suggestions.identity.countryOfBirth
      if (!s) return null
      if (fileEmptyString(identity.countryOfBirth)) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: identity.countryOfBirth === s.apply ? "same" : "different",
      }
    }
    case "identity.ageOnArrival": {
      const s = suggestions.identity.ageOnArrival
      if (!s) return null
      if (identity.ageOnArrival === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: identity.ageOnArrival === s.apply ? "same" : "different",
      }
    }
    case "identity.aboriginalTorresStrait": {
      const s = suggestions.identity.aboriginalTorresStrait
      if (!s) return null
      if (identity.aboriginalTorresStrait === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: identity.aboriginalTorresStrait === s.apply ? "same" : "different",
      }
    }
    case "identity.raceEthnicity": {
      const s = suggestions.identity.raceEthnicity
      if (!s) return null
      const fileFlag =
        identity.culturalBackgroundYesNo ??
        (identity.raceEthnicity.trim() ? true : null)
      if (fileFlag === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: yesNoDetailMatches(
          { flag: fileFlag, detail: identity.raceEthnicity },
          s.apply
        )
          ? "same"
          : "different",
      }
    }
    case "identity.religion": {
      const s = suggestions.identity.religion
      if (!s) return null
      const fileFlag =
        identity.religionYesNo ?? (identity.religion.trim() ? true : null)
      if (fileFlag === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: yesNoDetailMatches(
          { flag: fileFlag, detail: identity.religion },
          s.apply
        )
          ? "same"
          : "different",
      }
    }
    case "identity.primaryLanguage": {
      const s = suggestions.identity.primaryLanguage
      if (!s) return null
      const fileFlag =
        identity.languageOtherThanEnglish ??
        (identity.primaryLanguage.trim() ? true : null)
      if (fileFlag === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: yesNoDetailMatches(
          { flag: fileFlag, detail: identity.primaryLanguage },
          s.apply
        )
          ? "same"
          : "different",
      }
    }
    case "identity.disability": {
      const s = suggestions.identity.disability
      if (!s) return null
      if (identity.disability === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: yesNoDetailMatches(
          { flag: identity.disability, detail: identity.disabilityDetail },
          s.apply
        )
          ? "same"
          : "different",
      }
    }
    case "identity.accessibilityNeeds": {
      const s = suggestions.identity.accessibilityNeeds
      if (!s) return null
      if (fileEmptyString(identity.accessibilityNeeds)) return { label: s.label, kind: "empty" }
      const fileTrimmed = identity.accessibilityNeeds.trim()
      const matches =
        s.apply === "None"
          ? fileTrimmed.toLowerCase() === "none" || fileTrimmed.toLowerCase() === "no"
          : fileTrimmed === s.apply
      return {
        label: s.label,
        kind: matches ? "same" : "different",
      }
    }
    case "education.level": {
      const s = suggestions.education.level
      if (!s) return null
      if (fileEmptyString(education.level)) return { label: s.label, kind: "empty" }
      return { label: s.label, kind: education.level === s.apply ? "same" : "different" }
    }
    case "education.fieldOfStudy": {
      const s = suggestions.education.fieldOfStudy
      if (!s) return null
      if (fileEmptyString(education.fieldOfStudy)) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: education.fieldOfStudy === s.apply ? "same" : "different",
      }
    }
    case "education.currentlyStudying": {
      const s = suggestions.education.currentlyStudying
      if (!s) return null
      if (education.currentlyStudying === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: yesNoDetailMatches(
          { flag: education.currentlyStudying, detail: education.currentlyStudyingDetail },
          s.apply
        )
          ? "same"
          : "different",
      }
    }
    case "education.disruption": {
      const s = suggestions.education.disruption
      if (!s) return null
      if (education.disruption === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: yesNoDetailMatches(
          { flag: education.disruption, detail: education.disruptionDetail },
          s.apply
        )
          ? "same"
          : "different",
      }
    }
    case "occupation.workStatus": {
      const s = suggestions.occupation.workStatus
      if (!s) return null
      if (!occupation.workStatus) return { label: s.label, kind: "empty" }
      const same =
        occupation.workStatus === s.apply.workStatus &&
        (s.apply.workStatus !== "other" ||
          occupation.workStatusOther.trim() === s.apply.workStatusOther.trim())
      return { label: s.label, kind: same ? "same" : "different" }
    }
    case "occupation.role": {
      const s = suggestions.occupation.role
      if (!s) return null
      if (fileEmptyString(occupation.role)) return { label: s.label, kind: "empty" }
      return { label: s.label, kind: occupation.role === s.apply ? "same" : "different" }
    }
    case "occupation.previousJob": {
      const s = suggestions.occupation.previousJob
      if (!s) return null
      if (occupation.previousJobs.length === 0) return { label: s.label, kind: "empty" }
      const same = occupation.previousJobs.some((job) => job.role.trim() === s.apply.role.trim())
      return { label: s.label, kind: same ? "same" : "different" }
    }
    case "occupation.financialConcerns": {
      const s = suggestions.occupation.financialConcerns
      if (!hasClientApply(s)) return null
      if (occupation.financialConcerns === null) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: occupation.financialConcerns === s.apply ? "same" : "different",
      }
    }
    case "living.housingType": {
      const s = suggestions.living.housingType
      if (!s) return null
      if (fileEmptyString(living.housingType)) return { label: s.label, kind: "empty" }
      return { label: s.label, kind: living.housingType === s.apply ? "same" : "different" }
    }
    case "living.housingStability": {
      const s = suggestions.living.housingStability
      if (!s) return null
      if (fileEmptyString(living.housingStability)) return { label: s.label, kind: "empty" }
      return {
        label: s.label,
        kind: living.housingStability === s.apply ? "same" : "different",
      }
    }
  }
}

export function clientFieldStates(
  suggestions: ClientBackgroundSuggestions | null | undefined,
  demographics: Demographics,
  decisions: Readonly<Record<string, ClientFieldDecision>>
): ClientFieldState[] {
  return CLIENT_FIELD_KEYS.map((fieldKey) => {
    const compared = compareClientField(fieldKey, suggestions, demographics)
    const kind = compared?.kind ?? "none"
    const decision = compared ? (decisions[fieldKey]?.choice ?? null) : null
    return {
      fieldKey,
      label: compared?.label ?? "",
      kind,
      itemKey: ITEM_FOR_FIELD[fieldKey],
      decision,
      waiting: (kind === "empty" || kind === "different") && decision === null,
    }
  })
}

/** Fields still waiting for Use client's / Keep (empty or different, undecided). */
export function waitingClientFields(
  states: readonly ClientFieldState[]
): ClientFieldState[] {
  return states.filter((state) => state.waiting)
}

export function clientFieldStatesForItem(
  states: readonly ClientFieldState[],
  itemKey: string
): ClientFieldState[] {
  return states.filter((state) => state.itemKey === itemKey)
}

export function waitingClientFieldsForSection(
  states: readonly ClientFieldState[],
  sectionNumber: number
): ClientFieldState[] {
  return waitingClientFields(states).filter(
    (state) => SECTION_FOR_FIELD[state.fieldKey] === sectionNumber
  )
}

/** Same wording as the interview fact lines ("Main language: …"). */
const CLIENT_FIELD_TITLES: Record<ClientFieldKey, string> = {
  "identity.sex": "Sex",
  "identity.genderIdentity": "Gender",
  "identity.pronouns": "Pronouns",
  "identity.sexualOrientation": "Sexual orientation",
  "identity.bornInAustralia": "Born in Australia",
  "identity.countryOfBirth": "Country of birth",
  "identity.ageOnArrival": "Age on arrival in Australia",
  "identity.aboriginalTorresStrait": "Aboriginal or Torres Strait Islander",
  "identity.raceEthnicity": "Cultural or ethnic background",
  "identity.religion": "Religion",
  "identity.primaryLanguage": "Language other than English at home",
  "identity.disability": "Disability",
  "identity.accessibilityNeeds": "Access needs",
  "education.level": "Highest level",
  "education.fieldOfStudy": "Field",
  "education.currentlyStudying": "Currently studying",
  "education.disruption": "Study interrupted",
  "occupation.workStatus": "Work status",
  "occupation.role": "Role",
  "occupation.previousJob": "Previous job",
  "occupation.financialConcerns": "Trouble affording everyday things",
  "living.housingType": "Housing type",
  "living.housingStability": "Housing security",
}

export function clientFieldTitle(fieldKey: ClientFieldKey): string {
  return CLIENT_FIELD_TITLES[fieldKey]
}

/** The row's own label already names these fields, so their Client: line needs no title. */
const PLAIN_LABEL_FIELDS: ReadonlySet<ClientFieldKey> = new Set([
  "identity.disability",
  "identity.accessibilityNeeds",
  "occupation.financialConcerns",
  "living.housingType",
  "living.housingStability",
])

export function isClientFieldNamedByRow(fieldKey: ClientFieldKey): boolean {
  return PLAIN_LABEL_FIELDS.has(fieldKey)
}

/** Text after "Client: ", e.g. "Pronouns · he/him" in a multi-field row. */
export function clientFieldDisplayLabel(fieldKey: ClientFieldKey, answerLabel: string): string {
  if (PLAIN_LABEL_FIELDS.has(fieldKey)) return answerLabel
  return `${CLIENT_FIELD_TITLES[fieldKey]} · ${answerLabel}`
}

/** Demographics section a client field is saved through. */
export type ClientFieldSection = "identity" | "education" | "occupation" | "livingSituation"

export function clientFieldSection(fieldKey: ClientFieldKey): ClientFieldSection {
  if (fieldKey.startsWith("identity.")) return "identity"
  if (fieldKey.startsWith("education.")) return "education"
  if (fieldKey.startsWith("occupation.")) return "occupation"
  return "livingSituation"
}

export type ApplyClientFieldResult =
  | { ok: true; demographics: Demographics; section: ClientFieldSection }
  | { ok: false; error: string }

function employedStatus(workStatus: string): boolean {
  return (EMPLOYED_WORK_STATUSES as readonly string[]).includes(workStatus)
}

function withIdentity(demographics: Demographics, patch: Partial<IdentityFields>): Demographics {
  return { ...demographics, identity: sanitizeIdentity({ ...demographics.identity, ...patch }) }
}

/**
 * The record after Use client's for one field: the self-report answer written in, and the changed
 * section sanitized the way its save path does. Fails when there is no client answer, or when the
 * answer can't be kept (role needs an employed work status on file).
 */
export function applyClientField(
  fieldKey: ClientFieldKey,
  suggestions: ClientBackgroundSuggestions | null | undefined,
  demographics: Demographics
): ApplyClientFieldResult {
  const noAnswer = { ok: false as const, error: "The client didn't answer this in the self-report." }
  if (!suggestions) return noAnswer
  const { identity, education, occupation, living } = suggestions
  const section = clientFieldSection(fieldKey)
  let next: Demographics | null = null

  switch (fieldKey) {
    case "identity.sex":
      if (identity.sex) next = withIdentity(demographics, { sex: identity.sex.apply })
      break
    case "identity.genderIdentity":
      if (identity.genderIdentity) {
        next = withIdentity(demographics, { genderIdentity: identity.genderIdentity.apply })
      }
      break
    case "identity.pronouns":
      if (identity.pronouns) next = withIdentity(demographics, { pronouns: identity.pronouns.apply })
      break
    case "identity.sexualOrientation":
      if (identity.sexualOrientation) {
        next = withIdentity(demographics, {
          sexualOrientation: identity.sexualOrientation.apply
            .sexualOrientation as IdentityFields["sexualOrientation"],
          sexualOrientationOther: identity.sexualOrientation.apply.sexualOrientationOther,
        })
      }
      break
    case "identity.bornInAustralia":
      if (identity.bornInAustralia) {
        next = withIdentity(demographics, {
          bornInAustralia: identity.bornInAustralia.apply,
          countryOfBirth: identity.bornInAustralia.apply
            ? ""
            : demographics.identity.countryOfBirth,
          ageOnArrival: identity.bornInAustralia.apply
            ? null
            : demographics.identity.ageOnArrival,
        })
      }
      break
    case "identity.countryOfBirth":
      if (identity.countryOfBirth) {
        next = withIdentity(demographics, {
          bornInAustralia: false,
          countryOfBirth: identity.countryOfBirth.apply,
        })
      }
      break
    case "identity.ageOnArrival":
      if (identity.ageOnArrival) {
        next = withIdentity(demographics, {
          bornInAustralia: false,
          ageOnArrival: identity.ageOnArrival.apply,
        })
      }
      break
    case "identity.aboriginalTorresStrait":
      if (identity.aboriginalTorresStrait) {
        next = withIdentity(demographics, {
          aboriginalTorresStrait: identity.aboriginalTorresStrait.apply,
        })
      }
      break
    case "identity.raceEthnicity":
      if (identity.raceEthnicity) {
        next = withIdentity(demographics, {
          culturalBackgroundYesNo: identity.raceEthnicity.apply.value,
          raceEthnicity: identity.raceEthnicity.apply.value
            ? identity.raceEthnicity.apply.detail
            : "",
        })
      }
      break
    case "identity.religion":
      if (identity.religion) {
        next = withIdentity(demographics, {
          religionYesNo: identity.religion.apply.value,
          religion: identity.religion.apply.value
            ? identity.religion.apply.detail
            : "",
        })
      }
      break
    case "identity.primaryLanguage":
      if (identity.primaryLanguage) {
        next = withIdentity(demographics, {
          languageOtherThanEnglish: identity.primaryLanguage.apply.value,
          primaryLanguage: identity.primaryLanguage.apply.value
            ? identity.primaryLanguage.apply.detail
            : "",
        })
      }
      break
    case "identity.disability":
      if (identity.disability) {
        next = withIdentity(demographics, {
          disability: identity.disability.apply.value,
          disabilityDetail: identity.disability.apply.detail,
        })
      }
      break
    case "identity.accessibilityNeeds":
      if (identity.accessibilityNeeds) {
        next = withIdentity(demographics, { accessibilityNeeds: identity.accessibilityNeeds.apply })
      }
      break
    case "education.level":
    case "education.fieldOfStudy":
    case "education.currentlyStudying":
    case "education.disruption": {
      const current = demographics.education
      let patch: Partial<Demographics["education"]> | null = null
      if (fieldKey === "education.level" && education.level) patch = { level: education.level.apply }
      if (fieldKey === "education.fieldOfStudy" && education.fieldOfStudy) {
        patch = { fieldOfStudy: education.fieldOfStudy.apply }
      }
      if (fieldKey === "education.currentlyStudying" && education.currentlyStudying) {
        patch = {
          currentlyStudying: education.currentlyStudying.apply.value,
          currentlyStudyingDetail: education.currentlyStudying.apply.detail,
        }
      }
      if (fieldKey === "education.disruption" && education.disruption) {
        patch = {
          disruption: education.disruption.apply.value,
          disruptionDetail: education.disruption.apply.detail,
        }
      }
      if (patch) next = { ...demographics, education: sanitizeEducation({ ...current, ...patch }) }
      break
    }
    case "occupation.workStatus":
    case "occupation.role":
    case "occupation.previousJob":
    case "occupation.financialConcerns": {
      const current = demographics.occupation
      let patch: Partial<Demographics["occupation"]> | null = null
      if (fieldKey === "occupation.workStatus" && occupation.workStatus) {
        patch = {
          workStatus: occupation.workStatus.apply.workStatus,
          workStatusOther: occupation.workStatus.apply.workStatusOther,
        }
      }
      if (fieldKey === "occupation.role" && occupation.role) patch = { role: occupation.role.apply }
      if (fieldKey === "occupation.previousJob" && occupation.previousJob) {
        patch = {
          previousJobs: [
            ...current.previousJobs,
            {
              id: crypto.randomUUID(),
              role: occupation.previousJob.apply.role,
              employer: "",
              started: "",
              ended: "",
            },
          ],
        }
      }
      if (fieldKey === "occupation.financialConcerns" && hasClientApply(occupation.financialConcerns)) {
        patch = { financialConcerns: occupation.financialConcerns.apply }
      }
      if (patch && fieldKey === "occupation.role" && !employedStatus(current.workStatus)) {
        return {
          ok: false,
          error: `The work status on file isn't employed, so the client's ${clientFieldTitle(fieldKey).toLowerCase()} can't be saved. Use the client's work status first, or Keep this.`,
        }
      }
      if (patch) next = { ...demographics, occupation: sanitizeOccupation({ ...current, ...patch }) }
      break
    }
    case "living.housingType":
    case "living.housingStability": {
      const current = demographics.livingSituation
      let patch: Partial<Demographics["livingSituation"]> | null = null
      if (fieldKey === "living.housingType" && living.housingType) {
        patch = { housingType: living.housingType.apply }
      }
      if (fieldKey === "living.housingStability" && living.housingStability) {
        patch = { housingStability: living.housingStability.apply }
      }
      if (patch) {
        next = { ...demographics, livingSituation: sanitizeLivingSituation({ ...current, ...patch }) }
      }
      break
    }
  }

  if (!next) return noAnswer
  if (compareClientField(fieldKey, suggestions, next)?.kind !== "same") {
    return { ok: false, error: "The client's answer couldn't be saved here. Edit this item instead." }
  }
  return { ok: true, demographics: next, section }
}

export function acceptClientChangesButtonLabel(count: number): string {
  if (count === 1) return "Accept 1 client change and confirm"
  return `Accept ${count} client changes and confirm`
}

export function clientChangesPillLabel(count: number): string {
  if (count === 1) return "1 client change"
  return `${count} client changes`
}
