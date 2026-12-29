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

/**
 * Whether a result shows the assessment's instructions (AT-28). The type
 * decides, never the assessment: a questionnaire's answers need its question.
 */
const RESULT_SHOWS_INSTRUCTIONS: Record<AssessmentTemplate, boolean> = {
  questionnaire: true,
  practitioner_assessment: false,
  client_form: false,
  imported: false,
}

function isAssessmentTemplate(template: string): template is AssessmentTemplate {
  return (ASSESSMENT_TEMPLATES as readonly string[]).includes(template)
}

/** The instructions a result shows, or null when its type doesn't show them. */
export function resultInstructionsOf(def: {
  template: string
  instructions: string | null | undefined
}): string | null {
  if (!isAssessmentTemplate(def.template)) return null
  if (!RESULT_SHOWS_INSTRUCTIONS[def.template]) return null
  return def.instructions?.trim() || null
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
  return isAssessmentTemplate(template) ? ASSESSMENT_TEMPLATE_LABELS[template] : template
}
