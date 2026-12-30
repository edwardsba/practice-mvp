"use server"

import { eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"

import { clients } from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { requirePractitionerContext } from "@/lib/auth"
import { readContactFormData } from "@/lib/clients/contact-form-data"
import { db } from "@/lib/db"
import { clientInPractice } from "@/lib/practice/in-practice"

export type UpdateClientFormState = {
  error?: string
  success?: boolean
}

function revalidateClientPaths(clientId: string) {
  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/edit`)
  revalidatePath(`/clients/${clientId}/background/interview`)
  revalidatePath("/clients")
}

/** Contact details, communication preferences, and optional notes in one update. */
export async function updateClientContactDetails(
  clientId: string,
  includeNotes: boolean,
  _prevState: UpdateClientFormState,
  formData: FormData
): Promise<UpdateClientFormState> {
  const context = await requirePractitionerContext()

  const parsed = readContactFormData(formData)
  if ("error" in parsed) {
    return { error: parsed.error }
  }
  const {
    firstName,
    lastName,
    preferredName,
    email,
    phone,
    dateOfBirth,
    address,
    commsOptOut,
    reminderOptOut,
    preSessionOptOut,
    postSessionOptOut,
    adminCommsOptOut,
    onlineBookingPermitted,
  } = parsed

  const existing = await clientInPractice(clientId, context.practiceId)
  if (!existing) {
    return { error: "Client not found." }
  }

  const now = new Date()

  const notes = includeNotes
    ? String(formData.get("notes") ?? "").trim() || null
    : undefined

  await db.transaction(async (tx) => {
    await tx
      .update(clients)
      .set({
        firstName,
        lastName,
        preferredName,
        email,
        phone,
        address,
        dateOfBirth,
        commsOptOut,
        reminderOptOut,
        preSessionOptOut,
        postSessionOptOut,
        adminCommsOptOut,
        onlineBookingPermitted,
        updatedAt: now,
        ...(notes !== undefined ? { notes } : {}),
      })
      .where(eq(clients.clientId, clientId))

    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId,
      eventType: "client.updated",
      entityType: "client",
      entityId: clientId,
    })
  })

  revalidateClientPaths(clientId)

  return { success: true }
}
