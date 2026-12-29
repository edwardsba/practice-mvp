import { and, eq } from "drizzle-orm"

import { crisisPlans } from "@/db/schema"
import { clientNameOnRecord, clientNameToGreet } from "@/lib/clients/client-name"
import { buildCrisisPlanFilename } from "@/lib/crisis-plan/filename"
import { getOrGenerateCrisisPlanPdfBuffer } from "@/lib/crisis-plan/get-pdf-buffer"
import { loadEmergencyContacts, verifyClientInPractice } from "@/lib/crisis-plans/load"
import { rowToCrisisPlan } from "@/lib/crisis-plans/serialize"
import { db } from "@/lib/db"
import type { CrisisPlanEmailVariables } from "@/lib/email/crisis-plan-templates"
import { sendDocumentEmail } from "@/lib/email/send-document-email"

export async function POST(request: Request) {
  return sendDocumentEmail(request, async (sender, body) => {
    const crisisPlanId = typeof body.crisisPlanId === "string" ? body.crisisPlanId.trim() : ""
    if (!crisisPlanId) return { error: "crisisPlanId is required.", status: 400 }

    const [row] = await db
      .select()
      .from(crisisPlans)
      .where(
        and(
          eq(crisisPlans.crisisPlanId, crisisPlanId),
          eq(crisisPlans.practiceId, sender.practiceId)
        )
      )
      .limit(1)
    if (!row) return { error: "Crisis plan not found.", status: 404 }

    const plan = rowToCrisisPlan(row)
    const client = await verifyClientInPractice(plan.clientId, sender.practiceId)
    if (!client) return { error: "Client not found.", status: 404 }

    const variables: CrisisPlanEmailVariables = {
      client_first_name: clientNameToGreet(client),
      practice_name: sender.practiceName,
      practitioner_name: sender.practitionerName,
    }

    return {
      clientId: plan.clientId,
      type: "crisis_plan",
      about: {
        eventType: "crisis_plan.emailed",
        entityType: "crisis_plan",
        entityId: crisisPlanId,
      },
      variables,
      filename: buildCrisisPlanFilename(plan.versionNumber, client.lastName, client.firstName),
      pdf: async () =>
        getOrGenerateCrisisPlanPdfBuffer(
          row.pdfStoragePath,
          plan,
          await loadEmergencyContacts(plan.clientId, sender.practiceId),
          clientNameOnRecord(client)
        ),
    }
  })
}
