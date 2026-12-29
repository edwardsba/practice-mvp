"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"

import { pdfToPreview } from "@/lib/pdf/send-pdf"
import { requirePractitionerContext } from "@/lib/auth"
import { rangeError } from "@/lib/dates/range"
import { commitTreatmentPlan } from "@/lib/treatment-plans/commit"
import { generateTreatmentPlanPdf } from "@/lib/treatment-plans/generate-pdf"
import { afterSaveHref, type AfterSave } from "@/lib/ui/after-save"
import { couldNot } from "@/lib/ui/message-words"
import {
  loadTreatmentPlanForPractice,
  verifyClientInPractice,
} from "@/lib/treatment-plans/load"
import {
  formValuesToDbColumns,
  parseTreatmentPlanFormData,
  suicideAttemptYearErrorFromForm,
  suicideAttemptYearErrorFromValues,
} from "@/lib/treatment-plans/parse-form"
import type { TreatmentPlanFormValues, TreatmentPlanRow } from "@/lib/treatment-plans/types"
import { runDelete } from "@/lib/delete/run-delete"

export type TreatmentPlanFormState = {
  error?: string
}

export type PreviewTreatmentPlanState = {
  error?: string
  pdfBase64?: string
  valuesJson?: string
}

export async function previewTreatmentPlan(
  clientId: string,
  sourcePlanId: string | null,
  _prevState: PreviewTreatmentPlanState,
  formData: FormData
): Promise<PreviewTreatmentPlanState> {
  const context = await requirePractitionerContext()
  const client = await verifyClientInPractice(clientId, context.practiceId)

  if (!client) {
    return { error: "Client not found." }
  }

  const missingYear = suicideAttemptYearErrorFromForm(formData)
  if (missingYear) {
    return { error: missingYear }
  }
  const values = parseTreatmentPlanFormData(formData)
  const invalidRange = rangeError(values.startDate, values.endDate)
  if (invalidRange) {
    return { error: invalidRange }
  }
  const columns = formValuesToDbColumns(values)

  let nextVersion = 1
  if (sourcePlanId) {
    const sourcePlan = await loadTreatmentPlanForPractice(
      sourcePlanId,
      clientId,
      context.practiceId
    )
    if (!sourcePlan) {
      return { error: "Treatment plan not found." }
    }
    nextVersion = sourcePlan.versionNumber + 1
  }

  const previewRow: TreatmentPlanRow = {
    treatmentPlanId: sourcePlanId ?? "preview",
    clientId,
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    versionNumber: nextVersion,
    isActive: true,
    ...columns,
    createdAt: new Date(),
    updatedAt: new Date(),
  }

  const buffer = await generateTreatmentPlanPdf(previewRow, client)

  return {
    pdfBase64: pdfToPreview(buffer),
    valuesJson: JSON.stringify(values),
  }
}

function parseValuesJson(formData: FormData): TreatmentPlanFormValues {
  const values = JSON.parse(String(formData.get("values_json") ?? "{}")) as TreatmentPlanFormValues
  values.medicationSupervisors = values.medicationSupervisors ?? []
  return values
}

export type SaveTreatmentPlanState = {
  error?: string
}

export async function saveTreatmentPlan(
  clientId: string,
  sourcePlanId: string | null,
  next: AfterSave,
  _prevState: SaveTreatmentPlanState,
  formData: FormData
): Promise<SaveTreatmentPlanState> {
  const context = await requirePractitionerContext()
  const client = await verifyClientInPractice(clientId, context.practiceId)
  if (!client) {
    return { error: "Client not found." }
  }

  let values: TreatmentPlanFormValues
  try {
    values = parseValuesJson(formData)
  } catch {
    return { error: couldNot("save", "the treatment plan") }
  }
  const invalidRange = rangeError(values.startDate, values.endDate)
  if (invalidRange) {
    return { error: invalidRange }
  }
  const missingYear = suicideAttemptYearErrorFromValues(values)
  if (missingYear) {
    return { error: missingYear }
  }

  let treatmentPlanId: string
  try {
    const result = await commitTreatmentPlan({
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
      sourcePlanId,
      values,
    })
    treatmentPlanId = result.treatmentPlanId
  } catch {
    return { error: couldNot("save", "the treatment plan") }
  }

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/background`)
  if (sourcePlanId) {
    revalidatePath(`/clients/${clientId}/treatment-plan/${sourcePlanId}`)
  }
  redirect(afterSaveHref(`/clients/${clientId}/treatment-plan/${treatmentPlanId}`, next))
}

export async function deleteTreatmentPlan(
  treatmentPlanId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "treatment_plan",
    id: treatmentPlanId,
    practiceId,
    unable: couldNot("delete", "the treatment plan"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? couldNot("delete", "the treatment plan") }
  }

  if (result.clientId) {
    revalidatePath(`/clients/${result.clientId}`)
    revalidatePath(`/clients/${result.clientId}/treatment-plan`)
    redirect(`/clients/${result.clientId}/treatment-plan`)
  }
  redirect("/clients")
}
