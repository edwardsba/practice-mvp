import { CRISIS_PLAN_WORDS, crisisPlanSections } from "@/lib/crisis-plans/sections"
import type { CrisisPlanRow, EmergencyContactRow } from "@/lib/crisis-plans/types"
import { formatDate } from "@/lib/dates/format"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"
import { drawSections } from "@/lib/pdf/draw-sections"
import { makePdf } from "@/lib/pdf/pdf-document"

export type CrisisPlanPdfData = {
  practiceName: string
  clientName: string
  plan: CrisisPlanRow
  contacts: EmergencyContactRow[]
}

export function generateCrisisPlanPdf(
  { practiceName, clientName, plan, contacts }: CrisisPlanPdfData,
  draft = false
): Promise<Buffer> {
  return makePdf(
    {
      title: CRISIS_PLAN_WORDS.document,
      draft,
      clientName,
      details: [
        { label: DOCUMENT_WORDS.version, value: String(plan.versionNumber) },
        { label: CRISIS_PLAN_WORDS.dateOfPlan, value: formatDate(plan.dateOfPlan) },
      ],
      top: { kind: "record", practiceName },
    },
    (pdf) => drawSections(pdf, crisisPlanSections(plan, contacts))
  )
}
