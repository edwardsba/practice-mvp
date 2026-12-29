import { UserMessage } from "@/lib/ui/user-message"
import { eq } from "drizzle-orm"

import { crisisPlans } from "@/db/schema"
import { buildCrisisPlanPdfData } from "@/lib/crisis-plan/build-pdf-data"
import { generateCrisisPlanPdf } from "@/lib/crisis-plan/pdf-document"
import type { CrisisPlanRow, EmergencyContactRow } from "@/lib/crisis-plans/types"
import { createAdminClient } from "@/lib/supabase/admin"
import { db } from "@/lib/db"
import { couldNot } from "@/lib/ui/message-words"

const BUCKET = "crisis-plans"

export async function generateAndStoreCrisisPlanPdf({
  plan,
  contacts,
  clientName,
}: {
  plan: CrisisPlanRow
  contacts: EmergencyContactRow[]
  clientName: string
}) {
  const pdfData = await buildCrisisPlanPdfData(plan, contacts, clientName)
  const buffer = await generateCrisisPlanPdf(pdfData)

  const storagePath = `${plan.practiceId}/${plan.clientId}/${plan.crisisPlanId}.pdf`
  const supabase = createAdminClient()

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: "application/pdf",
      upsert: true,
    })

  if (uploadError) {
    throw new UserMessage(couldNot("prepare", "the PDF"))
  }

  const now = new Date()
  await db
    .update(crisisPlans)
    .set({ pdfStoragePath: storagePath, updatedAt: now })
    .where(eq(crisisPlans.crisisPlanId, plan.crisisPlanId))

  return {
    storagePath,
    pdfBuffer: buffer,
  }
}
