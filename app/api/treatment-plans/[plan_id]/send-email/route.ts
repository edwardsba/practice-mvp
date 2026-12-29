import { and, eq } from "drizzle-orm"

import { treatmentPlans } from "@/db/schema"
import { clientNameToGreet } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import { sendDocumentEmail } from "@/lib/email/send-document-email"
import type { TreatmentPlanEmailVariables } from "@/lib/email/treatment-plan-templates"
import { buildTreatmentPlanFilename } from "@/lib/treatment-plans/filename"
import { getOrGenerateTreatmentPlanPdfBuffer } from "@/lib/treatment-plans/get-pdf-buffer"
import { verifyClientInPractice } from "@/lib/treatment-plans/load"
import { rowToTreatmentPlan } from "@/lib/treatment-plans/serialize"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ plan_id: string }> }
) {
  const { plan_id: planId } = await params

  return sendDocumentEmail(request, async (sender) => {
    const [row] = await db
      .select()
      .from(treatmentPlans)
      .where(
        and(
          eq(treatmentPlans.treatmentPlanId, planId),
          eq(treatmentPlans.practiceId, sender.practiceId)
        )
      )
      .limit(1)
    if (!row) return { error: "Treatment plan not found.", status: 404 }

    const plan = rowToTreatmentPlan(row)
    const client = await verifyClientInPractice(plan.clientId, sender.practiceId)
    if (!client) return { error: "Client not found.", status: 404 }

    const variables: TreatmentPlanEmailVariables = {
      client_first_name: clientNameToGreet(client),
      practice_name: sender.practiceName,
      practitioner_name: sender.practitionerName,
    }

    return {
      clientId: plan.clientId,
      type: "treatment_plan",
      about: {
        eventType: "treatment_plan.emailed",
        entityType: "treatment_plan",
        entityId: planId,
      },
      variables,
      filename: buildTreatmentPlanFilename(plan.versionNumber, client.lastName, client.firstName),
      pdf: () =>
        getOrGenerateTreatmentPlanPdfBuffer(row.pdfStoragePath, plan, client, sender.practiceId),
    }
  })
}
