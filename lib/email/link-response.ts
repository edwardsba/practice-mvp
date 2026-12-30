import { clientNameToGreet } from "@/lib/clients/client-name"
import { type QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"

export type QuestionnaireLinkApiResponse = {
  link: string
  expires_at: string
  assessmentAccessLinkId: string
  clientEmail: string | null
  templateVariables: QuestionnaireEmailTemplateVariables
}

/** When a link made now would stop working: 7 days. */
export function estimatedLinkExpiry(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}

export function buildTemplateVariablesFromLinkResponse(
  data: {
    clientFirstName: string
    clientPreferredName: string | null
    practiceName: string
    practitionerName: string
    expiresAt: Date
    appointmentDate?: string | null
    appointmentTime?: string | null
    appointmentLocation?: string | null
  }
): QuestionnaireEmailTemplateVariables {
  return {
    client_first_name: clientNameToGreet({
      firstName: data.clientFirstName,
      preferredName: data.clientPreferredName,
    }),
    practice_name: data.practiceName,
    practitioner_name: data.practitionerName,
    expiry_date: formatDate(data.expiresAt),
    ...(data.appointmentDate
      ? { appointment_date: formatDateWithWeekday(data.appointmentDate) }
      : {}),
    ...(data.appointmentTime
      ? { appointment_time: formatTime(data.appointmentTime) }
      : {}),
    ...(data.appointmentLocation
      ? { appointment_location: data.appointmentLocation }
      : {}),
  }
}
