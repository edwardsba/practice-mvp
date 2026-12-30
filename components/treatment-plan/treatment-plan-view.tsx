import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { DocumentCorner, DocumentSections, DocumentSentLine } from "@/components/shared/document"
import { SectionCard } from "@/components/shared/section-card"
import { formatDate } from "@/lib/dates/format"
import type { DocumentPage, DocumentSend } from "@/lib/documents/kinds"
import {
  TREATMENT_PLAN_WORDS,
  treatmentPlanSections,
  type TreatmentPlanLinked,
} from "@/lib/treatment-plans/sections"
import type { TreatmentPlanRow } from "@/lib/treatment-plans/types"

export function TreatmentPlanView({
  page,
  plan,
  linked,
  send,
}: {
  page: DocumentPage
  plan: TreatmentPlanRow
  /** What it shows from elsewhere, as it is now or as it was finalised. */
  linked: TreatmentPlanLinked
  send: DocumentSend | null
}) {
  const words = TREATMENT_PLAN_WORDS
  return (
    <DocumentSections
      sections={treatmentPlanSections(plan, linked)}
      first={
        <SectionCard title={words.details} corner={<DocumentCorner page={page} send={send} />}>
          <DetailList>
            <DetailLine
              label={words.startDate}
              value={formatDate(plan.startDate) || <EmptyValue />}
            />
            <DetailLine label={words.endDate} value={formatDate(plan.endDate) || <EmptyValue />} />
            <DocumentSentLine page={page} />
          </DetailList>
        </SectionCard>
      }
    />
  )
}
