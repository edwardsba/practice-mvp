/**
 * Taps a failed save in a side panel, on a page, and a failed delete (MS-2, PN-2, PN-5).
 */

import { find, show, tap } from "@/lib/testing/real-dom"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}

import assert from "node:assert/strict"
import { useState } from "react"
import { createPortal } from "react-dom"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { SidePanelFooter } from "@/components/shared/side-panel"
import { CardCornerButton } from "@/components/shared/card-corner"
import { FullSizeView } from "@/components/shared/full-size"
import { TextField } from "@/components/shared/fields"
import { ActionWithMessage } from "@/components/shared/messages"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { SidePanel } from "@/components/shared/side-panel"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { PdfViewer } from "@/components/documents/pdf-viewer"
import { couldNot, emailSentTo, previewDidNotLoad } from "@/lib/ui/message-words"
import { UserMessage } from "@/lib/ui/user-message"

const LONG_EMAIL = "averylongaddress.for.messages@exampleclinic.com.au"

function alertText() {
  return document.querySelector('[role="alert"]')?.textContent ?? ""
}

function PanelForm() {
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  return (
    <SidePanel
      title="Details"
      saving={saving}
      error={error}
      onDismiss={() => {}}
      footer={
        <SidePanelFooter
          saving={saving}
          error={error}
          onSave={() => {
            setError(null)
            setSaving(true)
            window.setTimeout(() => {
              void import("react").then(({ act }) => {
                void act(() => {
                  setSaving(false)
                  setError(couldNot("save"))
                })
              })
            }, 30)
          }}
        />
      }
    >
      <div>
        {Array.from({ length: 12 }, (_, index) => (
          <TextField key={index} id={`field_${index}`} label={`Field ${index + 1}`} value="" onChange={() => {}} />
        ))}
      </div>
    </SidePanel>
  )
}

function PageForm() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        setError(null)
        setPending(true)
        window.setTimeout(() => {
          void import("react").then(({ act }) => {
            void act(() => {
              setPending(false)
              setError(couldNot("save"))
            })
          })
        }, 30)
      }}
    >
      <TextField id="page_name" label="Name" value="" onChange={() => {}} />
      <ButtonRow
        pending={pending}
        error={error}
        main={
          <Button kind="main" type="submit" pending={pending} pendingWords="Saving…">
            Save
          </Button>
        }
      />
    </form>
  )
}

async function main() {
  let close = await show(<PanelForm />)
  const body = document.querySelector("[role=dialog] .overflow-y-auto")
  if (body instanceof HTMLElement) body.scrollTop = 0
  const saves = [...document.querySelectorAll("button")].filter((el) => (el.textContent ?? "").trim() === "Save")
  assert.ok(saves.length >= 1, "Save is drawn")
  await tap(saves[0]!)
  await new Promise((resolve) => setTimeout(resolve, 50))
  const panelAlert = document.querySelector('[role="alert"]')
  assert.ok(panelAlert, "panel error is announced")
  assert.equal(panelAlert?.textContent, couldNot("save"))
  const save = panelAlert?.parentElement?.querySelector("button")
  assert.ok(save, "Save sits in the same row as the error")
  assert.ok(panelAlert && save.compareDocumentPosition(panelAlert) & Node.DOCUMENT_POSITION_PRECEDING, "error is above Save")
  const footer = save.closest("[data-button-row]")
  assert.ok(footer?.contains(panelAlert), "error is in the footer row")
  await tap(save)
  assert.equal(alertText(), "", "pressing again clears the error")
  await close()

  close = await show(<PageForm />)
  await tap(find("button", "Save"))
  await new Promise((resolve) => setTimeout(resolve, 50))
  assert.equal(alertText(), couldNot("save"))
  const pageSave = find("button", "Save")
  const pageAlert = document.querySelector('[role="alert"]')
  assert.ok(pageAlert && pageSave.compareDocumentPosition(pageAlert) & Node.DOCUMENT_POSITION_PRECEDING)
  await tap(pageSave)
  assert.equal(alertText(), "")
  await close()

  const rejectDelete: { current: (() => void) | null } = { current: null }
  close = await show(
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Delete this appointment?"
      confirmLabel="Delete"
      onConfirm={() =>
        new Promise((_, reject) => {
          rejectDelete.current = () => reject(new UserMessage(couldNot("delete")))
        })
      }
    />,
  )
  await tap(find("button", "Delete"))
  rejectDelete.current?.()
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(alertText(), couldNot("delete"))
  await tap(find("button", "Delete"))
  assert.equal(alertText(), "", "pressing again clears the error while the delete runs")
  rejectDelete.current?.()
  await new Promise((resolve) => setTimeout(resolve, 30))
  assert.equal(alertText(), couldNot("delete"))
  await close()

  const originalFetch = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes("/api/email/template")) {
      return new Response(JSON.stringify({ subject: "Hello", message: "Body" }), { status: 200 })
    }
    if (url.includes("/send-email")) {
      return new Response(JSON.stringify({ sent: true }), { status: 200 })
    }
    return new Response(JSON.stringify({}), { status: 404 })
  }) as typeof fetch

  // A message from a control in a card's corner is the first line of the card, not in the corner.
  function CornerHarness() {
    const [sent, setSent] = useState<string | null>(null)
    const [open, setOpen] = useState(false)
    return (
      <SectionCard
        title="Crisis plan"
        corner={
          <>
            <ActionWithMessage
              status={sent}
              control={<CardCornerButton onClick={() => setSent(emailSentTo(LONG_EMAIL))}>Send it</CardCornerButton>}
            />
            <CardCornerButton onClick={() => setOpen(true)}>Look</CardCornerButton>
            {open
              ? createPortal(
                  <FullSizeView title="Sample" onClose={() => setOpen(false)}>
                    <ActionWithMessage error={couldNot("open")} />
                  </FullSizeView>,
                  document.body
                )
              : null}
          </>
        }
      >
        Body
      </SectionCard>
    )
  }
  close = await show(<CornerHarness />)
  await tap(find("button", "Look"))
  assert.equal(
    document.querySelector('[role="dialog"] [role="alert"]')?.textContent,
    couldNot("open"),
    "a message in a view opened from a corner shows in that view",
  )
  assert.equal(document.querySelector('[data-message-slot="card"]'), null)
  await tap(find("button", "Close"))
  await tap(find("button", "Send it"))
  const cardStatus = document.querySelector('[data-message-slot="card"] [role="status"]')
  assert.ok(cardStatus, "card message is in the body")
  assert.equal(cardStatus?.textContent, emailSentTo(LONG_EMAIL))
  const corner = document.querySelector("[data-slot=card-header]")
  assert.equal(corner?.querySelector('[role="status"]'), null, "card message is not in the corner")
  await close()

  function HeaderHarness() {
    const [status, setStatus] = useState<string | null>(null)
    return (
      <PageHeader
        page="/clients/[client_id]/communications"
        data={{ clientId: "sample", clientName: "Sample" }}
        kicker="Communications"
        title="Sample"
        action={
          <ActionWithMessage
            status={status}
            control={
              <Button kind="main" type="button" onClick={() => setStatus(emailSentTo(LONG_EMAIL))}>
                Send communication
              </Button>
            }
          />
        }
      />
    )
  }
  close = await show(<HeaderHarness />)
  const headerButton = find("button", "Send communication")
  await tap(headerButton)
  const headerStatus = document.querySelector('[data-message-slot="header"] [role="status"]')
  assert.ok(headerStatus, "header message is under the header")
  assert.equal(headerStatus?.textContent, emailSentTo(LONG_EMAIL))
  assert.equal(headerButton.parentElement?.querySelector('[role="status"]'), null, "header message is not beside the button")
  await close()

  function FooterPanel() {
    const [error, setError] = useState<string | null>(null)
    return (
      <SidePanel
        title="Person"
        error={error}
        onDismiss={() => {}}
        footer={
          <SidePanelFooter
            onCancel={() => {}}
            onSave={() => setError(couldNot("save"))}
          />
        }
      >
        Form
      </SidePanel>
    )
  }
  close = await show(<FooterPanel />)
  await tap(find("button", "Save"))
  assert.equal(alertText(), couldNot("save"))
  const footerAlert = document.querySelector('[role="alert"]')
  const footerSave = find("button", "Save")
  assert.ok(footerAlert && footerSave.compareDocumentPosition(footerAlert) & Node.DOCUMENT_POSITION_PRECEDING)
  await close()

  let failures = 0
  close = await show(<PdfViewer pdfBase64="bm90LWEtcGRm" onFail={() => (failures += 1)} />)
  const started = Date.now()
  while (Date.now() - started < 4000 && alertText() !== previewDidNotLoad()) {
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
  assert.equal(alertText(), previewDidNotLoad())
  assert.deepEqual(failures, 1, "the preview is told")
  await close()

  globalThis.fetch = originalFetch
  console.log("messages.dom.selftest.tsx: ok")
}

void main()
