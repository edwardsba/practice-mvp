/**
 * Taps the real shared buttons (BT-1, BT-8, GU-10).
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { DeleteConfirmationButton } from "@/components/delete-confirmation-button"
import { buttonKindLook, buttonLook } from "@/lib/ui/button-look"

async function main() {
  let submitted = 0
  let close = await show(
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submitted += 1
      }}
    >
      <ButtonRow
        main={
          <Button kind="main" type="submit">
            Save
          </Button>
        }
        secondary={
          <Button kind="secondary" type="button">
            Cancel
          </Button>
        }
        remove={
          <Button kind="delete" type="button">
            Remove
          </Button>
        }
      />
    </form>,
  )
  const order = [...document.querySelectorAll("[data-shared-button]")].map(
    (el) => el.getAttribute("data-shared-button"),
  )
  assert.deepEqual(order, ["main", "secondary", "delete"])
  const save = find("button", "Save")
  save.focus()
  assert.equal(document.activeElement, save)
  save.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
  // Native submit: a submit button is the form's default button.
  assert.equal(save.getAttribute("type"), "submit")
  await close()

  let taps = 0
  close = await show(
    <ButtonRow
      pending
      main={
        <Button
          kind="main"
          type="button"
          pending
          pendingWords="Saving…"
          onClick={() => {
            taps += 1
          }}
        >
          Save
        </Button>
      }
      secondary={
        <Button kind="secondary" type="button">
          Cancel
        </Button>
      }
    />,
  )
  const saving = find("button", "Saving…")
  assert.equal(saving.hasAttribute("disabled"), true)
  assert.equal(find("button", "Cancel").hasAttribute("disabled"), true)
  await tap(saving)
  await tap(saving)
  assert.equal(taps, 0)
  await close()

  close = await show(
    <Button kind="main" href="/clients">
      Open clients
    </Button>,
  )
  assert.equal(find("link", "Open clients").getAttribute("href"), "/clients")
  await close()

  submitted = 0
  close = await show(
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submitted += 1
      }}
    >
      <Button kind="main" type="submit">
        Save
      </Button>
    </form>,
  )
  await tap(find("button", "Save"))
  assert.equal(submitted, 1)
  await close()

  close = await show(
    <ConfirmDialog
      open
      onOpenChange={() => {}}
      title="Discard changes?"
      confirmLabel="Discard"
      onConfirm={() => {}}
    />,
  )
  assert.equal(document.activeElement, find("button", "Cancel"))
  await close()

  close = await show(
    <DeleteConfirmationButton
      entityName="appointment"
      blockedReason="This appointment still has a session note."
      onDelete={async () => {}}
    />,
  )
  const del = find("button", "Delete appointment")
  assert.equal(del.hasAttribute("disabled"), true)
  assert.match(document.body.textContent ?? "", /still has a session note/)
  await close()

  const before = buttonLook("add")
  assert.match(before, /min-h-11/)
  assert.match(buttonKindLook.add, /border-dashed/)
  console.log("buttons.dom.selftest.tsx: ok")
}

void main()
