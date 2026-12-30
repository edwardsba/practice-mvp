"use client"

import { useState, type ComponentProps } from "react"
import { usePageMove } from "@/components/shared/leaving"

import { ImportSageSrDialog } from "@/app/clients/[client_id]/assessments/import-sage-sr-dialog"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { buttonLook } from "@/lib/ui/button-look"
import { ActionWithMessage } from "@/components/shared/messages"
import { emailSentTo } from "@/lib/ui/message-words"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"

function HeaderAddButton({
  children,
  ...rest
}: ComponentProps<"button">) {
  return (
    <button type="button" className={buttonLook("main")} {...rest}>
      {children}
    </button>
  )
}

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
  const move = usePageMove()
  const [sendOpen, setSendOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const startHref = `/clients/${clientId}/assessments/start`

  return (
    <ActionWithMessage
      status={statusMessage}
      control={
    <div className="flex flex-col items-end gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <HeaderAddButton>+ Add assessment</HeaderAddButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <DropdownMenuLabel>Add assessment</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!templateVariables}
            className="flex flex-col items-start gap-0.5 py-2"
            onSelect={(event) => {
              event.preventDefault()
              if (templateVariables) setSendOpen(true)
            }}
          >
            <span className="font-medium">Send assessment to client</span>
            <span className="text-xs text-muted-foreground">
              Email a link the client completes
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="flex flex-col items-start gap-0.5 py-2"
            onSelect={() => {
              move.ask(startHref)
            }}
          >
            <span className="font-medium">Start assessment now</span>
            <span className="text-xs text-muted-foreground">
              Complete it yourself, now
            </span>
          </DropdownMenuItem>
          <DropdownMenuItem
            className="flex flex-col items-start gap-0.5 py-2"
            onSelect={(event) => {
              event.preventDefault()
              setImportOpen(true)
            }}
          >
            <span className="font-medium">Import assessment report</span>
            <span className="text-xs text-muted-foreground">
              Upload a SAGE-SR PDF
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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
