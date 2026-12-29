"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"

import { requirePractitionerContext } from "@/lib/auth"
import type { OpenedDraft } from "@/lib/documents/plan-draft"
import { rangeError } from "@/lib/dates/range"
import { runDelete } from "@/lib/delete/run-delete"
import { documentHref } from "@/lib/documents/kinds"
import { commitTreatmentPlanDraft } from "@/lib/treatment-plans/commit"
import { verifyClientInPractice } from "@/lib/treatment-plans/load"
import {
  parseTreatmentPlanFormData,
  suicideAttemptYearErrorFromForm,
} from "@/lib/treatment-plans/parse-form"
import { couldNot } from "@/lib/ui/message-words"
import { messageForUser } from "@/lib/ui/user-message"

export type SaveTreatmentPlanState = {
  error?: string
}

/** Saves a draft and opens it to read (DP-11). Finalising is on its preview. */
export async function saveTreatmentPlan(
  clientId: string,
  opened: OpenedDraft,
  _prevState: SaveTreatmentPlanState,
  formData: FormData
): Promise<SaveTreatmentPlanState> {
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

  let treatmentPlanId: string
  try {
    ;({ treatmentPlanId } = await commitTreatmentPlanDraft({
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
      values,
      opened,
    }))
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the treatment plan")) }
  }

  revalidatePath(`/clients/${clientId}`, "layout")
  redirect(documentHref("treatment_plan", clientId, treatmentPlanId))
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
    redirect(`/clients/${result.clientId}`)
  }
  redirect("/clients")
}
