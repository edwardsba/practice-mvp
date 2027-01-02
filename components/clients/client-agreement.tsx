"use client"

import { SendOrOpenHere, type OutstandingSend } from "@/components/onboarding/send-or-open-here"
import { DocumentPreview } from "@/components/shared/document"
import { CardGroup } from "@/components/shared/section-card"
import { StatusBadge } from "@/components/ui/status-badge"
import type { AgreementCardModel } from "@/lib/agreement/card-state"
import { AGREEMENT_STATUS_CONFIG } from "@/lib/status"

/** The agreement, in Client details' Funding and agreement line (CP-12). It has no form. */
export function ClientAgreement({
  model,
  clientId,
  outstanding,
}: {
  model: AgreementCardModel
  clientId: string
  /** Null while the Onboarding card above offers the same two ways (CP-13). */
  outstanding: OutstandingSend | null
}) {
  return (
    <CardGroup
      title="Agreement"
      corner={
        <>
          <StatusBadge status={model.status} statusMap={AGREEMENT_STATUS_CONFIG} />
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
        {model.secondaryLine ? <p className="text-sm text-muted-foreground">{model.secondaryLine}</p> : null}
        {model.showSend && outstanding ? <SendOrOpenHere clientId={clientId} outstanding={outstanding} /> : null}
      </div>
    </CardGroup>
  )
}
