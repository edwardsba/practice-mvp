"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"

import { pdfToDownload, pdfToPreview } from "@/lib/pdf/send-pdf"
import { requirePractitionerContext } from "@/lib/auth"
import { rangeError } from "@/lib/dates/range"
import { commitTreatmentPlan } from "@/lib/treatment-plans/commit"
import { buildTreatmentPlanFilename } from "@/lib/treatment-plans/filename"
import { generateTreatmentPlanPdf } from "@/lib/treatment-plans/generate-pdf"
import { couldNot, savedButPdfFailed } from "@/lib/ui/message-words"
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
import { uploadTreatmentPlanPdf } from "@/lib/treatment-plans/upload-pdf"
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
  redirect(`/clients/${clientId}/treatment-plan/${treatmentPlanId}`)
}

export type SaveTreatmentPlanAndDownloadState = {
  error?: string
  success?: boolean
  newPlanId?: string
  pdfBase64?: string
  filename?: string
}

export async function saveTreatmentPlanAndDownload(
  clientId: string,
  sourcePlanId: string | null,
  _prevState: SaveTreatmentPlanAndDownloadState,
  formData: FormData
): Promise<SaveTreatmentPlanAndDownloadState> {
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
  const downloadRangeError = rangeError(values.startDate, values.endDate)
  if (downloadRangeError) {
    return { error: downloadRangeError }
  }
  const downloadMissingYear = suicideAttemptYearErrorFromValues(values)
  if (downloadMissingYear) {
    return { error: downloadMissingYear }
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

  const plan = await loadTreatmentPlanForPractice(
    treatmentPlanId,
    clientId,
    context.practiceId
  )
  if (!plan) {
    return {
      error: "Treatment plan was saved, but could not be loaded for download.",
    }
  }

  const uploadResult = await uploadTreatmentPlanPdf(plan, client, context.practiceId)
  if (!uploadResult.ok) {
    return {
      error:
        savedButPdfFailed("Treatment plan", "plan"),
    }
  }

  revalidatePath(`/clients/${clientId}/background`)

  const buffer = await generateTreatmentPlanPdf(plan, client)
  const filename = buildTreatmentPlanFilename(
    plan.versionNumber,
    client.lastName,
    client.firstName
  )

  const download = await pdfToDownload(
    context,
    {
      clientId,
      eventType: "treatment_plan.pdf_downloaded",
      entityType: "treatment_plan",
      entityId: treatmentPlanId,
    },
    buffer,
    filename,
    { thing: "Treatment plan", place: "plan" }
  )
  if ("error" in download) return download

  return {
    success: true,
    newPlanId: treatmentPlanId,
    ...download,
  }
}

export type SaveTreatmentPlanAndSendState = {
  error?: string
  success?: boolean
  newPlanId?: string
}

export async function saveTreatmentPlanAndSend(
  clientId: string,
  sourcePlanId: string | null,
  _prevState: SaveTreatmentPlanAndSendState,
  formData: FormData
): Promise<SaveTreatmentPlanAndSendState> {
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
  const sendRangeError = rangeError(values.startDate, values.endDate)
  if (sendRangeError) {
    return { error: sendRangeError }
  }
  const sendMissingYear = suicideAttemptYearErrorFromValues(values)
  if (sendMissingYear) {
    return { error: sendMissingYear }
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
  redirect(`/clients/${clientId}/treatment-plan/${treatmentPlanId}?openSend=1`)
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
