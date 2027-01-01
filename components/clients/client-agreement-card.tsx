"use client"

import { SectionCard } from "@/components/shared/section-card"
import { DocumentPreview, PreviousVersions } from "@/components/shared/document"
import { SendOrOpenHere, type OutstandingSend } from "@/components/onboarding/send-or-open-here"
import { StatusBadge } from "@/components/ui/status-badge"
import type { AgreementCardModel } from "@/lib/agreement/card-state"
import type { DocumentVersion } from "@/lib/documents/kinds"
import { AGREEMENT_STATUS_CONFIG } from "@/lib/status"

export function ClientAgreementCard({
  model,
  clientId,
  outstanding,
  previousAgreements,
}: {
  model: AgreementCardModel
  clientId: string
  outstanding: OutstandingSend
  previousAgreements: DocumentVersion[]
}) {
  return (
    <>
      <SectionCard
        title="Agreement"
        corner={
          <>
            <StatusBadge
              status={model.status}
              statusMap={AGREEMENT_STATUS_CONFIG}
            />
            {model.accepted ? (
              <DocumentPreview
                place="corner"
                page={{
                  kind: "agreement",
                  id: model.accepted.id,
                  status: "finalised",
                  versionNumber: model.accepted.versionNumber,
                  changes: [],
                  replacedOn: null,
                }}
              />
            ) : null}
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm">{model.primaryLine}</p>
          {model.secondaryLine ? (
            <p className="text-sm text-muted-foreground">
              {model.secondaryLine}
            </p>
          ) : null}
          {model.showSend ? <SendOrOpenHere clientId={clientId} outstanding={outstanding} /> : null}
        </div>
      </SectionCard>

      <PreviousVersions
        page="/clients/[client_id]"
        kind="agreement"
        clientId={clientId}
        versions={previousAgreements}
      />
    </>
  )
}
