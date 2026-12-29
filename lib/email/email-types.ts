import {
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  WELCOME_TEMPLATE_KEY,
} from "@/lib/email/templates"

/**
 * Every kind of email the app sends, and its name on the Communications page
 * (PN-8). A new kind is added here first. The keys are the template keys.
 */
export const EMAIL_TYPES = {
  send_assessment: "Send Assessment",
  diagnostic_battery: "Diagnostic Assessment",
  [BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY]: "Background Questionnaire",
  [WELCOME_TEMPLATE_KEY]: "Welcome email",
  appointment_reminder: "Appointment Reminder",
  pre_session_questionnaire: "Pre-Session Questionnaire",
  post_session: "Post-Session Feedback",
  report: "Report",
  treatment_plan: "Treatment Plan",
  crisis_plan: "Crisis Plan",
  ad_hoc: "Ad hoc",
  /** One of the practice's own templates. */
  generic: "General email",
} as const

export type EmailType = keyof typeof EMAIL_TYPES

export function isEmailType(value: string): value is EmailType {
  return Object.hasOwn(EMAIL_TYPES, value)
}

export function emailTypeName(type: string): string {
  return isEmailType(type) ? EMAIL_TYPES[type] : type
}

const CLIENT_LINK = /https?:\/\/[^\s"'<>]*\/q\/[^\s"'<>]*/g

/**
 * A client's link works like a password, so it is never stored (PV-11).
 * What's kept has "[link]" where the link or its button was.
 */
export function withoutClientLinks(text: string): string {
  return text.replace(CLIENT_LINK, "[link]").split("{questionnaire_link}").join("[link]")
}
