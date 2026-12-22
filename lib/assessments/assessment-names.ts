import { InternalError } from "@/lib/ui/user-message"
/**
 * Assessment name helpers (AT-2). Pure — no React or database.
 * Every place that shows an assessment name goes through these.
 */

export const ASSESSMENT_TEMPLATES = [
  "questionnaire",
  "practitioner_assessment",
  "client_form",
  "imported",
] as const

export type AssessmentTemplate = (typeof ASSESSMENT_TEMPLATES)[number]

export const ASSESSMENT_TEMPLATE_LABELS: Record<AssessmentTemplate, string> = {
  questionnaire: "Questionnaire",
  practitioner_assessment: "Practitioner assessment",
  client_form: "Client form",
  imported: "Imported",
}

export type AssessmentNameSource = {
  nickname: string
  formalName: string
  clientFacingName: string | null
  clientCompletable?: boolean
  assessmentCode?: string
}

export function nicknameOf(def: Pick<AssessmentNameSource, "nickname">): string {
  return def.nickname
}

export function formalNameOf(
  def: Pick<AssessmentNameSource, "formalName">
): string {
  return def.formalName
}

/**
 * Client-facing name for everything the client sees (AT-2).
 * Throws when a client-completable definition has none — never falls back.
 */
export function clientFacingNameOf(
  def: Pick<
    AssessmentNameSource,
    "clientFacingName" | "clientCompletable" | "assessmentCode"
  >
): string {
  const name = def.clientFacingName?.trim()
  if (name) return name

  const code = def.assessmentCode?.trim() || "unknown"
  if (def.clientCompletable) {
    throw new InternalError(
      `Assessment ${code} is client-completable but has no client_facing_name`
    )
  }
  throw new InternalError(`Assessment ${code} has no client_facing_name`)
}

export function templateLabelOf(template: string): string {
  if (
    template === "questionnaire" ||
    template === "practitioner_assessment" ||
    template === "client_form" ||
    template === "imported"
  ) {
    return ASSESSMENT_TEMPLATE_LABELS[template]
  }
  return template
}
