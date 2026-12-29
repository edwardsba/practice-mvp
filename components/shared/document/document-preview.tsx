"use client"

import { useActionState, useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter, useSearchParams } from "next/navigation"

import { PdfViewer } from "@/components/documents/pdf-viewer"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { CardCornerButton } from "@/components/shared/card-corner"
import { FullSizeView } from "@/components/shared/full-size"
import { ActionWithMessage, Notice, StatusLine, useLatestError } from "@/components/shared/messages"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { finaliseDocument, previewDocument } from "@/lib/documents/actions"
import { DOCUMENT_NAMES, documentPdfHref, type DocumentPage } from "@/lib/documents/kinds"
import type { VersionedKind } from "@/lib/documents/versions"
import type { CrisisPlanEmailVariables } from "@/lib/email/crisis-plan-templates"
import type { ReportEmailVariables } from "@/lib/email/report-templates"
import type { TreatmentPlanEmailVariables } from "@/lib/email/treatment-plan-templates"
import { readPreviewRequest } from "@/lib/ui/after-save"
import { PREVIEW_PDF } from "@/lib/ui/button-words"
import {
  couldNot,
  documentReplaced,
  documentUpdateNeeded,
  emailNotSent,
  emailSent,
  FINALISING,
  working,
} from "@/lib/ui/message-words"

/** What the preview needs to know. An agreement's acceptance has only these. */
export type PreviewedDocument = Pick<
  DocumentPage,
  "kind" | "id" | "status" | "versionNumber" | "changes" | "replacedOn"
>

export type DocumentSend =
  | {
      kind: "treatment_plan"
      treatmentPlanId: string
      to: string
      templateVariables: TreatmentPlanEmailVariables
    }
  | {
      kind: "crisis_plan"
      crisisPlanId: string
      to: string
      templateVariables: CrisisPlanEmailVariables
    }
  | {
      kind: "report"
      reportId: string
      defaultTo: string
      addressOptions: { label: string; value: string }[]
      templateVariables: ReportEmailVariables
      sendEndpoint?: string
    }

type ViewProps = {
  page: PreviewedDocument
  /** Left out for a document that is never emailed, or can't be yet. */
  send?: DocumentSend
  /** Why it can't be sent, such as no email on file. */
  sendBlocked?: string | null
}

type Shown = { key: string; pdf?: string; seen?: string; error?: string }

const nameOf = (page: PreviewedDocument) => {
  const name = DOCUMENT_NAMES[page.kind]
  return `${name[0]!.toUpperCase()}${name.slice(1)}`
}

/**
 * The one place a document is finalised, sent or downloaded (DP-11). It always
 * shows the exact PDF: a draft drawn from what is saved, or the one that was
 * stored when it was finalised.
 */
export function DocumentPreviewView({
  page,
  send,
  sendBlocked,
  onClose,
}: ViewProps & { onClose: () => void }) {
  const router = useRouter()
  const { kind, id, status } = page
  const isDraft = status === "draft"
  const [shown, setShown] = useState<Shown | null>(null)
  const [state, finalise, finalising] = useActionState(
    finaliseDocument.bind(null, kind as VersionedKind, id, shown?.seen ?? ""),
    {}
  )
  // Finalising changes the PDF from the draft to the stored one. A refusal means the draft
  // may have changed. Either way it loads again.
  const key = `${kind}:${id}:${isDraft}:${state.tried ?? ""}`
  /** A draft nobody could see can't be finalised. */
  const [notDrawn, setNotDrawn] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [sentLine, setSentLine] = useState<string | null>(null)
  const error = useLatestError([state.error])

  useEffect(() => {
    let wanted = true
    void previewDocument(kind, id).then(
      (result) => {
        if (!wanted) return
        setShown("error" in result ? { key, error: result.error } : { key, pdf: result.pdfBase64, seen: result.seen })
      },
      () => {
        if (wanted) setShown({ key, error: couldNot("open", "the preview") })
      }
    )
    return () => {
      wanted = false
    }
  }, [kind, id, key])

  const pdf = shown?.key === key ? shown.pdf : undefined
  const loadError = shown?.key === key ? shown.error : undefined
  const title = isDraft ? `${nameOf(page)} preview` : `${nameOf(page)}, version ${page.versionNumber}`

  return createPortal(
    <>
      <FullSizeView
        title={title}
        onClose={onClose}
        pending={finalising}
        error={error}
        footer={
          !pdf || (isDraft && notDrawn === key) ? (
            <ButtonRow
              secondary={
                <Button kind="secondary" type="button" onClick={onClose}>
                  Cancel
                </Button>
              }
            />
          ) : isDraft ? (
            <ButtonRow
              pending={finalising}
              error={error}
              main={
                <form action={finalise}>
                  <Button kind="main" type="submit" pending={finalising} pendingWords={FINALISING}>
                    Finalise
                  </Button>
                </form>
              }
              secondary={
                <Button kind="secondary" type="button" onClick={onClose}>
                  Cancel
                </Button>
              }
            />
          ) : send ? (
            <ButtonRow
              main={
                <Button kind="main" type="button" onClick={() => setSending(true)}>
                  Send
                </Button>
              }
              secondary={
                <Button kind="secondary" href={documentPdfHref(kind, id)} download>
                  Download
                </Button>
              }
            />
          ) : (
            <ButtonRow
              main={
                <Button kind="main" href={documentPdfHref(kind, id)} download>
                  Download
                </Button>
              }
            />
          )
        }
      >
        <div className="space-y-2 empty:hidden not-empty:pb-2">
          {page.replacedOn ? (
            <Notice tone="attention">{documentReplaced(page.replacedOn)}</Notice>
          ) : null}
          {page.changes.length > 0 ? (
            <Notice tone="attention" heading={documentUpdateNeeded()} items={page.changes} />
          ) : null}
          {!isDraft && !send && sendBlocked ? <StatusLine>{sendBlocked}</StatusLine> : null}
          {sentLine ? <StatusLine>{sentLine}</StatusLine> : null}
        </div>
        {pdf ? (
          <div className="min-h-0 flex-1">
            <PdfViewer pdfBase64={pdf} onFail={() => setNotDrawn(key)} />
          </div>
        ) : loadError ? (
          <ActionWithMessage error={loadError} />
        ) : (
          <StatusLine>{working("Loading preview")}</StatusLine>
        )}
      </FullSizeView>
      {send ? (
        <SendEmailPanel
          {...send}
          open={sending}
          onOpenChange={setSending}
          onSendComplete={({ sent }: { sent: boolean }) => {
            setSentLine(sent ? emailSent() : emailNotSent())
            router.refresh()
          }}
        />
      ) : null}
    </>,
    document.body
  )
}

/**
 * Preview PDF, and the preview it opens. Finalising leads back to the document's
 * page, which opens the finalised PDF here.
 */
export function DocumentPreview({
  place,
  before,
  ...view
}: ViewProps & {
  /** In a card's corner, or as the main button of the page's row. */
  place: "corner" | "row"
  /** Saves what is being written first. False keeps the preview closed. */
  before?: () => Promise<boolean>
}) {
  const [open, setOpen] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const asked = useSearchParams().get("next")

  useEffect(() => {
    // Next takes over the address just after a page first loads, so wait for it.
    queueMicrotask(() => {
      const clean = readPreviewRequest(window.location.href)
      if (!clean) return
      // Not the old state: Next reads that as its own change and would put the address back.
      window.history.replaceState(null, "", clean)
      setOpen(true)
    })
  }, [asked])

  async function openPreview() {
    if (before) {
      setPreparing(true)
      const ready = await before()
      setPreparing(false)
      if (!ready) return
    }
    setOpen(true)
  }

  return (
    <>
      {place === "corner" ? (
        <CardCornerButton onClick={openPreview} disabled={preparing}>
          {PREVIEW_PDF}
        </CardCornerButton>
      ) : (
        <Button kind="main" type="button" pending={preparing} onClick={openPreview}>
          {PREVIEW_PDF}
        </Button>
      )}
      {open ? <DocumentPreviewView {...view} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
