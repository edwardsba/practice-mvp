import { and, eq } from "drizzle-orm"

import { appointments, clients } from "@/db/schema"
import type { AuditDetails } from "@/lib/audit/events"
import { recordEvent } from "@/lib/audit/record-opened"
import { clientNameToGreet } from "@/lib/clients/client-name"
import { batteryCodesFromTreatmentPlan } from "@/lib/assessments/battery-defaults"
import { createBatteryInstance } from "@/lib/assessments/create-battery-instance"
import {
  resolveAppointmentLocationPhrase,
  resolveAppointmentLocationText,
} from "@/lib/appointments/location"
import { db } from "@/lib/db"
import { getEmailTemplateByKey } from "@/lib/email/template-loader"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { sendClientEmail } from "@/lib/email/send-email"
import {
  buildResolvedEmailBodies,
  QUESTIONNAIRE_LINK_VARIABLE,
  resolveTemplate,
} from "@/lib/email/templates"
import { loadActiveTreatmentPlanSummary } from "@/lib/treatment-plans/load"
import { messageForUser } from "@/lib/ui/user-message"
import { formatDateWithWeekday, formatTime, formatDate } from "@/lib/dates/format"

export type PreSessionBatteryAppointmentRow = {
  appointmentId: string
  clientId: string
  practiceId: string
  practitionerProfileId: string
  appointmentDate: string
  appointmentTime: string
  location: string | null
  mode: string
  clientEmail: string | null
  commsOptOut: boolean
  preSessionOptOut: boolean
}

export type PrepareBatteryEmailDraftResult =
  | {
      status: "ready"
      to: string
      subject: string
      message: string
      actionButtonLabel: string
    }
  | { status: "skipped"; reason: "opted_out" | "no_email" }
  | { status: "failed"; error: string }

export type SendBatteryEmailResult =
  | { status: "sent" }
  | { status: "skipped"; reason: "opted_out" | "no_email" }
  | { status: "failed"; error: string }

export async function loadPreSessionBatteryAppointmentRow(
  appointmentId: string,
  practiceId: string
): Promise<PreSessionBatteryAppointmentRow | null> {
  const [row] = await db
    .select({
      appointmentId: appointments.appointmentId,
      clientId: appointments.clientId,
      practiceId: appointments.practiceId,
      practitionerProfileId: appointments.practitionerProfileId,
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      location: appointments.location,
      mode: appointments.mode,
      clientEmail: clients.email,
      commsOptOut: clients.commsOptOut,
      preSessionOptOut: clients.preSessionOptOut,
    })
    .from(appointments)
    .innerJoin(clients, eq(appointments.clientId, clients.clientId))
    .where(
      and(
        eq(appointments.appointmentId, appointmentId),
        eq(appointments.practiceId, practiceId)
      )
    )
    .limit(1)

  return row ?? null
}

async function loadClientFirstName(clientId: string, practiceId: string) {
  const [client] = await db
    .select({ firstName: clients.firstName, preferredName: clients.preferredName })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, practiceId)
      )
    )
    .limit(1)

  return clientNameToGreet({
    firstName: client?.firstName ?? "",
    preferredName: client?.preferredName ?? null,
  })
}

export async function prepareBatteryEmailDraft(
  appointmentId: string,
  practiceId: string
): Promise<PrepareBatteryEmailDraftResult> {
  const row = await loadPreSessionBatteryAppointmentRow(appointmentId, practiceId)
  if (!row) {
    return { status: "failed", error: "Appointment not found." }
  }

  return prepareBatteryEmailDraftFromRow(row)
}

export async function prepareBatteryEmailDraftFromRow(
  row: PreSessionBatteryAppointmentRow
): Promise<PrepareBatteryEmailDraftResult> {
  if (row.commsOptOut || row.preSessionOptOut) {
    return { status: "skipped", reason: "opted_out" }
  }

  const clientEmail = row.clientEmail?.trim()
  if (!clientEmail) {
    return { status: "skipped", reason: "no_email" }
  }

  try {
    const template = await getEmailTemplateByKey(
      row.practiceId,
      "pre_session_questionnaire"
    )
    if (!template) {
      return {
        status: "failed",
        error: "pre_session_questionnaire template not found.",
      }
    }

    const emailContext = await getQuestionnaireEmailContext(
      row.practiceId,
      row.practitionerProfileId
    )
    if (!emailContext) {
      return { status: "failed", error: "Practice or practitioner not found." }
    }

    const clientFirstName = await loadClientFirstName(row.clientId, row.practiceId)
    const previewExpiryDate = formatDate(
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    )

    const variables = {
      client_first_name: clientFirstName,
      practice_name: emailContext.practiceName,
      practitioner_name: emailContext.practitionerName,
      expiry_date: previewExpiryDate,
      appointment_date: formatDateWithWeekday(row.appointmentDate),
      appointment_time: formatTime(row.appointmentTime),
      location: resolveAppointmentLocationText(
        row.location,
        emailContext.locationNickname,
        emailContext.practiceAddress,
        emailContext.practiceName
      ),
      appointment_location: resolveAppointmentLocationPhrase(
        row.mode,
        row.location,
        emailContext.locationNickname,
        emailContext.practiceAddress,
        emailContext.practiceName
      ),
    }

    const subject = resolveTemplate(template.subject, {
      ...variables,
      questionnaire_link: QUESTIONNAIRE_LINK_VARIABLE,
    })
    const message = resolveTemplate(template.message, {
      ...variables,
      questionnaire_link: QUESTIONNAIRE_LINK_VARIABLE,
    })

    return {
      status: "ready",
      to: clientEmail,
      subject,
      message,
      actionButtonLabel: template.actionButtonLabel ?? "Complete Questionnaire",
    }
  } catch (error) {
    return {
      status: "failed",
      error: messageForUser(error, "Unknown error"),
    }
  }
}

type Failed = { status: "failed"; error: string }

/**
 * Makes the questionnaires and sends their link. Every pre-session email goes
 * through here, whether the app sends it or someone presses Send.
 */
async function sendBatteryEmail(
  row: PreSessionBatteryAppointmentRow,
  userId: string | null,
  draft: Extract<PrepareBatteryEmailDraftResult, { status: "ready" }>
): Promise<{ status: "sent" } | Failed> {
  try {
    const template = await getEmailTemplateByKey(row.practiceId, "pre_session_questionnaire")
    const treatmentPlan = await loadActiveTreatmentPlanSummary(row.clientId, row.practiceId)
    const battery = await createBatteryInstance({
      clientId: row.clientId,
      practiceId: row.practiceId,
      practitionerProfileId: row.practitionerProfileId,
      assessmentCodes: batteryCodesFromTreatmentPlan(
        treatmentPlan?.ongoingAssessmentsJson,
        treatmentPlan?.smartGoalItems ?? []
      ),
      userId,
      appointmentId: row.appointmentId,
    })
    if (!battery.ok) return { status: "failed", error: battery.error }

    const result = await sendClientEmail({
      practiceId: row.practiceId,
      clientId: row.clientId,
      practitionerProfileId: row.practitionerProfileId,
      userId,
      type: "pre_session_questionnaire",
      to: draft.to,
      cc: template?.defaultCc,
      bcc: template?.defaultBcc,
      ...buildResolvedEmailBodies(
        draft.message,
        draft.subject,
        battery.link,
        {},
        draft.actionButtonLabel
      ),
      assessmentAccessLinkId: battery.assessmentAccessLinkId,
      about: {
        eventType: "appointment.pre_session_battery_sent",
        entityType: "appointment",
        entityId: row.appointmentId,
      },
      appointment: {
        appointmentId: row.appointmentId,
        sentColumn: "preSessionBatterySentAt",
      },
    })
    return result.sent ? { status: "sent" } : { status: "failed", error: result.error }
  } catch (error) {
    return { status: "failed", error: messageForUser(error, "Unknown error") }
  }
}

/** The app's own words, or the ones edited in the send panel. */
export async function sendPreSessionBatteryForAppointment(
  row: PreSessionBatteryAppointmentRow,
  options: { userId: string | null; subject?: string; message?: string } = { userId: null }
): Promise<SendBatteryEmailResult> {
  const { userId } = options
  const record = (
    eventType:
      | "appointment.pre_session_battery_skipped"
      | "appointment.pre_session_battery_failed",
    details: AuditDetails
  ) =>
    recordEvent({
      practiceId: row.practiceId,
      userId,
      clientId: row.clientId,
      eventType,
      entityType: "appointment",
      entityId: row.appointmentId,
      details,
    })

  const draft = await prepareBatteryEmailDraftFromRow(row)
  if (draft.status === "skipped") {
    await record("appointment.pre_session_battery_skipped", { reason: draft.reason })
    return draft
  }
  const result =
    draft.status === "failed"
      ? draft
      : await sendBatteryEmail(row, userId, {
          ...draft,
          subject: options.subject ?? draft.subject,
          message: options.message ?? draft.message,
        })
  if (result.status === "failed") {
    await record("appointment.pre_session_battery_failed", { error: result.error })
  }
  return result
}

export async function sendBatteryEmailWithDraft(
  appointmentId: string,
  practiceId: string,
  userId: string | null,
  subject: string,
  message: string
): Promise<SendBatteryEmailResult> {
  const row = await loadPreSessionBatteryAppointmentRow(appointmentId, practiceId)
  if (!row) return { status: "failed", error: "Appointment not found." }
  return sendPreSessionBatteryForAppointment(row, { userId, subject, message })
}
