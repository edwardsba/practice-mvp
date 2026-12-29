import { recordAudit } from "@/lib/audit/record"
import { rangeError } from "@/lib/dates/range"
import { db } from "@/lib/db"
import { savePlanDraft, type OpenedDraft } from "@/lib/documents/plan-draft"
import { formValuesToDbColumns } from "@/lib/treatment-plans/parse-form"
import type { TreatmentPlanFormValues } from "@/lib/treatment-plans/types"
import { UserMessage } from "@/lib/ui/user-message"

/** Saves the treatment plan as a draft. */
export async function commitTreatmentPlanDraft({
  userId,
  values,
  opened,
  ...about
}: {
  clientId: string
  practiceId: string
  practitionerProfileId: string
  userId: string
  values: TreatmentPlanFormValues
  opened: OpenedDraft
}): Promise<{ treatmentPlanId: string }> {
  const invalidRange = rangeError(values.startDate, values.endDate)
  if (invalidRange) throw new UserMessage(invalidRange)

  return db.transaction(async (tx) => {
    const { id, created } = await savePlanDraft(tx, "treatment_plan", about, formValuesToDbColumns(values), opened)
    await recordAudit(tx, {
      practiceId: about.practiceId,
      userId,
      clientId: about.clientId,
      eventType: created ? "treatment_plan.created" : "treatment_plan.updated",
      entityType: "treatment_plan",
      entityId: id,
    })
    return { treatmentPlanId: id }
  })
}
