/**
 * Taps the real shared buttons (BT-1, BT-8, GU-10).
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { TextField } from "@/components/shared/fields"
import { OrganisationForm } from "@/components/contacts/organisation-form"
import { ProfessionalForm } from "@/components/contacts/professional-form"
import { FundingApprovalForm } from "@/components/funding/funding-approval-form"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { DocumentPreviewModal } from "@/components/documents/document-preview-modal"
import { DeleteConfirmationButton } from "@/components/delete-confirmation-button"
import { buttonKindLook, buttonLook } from "@/lib/ui/button-look"

function cancelCount() {
  return [...document.querySelectorAll("button, a")].filter(
    (el) => (el.textContent ?? "").trim() === "Cancel",
  ).length
}

async function noopAction() {
  return {}
}

/** The PDF preview's foot (BT-12): Save, Cancel and the menu, and what each one does. */
async function checkPreviewFoot() {
  // The test page can't run a form's action, so this records which form was sent.
  const done: string[] = []
  const onSubmit = (event: Event) => {
    event.preventDefault()
    event.stopImmediatePropagation()
    const form = event.target as HTMLFormElement
    done.push(`${form.textContent}: ${form.querySelector("input")?.value}`)
  }
  window.addEventListener("submit", onSubmit, true)
  const idle = { action: () => {}, pending: false }
  const preview = (send: boolean) => (
    <DocumentPreviewModal
      title="Review sample"
      pdfBase64="bm90LWEtcGRm"
      onCancel={() => done.push("cancel")}
      hiddenFields={{ sample: "kept" }}
      verb="Save"
      save={{ open: idle, download: idle, send: idle, error: null }}
      canSend={send}
    />
  )
  let close = await show(preview(true))
  await tap(find("button", "More options"))
  assert.deepEqual(
    [...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent),
    ["Save and download", "Save and send"],
  )
  await tap(find("menuitem", "Save and send"))
  await tap(find("button", "More options"))
  await tap(find("menuitem", "Save and download"))
  await tap(find("button", "Save"))
  await tap(find("button", "Cancel"))
  await tap(find("button", "Close"))
  assert.deepEqual(done, ["Save and send: kept", "Save and download: kept", "Save: kept", "cancel", "cancel"])
  const row = document.querySelector('[data-button-slot="main"]')!.parentElement!
  assert.match(row.className, /(^| )flex-row( |$)/, "one line on a phone")
  await close()

  close = await show(preview(false))
  await tap(find("button", "More options"))
  assert.equal(document.querySelectorAll('[role="menuitem"]').length, 1)
  await close()
  window.removeEventListener("submit", onSubmit, true)
}

async function main() {
  await checkPreviewFoot()
  // Enter in the text box: jsdom does not submit. The test asks the form to submit itself.
  console.log("Enter test: the form submits itself; Enter was not proved")
  let submitted = 0
  let close = await show(
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submitted += 1
      }}
    >
      <TextField id="note" label="Note" name="note" defaultValue="Ready" />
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
  const note = document.querySelector("input[name=note]")
  assert.ok(note instanceof HTMLInputElement)
  note.focus()
  assert.equal(document.activeElement, note)
  const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
  note.dispatchEvent(enter)
  // jsdom does not submit a form when Enter is pressed in a text box. A browser does, using the submit button.
  if (!enter.defaultPrevented && note instanceof HTMLInputElement && note.form) {
    const submitter = note.form.querySelector("button[type=submit]")
    assert.ok(submitter)
    note.form.requestSubmit(submitter as HTMLButtonElement)
  }
  assert.equal(save.getAttribute("type"), "submit")
  assert.equal(submitted, 1)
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
  assert.equal(buttonLook("secondary").includes("border-transparent"), false)
  assert.equal(buttonLook("add").includes("border-transparent"), false)
  assert.match(buttonLook("secondary"), /border-border/)
  assert.match(buttonLook("add"), /border-border/)
  assert.match(buttonLook("main"), /border-transparent/)
  assert.match(buttonLook("delete"), /border-transparent/)

  close = await show(
    <div>
      <Button kind="main">Save</Button>
      <Button kind="secondary">Cancel</Button>
      <Button kind="delete">Remove</Button>
      <Button kind="add">+ Add person</Button>
    </div>,
  )
  for (const [kind, words] of [
    ["main", "Save"],
    ["secondary", "Cancel"],
    ["delete", "Remove"],
    ["add", "+ Add person"],
  ] as const) {
    const el = [...document.querySelectorAll("[data-shared-button]")].find(
      (node) => node.getAttribute("data-shared-button") === kind,
    )
    assert.ok(el, kind)
    assert.equal((el.textContent ?? "").trim(), words)
    const look = el.className
    if (kind === "secondary" || kind === "add") {
      assert.match(look, /border-border/)
      assert.equal(look.includes("border-transparent"), false)
    } else {
      assert.match(look, /border-transparent/)
    }
  }
  await close()

  const professionalProps = {
    action: noopAction,
    professions: [],
    organisations: [],
  }
  for (const props of [
    { onCancel: () => {} },
    { cancelHref: "/contacts/professionals" },
    { onCancel: () => {}, cancelHref: "/contacts/professionals" },
  ]) {
    close = await show(<ProfessionalForm {...professionalProps} {...props} />)
    assert.equal(cancelCount(), 1)
    await close()
  }

  for (const props of [
    { onCancel: () => {} },
    { cancelHref: "/contacts/organisations" },
    { onCancel: () => {}, cancelHref: "/contacts/organisations" },
  ]) {
    close = await show(<OrganisationForm action={noopAction} {...props} />)
    assert.equal(cancelCount(), 1)
    await close()
  }

  const fundingProps = {
    practiceId: "practice",
    clients: [],
    approvalTypes: [],
    claims: [],
    referrers: [],
  }
  close = await show(
    <FundingApprovalForm {...fundingProps} embedded onCancel={() => {}} />,
  )
  assert.equal(cancelCount(), 1)
  await close()
  close = await show(
    <FundingApprovalForm {...fundingProps} cancelHref="/funding/approvals" />,
  )
  assert.equal(cancelCount(), 1)
  await close()
  close = await show(
    <FundingApprovalForm
      {...fundingProps}
      embedded
      onCancel={() => {}}
      cancelHref="/funding/approvals"
    />,
  )
  assert.equal(cancelCount(), 1)
  await close()

  console.log("buttons.dom.selftest.tsx: ok")
}

void main()
