"use server"

import { and, eq, sql } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { clientEmergencyContacts } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { verifyClientInPractice } from "@/lib/crisis-plans/load"
import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { runDelete } from "@/lib/delete/run-delete"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"
import { couldNot, enter } from "@/lib/ui/message-words"

export type EmergencyContactFormState = {
  error?: string
  success?: boolean
}

function parseContactForm(formData: FormData) {
  const role = String(formData.get("role") ?? "").trim() || null
  const name = String(formData.get("name") ?? "").trim()
  const phone = String(formData.get("phone") ?? "").trim() || null
  const email = String(formData.get("email") ?? "").trim() || null

  if (!name) {
    throw new UserMessage(enter("a name"))
  }

  return { role, name, phone, email }
}

export async function createEmergencyContact(
  clientId: string,
  _prevState: EmergencyContactFormState,
  formData: FormData
): Promise<EmergencyContactFormState> {
  const context = await requirePractitionerContext()
  const client = await verifyClientInPractice(clientId, context.practiceId)

  if (!client) {
    return { error: "Client not found." }
  }

  let values
  try {
    values = parseContactForm(formData)
  } catch (error) {
    return {
      error: messageForUser(error, "Invalid contact details."),
    }
  }

  const now = new Date()

  try {
    await db.transaction(async (tx) => {
      const [maxOrder] = await tx
        .select({
          max: sql<number>`coalesce(max(${clientEmergencyContacts.displayOrder}), -1)`,
        })
        .from(clientEmergencyContacts)
        .where(
          and(
            eq(clientEmergencyContacts.clientId, clientId),
            eq(clientEmergencyContacts.practiceId, context.practiceId)
          )
        )

      const [created] = await tx
        .insert(clientEmergencyContacts)
        .values({
          clientId,
          practiceId: context.practiceId,
          ...values,
          displayOrder: (maxOrder?.max ?? -1) + 1,
          updatedAt: now,
        })
        .returning({ contactId: clientEmergencyContacts.contactId })

      await recordAudit(tx, {
        practiceId: context.practiceId,
        userId: context.userId,
        clientId,
        eventType: "emergency_contact.created",
        entityType: "client_emergency_contact",
        entityId: created.contactId,
      })
    })
  } catch {
    return { error: couldNot("save", "the emergency contact") }
  }

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/edit`)
  return { success: true }
}

export async function updateEmergencyContact(
  clientId: string,
  contactId: string,
  _prevState: EmergencyContactFormState,
  formData: FormData
): Promise<EmergencyContactFormState> {
  const context = await requirePractitionerContext()
  const client = await verifyClientInPractice(clientId, context.practiceId)

  if (!client) {
    return { error: "Client not found." }
  }

  let values
  try {
    values = parseContactForm(formData)
  } catch (error) {
    return {
      error: messageForUser(error, "Invalid contact details."),
    }
  }

  const now = new Date()

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(clientEmergencyContacts)
      .set({ ...values, updatedAt: now })
      .where(
        and(
          eq(clientEmergencyContacts.contactId, contactId),
          eq(clientEmergencyContacts.clientId, clientId),
          eq(clientEmergencyContacts.practiceId, context.practiceId)
        )
      )
      .returning({ contactId: clientEmergencyContacts.contactId })

    if (!row) return null

    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId,
      eventType: "emergency_contact.updated",
      entityType: "client_emergency_contact",
      entityId: row.contactId,
    })
    return row
  })

  if (!updated) {
    return { error: "Emergency contact not found." }
  }

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/edit`)
  return { success: true }
}

export async function deleteEmergencyContact(
  clientId: string,
  contactId: string
): Promise<EmergencyContactFormState> {
  const result = await runDelete({
    kind: "emergency_contact",
    id: contactId,
    clientId,
    unable: couldNot("delete", "the emergency contact"),
  })
  if (result.blockedReason) return { error: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? "Emergency contact not found." }
  }

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/edit`)
  return { success: true }
}
