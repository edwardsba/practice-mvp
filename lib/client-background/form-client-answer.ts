import { IN_PERSON_VALUE } from "@/lib/assessments/form-lists"
import type { BackgroundSelfReportV2 } from "@/lib/background-questionnaire/types"
import type { IdentityFields } from "@/lib/client-background/types"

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
   * When true (e.g. "What language do you mainly speak at home?"), counts as
   * different from the file only when the form text is non-empty and differs.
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
  if (!input.hasSelfReport) return { kind: "none" }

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
 * Self-report answer states for the Ethnicity and religion fields in Personal details.
 * Returns "none" for every field when there is no self-report (non-interview or no SR).
 */
export function personalDetailsClientAnswers(
  report: BackgroundSelfReportV2 | null | undefined,
  identity: Pick<
    IdentityFields,
    | "culturalBackgroundYesNo"
    | "raceEthnicity"
    | "languageOtherThanEnglish"
    | "primaryLanguage"
    | "religionYesNo"
    | "religion"
  >
): {
  culturalBackground: FormClientAnswerState
  language: FormClientAnswerState
  religion: FormClientAnswerState
} {
  const hasSelfReport = Boolean(report)
  return {
    culturalBackground: formTextClientAnswerState({
      hasSelfReport,
      clientRaw: report?.culturalBackground,
      formText: identity.raceEthnicity,
      formYesNo: identity.culturalBackgroundYesNo,
    }),
    language: formTextClientAnswerState({
      hasSelfReport,
      clientRaw: report?.language,
      formText: identity.primaryLanguage,
      formYesNo: identity.languageOtherThanEnglish,
      // "What language do you mainly speak at home?" counts as different only when texts differ.
      compareTextOnly: true,
    }),
    religion: formTextClientAnswerState({
      hasSelfReport,
      clientRaw: report?.religion,
      formText: identity.religion,
      formYesNo: identity.religionYesNo,
    }),
  }
}
