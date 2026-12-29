import { recordAudit } from "@/lib/audit/record"
import { formValuesToDbColumns } from "@/lib/crisis-plans/parse-form"
import { syncEmergencyContacts } from "@/lib/crisis-plans/sync-emergency-contacts"
import type { CrisisPlanFormValues } from "@/lib/crisis-plans/types"
import { db } from "@/lib/db"
import { savePlanDraft } from "@/lib/documents/plan-draft"

/** Saves the crisis plan as a draft. The client's contacts are shared, so they save as they are. */
export async function commitCrisisPlanDraft({
  userId,
  values,
  openedDraftId,
  ...about
}: {
  clientId: string
  practiceId: string
  practitionerProfileId: string
  userId: string
  values: CrisisPlanFormValues
  openedDraftId: string | null
}): Promise<{ crisisPlanId: string }> {
  return db.transaction(async (tx) => {
    await syncEmergencyContacts(tx, {
      clientId: about.clientId,
      practiceId: about.practiceId,
      userId,
      contacts: values.emergencyContacts,
    })
    const { id, created } = await savePlanDraft(tx, "crisis_plan", about, formValuesToDbColumns(values), openedDraftId)
    await recordAudit(tx, {
      practiceId: about.practiceId,
      userId,
      clientId: about.clientId,
      eventType: created ? "crisis_plan.created" : "crisis_plan.updated",
      entityType: "crisis_plan",
      entityId: id,
    })
    return { crisisPlanId: id }
  })
}
