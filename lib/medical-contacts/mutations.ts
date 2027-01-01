import "server-only"

import { and, eq } from "drizzle-orm"

import {
  clientBackgrounds,
  clientEventRecords,
  clientMedicalContacts,
} from "@/db/schema"
import { recordAudit } from "@/lib/audit/record"
import { toEvent } from "@/lib/client-background/map"
import { sanitizeMedicationSupervision } from "@/lib/client-background/medication"
import { db } from "@/lib/db"
import {
  MEDICAL_CONTACT_IN_USE_MESSAGE,
  MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE,
  medicalContactSupervisesHistoryMedication,
} from "@/lib/medical-contacts/rules"
import { missingFromPractice } from "@/lib/practice/in-practice"

/** Ensure a professional is on the client's treating professionals list; return the row id. */
export async function ensureMedicalContact(input: {
  clientId: string
  practiceId: string
  userId: string
  professionalId: string
  isMain?: boolean
  notes?: string | null
}): Promise<{ medicalContactId: string; created: boolean; error?: string }> {
  const missing = await missingFromPractice(input.practiceId, {
    client: input.clientId,
    professional: input.professionalId,
  })
  if (missing) return { medicalContactId: "", created: false, error: missing }

  const [existing] = await db
    .select({
      medicalContactId: clientMedicalContacts.medicalContactId,
    })
    .from(clientMedicalContacts)
    .where(
      and(
        eq(clientMedicalContacts.clientId, input.clientId),
        eq(clientMedicalContacts.practiceId, input.practiceId),
        eq(clientMedicalContacts.professionalId, input.professionalId)
      )
    )
    .limit(1)

  if (existing) {
    if (input.isMain) {
      await setMainMedicalContact({
        clientId: input.clientId,
        practiceId: input.practiceId,
        userId: input.userId,
        medicalContactId: existing.medicalContactId,
      })
    }
    return { medicalContactId: existing.medicalContactId, created: false }
  }

  const now = new Date()
  let medicalContactId = ""

  await db.transaction(async (tx) => {
    if (input.isMain) {
      await tx
        .update(clientMedicalContacts)
        .set({ isMain: false, updatedAt: now })
        .where(
          and(
            eq(clientMedicalContacts.clientId, input.clientId),
            eq(clientMedicalContacts.practiceId, input.practiceId)
          )
        )
    }

    const [created] = await tx
      .insert(clientMedicalContacts)
      .values({
        clientId: input.clientId,
        practiceId: input.practiceId,
        professionalId: input.professionalId,
        isMain: Boolean(input.isMain),
        notes: input.notes?.trim() || null,
        updatedAt: now,
      })
      .returning({ medicalContactId: clientMedicalContacts.medicalContactId })

    medicalContactId = created.medicalContactId

    await recordAudit(tx, {
      practiceId: input.practiceId,
      userId: input.userId,
      clientId: input.clientId,
      eventType: "client_medical_contact.created",
      entityType: "client_medical_contact",
      entityId: created.medicalContactId,
    })
  })

  return { medicalContactId, created: true }
}

export async function setMainMedicalContact(input: {
  clientId: string
  practiceId: string
  userId: string
  medicalContactId: string
}): Promise<{ error?: string }> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ medicalContactId: clientMedicalContacts.medicalContactId })
      .from(clientMedicalContacts)
      .where(
        and(
          eq(clientMedicalContacts.medicalContactId, input.medicalContactId),
          eq(clientMedicalContacts.clientId, input.clientId),
          eq(clientMedicalContacts.practiceId, input.practiceId)
        )
      )
      .limit(1)
    if (!target) return { error: "Treating professional not found." }

    await tx
      .update(clientMedicalContacts)
      .set({ isMain: false, updatedAt: now })
      .where(
        and(
          eq(clientMedicalContacts.clientId, input.clientId),
          eq(clientMedicalContacts.practiceId, input.practiceId)
        )
      )

    await tx
      .update(clientMedicalContacts)
      .set({ isMain: true, updatedAt: now })
      .where(eq(clientMedicalContacts.medicalContactId, input.medicalContactId))

    await recordAudit(tx, {
      practiceId: input.practiceId,
      userId: input.userId,
      clientId: input.clientId,
      eventType: "client_medical_contact.updated",
      entityType: "client_medical_contact",
      entityId: input.medicalContactId,
    })

    return {}
  })
}

export async function updateMedicalContact(input: {
  clientId: string
  practiceId: string
  userId: string
  medicalContactId: string
  isMain: boolean
  notes: string | null
}): Promise<{ error?: string }> {
  const now = new Date()
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ medicalContactId: clientMedicalContacts.medicalContactId })
      .from(clientMedicalContacts)
      .where(
        and(
          eq(clientMedicalContacts.medicalContactId, input.medicalContactId),
          eq(clientMedicalContacts.clientId, input.clientId),
          eq(clientMedicalContacts.practiceId, input.practiceId)
        )
      )
      .limit(1)
    if (!target) return { error: "Treating professional not found." }

    if (input.isMain) {
      await tx
        .update(clientMedicalContacts)
        .set({ isMain: false, updatedAt: now })
        .where(
          and(
            eq(clientMedicalContacts.clientId, input.clientId),
            eq(clientMedicalContacts.practiceId, input.practiceId)
          )
        )
    }

    await tx
      .update(clientMedicalContacts)
      .set({
        isMain: input.isMain,
        notes: input.notes?.trim() || null,
        updatedAt: now,
      })
      .where(eq(clientMedicalContacts.medicalContactId, input.medicalContactId))

    await recordAudit(tx, {
      practiceId: input.practiceId,
      userId: input.userId,
      clientId: input.clientId,
      eventType: "client_medical_contact.updated",
      entityType: "client_medical_contact",
      entityId: input.medicalContactId,
    })

    return {}
  })
}

/** The same checks Delete uses before a client's contact can be removed. */
export async function medicalContactRemovalBlock(input: {
  clientId: string
  practiceId: string
  professionalId: string
  executor?: typeof db
}): Promise<string | null> {
  const executor = input.executor ?? db
  const [bg] = await executor
    .select({ medicationJson: clientBackgrounds.medicationJson })
    .from(clientBackgrounds)
    .where(
      and(
        eq(clientBackgrounds.clientId, input.clientId),
        eq(clientBackgrounds.practiceId, input.practiceId)
      )
    )
    .limit(1)
  const contactIds = await executor
    .select({ professionalId: clientMedicalContacts.professionalId })
    .from(clientMedicalContacts)
    .where(
      and(
        eq(clientMedicalContacts.clientId, input.clientId),
        eq(clientMedicalContacts.practiceId, input.practiceId)
      )
    )
  const medication = sanitizeMedicationSupervision(
    bg?.medicationJson,
    contactIds.map((row) => row.professionalId)
  )
  if (
    medication.takingMedication === "yes" &&
    medication.supervisingProfessionalId === input.professionalId
  ) {
    return MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE
  }

  const eventRows = await executor
    .select()
    .from(clientEventRecords)
    .where(
      and(
        eq(clientEventRecords.clientId, input.clientId),
        eq(clientEventRecords.practiceId, input.practiceId),
        eq(clientEventRecords.eventType, "medication")
      )
    )
  const events = eventRows.map((row) => toEvent(row))
  if (medicalContactSupervisesHistoryMedication(events, input.professionalId)) {
    return MEDICAL_CONTACT_IN_USE_MESSAGE
  }
  return null
}

export async function deleteMedicalContact(input: {
  clientId: string
  practiceId: string
  userId: string
  medicalContactId: string
  executor?: typeof db
}): Promise<{ error?: string }> {
  const { deleteRecord } = await import("@/lib/delete/delete-record")
  const run = async (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => {
    const result = await deleteRecord(
      {
        kind: "medical_contact",
        id: input.medicalContactId,
        practiceId: input.practiceId,
        userId: input.userId,
        clientId: input.clientId,
      },
      tx
    )
    if (result.blockedReason) return { error: result.blockedReason }
    if (!result.success) return { error: result.error ?? "Treating professional not found." }
    return {}
  }
  if (input.executor && input.executor !== db) {
    return run(input.executor as unknown as Parameters<Parameters<typeof db.transaction>[0]>[0])
  }
  return db.transaction((tx) => run(tx))
}
