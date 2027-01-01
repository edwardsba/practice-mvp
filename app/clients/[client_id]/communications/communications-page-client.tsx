"use client"

import { usePageMove } from "@/components/shared/leaving"
import { PageHeader } from "@/components/shared/page-header"

import { useState } from "react"

import { CommunicationPreferencesCard } from "@/app/clients/[client_id]/communication-preferences-card"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { FindList } from "@/components/shared/record-list"
import { Button, ButtonRow } from "@/components/shared/buttons"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"
import type { FoundList } from "@/lib/lists/find-lists"
import { asTyped } from "@/lib/ui/title-words"

export function CommunicationsPageClient({
  clientId,
  clientName,
  clientEmail,
  practiceId,
  practitionerProfileId,
  templateVariables,
  defaultAssessments,
  first,
  preferences,
}: {
  clientId: string
  clientName: string
  clientEmail: string | null
  practiceId: string
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables | null
  defaultAssessments: BatteryAssessmentChip[]
  first: FoundList
  preferences: {
    commsOptOut: boolean
    reminderOptOut: boolean
    preSessionOptOut: boolean
    postSessionOptOut: boolean
    adminCommsOptOut: boolean
    onlineBookingPermitted: boolean
  }
}) {
  const move = usePageMove()
  const [sendModalOpen, setSendModalOpen] = useState(false)

  return (
    <>
      <PageHeader
        page="/clients/[client_id]/communications"
        data={{ clientId, clientName }}
        kicker="Communications"
        title={asTyped(clientName)}
        summary={`${first.total} communication${first.total === 1 ? "" : "s"}`}
        action={
          <ButtonRow
            main={
              <Button kind="main" type="button" onClick={() => setSendModalOpen(true)} disabled={!templateVariables}>
                Send communication
              </Button>
            }
          />
        }
      />

      <CommunicationPreferencesCard clientId={clientId} preferences={preferences} />

      <FindList first={first} />

      {templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={sendModalOpen}
          onOpenChange={setSendModalOpen}
          practiceId={practiceId}
          clientId={clientId}
          clientEmail={clientEmail}
          practitionerProfileId={practitionerProfileId}
          templateVariables={templateVariables}
          defaultAssessments={defaultAssessments}
          onSendComplete={({ sent }) => {
            if (sent) move.refresh()
          }}
        />
      ) : null}
    </>
  )
}
