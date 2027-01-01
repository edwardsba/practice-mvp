import {
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  QUESTIONNAIRE_LINK_VARIABLE,
  REMINDER_WITH_FORMS_TEMPLATE_KEY,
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
  [REMINDER_WITH_FORMS_TEMPLATE_KEY]: "Appointment Reminder with Forms",
  pre_session_questionnaire: "Pre-Session Questionnaire",
  post_session: "Post-Session Feedback",
  report: "Report",
  treatment_plan: "Treatment plan",
  crisis_plan: "Crisis plan",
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

/** A client's token is 64 of 0-9 and a-f. After /q/, part of one is enough. */
const HAS_TOKEN = /[0-9a-f]{64}|(?:\/|%2f)q(?:\/|%2f)[0-9a-f]{16}/i

/**
 * A client's link works like a password, so it is never stored (PV-11).
 * What's kept has "[link]" where the link or its button was. It looks at one
 * unbroken run of text at a time, so words around a link stay.
 */
export function withoutClientLinks(text: string): string {
  return text.replace(/[^\s"'<>]+/g, (run) => {
    if (!HAS_TOKEN.test(run)) return run
    const start = run.search(/https?(?::|%)/i)
    return `${start > 0 ? run.slice(0, start) : ""}[link]`
  })
}

/** Older copies kept the template's own mark where the link was. */
export function emailWordsForScreen(type: string, text: string): string {
  const words = withoutClientLinks(text)
  return SYSTEM_LINK_TEMPLATE_KEYS.includes(type)
    ? words.split(QUESTIONNAIRE_LINK_VARIABLE).join("[link]")
    : words
}
