"use server"

import { revalidatePath } from "next/cache"

import { requirePractitionerContext } from "@/lib/auth"
import { runDelete } from "@/lib/delete/run-delete"
import {
  ensureMedicalContact,
  updateMedicalContact,
} from "@/lib/medical-contacts/mutations"
import { couldNot } from "@/lib/ui/message-words"

export type MedicalContactFormState = {
  error?: string
  success?: boolean
  medicalContactId?: string
}

function refresh(clientId: string) {
  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/edit`)
  revalidatePath(`/clients/${clientId}/background`)
  revalidatePath(`/clients/${clientId}/background/interview`)
}

export async function addMedicalContactAction(
  clientId: string,
  _prev: MedicalContactFormState,
  formData: FormData
): Promise<MedicalContactFormState> {
  const context = await requirePractitionerContext()
  const professionalId = String(formData.get("professional_id") ?? "").trim()
  const notes = String(formData.get("notes") ?? "").trim() || null
  const isMain = formData.get("is_main") === "on"

  if (!professionalId) {
    return { error: "Choose a professional." }
  }

  const result = await ensureMedicalContact({
    clientId,
    practiceId: context.practiceId,
    userId: context.userId,
    professionalId,
    isMain,
    notes,
  })
  if (result.error) return { error: result.error }

  refresh(clientId)
  return { success: true, medicalContactId: result.medicalContactId }
}

export async function updateMedicalContactAction(
  clientId: string,
  medicalContactId: string,
  _prev: MedicalContactFormState,
  formData: FormData
): Promise<MedicalContactFormState> {
  const context = await requirePractitionerContext()
  const notes = String(formData.get("notes") ?? "").trim() || null
  const isMain = formData.get("is_main") === "on"

  const result = await updateMedicalContact({
    clientId,
    practiceId: context.practiceId,
    userId: context.userId,
    medicalContactId,
    isMain,
    notes,
  })
  if (result.error) return { error: result.error }

  refresh(clientId)
  return { success: true, medicalContactId }
}

export async function deleteMedicalContactAction(medicalContactId: string, practiceId: string) {
  const result = await runDelete({
    kind: "medical_contact",
    id: medicalContactId,
    practiceId,
    unable: couldNot("delete", "the treating professional"),
  })
  if (result.success && result.clientId) refresh(result.clientId)
  return result
}

/** Puts a professional on the client's list of treating professionals (used from a History medication). */
export async function ensureMedicalContactAction(
  clientId: string,
  professionalId: string
): Promise<MedicalContactFormState> {
  const context = await requirePractitionerContext()
  const result = await ensureMedicalContact({
    clientId,
    practiceId: context.practiceId,
    userId: context.userId,
    professionalId,
  })
  if (result.error) return { error: result.error }
  refresh(clientId)
  return { success: true, medicalContactId: result.medicalContactId }
}
