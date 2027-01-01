/**
 * What a client sends in once, and how Notifications on Home says it (PG-11). Questionnaires
 * before a session are not here: they come every time, and show with the appointment.
 */
export const NOTICE_WORDS: Record<string, string> = {
  INTAKE: "Completed the intake",
  AGREEMENT: "Accepted the agreement",
  BACKGROUND_SR: "Completed the background questionnaire",
}

export const NOTICE_CODES = Object.keys(NOTICE_WORDS)
