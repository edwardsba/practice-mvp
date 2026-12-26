"use client"

import { useState } from "react"

import { CardCorner } from "@/components/shared/card-corner"
import { SectionCard } from "@/components/shared/section-card"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import type { AgreementCardModel } from "@/lib/agreement/card-state"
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
}: {
  model: AgreementCardModel
  practiceId: string
  clientId: string
  clientEmail: string | null
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables | null
  /** Full send chips with only AGREEMENT selected. */
  agreementChips: BatteryAssessmentChip[]
}) {
  const [sendOpen, setSendOpen] = useState(false)

  return (
    <>
      <SectionCard
        title="Agreement"
        corner={
          <CardCorner>
            <StatusBadge status={model.status} statusMap={AGREEMENT_STATUS_CONFIG} />
          </CardCorner>
        }
      >
        <div className="space-y-3">
          <p className="text-sm">{model.primaryLine}</p>
          {model.secondaryLine ? (
            <p className="text-sm text-muted-foreground">{model.secondaryLine}</p>
          ) : null}
          <div className="flex flex-col gap-2 sm:flex-row">
            {model.showSend ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full sm:w-auto"
                onClick={() => setSendOpen(true)}
              >
                Send agreement
              </Button>
            ) : null}
            {model.showDownload && model.downloadAcceptanceId ? (
              <Button asChild variant="outline" className="min-h-11 w-full sm:w-auto">
                <a
                  href={`/api/agreements/${model.downloadAcceptanceId}/pdf`}
                >
                  Download PDF
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      </SectionCard>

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
