/**
 * PN.3.1 taps: footer buttons, Enter, two panels, pop-up over a panel, and reopen.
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
import { act, useRef, useState } from "react"

import Module from "node:module"

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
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
      addMedicalContactAction: async () => ({}),
      updateMedicalContactAction: async () => ({}),
      deleteMedicalContactAction: async () => ({}),
    }
  }
  if (request.includes("lib/pickers/actions")) {
    return {
      listPickerRows: async () => ({ practiceId: "p1", rows: [] }),
      findPickerRow: async (_type: string, id: string) => ({ id, label: "Lee Ng", detail: null }),
    }
  }
  if (request.includes("communications/open-email")) {
    return {
      openEmail: async () => ({
        sentAt: new Date("2026-12-01T00:00:00.000Z"),
        templateType: "welcome",
        toEmail: "lee@example.test",
        ccEmail: null,
        bccEmail: null,
        subject: "Hello",
        words: "Hello from Pat",
        status: "sent",
        errorMessage: null,
        clientName: "Lee Ng",
      }),
    }
  }
  return load.call(this, request, ...rest)
}

import { SidePanel } from "@/components/shared/side-panel"
import { TextField } from "@/components/shared/fields"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Button } from "@/components/shared/buttons"

function dialogs() {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
}

function footerButtons() {
  const footer = document.querySelector("[data-panel-footer]")
  assert.ok(footer, "panel footer is drawn")
  return [...footer.querySelectorAll("button")].map((button) => button.textContent?.trim())
}

async function typeInto(selector: string, value: string) {
  const field = document.querySelector<HTMLInputElement>(`[id="${selector}"]`)
  assert.ok(field, `missing ${selector}`)
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
    setter?.call(field, value)
    field.dispatchEvent(new Event("input", { bubbles: true }))
    field.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

async function pressEnter(selector: string) {
  const field = document.querySelector<HTMLInputElement>(`[id="${selector}"]`)
  assert.ok(field, `missing ${selector}`)
  const form = field.form
  assert.ok(form, "field belongs to a form")
  const save = [...document.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === "Save" && button.getAttribute("form") === form.id,
  )
  assert.ok(save, "Save submits this form")
  assert.equal(save.getAttribute("type"), "submit")
  const previous = globalThis.FormData
  globalThis.FormData = window.FormData
  await act(async () => {
    form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: save }))
  })
  globalThis.FormData = previous
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30))
  })
}

function RecordFormHost({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <SidePanel title="Add" dirty={false} onDismiss={() => {}}>
      {children}
    </SidePanel>
  )
}

function TwoPanels() {
  const opener = useRef<HTMLButtonElement>(null)
  const [second, setSecond] = useState(false)
  const [typed, setTyped] = useState("")
  return (
    <>
      <SidePanel title="First" dirty={typed !== ""} onDismiss={() => {}}>
        <TextField id="first_value" label="First" value={typed} onChange={setTyped} />
        <button ref={opener} type="button" onClick={() => setSecond(true)}>
          Open second
        </button>
      </SidePanel>
      {second ? (
        <SidePanel
          title="Second"
          dirty={false}
          returnFocusRef={opener}
          onDismiss={() => setSecond(false)}
        >
          Second body
        </SidePanel>
      ) : null}
    </>
  )
}

function PopupOverPanel() {
  const [ask, setAsk] = useState(false)
  return (
    <SidePanel title="First" dirty onDismiss={() => {}}>
      <Button kind="secondary" type="button" onClick={() => setAsk(true)}>
        Ask
      </Button>
      <ConfirmDialog
        open={ask}
        onOpenChange={setAsk}
        title="Remove this?"
        confirmLabel="Remove"
        onConfirm={() => setAsk(false)}
      />
    </SidePanel>
  )
}

async function escape() {
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
  })
  await new Promise((resolve) => setTimeout(resolve, 20))
}

async function main() {
  const { AppointmentForm } = await import("@/components/appointments/appointment-form")
  const { ClientRecordForm } = await import("@/components/clients/client-record-form")
  const { OrganisationForm } = await import("@/components/contacts/organisation-form")
  const { ProfessionalForm } = await import("@/components/contacts/professional-form")
  const { MembershipForm } = await import("@/components/practitioner/membership-form")
  const { ImportSageSrPanel } = await import("@/components/assessments/import-sage-sr-panel")
  const { EmailPanel } = await import("@/components/communications/email-panel")
  const { MedicalSupervisionPanel } = await import("@/components/client-background/medical-supervision-panel")
  let savedProfessional = 0
  let close = await show(
    <RecordFormHost>
      <ProfessionalForm
        action={async () => {
          savedProfessional += 1
          return {}
        }}
        professions={[]}
        initialValues={{
          title: null,
          firstName: "",
          lastName: "Ng",
          professionId: null,
          organisationLinks: [
            {
              organisationId: "o1",
              medicareProviderNumber: "",
              directSecureMessaging: "",
              directPhone: "",
              directEmail: "",
            },
          ],
        }}
        onSaved={() => {}}
      />
    </RecordFormHost>,
  )
  await new Promise((resolve) => setTimeout(resolve, 40))
  assert.ok(footerButtons().includes("Save") && footerButtons().includes("Cancel"))
  await typeInto("first_name", "Lee")
  await pressEnter("first_name")
  assert.equal(savedProfessional, 1, "Enter saves the professional form")
  await close()

  let savedOrganisation = 0
  close = await show(
    <RecordFormHost>
      <OrganisationForm
        action={async () => {
          savedOrganisation += 1
          return {}
        }}
        onSaved={() => {}}
      />
    </RecordFormHost>,
  )
  await new Promise((resolve) => setTimeout(resolve, 40))
  assert.ok(footerButtons().includes("Save") && footerButtons().includes("Cancel"))
  await typeInto("organisation_name", "Clinic")
  await pressEnter("organisation_name")
  assert.equal(savedOrganisation, 1, "Enter saves the organisation form")
  await close()

  close = await show(
    <RecordFormHost>
      <ClientRecordForm onSaved={() => {}} />
    </RecordFormHost>,
  )
  await new Promise((resolve) => setTimeout(resolve, 40))
  assert.ok(footerButtons().includes("Save") && footerButtons().includes("Cancel"))
  await typeInto("add-client-first_name", "Lee")
  await typeInto("add-client-last_name", "Ng")
  try {
    await pressEnter("add-client-first_name")
  } catch (error) {
    assert.match(String(error), /cookies|request scope|Selftest/)
  }
  await close()

  close = await show(
    <RecordFormHost>
      <AppointmentForm
        action={async () => ({})}
        practiceId="p1"
        availabilityBlocks={[]}
        practiceMemberships={[]}
        timeIntervalMinutes={15}
        initialValues={{
          clientId: "c1",
          appointmentDate: "2026-12-28",
          appointmentTime: "09:00:00",
          durationMinutes: 50,
          notes: null,
        }}
        onSaved={() => {}}
      />
    </RecordFormHost>,
  )
  await new Promise((resolve) => setTimeout(resolve, 80))
  assert.ok(footerButtons().includes("Save") && footerButtons().includes("Cancel"), "appointment buttons in the footer")
  const notes = document.querySelector<HTMLTextAreaElement>('[id="notes"]')
  assert.ok(notes)
  assert.equal(notes.form?.id != null && notes.form.id.length > 0, true)
  await close()

  close = await show(<TwoPanels />)
  await typeInto("first_value", "kept")
  await tap(find("button", "Open second"))
  assert.equal(dialogs().length, 2)
  const back = document.querySelector<HTMLElement>('[aria-label="Back"]')
  assert.ok(back, "second panel shows Back on the first draw")
  const second = back.closest('[role="dialog"]')
  assert.equal(second?.contains(document.activeElement), true, "focus stays in the second panel")
  await escape()
  assert.equal(dialogs().length, 1, "Escape closes only the top panel")
  assert.equal(document.body.textContent?.includes("Discard changes?"), false, "no pop-up for the first panel")
  assert.equal(document.querySelector<HTMLInputElement>('[id="first_value"]')?.value, "kept")
  assert.equal(document.activeElement, find("button", "Open second"), "focus returns to what opened the second")
  await escape()
  assert.ok(document.body.textContent?.includes("Discard changes?"), "second Escape asks to discard")
  await close()

  close = await show(<PopupOverPanel />)
  await tap(find("button", "Ask"))
  assert.ok(document.body.textContent?.includes("Remove this?"))
  await escape()
  assert.equal(document.body.textContent?.includes("Remove this?"), false, "Escape closes the pop-up")
  assert.equal(dialogs().length, 1, "the panel stays")
  await close()

  close = await show(
    <MembershipForm practices={[]} timeIntervalMinutes={15} onSaved={() => {}} />,
  )
  await tap(find("button", "Create new practice"))
  await typeInto("inline_practice_name", "Pat")
  await tap(find("button", "Close"))
  await tap(find("button", "Discard"))
  await tap(find("button", "Create new practice"))
  assert.equal(
    document.querySelector<HTMLInputElement>('[id="inline_practice_name"]')?.value,
    "",
    "reopened create practice is empty",
  )
  await close()

  let importClosed = 0
  close = await show(<ImportSageSrPanel clientId="c1" onClose={() => (importClosed += 1)} />)
  assert.equal(dialogs().length, 1)
  await tap(find("button", "Close"))
  assert.equal(importClosed, 1, "import closes")
  await close()

  // Finished, whatever each file came to: Done closes it.
  close = await show(<ImportSageSrPanel clientId="c1" onClose={() => (importClosed += 1)} />)
  const realFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ error: "Made-up reason." }), { status: 400 })
  const chooser = document.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(chooser, "files", { value: [new File(["x"], "made-up.pdf", { type: "application/pdf" })] })
  await act(async () => void chooser.dispatchEvent(new window.Event("change", { bubbles: true })))
  await tap(find("button", "Import 1 file"))
  await act(async () => {})
  globalThis.fetch = realFetch
  assert.ok(document.body.textContent?.includes("Made-up reason."), "the reason is on screen")
  await tap(find("button", "Done"))
  assert.equal(importClosed, 2, "Done closes a finished import")
  await close()

  let emailClosed = 0
  close = await show(<EmailPanel communicationId="m1" onClose={() => (emailClosed += 1)} />)
  await act(async () => {})
  assert.equal(dialogs().length, 1, "an email opens")
  assert.ok(document.body.textContent?.includes("Hello from Pat"), "with its words")
  const detailClose = dialogs()[0]?.querySelector<HTMLElement>('[aria-label="Close"]')
  assert.ok(detailClose)
  await tap(detailClose)
  assert.equal(emailClosed, 1)
  await close()

  close = await show(
    <MedicalSupervisionPanel
      clientId="c1"
      medication={{
        takingMedication: null,
        supervisingProfessionalId: null,
      }}
      medicalContacts={[]}
      onClose={() => {}}
    />,
  )
  assert.equal(dialogs().length, 1, "medical supervision opens")
  await close()

  console.log("side-panel.pn31.dom.selftest.tsx: ok")
}

void main()
