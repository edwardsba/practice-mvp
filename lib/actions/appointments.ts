"use server"

import { and, eq } from "drizzle-orm"

import { getActiveClients } from "@/app/clients/actions"
import { getPractitionerProfile } from "@/app/practitioner/actions"
import { clients } from "@/db/schema"
import { getMemberships } from "@/lib/actions/practitioner-practice"
import { loadAppointmentForPractice } from "@/lib/appointments/load"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { loadSessionNoteForAppointment } from "@/lib/session-notes/load"

export type AppointmentFormContext = {
  clients: Array<{
    clientId: string
    firstName: string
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
  return { appointment, linkedSessionNote }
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
  emailMatches: Array<{ firstName: string; lastName: string }>
  phoneMatches: Array<{ firstName: string; lastName: string }>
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
      lastName: clients.lastName,
      email: clients.email,
      phone: clients.phone,
    })
    .from(clients)
    .where(
      and(eq(clients.practiceId, context.practiceId), eq(clients.isActive, true))
    )

  const emailMatches: Array<{ firstName: string; lastName: string }> = []
  const phoneMatches: Array<{ firstName: string; lastName: string }> = []

  for (const row of rows) {
    if (excludeClientId && row.clientId === excludeClientId) continue
    if (emailNeedle && emailKey(row.email) === emailNeedle) {
      emailMatches.push({ firstName: row.firstName, lastName: row.lastName })
    }
    if (phoneNeedle && phoneDigits(row.phone) === phoneNeedle) {
      phoneMatches.push({ firstName: row.firstName, lastName: row.lastName })
    }
  }

  return { emailMatches, phoneMatches }
}
