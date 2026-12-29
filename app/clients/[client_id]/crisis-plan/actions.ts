"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"

import { requirePractitionerContext } from "@/lib/auth"
import type { OpenedDraft } from "@/lib/documents/plan-draft"
import { commitCrisisPlanDraft } from "@/lib/crisis-plans/commit"
import { verifyClientInPractice } from "@/lib/crisis-plans/load"
import { parseCrisisPlanFormData } from "@/lib/crisis-plans/parse-form"
import type { CrisisPlanFormValues } from "@/lib/crisis-plans/types"
import { runDelete } from "@/lib/delete/run-delete"
import { documentHref } from "@/lib/documents/kinds"
import { couldNot } from "@/lib/ui/message-words"
import { messageForUser } from "@/lib/ui/user-message"

export type SaveCrisisPlanState = {
  error?: string
}

/** Saves a draft and opens it to read (DP-11). Finalising is on its preview. */
export async function saveCrisisPlan(
  clientId: string,
  opened: OpenedDraft,
  _prevState: SaveCrisisPlanState,
  formData: FormData
): Promise<SaveCrisisPlanState> {
  const context = await requirePractitionerContext()
  const client = await verifyClientInPractice(clientId, context.practiceId)
  if (!client) {
    return { error: "Client not found." }
  }

  let values: CrisisPlanFormValues
  try {
    values = parseCrisisPlanFormData(formData)
  } catch (error) {
    return { error: messageForUser(error, "Invalid crisis plan details.") }
  }

  let crisisPlanId: string
  try {
    ;({ crisisPlanId } = await commitCrisisPlanDraft({
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      userId: context.userId,
      values,
      opened,
    }))
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the crisis plan")) }
  }

  revalidatePath(`/clients/${clientId}`, "layout")
  redirect(documentHref("crisis_plan", clientId, crisisPlanId))
}

export async function deleteCrisisPlan(
  crisisPlanId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "crisis_plan",
    id: crisisPlanId,
    practiceId,
    unable: couldNot("delete", "the crisis plan"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success) {
    return { error: result.error ?? couldNot("delete", "the crisis plan") }
  }

  if (result.clientId) {
    revalidatePath(`/clients/${result.clientId}`)
    redirect(`/clients/${result.clientId}`)
  }
  redirect("/clients")
}
