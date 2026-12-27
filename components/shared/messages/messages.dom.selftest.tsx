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

import { Button, ButtonRow } from "@/components/shared/buttons"
import { TextField } from "@/components/shared/fields"
import { SidePanel } from "@/components/shared/side-panel"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { couldNot } from "@/lib/ui/message-words"
import { UserMessage } from "@/lib/ui/user-message"

function alertText() {
  return document.querySelector('[role="alert"]')?.textContent ?? ""
}

function PanelForm() {
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  return (
    <SidePanel
      variant="section-form"
      title="Details"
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
      onDismiss={() => {}}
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

  console.log("messages.dom.selftest.tsx: ok")
}

void main()
