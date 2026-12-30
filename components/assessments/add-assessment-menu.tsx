"use client"

import { useState } from "react"

import { ImportSageSrDialog } from "@/app/clients/[client_id]/assessments/import-sage-sr-dialog"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { ActionWithMessage } from "@/components/shared/messages"
import { emailSentTo } from "@/lib/ui/message-words"
import { Button } from "@/components/shared/buttons"
import { Menu } from "@/components/shared/menu"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"

export function AddAssessmentMenu({
  clientId,
  clientEmail,
  practiceId,
  practitionerProfileId,
  templateVariables,
  defaultAssessments,
}: {
  clientId: string
  clientEmail: string | null
  practiceId: string
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables | null
  defaultAssessments: BatteryAssessmentChip[]
}) {
  const [sendOpen, setSendOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const startHref = `/clients/${clientId}/assessments/start`

  return (
    <ActionWithMessage
      status={statusMessage}
      control={
    <div className="flex flex-col items-end gap-1">
      <Menu
        groups={[
          {
            items: [
              {
                label: "Send assessment to client",
                hint: "Email a link the client completes",
                disabled: !templateVariables,
                onSelect: () => setSendOpen(true),
              },
              { label: "Start assessment now", hint: "Complete it yourself, now", href: startHref },
              {
                label: "Import assessment report",
                hint: "Upload a SAGE-SR PDF",
                onSelect: () => setImportOpen(true),
              },
            ],
          },
        ]}
      >
        <Button kind="main">+ Add assessment</Button>
      </Menu>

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
          defaultAssessments={defaultAssessments}
          onSendComplete={({ sent, email }) => {
            if (sent) setStatusMessage(emailSentTo(email))
          }}
        />
      ) : null}

      <ImportSageSrDialog
        clientId={clientId}
        open={importOpen}
        onOpenChange={setImportOpen}
        hideTrigger
      />
    </div>
      }
    />
  )
}
