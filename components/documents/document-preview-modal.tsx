"use client"

import { PdfViewer } from "@/components/documents/pdf-viewer"
import type { SaveDocument } from "@/components/documents/use-save-document"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { FullSizeView } from "@/components/shared/full-size"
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

/** The PDF before it's saved, and the ways to save it (DP-10). */
export function DocumentPreviewModal({
  title,
  pdfBase64,
  verb,
  save,
  canSend,
  onCancel,
  hiddenFields,
}: {
  title: string
  pdfBase64: string
  verb: "Save" | "Finalise"
  save: SaveDocument
  /** A session note is never sent to anyone. */
  canSend: boolean
  onCancel: () => void
  hiddenFields?: Record<string, string>
}) {
  const pending = save.open.pending || save.download.pending || save.send.pending
  const error = pending ? null : save.error

  return (
    <FullSizeView
      title={title}
      onClose={onCancel}
      closeDisabled={pending}
      pending={pending}
      error={error}
      footer={
        <ButtonRow
          pending={pending}
          error={error}
          main={
            <form action={save.open.action}>
              <HiddenFields fields={hiddenFields} />
              <Button kind="main" type="submit" pending={save.open.pending} pendingWords={SAVING}>
                {verb === "Save" ? "Save" : "Finalise"}
              </Button>
            </form>
          }
          secondary={
            <Button kind="secondary" type="button" onClick={onCancel}>
              Cancel
            </Button>
          }
          more={[
            {
              label: verb === "Save" ? "Save and download" : "Finalise and download",
              action: save.download.action,
              pending: save.download.pending,
              pendingWords: SAVING,
              fields: hiddenFields,
            },
            ...(canSend
              ? [
                  {
                    label: verb === "Save" ? "Save and send" : "Finalise and send",
                    action: save.send.action,
                    pending: save.send.pending,
                    pendingWords: SAVING,
                    fields: hiddenFields,
                  },
                ]
              : []),
          ]}
        />
      }
    >
      <PdfViewer pdfBase64={pdfBase64} title={title} />
    </FullSizeView>
  )
}
