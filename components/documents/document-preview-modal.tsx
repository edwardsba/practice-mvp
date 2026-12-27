"use client"

import { PdfViewer } from "@/components/documents/pdf-viewer"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { SAVING } from "@/lib/ui/message-words"

function HiddenFields({ fields }: { fields?: Record<string, string> }) {
  if (!fields) return null
  return (
    <>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </>
  )
}

export function DocumentPreviewModal({
  title,
  description,
  pdfBase64,
  onCancel,
  cancelDisabled,
  hiddenFields,
  saveLabel = "Save",
  savePending,
  saveFormAction,
  saveAndDownloadLabel = "Save and download",
  saveAndDownloadPending,
  saveAndDownloadFormAction,
  saveAndSendLabel = "Save and send",
  saveAndSendPending,
  saveAndSendFormAction,
  error,
}: {
  title: string
  description: string
  pdfBase64: string
  onCancel: () => void
  cancelDisabled?: boolean
  hiddenFields?: Record<string, string>
  saveLabel?: string
  savePending: boolean
  saveFormAction: (formData: FormData) => void
  saveAndDownloadLabel?: string
  saveAndDownloadPending?: boolean
  saveAndDownloadFormAction?: (formData: FormData) => void
  saveAndSendLabel?: string
  saveAndSendPending?: boolean
  saveAndSendFormAction?: (formData: FormData) => void
  error?: string | null
}) {
  const anyPending =
    savePending || Boolean(saveAndDownloadPending) || Boolean(saveAndSendPending)

  return (
    <div className="no-print fixed inset-0 z-50 mt-0! flex min-h-0 flex-col bg-background/95 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <ButtonRow
          pending={anyPending}
          error={anyPending ? null : error}
          main={
            <form action={saveFormAction}>
              <HiddenFields fields={hiddenFields} />
              <Button
                kind="main"
                type="submit"
                pending={savePending}
                pendingWords={SAVING}
              >
                {saveLabel}
              </Button>
            </form>
          }
          secondary={[
            saveAndDownloadFormAction ? (
              <form key="download" action={saveAndDownloadFormAction}>
                <HiddenFields fields={hiddenFields} />
                <Button
                  kind="secondary"
                  type="submit"
                  pending={Boolean(saveAndDownloadPending)}
                  pendingWords={SAVING}
                >
                  {saveAndDownloadLabel}
                </Button>
              </form>
            ) : null,
            saveAndSendFormAction ? (
              <form key="send" action={saveAndSendFormAction}>
                <HiddenFields fields={hiddenFields} />
                <Button
                  kind="secondary"
                  type="submit"
                  pending={Boolean(saveAndSendPending)}
                  pendingWords={SAVING}
                >
                  {saveAndSendLabel}
                </Button>
              </form>
            ) : null,
            <Button
              key="cancel"
              kind="secondary"
              type="button"
              disabled={cancelDisabled}
              onClick={onCancel}
            >
              Cancel
            </Button>,
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-hidden p-4">
        <PdfViewer pdfBase64={pdfBase64} title={title} />
      </div>
    </div>
  )
}
