import { DetailLine, DetailList, EmptyValue } from "@/components/shared/details"
import { DocumentCorner, DocumentSections, DocumentSentLine } from "@/components/shared/document"
import { SectionCard } from "@/components/shared/section-card"
import { CRISIS_PLAN_WORDS, crisisPlanSections } from "@/lib/crisis-plans/sections"
import type { CrisisPlanRow, EmergencyContactRow } from "@/lib/crisis-plans/types"
import { formatDate } from "@/lib/dates/format"
import type { DocumentPage, DocumentSend } from "@/lib/documents/kinds"
import { DOCUMENT_WORDS } from "@/lib/documents/sections"

export function CrisisPlanView({
  page,
  plan,
  contacts,
  clientName,
  send,
}: {
  page: DocumentPage
  plan: CrisisPlanRow
  contacts: EmergencyContactRow[]
  clientName: string
  send: DocumentSend | null
}) {
  return (
    <DocumentSections
      sections={crisisPlanSections(plan, contacts)}
      first={
        <SectionCard
          title={CRISIS_PLAN_WORDS.details}
          corner={<DocumentCorner page={page} send={send} />}
        >
          <DetailList>
            <DetailLine label={DOCUMENT_WORDS.client} value={clientName} />
            <DetailLine
              label={CRISIS_PLAN_WORDS.dateOfPlan}
              value={formatDate(plan.dateOfPlan) || <EmptyValue />}
            />
            <DocumentSentLine page={page} />
          </DetailList>
        </SectionCard>
      }
    />
  )
}
