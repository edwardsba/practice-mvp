"use server"

import { and, eq, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { clients } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { loadClientBackground } from "@/lib/client-background/load"
import { emptyIdentity } from "@/lib/client-background/types"
import { readContactFormData } from "@/lib/clients/contact-form-data"
import { db } from "@/lib/db"
import { todayDateString } from "@/lib/dates/practice-time"
import {
  countActiveAppointments,
  countActiveClaims,
  countActiveCrisisPlans,
  countActiveFundingApprovalsForClient,
  countActiveTreatmentPlans,
  countNonFinalisedSessionNotes,
  countSimpleReports,
  logDeleteAuditEvent,
  performSoftDelete,
  verifyClientInPractice,
} from "@/lib/delete/delete-utils"

export type ClientFormState = {
  error?: string
  success?: boolean
  clientId?: string
}

export async function getActiveClients() {
  const context = await requirePractitionerContext()
  const today = todayDateString()

  return db
    .select({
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
        eq(clients.isActive, true)
      )
    )
    .orderBy(clients.lastName, clients.firstName)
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

  const [created] = await db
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

export async function getClientDeleteStatus(clientId: string) {
  const context = await requirePractitionerContext()

  if (!(await verifyClientInPractice(clientId, context.practiceId))) {
    return { blockedReason: "Client not found." }
  }

  const appointmentCount = await countActiveAppointments(
    clientId,
    context.practiceId
  )
  if (appointmentCount > 0) {
    return {
      blockedReason: `Cannot delete: client has ${appointmentCount} active appointments.`,
    }
  }

  const sessionNoteCount = await countNonFinalisedSessionNotes(
    clientId,
    context.practiceId
  )
  if (sessionNoteCount > 0) {
    return {
      blockedReason: `Cannot delete: client has ${sessionNoteCount} non-finalised session notes.`,
    }
  }

  const approvalCount = await countActiveFundingApprovalsForClient(
    clientId,
    context.practiceId
  )
  if (approvalCount > 0) {
    return {
      blockedReason: `Cannot delete: client has ${approvalCount} active funding approvals.`,
    }
  }

  const crisisPlanCount = await countActiveCrisisPlans(
    clientId,
    context.practiceId
  )
  if (crisisPlanCount > 0) {
    return {
      blockedReason: `Cannot delete: client has ${crisisPlanCount} active crisis plans.`,
    }
  }

  const treatmentPlanCount = await countActiveTreatmentPlans(
    clientId,
    context.practiceId
  )
  if (treatmentPlanCount > 0) {
    return {
      blockedReason: `Cannot delete: client has ${treatmentPlanCount} active treatment plans.`,
    }
  }

  const claimCount = await countActiveClaims(clientId, context.practiceId)
  if (claimCount > 0) {
    return {
      blockedReason: `Cannot delete: client has ${claimCount} active claims.`,
    }
  }

  const reportCount = await countSimpleReports(clientId, context.practiceId)
  if (reportCount > 0) {
    return { requiresReportConfirmation: true }
  }

  return {}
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
  const context = await requirePractitionerContext()
  const status = await getClientDeleteStatus(clientId)

  if (status.blockedReason) {
    return { blockedReason: status.blockedReason }
  }

  if (status.requiresReportConfirmation && !options?.acknowledgeReports) {
    return {
      hasReports: true,
      blockedReason:
        "Extra confirmation required: this client has reports on file.",
    }
  }

  if (!(await verifyClientInPractice(clientId, context.practiceId))) {
    return { error: "Client not found." }
  }

  const result = await performSoftDelete({
    table: clients,
    id: clientId,
    idField: clients.clientId,
    practiceId: context.practiceId,
    practiceIdField: clients.practiceId,
  })

  if (!result.success) {
    return { error: result.error ?? "Unable to delete client." }
  }

  await logDeleteAuditEvent({
    practiceId: context.practiceId,
    userId: context.userId,
    clientId,
    eventType: "client.deleted",
    entityType: "client",
    entityId: clientId,
    deletionReason: options?.deletionReason,
  })

  revalidatePath("/clients")
  revalidatePath(`/clients/${clientId}`)
  redirect("/clients")
}
