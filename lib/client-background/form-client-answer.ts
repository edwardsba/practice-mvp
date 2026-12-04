import { IN_PERSON_VALUE } from "@/lib/assessments/form-lists"
import type {
  BackgroundSelfReportV2,
  YesNoInPerson,
} from "@/lib/background-questionnaire/types"
import type {
  AboriginalTorresStraitAnswer,
  IdentityFields,
} from "@/lib/client-background/types"

export type FormClientAnswerState =
  | { kind: "none" }
  | { kind: "empty"; label: string; apply: string }
  | { kind: "same"; label: string }
  | { kind: "different"; label: string; apply: string }
  | { kind: "skipped" }
  | { kind: "in_person" }

export type TextFieldClientComparisonInput = {
  /** True when the client has submitted a self-report that asks this question. */
  hasSelfReport: boolean
  /** When false (e.g. parent Yes/No was not triggered), return none. Default true. */
  askedOnSelfReport?: boolean
  /** Raw self-report text (or IN_PERSON_VALUE). Blank means skipped. */
  clientRaw: string | null | undefined
  /** Current text in the form. */
  formText: string
  /**
   * Optional Yes / No gate for the same field.
   * When false (No) and `compareTextOnly` is false, a non-empty client answer
   * counts as different rather than empty.
   */
  formYesNo?: boolean | null
  /**
   * When true, counts as different from the file only when the form text is
   * non-empty and differs.
   */
  compareTextOnly?: boolean
}

/**
 * Compare one self-report text answer with the live form value (interview only).
 * Pure — no database.
 */
export function formTextClientAnswerState(
  input: TextFieldClientComparisonInput
): FormClientAnswerState {
  if (!input.hasSelfReport || input.askedOnSelfReport === false) {
    return { kind: "none" }
  }

  const clientText = (input.clientRaw ?? "").trim()
  if (!clientText) return { kind: "skipped" }
  if (clientText === IN_PERSON_VALUE) return { kind: "in_person" }

  const formText = input.formText.trim()
  if (formText.length > 0) {
    if (formText === clientText) return { kind: "same", label: clientText }
    return { kind: "different", label: clientText, apply: clientText }
  }

  if (!input.compareTextOnly && input.formYesNo === false) {
    return { kind: "different", label: clientText, apply: clientText }
  }

  return { kind: "empty", label: clientText, apply: clientText }
}

/**
 * Compare one self-report Yes / No / in person answer with a boolean form field.
 * `apply` is `"yes"` or `"no"`. Pure — no database.
 */
export function formYesNoClientAnswerState(input: {
  hasSelfReport: boolean
  askedOnSelfReport?: boolean
  clientRaw: YesNoInPerson | null | undefined
  formValue: boolean | null
}): FormClientAnswerState {
  if (!input.hasSelfReport || input.askedOnSelfReport === false) {
    return { kind: "none" }
  }
  if (input.clientRaw == null) return { kind: "skipped" }
  if (input.clientRaw === IN_PERSON_VALUE) return { kind: "in_person" }

  const clientBool = input.clientRaw === "yes"
  const label = clientBool ? "Yes" : "No"
  const apply = clientBool ? "yes" : "no"

  if (input.formValue === null) return { kind: "empty", label, apply }
  if (input.formValue === clientBool) return { kind: "same", label }
  return { kind: "different", label, apply }
}

/**
 * Compare self-report ATSI Yes / No / in person with the three-choice ATSI form field.
 * `apply` is `"yes"` or `"no"`.
 */
export function formAtsiClientAnswerState(input: {
  hasSelfReport: boolean
  askedOnSelfReport?: boolean
  clientRaw: YesNoInPerson | null | undefined
  formValue: AboriginalTorresStraitAnswer | null
}): FormClientAnswerState {
  if (!input.hasSelfReport || input.askedOnSelfReport === false) {
    return { kind: "none" }
  }
  if (input.clientRaw == null) return { kind: "skipped" }
  if (input.clientRaw === IN_PERSON_VALUE) return { kind: "in_person" }

  const apply = input.clientRaw === "yes" ? "yes" : "no"
  const label = apply === "yes" ? "Yes" : "No"

  if (input.formValue === null) return { kind: "empty", label, apply }
  if (input.formValue === apply) return { kind: "same", label }
  return { kind: "different", label, apply }
}

export type PersonalDetailsClientAnswers = {
  bornInAustralia: FormClientAnswerState
  countryOfBirth: FormClientAnswerState
  ageOnArrival: FormClientAnswerState
  aboriginalTorresStrait: FormClientAnswerState
  culturalBackgroundYesNo: FormClientAnswerState
  culturalBackground: FormClientAnswerState
  languageOtherThanEnglish: FormClientAnswerState
  language: FormClientAnswerState
  religionYesNo: FormClientAnswerState
  religion: FormClientAnswerState
}

/**
 * Self-report answer states for all Ethnicity and religion fields in Personal details.
 * Yes / No fields compare Yes / No; "Which?" / follow-up text fields compare texts.
 * Returns "none" when there is no self-report, or for v5-only keys on legacy v4 reports.
 */
export function personalDetailsClientAnswers(
  report: BackgroundSelfReportV2 | null | undefined,
  identity: Pick<
    IdentityFields,
    | "bornInAustralia"
    | "countryOfBirth"
    | "ageOnArrival"
    | "aboriginalTorresStrait"
    | "culturalBackgroundYesNo"
    | "raceEthnicity"
    | "languageOtherThanEnglish"
    | "primaryLanguage"
    | "religionYesNo"
    | "religion"
  >
): PersonalDetailsClientAnswers {
  const hasSelfReport = Boolean(report)
  const isV5 = hasSelfReport && report?.sourceVersion !== 4

  const bornNo = isV5 && report?.bornInAustralia === "no"
  const culturalYes = isV5 && report?.culturalBackgroundYesNo === "yes"
  const languageYes = isV5 && report?.languageOtherThanEnglish === "yes"
  const religionAskedText =
    (isV5 && report?.religionYesNo === "yes") ||
    (!isV5 && hasSelfReport && Boolean(report?.religion.trim()))

  return {
    bornInAustralia: formYesNoClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: isV5,
      clientRaw: report?.bornInAustralia,
      formValue: identity.bornInAustralia,
    }),
    countryOfBirth: formTextClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: bornNo,
      clientRaw: report?.countryOfBirth,
      formText: identity.countryOfBirth,
    }),
    ageOnArrival: formTextClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: bornNo,
      clientRaw: report?.ageOnArrival != null ? String(report.ageOnArrival) : "",
      formText: identity.ageOnArrival != null ? String(identity.ageOnArrival) : "",
    }),
    aboriginalTorresStrait: formAtsiClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: isV5,
      clientRaw: report?.aboriginalTorresStrait,
      formValue: identity.aboriginalTorresStrait,
    }),
    culturalBackgroundYesNo: formYesNoClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: isV5,
      clientRaw: report?.culturalBackgroundYesNo,
      formValue: identity.culturalBackgroundYesNo,
    }),
    culturalBackground: formTextClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: culturalYes,
      clientRaw: report?.culturalBackground,
      formText: identity.raceEthnicity,
      formYesNo: identity.culturalBackgroundYesNo,
    }),
    languageOtherThanEnglish: formYesNoClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: isV5,
      clientRaw: report?.languageOtherThanEnglish,
      formValue: identity.languageOtherThanEnglish,
    }),
    language: formTextClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: languageYes,
      clientRaw: report?.language,
      formText: identity.primaryLanguage,
      formYesNo: identity.languageOtherThanEnglish,
    }),
    religionYesNo: formYesNoClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: isV5,
      clientRaw: report?.religionYesNo,
      formValue: identity.religionYesNo,
    }),
    religion: formTextClientAnswerState({
      hasSelfReport,
      askedOnSelfReport: religionAskedText,
      clientRaw: report?.religion,
      formText: identity.religion,
      formYesNo: identity.religionYesNo,
    }),
  }
}
