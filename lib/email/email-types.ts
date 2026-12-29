import {
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  QUESTIONNAIRE_LINK_VARIABLE,
  SYSTEM_LINK_TEMPLATE_KEYS,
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

/** The kinds the general send window sends. The browser can't name any other. */
const WINDOW_TYPES: readonly EmailType[] = [
  "send_assessment",
  "diagnostic_battery",
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  WELCOME_TEMPLATE_KEY,
  "ad_hoc",
]

export function windowEmailType(value: string): EmailType {
  return WINDOW_TYPES.find((type) => type === value) ?? "generic"
}

/** Anything around a /q/ address, and anything around a token, however it's written. */
const CLIENT_LINK = /[^\s"'<>]*(?:\/|%2f)q(?:\/|%2f)[^\s"'<>]+|[^\s"'<>]*[0-9a-f]{64}[^\s"'<>]*/gi

/**
 * A client's link works like a password, so it is never stored (PV-11).
 * What's kept has "[link]" where the link or its button was.
 */
export function withoutClientLinks(text: string): string {
  return text.replace(CLIENT_LINK, "[link]")
}

/** Older copies kept the template's own mark where the link was. */
export function emailWordsForScreen(type: string, text: string): string {
  const words = withoutClientLinks(text)
  return SYSTEM_LINK_TEMPLATE_KEYS.includes(type)
    ? words.split(QUESTIONNAIRE_LINK_VARIABLE).join("[link]")
    : words
}
