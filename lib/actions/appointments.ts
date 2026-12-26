"use server"

import { and, eq } from "drizzle-orm"

import { getActiveClients } from "@/app/clients/actions"
import { getPractitionerProfile } from "@/app/practitioner/actions"
import { clients } from "@/db/schema"
import { getMemberships } from "@/lib/actions/practitioner-practice"
import {
  isClientsFirstAppointment,
  loadAppointmentEmailTemplateVariables,
  welcomeEmailSentAt,
} from "@/lib/appointments/first-appointment"
import { loadAppointmentForPractice } from "@/lib/appointments/load"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { buildTemplateVariablesFromLinkResponse } from "@/lib/email/link-response"
import { getQuestionnaireEmailContext } from "@/lib/email/practitioner-context"
import { loadSessionNoteForAppointment } from "@/lib/session-notes/load"

function estimatedLinkExpiry(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
}

export type AppointmentFormContext = {
  clients: Array<{
    clientId: string
    firstName: string
    preferredName: string | null
    lastName: string
  }>
  practiceMemberships: Array<{
    membershipId: string
    practiceName: string
  }>
  availabilityBlocks: Array<{
    dayOfWeek: number
    startTime: string
    endTime: string
    mode: string
  }>
  timeIntervalMinutes: number
}

export async function getAppointmentDetails(appointmentId: string) {
  const context = await requirePractitionerContext()
  const [appointment, linkedSessionNote] = await Promise.all([
    loadAppointmentForPractice(appointmentId, context.practiceId),
    loadSessionNoteForAppointment(appointmentId, context.practiceId),
  ])
  if (!appointment) return null

  const [isFirstAppointment, welcomeSentAt, emailContext] = await Promise.all([
    isClientsFirstAppointment(appointmentId, context.practiceId),
    welcomeEmailSentAt(appointment.clientId, context.practiceId),
    getQuestionnaireEmailContext(
      context.practiceId,
      appointment.practitionerProfileId
    ),
  ])

  const templateVariables = emailContext
    ? buildTemplateVariablesFromLinkResponse({
        clientFirstName: appointment.clientFirstName,
        clientPreferredName: appointment.clientPreferredName,
        practiceName: emailContext.practiceName,
        practitionerName: emailContext.practitionerName,
        expiresAt: estimatedLinkExpiry(),
      })
    : null

  return {
    appointment,
    linkedSessionNote,
    isFirstAppointment,
    welcomeEmailSentAt: welcomeSentAt,
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    templateVariables,
  }
}

export async function getAppointmentEmailTemplateVariables(
  appointmentId: string
) {
  const context = await requirePractitionerContext()
  return loadAppointmentEmailTemplateVariables(
    appointmentId,
    context.practiceId
  )
}

export async function getAppointmentFormContext(): Promise<AppointmentFormContext> {
  const context = await requirePractitionerContext()
  const [activeClients, memberships, profile] = await Promise.all([
    getActiveClients(),
    getMemberships(context.practitionerProfileId),
    getPractitionerProfile(),
  ])

  return {
    clients: activeClients.map((client) => ({
      clientId: client.clientId,
      firstName: client.firstName,
      preferredName: client.preferredName,
      lastName: client.lastName,
    })),
    practiceMemberships: memberships.map((membership) => ({
      membershipId: membership.membershipId,
      practiceName: membership.practiceName,
    })),
    availabilityBlocks: memberships.flatMap((membership) =>
      membership.availabilityBlocks.map((block) => ({
        dayOfWeek: block.dayOfWeek,
        startTime: block.startTime,
        endTime: block.endTime,
        mode: block.mode,
      }))
    ),
    timeIntervalMinutes: profile?.calendarIntervalMinutes ?? 30,
  }
}

function emailKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase()
}

function phoneDigits(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "")
}

export async function findClientsWithSameContact({
  email,
  phone,
  excludeClientId,
}: {
  email?: string | null
  phone?: string | null
  excludeClientId?: string
}): Promise<{
  emailMatches: Array<{ firstName: string; preferredName: string | null; lastName: string }>
  phoneMatches: Array<{ firstName: string; preferredName: string | null; lastName: string }>
}> {
  const context = await requirePractitionerContext()
  const emailNeedle = emailKey(email)
  const phoneNeedle = phoneDigits(phone)

  if (!emailNeedle && !phoneNeedle) {
    return { emailMatches: [], phoneMatches: [] }
  }

  const rows = await db
    .select({
      clientId: clients.clientId,
      firstName: clients.firstName,
      lastName: clients.lastName, preferredName: clients.preferredName,
      email: clients.email,
      phone: clients.phone,
    })
    .from(clients)
    .where(
      and(eq(clients.practiceId, context.practiceId), eq(clients.isActive, true))
    )

  const emailMatches: Array<{ firstName: string; preferredName: string | null; lastName: string }> = []
  const phoneMatches: Array<{ firstName: string; preferredName: string | null; lastName: string }> = []

  for (const row of rows) {
    if (excludeClientId && row.clientId === excludeClientId) continue
    if (emailNeedle && emailKey(row.email) === emailNeedle) {
      emailMatches.push({ firstName: row.firstName, preferredName: row.preferredName, lastName: row.lastName })
    }
    if (phoneNeedle && phoneDigits(row.phone) === phoneNeedle) {
      phoneMatches.push({ firstName: row.firstName, preferredName: row.preferredName, lastName: row.lastName })
    }
  }

  return { emailMatches, phoneMatches }
}
