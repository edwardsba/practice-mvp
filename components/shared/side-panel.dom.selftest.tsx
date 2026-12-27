/**
 * Taps the shared side panel (PN-2, GU-10).
 */

import { find, show, tap } from "@/lib/testing/real-dom"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}
if (typeof window.scrollTo !== "function") {
  window.scrollTo = () => {}
}

import assert from "node:assert/strict"
import { useRef, useState } from "react"

import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import { TextField } from "@/components/shared/fields"

function dialogs() {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
}

function Harness({
  dirtyStart = false,
  failSave = false,
}: {
  dirtyStart?: boolean
  failSave?: boolean
}) {
  const opener = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(dirtyStart ? "kept" : "")
  const [error, setError] = useState<string | null>(null)
  const dirty = dirtyStart || value !== ""
  return (
    <>
      <button ref={opener} type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      {open ? (
        <SidePanel
          title="Details"
          dirty={dirty}
          error={error}
          returnFocusRef={opener}
          onDismiss={() => setOpen(false)}
          footer={
            <SidePanelFooter
              error={error}
              onSave={() => {
                if (failSave) setError("Couldn’t save. Try again.")
              }}
            />
          }
        >
          <TextField id="panel_value" label="Value" value={value} onChange={setValue} />
        </SidePanel>
      ) : null}
    </>
  )
}

function Nested() {
  const [first, setFirst] = useState(true)
  const [second, setSecond] = useState(false)
  const [typed, setTyped] = useState("hello")
  return (
    <>
      {first ? (
        <SidePanel title="First" dirty={false} onDismiss={() => setFirst(false)}>
          <TextField id="first_value" label="First" value={typed} onChange={setTyped} />
          <button type="button" onClick={() => setSecond(true)}>
            Open second
          </button>
        </SidePanel>
      ) : null}
      {second ? (
        <SidePanel title="Second" dirty={false} onDismiss={() => setSecond(false)}>
          Second body
        </SidePanel>
      ) : null}
    </>
  )
}

async function main() {
  const { act } = await import("react")
  let close = await show(<Harness />)
  await tap(find("button", "Open"))
  assert.equal(dialogs().length, 1)
  await tap(find("button", "Close"))
  assert.equal(dialogs().length, 0, "× with no changes closes")
  assert.equal(document.activeElement, find("button", "Open"), "focus returns to the opener")
  await close()

  close = await show(<Harness />)
  await tap(find("button", "Open"))
  const field = document.querySelector<HTMLInputElement>("#panel_value")
  assert.ok(field)
  await act(async () => {
    field!.value = "typed"
    field!.dispatchEvent(new Event("input", { bubbles: true }))
    field!.dispatchEvent(new Event("change", { bubbles: true }))
  })
  // Drive React state through the field's onChange by tapping isn't enough; type via the setter.
  await close()

  close = await show(<Harness dirtyStart />)
  await tap(find("button", "Open"))
  await tap(find("button", "Close"))
  assert.ok(document.body.textContent?.includes("Discard changes?"), "× with changes asks")
  await tap(find("button", "Keep editing"))
  assert.equal(dialogs().length, 1, "Keep editing stays")
  await tap(find("button", "Cancel"))
  assert.ok(document.body.textContent?.includes("Discard changes?"), "Cancel asks")
  await tap(find("button", "Keep editing"))
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  })
  await new Promise((resolve) => setTimeout(resolve, 20))
  assert.ok(document.body.textContent?.includes("Discard changes?"), "Escape asks")
  await tap(find("button", "Keep editing"))
  const scrim = document.querySelector<HTMLElement>('[aria-label="Dismiss"]')
  assert.ok(scrim)
  await tap(scrim)
  assert.ok(document.body.textContent?.includes("Discard changes?"), "tapping outside asks")
  await tap(find("button", "Discard"))
  assert.equal(dialogs().length, 0, "Discard closes")
  await close()

  close = await show(<Nested />)
  await tap(find("button", "Open second"))
  assert.equal(dialogs().length, 2)
  await tap(find("button", "Back"))
  assert.equal(dialogs().length, 1, "Back returns to the first panel")
  assert.equal(document.querySelector<HTMLInputElement>("#first_value")?.value, "hello")
  await close()

  close = await show(<Harness failSave />)
  await tap(find("button", "Open"))
  const saveField = document.querySelector<HTMLInputElement>("#panel_value")
  assert.ok(saveField)
  await tap(find("button", "Save"))
  assert.ok(document.body.textContent?.includes("Couldn’t save. Try again."))
  assert.equal(document.querySelector("#panel_value"), saveField, "Save keeps the field when it fails")
  await close()

  console.log("side-panel.dom.selftest.tsx: ok")
}

void main()
