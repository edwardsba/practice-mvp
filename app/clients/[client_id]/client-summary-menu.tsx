"use client"

import { useEffect, useState, type ReactNode } from "react"

import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"
import { ActionWithMessage } from "@/components/shared/messages"
import { emailSentTo, noSessionNotePdfs, PREPARING, sessionNotePdfsReady } from "@/lib/ui/message-words"
import {
  exportSessionNotePdfs,
  type ExportSessionNotesState,
} from "@/app/session-notes/actions"

import { MenuTriggerButton } from "@/components/shared/document-menu"
import { Menu, type MenuGroup } from "@/components/shared/menu"
import { SectionCard } from "@/components/shared/section-card"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import type { BatteryAssessmentChip } from "@/lib/assessments/battery-defaults"
import type { QuestionnaireEmailTemplateVariables } from "@/lib/email/templates"
import { addAssessmentHref, panelHref } from "@/lib/navigation/panel-url"
import { formatDateWithWeekday } from "@/lib/dates/format"

const exportInitial: ExportSessionNotesState = {}

function ClientMenu({ groups, status }: { groups: MenuGroup[]; status: string | null }) {
  return (
    <ActionWithMessage
      status={status}
      control={
        <Menu groups={groups}>
          <MenuTriggerButton label="Client menu" />
        </Menu>
      }
    />
  )
}

export function ClientSummaryPanel({
  clientId,
  clientEmail,
  practiceId,
  practitionerProfileId,
  templateVariables,
  defaultAssessments,
  children,
}: {
  clientId: string
  clientEmail: string | null
  practiceId: string
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables | null
  defaultAssessments: BatteryAssessmentChip[]
  children: ReactNode
}) {
  const [modalOpen, setModalOpen] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [exportState, setExportState] =
    useState<ExportSessionNotesState>(exportInitial)
  const [exportPending, setExportPending] = useState(false)

  useEffect(() => {
    if (!statusMessage) return
    const timer = window.setTimeout(() => setStatusMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [statusMessage])

  async function handleExport() {
    setExportPending(true)
    setExportState(exportInitial)
    try {
      const result = await exportSessionNotePdfs(clientId, exportInitial)
      setExportState(result)
      if (result.error) {
        setStatusMessage(result.error)
      } else if (result.links && result.links.length > 0) {
        setStatusMessage(sessionNotePdfsReady(result.links.length))
      } else {
        setStatusMessage(noSessionNotePdfs())
      }
    } finally {
      setExportPending(false)
    }
  }

  const newAppointmentHref = panelHref(`/clients/${clientId}`, "new-appointment", {
    start: { client_id: clientId },
  })

  const page = `/clients/${clientId}`
  const groups: MenuGroup[] = [
    {
      title: "Actions",
      items: [
        { label: "Add appointment", href: newAppointmentHref },
        { label: "Send communication", disabled: !templateVariables, onSelect: () => setModalOpen(true) },
        { label: "Add session note", href: newSessionNoteHref(clientId) },
        { label: "Add assessment", href: addAssessmentHref(page, clientId) },
        {
          label: exportPending ? PREPARING : "Export session notes",
          disabled: exportPending,
          keepOpen: true,
          onSelect: () => void handleExport(),
        },
      ],
    },
    {
      title: "Pages",
      items: [
        { label: "Appointments", href: `${page}/appointments` },
        { label: "Session notes", href: `${page}/session-notes` },
        { label: "Reports", href: `${page}/reports` },
        { label: "Assessments", href: `${page}/assessments` },
        { label: "Claims, referrals and funding", href: `${page}/claims` },
        { label: "Communications", href: `${page}/communications` },
        { label: "Tasks", note: "Coming soon", disabled: true },
      ],
    },
  ]

  return (
    <>
      <SectionCard
        title="Summary"
        corner={
          <ClientMenu groups={groups} status={statusMessage} />
        }
      >
        {children}
      </SectionCard>

      {exportState.links && exportState.links.length > 0 ? (
        <ul className="space-y-1 px-1">
          {exportState.links.map((link) => (
            <li key={link.sessionNoteId}>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline"
              >
                {formatDateWithWeekday(link.sessionDate)}
              </a>
            </li>
          ))}
        </ul>
      ) : null}

      {templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={modalOpen}
          onOpenChange={setModalOpen}
          practiceId={practiceId}
          clientId={clientId}
          clientEmail={clientEmail}
          practitionerProfileId={practitionerProfileId}
          templateVariables={templateVariables}
          defaultAssessments={defaultAssessments}
          onSendComplete={({ sent, email }) => {
            if (sent) {
              setStatusMessage(emailSentTo(email))
            }
          }}
        />
      ) : null}
    </>
  )
}
