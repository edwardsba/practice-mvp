"use client"

import { useState } from "react"

import { SectionCard } from "@/components/shared/section-card"
import { DocumentPreview, PreviousVersions } from "@/components/shared/document"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { StatusBadge } from "@/components/ui/status-badge"
import type { AgreementCardModel } from "@/lib/agreement/card-state"
import type { DocumentVersion } from "@/lib/documents/kinds"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"
import { AGREEMENT_STATUS_CONFIG } from "@/lib/status"

export function ClientAgreementCard({
  model,
  practiceId,
  clientId,
  clientEmail,
  practitionerProfileId,
  templateVariables,
  agreementChips,
  previousAgreements,
}: {
  model: AgreementCardModel
  practiceId: string
  clientId: string
  clientEmail: string | null
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables | null
  /** Full send chips with only AGREEMENT selected. */
  agreementChips: BatteryAssessmentChip[]
  previousAgreements: DocumentVersion[]
}) {
  const [sendOpen, setSendOpen] = useState(false)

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
          <ButtonRow
            secondary={
              <>
                {model.showSend ? (
                  <Button kind="secondary" type="button" onClick={() => setSendOpen(true)}>
                    Send agreement
                  </Button>
                ) : null}
              </>
            }
          />
        </div>
      </SectionCard>

      <PreviousVersions
        page="/clients/[client_id]"
        kind="agreement"
        clientId={clientId}
        versions={previousAgreements}
      />

      {templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={sendOpen}
          onOpenChange={setSendOpen}
          practiceId={practiceId}
          clientId={clientId}
          clientEmail={clientEmail}
          practitionerProfileId={practitionerProfileId}
          templateVariables={templateVariables}
          defaultAssessments={agreementChips}
          onSendComplete={() => {
            setSendOpen(false)
          }}
        />
      ) : null}
    </>
  )
}
