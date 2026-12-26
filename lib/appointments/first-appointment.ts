import { and, desc, eq, ne } from "drizzle-orm"

import { appointments, communications } from "@/db/schema"
import { isFirstAppointmentAmong } from "@/lib/appointments/first-appointment-rules"
import {
  resolveAppointmentLocationPhrase,
  resolveAppointmentLocationText,
} from "@/lib/appointments/location"
import { db } from "@/lib/db"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { WELCOME_TEMPLATE_KEY } from "@/lib/email/templates"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"

export {
  appointmentSaveDetailsFlags,
  isFirstAppointmentAmong,
} from "@/lib/appointments/first-appointment-rules"

/**
 * True when the client has no other appointment that isn't cancelled.
 */
export async function isClientsFirstAppointment(
  appointmentId: string,
  practiceId: string
): Promise<boolean> {
  const [appointment] = await db
    .select({
      clientId: appointments.clientId,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.appointmentId, appointmentId),
        eq(appointments.practiceId, practiceId)
      )
    )
    .limit(1)

  if (!appointment) return false

  const others = await db
    .select({
      appointmentId: appointments.appointmentId,
      status: appointments.status,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.clientId, appointment.clientId),
        eq(appointments.practiceId, practiceId),
        ne(appointments.appointmentId, appointmentId)
      )
    )

  return isFirstAppointmentAmong(
    [
      { appointmentId, status: "scheduled" },
      ...others,
    ],
    appointmentId
  )
}

/** Latest sent Welcome communication time, or null. */
export async function welcomeEmailSentAt(
  clientId: string,
  practiceId: string
): Promise<Date | null> {
  const [row] = await db
    .select({ sentAt: communications.sentAt })
    .from(communications)
    .where(
      and(
        eq(communications.clientId, clientId),
        eq(communications.practiceId, practiceId),
        eq(communications.templateType, WELCOME_TEMPLATE_KEY),
        eq(communications.status, "sent")
      )
    )
    .orderBy(desc(communications.sentAt))
    .limit(1)

  return row?.sentAt ?? null
}

export type AppointmentEmailTemplateVariables = Pick<
  QuestionnaireEmailTemplateVariables,
  | "appointment_date"
  | "appointment_time"
  | "appointment_location"
  | "location"
>

/**
 * Appointment date, time and location wording for email templates.
 * Location phrase matches prepare-battery-email.ts.
 */
export async function loadAppointmentEmailTemplateVariables(
  appointmentId: string,
  practiceId: string
): Promise<AppointmentEmailTemplateVariables | null> {
  const [row] = await db
    .select({
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      location: appointments.location,
      mode: appointments.mode,
      practitionerProfileId: appointments.practitionerProfileId,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.appointmentId, appointmentId),
        eq(appointments.practiceId, practiceId)
      )
    )
    .limit(1)

  if (!row) return null

  const emailContext = await getQuestionnaireEmailContext(
    practiceId,
    row.practitionerProfileId
  )
  if (!emailContext) return null

  const fromAppointment = buildTemplateVariablesFromLinkResponse({
    clientFirstName: "there",
    clientPreferredName: null,
    practiceName: emailContext.practiceName,
    practitionerName: emailContext.practitionerName,
    expiresAt: new Date(),
    appointmentDate: row.appointmentDate,
    appointmentTime: row.appointmentTime,
    appointmentLocation: resolveAppointmentLocationPhrase(
      row.mode,
      row.location,
      emailContext.locationNickname,
      emailContext.practiceAddress,
      emailContext.practiceName
    ),
  })

  if (
    !fromAppointment.appointment_date ||
    !fromAppointment.appointment_time ||
    !fromAppointment.appointment_location
  ) {
    return null
  }

  return {
    appointment_date: fromAppointment.appointment_date,
    appointment_time: fromAppointment.appointment_time,
    appointment_location: fromAppointment.appointment_location,
    location: resolveAppointmentLocationText(
      row.location,
      emailContext.locationNickname,
      emailContext.practiceAddress,
      emailContext.practiceName
    ),
  }
}
