import { and, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { treatmentPlans } from "@/db/schema"
import { recordDownload } from "@/lib/audit/record-opened"
import { getPractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import { buildTreatmentPlanFilename } from "@/lib/treatment-plans/filename"
import { getOrGenerateTreatmentPlanPdfBuffer } from "@/lib/treatment-plans/get-pdf-buffer"
import { rowToTreatmentPlan } from "@/lib/treatment-plans/serialize"
import { verifyClientInPractice } from "@/lib/treatment-plans/load"
import { messageForUser } from "@/lib/ui/user-message"
import { couldNot } from "@/lib/ui/message-words"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ plan_id: string }> }
) {
  const { plan_id: planId } = await params
  const context = await getPractitionerContext()
  if (!context) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const [row] = await db
    .select()
    .from(treatmentPlans)
    .where(
      and(
        eq(treatmentPlans.treatmentPlanId, planId),
        eq(treatmentPlans.practiceId, context.practiceId)
      )
    )
    .limit(1)

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  const plan = rowToTreatmentPlan(row)
  const client = await verifyClientInPractice(plan.clientId, context.practiceId)
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 })
  }

  const filename = buildTreatmentPlanFilename(
    plan.versionNumber,
    client.lastName,
    client.firstName
  )

  let pdfBuffer: Buffer
  try {
    pdfBuffer = await getOrGenerateTreatmentPlanPdfBuffer(
      row.pdfStoragePath,
      plan,
      client,
      context.practiceId
    )
  } catch (error) {
    return NextResponse.json(
      { error: messageForUser(error, couldNot("prepare", "the PDF")) },
      { status: 500 }
    )
  }

  await recordDownload(context, {
    clientId: plan.clientId,
    eventType: "treatment_plan.pdf_downloaded",
    entityType: "treatment_plan",
    entityId: planId,
  })

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  })
}
