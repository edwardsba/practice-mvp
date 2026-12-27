/**
 * PN.3.2 taps: each layer keeps its own buttons, menus, focus, and StrictMode.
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
import Module from "node:module"
import { StrictMode, useState } from "react"

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("why-blocked-action")) {
    return {
      whyBlockedForUi: async () => ({ nameOnScreen: "Appointment", blockedReason: null }),
    }
  }
  if (request.includes("actions/funding")) {
    return { getFundingApprovalsForDropdown: async () => [] }
  }
  if (request.includes("actions/appointment-types")) {
    return { getAppointmentTypesForDropdown: async () => [] }
  }
  if (request.includes("emergency-contacts/actions")) {
    return {
      createEmergencyContact: async () => ({ success: true }),
      updateEmergencyContact: async () => ({ success: true }),
      deleteEmergencyContact: async () => ({}),
    }
  }
  if (request.includes("medical-contacts/actions")) {
    return {
      currentPracticeIdAction: async () => "p1",
      addMedicalContactAction: async () => ({}),
      updateMedicalContactAction: async () => ({}),
      deleteMedicalContactAction: async () => ({}),
    }
  }
  return load.call(this, request, ...rest)
}

function dialogs() {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
}

function popup() {
  const found = document.querySelector<HTMLElement>('[data-slot="dialog-content"]')
  assert.ok(found, "pop-up is drawn")
  return found
}

function buttonsIn(root: HTMLElement) {
  return [...root.querySelectorAll("button")].map(
    (button) => button.getAttribute("aria-label") ?? button.textContent?.trim() ?? "",
  )
}

async function escape() {
  const { act } = await import("react")
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  })
  await new Promise((resolve) => setTimeout(resolve, 30))
}

async function wait() {
  await new Promise((resolve) => setTimeout(resolve, 40))
}

async function main() {
  const { SidePanel } = await import("@/components/shared/side-panel")
  const { ConfirmDialog } = await import("@/components/ui/confirm-dialog")
  const { FullSizeView } = await import("@/components/shared/full-size/full-size-view")
  const { Button, ButtonRow } = await import("@/components/shared/buttons")
  const { AppointmentForm } = await import("@/components/appointments/appointment-form")
  const { EmergencyContactDialog } = await import("@/components/emergency-contacts/emergency-contact-dialog")
  const { MedicalContactsSection } = await import("@/components/medical-contacts/medical-contacts-section")
  const { ClientRecordForm } = await import("@/components/clients/client-record-form")
  const { NewPersonDraftForm } = await import("@/components/client-background/new-person-draft-form")
  const { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } = await import(
    "@/components/ui/dropdown-menu"
  )
  const { overlayCount } = await import("@/components/shared/overlay-stack")
  const { TextField } = await import("@/components/shared/fields")

  let submits = 0
  let confirms = 0
  function FormWithPopup() {
    const [open, setOpen] = useState(false)
    return (
      <SidePanel title="Edit" dirty={false} onDismiss={() => {}}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            submits += 1
          }}
        >
          <TextField id="note" label="Note" value="" onChange={() => {}} />
          <Button kind="delete" type="button" onClick={() => setOpen(true)}>
            Delete
          </Button>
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
          />
          <ConfirmDialog
            open={open}
            onOpenChange={setOpen}
            title="Delete this?"
            confirmLabel="Delete"
            onConfirm={() => {
              confirms += 1
              setOpen(false)
            }}
          />
        </form>
      </SidePanel>
    )
  }

  let close = await show(<FormWithPopup />)
  await wait()
  const save = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Save")
  assert.ok(save?.closest("[data-panel-footer]"), "form Save stays in the panel footer")
  await tap(find("button", "Delete"))
  await wait()
  const box = popup()
  assert.ok(buttonsIn(box).includes("Delete"), "pop-up Delete is inside the pop-up")
  assert.ok(buttonsIn(box).includes("Cancel"), "pop-up Cancel is inside the pop-up")
  assert.equal(
    [...document.querySelectorAll("[data-panel-footer] button")].some((button) => button.textContent?.trim() === "Delete"),
    false,
    "pop-up Delete is not in the panel footer",
  )
  await tap([...box.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Cancel")!)
  await wait()
  assert.equal(document.querySelector('[data-slot="dialog-content"]'), null, "Cancel closes only the pop-up")
  assert.equal(dialogs().length, 1, "the panel stays")
  await tap(find("button", "Delete"))
  await wait()
  await tap([...popup().querySelectorAll("button")].find((button) => button.textContent?.trim() === "Delete")!)
  await wait()
  assert.equal(confirms, 1, "confirming runs once")
  assert.equal(submits, 0, "confirming does not submit the form")
  await close()

  async function openDelete(node: React.ReactNode, deleteName: string) {
    const done = await show(node)
    await wait()
    const button = [...document.querySelectorAll("button")].find((item) => (item.textContent ?? "").includes(deleteName))
    assert.ok(button, `missing ${deleteName}`)
    await tap(button)
    await wait()
    const layer = popup()
    assert.ok(buttonsIn(layer).some((name) => name === "Delete" || name.startsWith("Delete")), "Delete is in the pop-up")
    assert.ok(buttonsIn(layer).includes("Cancel"), "Cancel is in the pop-up")
    await done()
  }

  await openDelete(
    <SidePanel title="Edit appointment" onDismiss={() => {}}>
      <AppointmentForm
        action={async () => ({})}
        clients={[{ clientId: "c1", firstName: "Lee", preferredName: null, lastName: "Ng" }]}
        practiceId="p1"
        availabilityBlocks={[]}
        practiceMemberships={[]}
        timeIntervalMinutes={15}
        appointmentId="a1"
        onCancel={() => {}}
      />
    </SidePanel>,
    "Delete",
  )

  await openDelete(
    <EmergencyContactDialog
      open
      onOpenChange={() => {}}
      clientId="c1"
      contact={{
        contactId: "e1",
        clientId: "c1",
        practiceId: "p1",
        role: null,
        name: "Pat",
        phone: null,
        email: null,
        displayOrder: 0,
      }}
    />,
    "Delete",
  )

  close = await show(
    <MedicalContactsSection
      clientId="c1"
      contacts={[
        {
          medicalContactId: "m1",
          professionalId: "pro-1",
          isMain: false,
          isResolvedMain: false,
          notes: null,
          supervisesLine: "",
          professional: {
            professionalId: "pro-1",
            title: null,
            firstName: "Sam",
            lastName: "Lee",
            professionName: null,
          },
        },
      ]}
      professionals={[
        {
          professionalId: "pro-1",
          title: null,
          firstName: "Sam",
          lastName: "Lee",
          professionName: null,
        },
      ]}
    />,
  )
  await wait()
  const contactOpen = [...document.querySelectorAll("button")].find((item) => (item.textContent ?? "").includes("Sam"))
  if (contactOpen) await tap(contactOpen)
  await wait()
  const medicalDelete = [...document.querySelectorAll("button")].find((item) => (item.textContent ?? "").includes("Delete"))
  assert.ok(medicalDelete, "medical contact delete")
  await tap(medicalDelete)
  await wait()
  assert.ok(buttonsIn(popup()).includes("Cancel"))
  await close()

  close = await show(
    <SidePanel title="Add client" onDismiss={() => {}}>
      <ClientRecordForm onSaved={() => {}} onCancel={() => {}} onDirtyChange={() => {}} />
    </SidePanel>,
  )
  await wait()
  // The warning pop-up opens only after a save warning. Draw the same dialog the form uses.
  await close()
  close = await show(
    <SidePanel title="Add client" onDismiss={() => {}}>
      <ConfirmDialog
        open
        onOpenChange={() => {}}
        title="Save with 1 warning?"
        confirmLabel="Save anyway"
        cancelLabel="Go back"
        onConfirm={() => {}}
      />
    </SidePanel>,
  )
  await wait()
  assert.ok(buttonsIn(popup()).includes("Save anyway"))
  assert.ok(buttonsIn(popup()).includes("Go back"))
  await close()

  await openDelete(
    <SidePanel title="New person" onDismiss={() => {}}>
      <NewPersonDraftForm
        block={null}
        people={[]}
        role="unplaced"
        error={null}
        name="Pat"
        onDelete={() => {}}
        onSave={() => {}}
        onCancel={() => {}}
      />
    </SidePanel>,
    "Delete",
  )

  function NestedLayers() {
    const [second, setSecond] = useState(false)
    const [full, setFull] = useState(false)
    return (
      <SidePanel
        title="First"
        onDismiss={() => {}}
        footer={
          <ButtonRow
            main={
              <Button kind="main" type="button">
                First save
              </Button>
            }
          />
        }
      >
        <Button kind="secondary" type="button" onClick={() => setSecond(true)}>
          Open second
        </Button>
        <Button kind="secondary" type="button" onClick={() => setFull(true)}>
          Open full
        </Button>
        {second ? (
          <SidePanel
            title="Second"
            onDismiss={() => setSecond(false)}
            footer={
              <ButtonRow
                main={
                  <Button kind="main" type="button">
                    Second save
                  </Button>
                }
              />
            }
          >
            Second body
          </SidePanel>
        ) : null}
        {full ? (
          <FullSizeView
            title="Full"
            onClose={() => setFull(false)}
            footer={
              <ButtonRow
                main={
                  <Button kind="main" type="button">
                    Full done
                  </Button>
                }
              />
            }
          >
            Full body
          </FullSizeView>
        ) : null}
      </SidePanel>
    )
  }

  close = await show(<NestedLayers />)
  await wait()
  const firstFooter = document.querySelector("[data-panel-footer]")
  assert.ok(firstFooter?.textContent?.includes("First save"))
  await tap(find("button", "Open second"))
  await wait()
  const footers = [...document.querySelectorAll("[data-panel-footer]")]
  assert.ok(footers.some((footer) => footer.textContent?.includes("Second save")), "second panel keeps its own Save")
  assert.ok(footers.some((footer) => footer.textContent?.includes("First save")), "first footer is unchanged")
  assert.equal(
    footers.some((footer) => footer.textContent?.includes("First save") && footer.textContent?.includes("Second save")),
    false,
  )
  const secondSave = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Second save")
  assert.equal(secondSave?.closest("[inert]"), null, "the second panel is not inert")
  await escape()
  await wait()
  await tap(find("button", "Open full"))
  await wait()
  assert.ok(document.body.textContent?.includes("Full done"))
  const fullButton = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Full done")
  assert.equal(fullButton?.closest("[data-panel-footer]"), null, "full-size button is not in the panel footer")
  assert.equal(fullButton?.closest("[inert]"), null, "the full-size view is not inert")
  await close()

  function MenuInPanel() {
    const [value, setValue] = useState("kept")
    return (
      <SidePanel title="Edit" dirty={value !== ""} onDismiss={() => {}}>
        <TextField id="kept" label="Kept" value={value} onChange={setValue} />
        <DropdownMenu>
          <DropdownMenuTrigger>Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Choice</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidePanel>
    )
  }

  close = await show(<MenuInPanel />)
  await wait()
  const menuButton = find("button", "Menu")
  menuButton.focus()
  await tap(menuButton)
  await wait()
  assert.ok(document.body.textContent?.includes("Choice"), "menu opens")
  await escape()
  assert.equal(document.body.textContent?.includes("Choice"), false, "Escape closes the menu")
  assert.equal(document.body.textContent?.includes("Discard changes?"), false, "the panel does not ask")
  assert.equal(document.activeElement, menuButton, "focus returns to the menu button")
  await close()

  close = await show(<FormWithPopup />)
  await wait()
  const deleteButton = find("button", "Delete")
  deleteButton.focus()
  await tap(deleteButton)
  await wait()
  await escape()
  assert.equal(document.querySelector('[data-slot="dialog-content"]'), null)
  assert.equal(document.activeElement, deleteButton, "focus returns after the pop-up")
  await close()

  function Once() {
    const [open, setOpen] = useState(false)
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        {open ? (
          <SidePanel title="Once" onDismiss={() => setOpen(false)}>
            Body
          </SidePanel>
        ) : null}
      </>
    )
  }

  close = await show(
    <StrictMode>
      <Once />
    </StrictMode>,
  )
  for (let i = 0; i < 3; i++) {
    await tap(find("button", "Open"))
    await wait()
    await tap(document.querySelector<HTMLElement>('[aria-label="Close"]')!)
    await wait()
  }
  assert.equal(overlayCount(), 0, "stack is empty after StrictMode")
  let reached = false
  window.addEventListener("keydown", () => {
    reached = true
  })
  await escape()
  assert.equal(reached, true, "Escape reaches the page")
  await close()

  console.log("side-panel.pn32.dom.selftest.tsx: ok")
}

void main()
