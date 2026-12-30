"use server"

import { and, eq, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { clients } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { requirePractitionerContext } from "@/lib/auth"
import { loadClientBackground } from "@/lib/client-background/load"
import { emptyIdentity } from "@/lib/client-background/types"
import { readContactFormData } from "@/lib/clients/contact-form-data"
import { db } from "@/lib/db"
import { todayDateString } from "@/lib/dates/practice-time"
import { runDelete } from "@/lib/delete/run-delete"
import { couldNot } from "@/lib/ui/message-words"
import { rowsAsked, rowsInAll, searchIn, type ListAsk } from "@/lib/lists/search"

export type ClientFormState = {
  error?: string
  success?: boolean
  clientId?: string
}

export async function getActiveClients(ask?: ListAsk) {
  const context = await requirePractitionerContext()
  const today = todayDateString()

  return db
    .select({
      rowsInAll,
      clientId: clients.clientId,
      firstName: clients.firstName, preferredName: clients.preferredName,
      lastName: clients.lastName,
      email: clients.email,
      phone: clients.phone,
      dateOfBirth: clients.dateOfBirth,
      clientStatus: clients.clientStatus,
      nextAppointmentDate: sql<string | null>`(
        SELECT a.appointment_date
        FROM appointments a
        WHERE a.client_id = ${clients.clientId}
          AND a.appointment_date >= ${today}
          AND a.status != 'cancelled'
        ORDER BY a.appointment_date ASC, a.appointment_time ASC
        LIMIT 1
      )`.as("next_appointment_date"),
      nextAppointmentTime: sql<string | null>`(
        SELECT a.appointment_time
        FROM appointments a
        WHERE a.client_id = ${clients.clientId}
          AND a.appointment_date >= ${today}
          AND a.status != 'cancelled'
        ORDER BY a.appointment_date ASC, a.appointment_time ASC
        LIMIT 1
      )`.as("next_appointment_time"),
    })
    .from(clients)
    .where(
      and(
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true),
        searchIn(ask?.search, clients.firstName, clients.preferredName, clients.lastName)
      )
    )
    .orderBy(clients.lastName, clients.firstName, clients.clientId)
    .limit(rowsAsked(ask))
}

export async function createClient(
  _prevState: ClientFormState,
  formData: FormData
): Promise<ClientFormState> {
  const context = await requirePractitionerContext()

  const parsed = readContactFormData(formData)
  if ("error" in parsed) {
    return { error: parsed.error }
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(clients)
      .values({
        practiceId: context.practiceId,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        preferredName: parsed.preferredName,
        email: parsed.email,
        phone: parsed.phone,
        dateOfBirth: parsed.dateOfBirth,
        address: parsed.address,
        commsOptOut: parsed.commsOptOut,
        reminderOptOut: parsed.reminderOptOut,
        preSessionOptOut: parsed.preSessionOptOut,
        postSessionOptOut: parsed.postSessionOptOut,
        adminCommsOptOut: parsed.adminCommsOptOut,
        onlineBookingPermitted: parsed.onlineBookingPermitted,
      })
      .returning({ clientId: clients.clientId })
    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId: row.clientId,
      eventType: "client.created",
      entityType: "client",
      entityId: row.clientId,
    })
    return row
  })

  revalidatePath("/clients")
  return { success: true, clientId: created.clientId }
}

export async function getClientRecordDetails(clientId: string) {
  const context = await requirePractitionerContext()
  const [client] = await db
    .select()
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, context.practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)

  if (!client) return null

  const background = await loadClientBackground(clientId, context.practiceId)

  return {
    clientId,
    firstName: client.firstName,
    preferredName: client.preferredName,
    lastName: client.lastName,
    contact: {
      firstName: client.firstName,
      preferredName: client.preferredName,
      lastName: client.lastName,
      dateOfBirth: client.dateOfBirth,
      email: client.email,
      phone: client.phone,
      address: client.address,
      commsOptOut: client.commsOptOut,
      reminderOptOut: client.reminderOptOut,
      preSessionOptOut: client.preSessionOptOut,
      postSessionOptOut: client.postSessionOptOut,
      adminCommsOptOut: client.adminCommsOptOut,
      onlineBookingPermitted: client.onlineBookingPermitted,
    },
    identity: background?.demographics.identity ?? emptyIdentity(),
  }
}

export async function deleteClient(
  clientId: string,
  options?: { deletionReason?: string; acknowledgeReports?: boolean }
): Promise<{
  success?: boolean
  error?: string
  blockedReason?: string
  hasReports?: boolean
}> {
  const result = await runDelete({
    kind: "client",
    id: clientId,
    acknowledgeExtra: options?.acknowledgeReports,
    deletionReason: options?.deletionReason,
    unable: couldNot("delete", "the client"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason, hasReports: result.hasReports }
  if (!result.success) return { error: result.error ?? couldNot("delete", "the client") }

  revalidatePath("/clients")
  revalidatePath(`/clients/${clientId}`)
  redirect("/clients")
}
