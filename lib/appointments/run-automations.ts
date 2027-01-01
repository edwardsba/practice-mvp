import { and, eq, inArray, isNull, lte } from "drizzle-orm"

import { appointments, clients } from "@/db/schema"
import type { AuditDetails, AuditEventType } from "@/lib/audit/events"
import { recordAudit } from "@/lib/audit/record"
import { recordEvent } from "@/lib/audit/record-opened"
import { clientNameToGreet } from "@/lib/clients/client-name"
import { createBatteryInstance } from "@/lib/assessments/create-battery-instance"
import { createAssessmentLink } from "@/lib/assessments/create-assessment-link"
import { sydneyDatePlusDays } from "@/lib/appointments/format"
import {
  resolveAppointmentLocationPhrase,
  resolveAppointmentLocationText,
} from "@/lib/appointments/location"
import { appointmentEndTimeUtc, todayDateString } from "@/lib/dates/practice-time"
import { db } from "@/lib/db"
import { getEmailTemplateByKey } from "@/lib/email/template-loader"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { sendClientEmail } from "@/lib/email/send-email"
import {
  buildResolvedEmailBodies,
  buildResolvedPlainEmailBodies,
  DEFAULT_REMINDER_WITH_FORMS_BUTTON_LABEL,
  REMINDER_WITH_FORMS_TEMPLATE_KEY,
} from "@/lib/email/templates"
import { formsLeftWords, loadFormsLeft } from "@/lib/onboarding/forms-left"
import { sendPreSessionBatteryForAppointment } from "@/lib/appointments/prepare-battery-email"
import { logError } from "@/lib/log-error"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"
import { formatDate, formatDateWithWeekday, formatTime } from "@/lib/dates/format"

const ACTIVE_STATUSES = ["scheduled", "confirmed"] as const
const COMPLETED_STATUS = "completed"

export type AppointmentAutomationSummary = {
  appointments_completed: number
  reminders_sent: number
  batteries_sent: number
  post_session_sent: number
  errors: string[]
}

type EmailTemplateRow = NonNullable<
  Awaited<ReturnType<typeof getEmailTemplateByKey>>
>

type AppointmentEvent = Extract<AuditEventType, `appointment.${string}`>

async function logAppointmentAuditEvent(
  practiceId: string,
  clientId: string,
  appointmentId: string,
  eventType: AppointmentEvent,
  details?: AuditDetails
) {
  await recordEvent({
    practiceId,
    userId: null,
    clientId,
    eventType,
    entityType: "appointment",
    entityId: appointmentId,
    details,
  })
}

export async function runAppointmentAutomations(): Promise<AppointmentAutomationSummary> {
  const summary: AppointmentAutomationSummary = {
    appointments_completed: 0,
    reminders_sent: 0,
    batteries_sent: 0,
    post_session_sent: 0,
    errors: [],
  }

  // Runs first: completion + post-session feedback are both triggered by
  // each appointment's own end time (System A), not a calendar-day sweep.
  await processElapsedAppointments(summary)

  const reminderDate = sydneyDatePlusDays(2)
  const batteryDate = sydneyDatePlusDays(1)

  await processReminders(reminderDate, summary)
  await processPreSessionBatteries(batteryDate, summary)

  return summary
}

/**
 * The reminder with a fresh link, while the client still has their intake or agreement to do
 * (CP-15). Null when nothing is left. If the link can't be made the ordinary reminder still
 * goes, because the appointment matters more than the forms.
 */
async function reminderWithForms(
  row: { appointmentId: string; clientId: string; practiceId: string; practitionerProfileId: string },
  variables: Record<string, string>,
  summary: AppointmentAutomationSummary
) {
  try {
    const forms = await loadFormsLeft(row.clientId, row.practiceId)
    if (forms.length === 0) return null
    const template = await getEmailTemplateByKey(row.practiceId, REMINDER_WITH_FORMS_TEMPLATE_KEY)
    if (!template) throw new UserMessage("appointment_reminder_forms template not found.")
    const link = await createBatteryInstance({
      clientId: row.clientId,
      practiceId: row.practiceId,
      practitionerProfileId: row.practitionerProfileId,
      assessmentCodes: forms,
      userId: null,
      appointmentId: row.appointmentId,
    })
    if (!link.ok) throw new UserMessage(link.error)
    return {
      template,
      assessmentAccessLinkId: link.assessmentAccessLinkId,
      bodies: buildResolvedEmailBodies(
        template.message,
        template.subject,
        link.link,
        { ...variables, outstanding_forms: formsLeftWords(forms), expiry_date: formatDate(link.expiresAt) },
        template.actionButtonLabel ?? DEFAULT_REMINDER_WITH_FORMS_BUTTON_LABEL
      ),
    }
  } catch (error) {
    logError("A reminder went without its forms link", error)
    summary.errors.push(
      `Reminder for appointment ${row.appointmentId} went without the forms link: ${messageForUser(error, "Unknown error")}`
    )
    return null
  }
}

async function processReminders(
  targetDate: string,
  summary: AppointmentAutomationSummary
) {
  const rows = await db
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
      clientFirstName: clients.firstName,
       clientPreferredName: clients.preferredName,
      commsOptOut: clients.commsOptOut,
      reminderOptOut: clients.reminderOptOut,
    })
    .from(appointments)
    .innerJoin(clients, eq(appointments.clientId, clients.clientId))
    .where(
      and(
        eq(appointments.appointmentDate, targetDate),
        inArray(appointments.status, [...ACTIVE_STATUSES]),
        isNull(appointments.reminderSentAt)
      )
    )

  const templateCache = new Map<string, EmailTemplateRow | null>()
  const emailContextCache = new Map<
    string,
    Awaited<ReturnType<typeof getQuestionnaireEmailContext>>
  >()

  for (const row of rows) {
    if (row.commsOptOut || row.reminderOptOut) {
      await logAppointmentAuditEvent(
        row.practiceId,
        row.clientId,
        row.appointmentId,
        "appointment.reminder_skipped",
        { reason: "opted_out" }
      )
      continue
    }

    const clientEmail = row.clientEmail?.trim()
    if (!clientEmail) {
      await logAppointmentAuditEvent(
        row.practiceId,
        row.clientId,
        row.appointmentId,
        "appointment.reminder_skipped",
        { reason: "no_email" }
      )
      continue
    }

    try {
      let template = templateCache.get(row.practiceId)
      if (template === undefined) {
        template = await getEmailTemplateByKey(
          row.practiceId,
          "appointment_reminder"
        )
        templateCache.set(row.practiceId, template)
      }

      if (!template) {
        summary.errors.push(
          `Reminder failed for appointment ${row.appointmentId}: appointment_reminder template not found.`
        )
        await logAppointmentAuditEvent(
          row.practiceId,
          row.clientId,
          row.appointmentId,
          "appointment.reminder_failed",
          { reason: "template_missing" }
        )
        continue
      }

      const contextCacheKey = `${row.practiceId}:${row.practitionerProfileId}`
      let emailContext = emailContextCache.get(contextCacheKey)
      if (emailContext === undefined) {
        emailContext = await getQuestionnaireEmailContext(
          row.practiceId,
          row.practitionerProfileId
        )
        emailContextCache.set(contextCacheKey, emailContext)
      }
      if (!emailContext) {
        summary.errors.push(
          `Reminder failed for appointment ${row.appointmentId}: practice or practitioner not found.`
        )
        await logAppointmentAuditEvent(
          row.practiceId,
          row.clientId,
          row.appointmentId,
          "appointment.reminder_failed",
          { reason: "practitioner_context_missing" }
        )
        continue
      }

      const variables = {
        client_first_name: clientNameToGreet({
          firstName: row.clientFirstName,
          preferredName: row.clientPreferredName,
        }),
        practice_name: emailContext.practiceName,
        practitioner_name: emailContext.practitionerName,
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
      const withForms = await reminderWithForms(row, variables, summary)
      const used = withForms?.template ?? template

      const sendResult = await sendClientEmail({
        practiceId: row.practiceId,
        clientId: row.clientId,
        practitionerProfileId: row.practitionerProfileId,
        userId: null,
        type: withForms ? REMINDER_WITH_FORMS_TEMPLATE_KEY : "appointment_reminder",
        to: clientEmail,
        cc: used.defaultCc,
        bcc: used.defaultBcc,
        ...(withForms?.bodies ?? buildResolvedPlainEmailBodies(template.message, template.subject, variables)),
        assessmentAccessLinkId: withForms?.assessmentAccessLinkId,
        about: {
          eventType: "appointment.reminder_sent",
          entityType: "appointment",
          entityId: row.appointmentId,
        },
        appointment: { appointmentId: row.appointmentId, sentColumn: "reminderSentAt" },
      })

      if (!sendResult.sent) {
        summary.errors.push(
          `Reminder failed for appointment ${row.appointmentId}: ${sendResult.error}`
        )
        await logAppointmentAuditEvent(
          row.practiceId,
          row.clientId,
          row.appointmentId,
          "appointment.reminder_failed",
          { error: sendResult.error }
        )
        continue
      }

      summary.reminders_sent += 1
    } catch (error) {
      const message = messageForUser(error, "Unknown error")
      summary.errors.push(
        `Reminder failed for appointment ${row.appointmentId}: ${message}`
      )
      await logAppointmentAuditEvent(
        row.practiceId,
        row.clientId,
        row.appointmentId,
        "appointment.reminder_failed",
        { error: message }
      )
    }
  }
}

async function processPreSessionBatteries(
  targetDate: string,
  summary: AppointmentAutomationSummary
) {
  const rows = await db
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
        eq(appointments.appointmentDate, targetDate),
        inArray(appointments.status, [...ACTIVE_STATUSES]),
        isNull(appointments.preSessionBatterySentAt)
      )
    )

  for (const row of rows) {
    const result = await sendPreSessionBatteryForAppointment(row, { userId: null })

    if (result.status === "sent") {
      summary.batteries_sent += 1
    } else if (result.status === "failed") {
      summary.errors.push(
        `Pre-session battery failed for appointment ${row.appointmentId}: ${result.error}`
      )
    }
    // "skipped" results are already audit-logged inside the function; nothing further to do.
  }
}

async function processElapsedAppointments(
  summary: AppointmentAutomationSummary
) {
  const todayStr = todayDateString()
  const bufferMs = 60 * 60_000 // 60 minutes after the appointment's own end time
  const now = new Date()

  const rows = await db
    .select({
      appointmentId: appointments.appointmentId,
      clientId: appointments.clientId,
      practiceId: appointments.practiceId,
      practitionerProfileId: appointments.practitionerProfileId,
      appointmentDate: appointments.appointmentDate,
      appointmentTime: appointments.appointmentTime,
      durationMinutes: appointments.durationMinutes,
      clientEmail: clients.email,
      commsOptOut: clients.commsOptOut,
      postSessionOptOut: clients.postSessionOptOut,
    })
    .from(appointments)
    .innerJoin(clients, eq(appointments.clientId, clients.clientId))
    .where(
      and(
        lte(appointments.appointmentDate, todayStr),
        inArray(appointments.status, ACTIVE_STATUSES)
      )
    )

  const elapsed = rows.filter((row) => {
    const endTime = appointmentEndTimeUtc(
      row.appointmentDate,
      row.appointmentTime,
      row.durationMinutes
    )
    return endTime.getTime() + bufferMs <= now.getTime()
  })

  if (elapsed.length === 0) {
    return
  }

  await db.transaction(async (tx) => {
    await tx
      .update(appointments)
      .set({ status: COMPLETED_STATUS, updatedAt: now })
      .where(
        inArray(
          appointments.appointmentId,
          elapsed.map((row) => row.appointmentId)
        )
      )

    await recordAudit(tx, 
      elapsed.map((row) => ({
        practiceId: row.practiceId,
        userId: null,
        clientId: row.clientId,
        eventType: "appointment.auto_completed",
        entityType: "appointment",
        entityId: row.appointmentId,
      }))
    )
  })

  summary.appointments_completed += elapsed.length

  const templateCache = new Map<string, EmailTemplateRow | null>()

  for (const row of elapsed) {
    if (row.commsOptOut || row.postSessionOptOut) {
      await logAppointmentAuditEvent(
        row.practiceId,
        row.clientId,
        row.appointmentId,
        "appointment.post_session_skipped",
        { reason: "opted_out" }
      )
      continue
    }

    const clientEmail = row.clientEmail?.trim()
    if (!clientEmail) {
      await logAppointmentAuditEvent(
        row.practiceId,
        row.clientId,
        row.appointmentId,
        "appointment.post_session_skipped",
        { reason: "no_email" }
      )
      continue
    }

    try {
      let template = templateCache.get(row.practiceId)
      if (template === undefined) {
        template = await getEmailTemplateByKey(row.practiceId, "post_session")
        templateCache.set(row.practiceId, template)
      }

      if (!template) {
        summary.errors.push(
          `Post-session feedback failed for appointment ${row.appointmentId}: post_session template not found.`
        )
        await logAppointmentAuditEvent(
          row.practiceId,
          row.clientId,
          row.appointmentId,
          "appointment.post_session_failed",
          { reason: "template_missing" }
        )
        continue
      }

      const linkResult = await createAssessmentLink({
        clientId: row.clientId,
        practiceId: row.practiceId,
        practitionerProfileId: row.practitionerProfileId,
        assessmentCode: "PSF",
        userId: null,
        appointmentId: row.appointmentId,
      })

      if (!linkResult.ok) {
        summary.errors.push(
          `Post-session feedback failed for appointment ${row.appointmentId}: ${linkResult.error}`
        )
        await logAppointmentAuditEvent(
          row.practiceId,
          row.clientId,
          row.appointmentId,
          "appointment.post_session_failed",
          { error: linkResult.error }
        )
        continue
      }

      const { subject, htmlBody, textBody } = buildResolvedEmailBodies(
        template.message,
        template.subject,
        linkResult.link,
        linkResult.templateVariables,
        template.actionButtonLabel ?? "Share Feedback"
      )

      const sendResult = await sendClientEmail({
        practiceId: row.practiceId,
        clientId: row.clientId,
        practitionerProfileId: row.practitionerProfileId,
        userId: null,
        type: "post_session",
        to: clientEmail,
        cc: template.defaultCc,
        bcc: template.defaultBcc,
        subject,
        htmlBody,
        textBody,
        assessmentAccessLinkId: linkResult.assessmentAccessLinkId,
        about: {
          eventType: "appointment.post_session_sent",
          entityType: "appointment",
          entityId: row.appointmentId,
        },
        appointment: { appointmentId: row.appointmentId, sentColumn: "postSessionSentAt" },
      })

      if (!sendResult.sent) {
        summary.errors.push(
          `Post-session feedback failed for appointment ${row.appointmentId}: ${sendResult.error}`
        )
        await logAppointmentAuditEvent(
          row.practiceId,
          row.clientId,
          row.appointmentId,
          "appointment.post_session_failed",
          { error: sendResult.error }
        )
        continue
      }

      summary.post_session_sent += 1
    } catch (error) {
      const message =
        messageForUser(error, "Post-session feedback failed.")
      summary.errors.push(
        `Post-session feedback failed for appointment ${row.appointmentId}: ${message}`
      )
    }
  }
}
