/**
 * The one picker (FD-16, PN-2.3), pressed on a real page in memory: choose, search,
 * add someone new, clear, a required empty one, and a picker inside a picker.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"
import { useState } from "react"

import type { PickerRow, PickerType } from "@/lib/pickers/search"
import { InternalError } from "@/lib/ui/user-message"

const LISTS: Record<PickerType, PickerRow[]> = {
  client: [],
  professional: [
    { id: "p1", label: "Dr Ana Ash", detail: "Psychiatrist, Bay Rooms" },
    { id: "p2", label: "Dr Ben Lee", detail: "General practitioner" },
    { id: "p3", label: "Kim Oak", detail: null },
  ],
  organisation: [{ id: "o1", label: "Bay Rooms", detail: "Clinic" }],
}
const saved: string[] = []
let offline = false
let hold: Promise<void> | null = null

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("lib/pickers/actions")) {
    return {
      listPickerRows: async (type: PickerType) => ({ practiceId: "practice", rows: [...LISTS[type]] }),
      findPickerRow: async (type: PickerType, id: string) => {
        if (offline) throw new InternalError("offline")
        return LISTS[type].find((row) => row.id === id) ?? null
      },
    }
  }
  if (request.includes("record-panels/load")) {
    return {
      panelPracticeId: async () => "practice",
      loadProfessionalForm: async () => {
        if (offline) throw new InternalError("offline")
        return { professions: [], professional: null }
      },
    }
  }
  if (request.includes("lib/actions/contacts")) {
    return {
      saveProfessionalAction: async (_practice: string, _id: undefined, _state: unknown, data: FormData) => {
        const professional = {
          professionalId: "new-pro",
          title: null,
          firstName: String(data.get("first_name")),
          lastName: String(data.get("last_name")),
          professionName: null,
        }
        saved.push(String(data.get("organisation_links_json")))
        LISTS.professional.push({ id: "new-pro", label: `${professional.firstName} ${professional.lastName}`, detail: null })
        return { professionalId: professional.professionalId }
      },
      saveProfessionalOrganisationAction: async (_practice: string, _id: undefined, _state: unknown, data: FormData) => {
        const organisation = { organisationId: "new-org", organisationName: String(data.get("organisation_name")) }
        LISTS.organisation.push({ id: "new-org", label: organisation.organisationName, detail: null })
        return { organisationId: organisation.organisationId }
      },
    }
  }
  return load.call(this, request, ...rest)
}
globalThis.FormData = window.FormData

const dialogs = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"]')]
const top = () => dialogs().at(-1)!
const names = () => [...top().querySelectorAll("[data-picker-row]")].map((row) => row.querySelector("span span")?.textContent)
const box = (id: string) => document.getElementById(id) as HTMLElement
const words = (id: string) => document.getElementById(`${id}-value`)?.textContent
const button = (name: string, inside: ParentNode = top()) =>
  [...inside.querySelectorAll<HTMLElement>("button")].find((el) => el.textContent?.trim() === name)!
const row = (name: string) =>
  [...top().querySelectorAll<HTMLElement>("[data-picker-row]")].find((el) => el.textContent?.includes(name))!

async function wait(ms = 40) {
  const { act } = await import("react")
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })
}
async function press(el: HTMLElement) {
  assert.ok(el, "nothing to press")
  await tap(el)
  await wait()
}
async function type(field: HTMLInputElement | null, value: string) {
  assert.ok(field, "no box to type in")
  const { act } = await import("react")
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value)
    field.dispatchEvent(new Event("input", { bubbles: true }))
  })
}
const inTop = (id: string) => top().querySelector<HTMLInputElement>(`[id="${id}"]`)
const search = (value: string) => type(inTop("record_panel_search"), value)

async function main() {
  const { RecordPicker } = await import("@/components/shared/record-picker/record-picker")
  const { SidePanel } = await import("@/components/shared/side-panel")
  const { SaveForm } = await import("@/components/shared/save-form")
  const { Button, ButtonRow } = await import("@/components/shared/buttons")
  const { TextField } = await import("@/components/shared/fields")
  const { UserMessage } = await import("@/lib/ui/user-message")

  let sent: string[] = []
  let heard = 0
  let refuse = false
  function Page({ required, start = "" }: { required?: boolean; start?: string }) {
    const [value, setValue] = useState(start)
    return (
      <div onInput={() => (heard += 1)}>
        <SidePanel title="A form" onDismiss={() => {}}>
          <SaveForm action={(data) => void sent.push(String(data.get("referrer_id")))}>
            <TextField id="note" label="Note" defaultValue="" />
            <RecordPicker
              id="referrer_id"
              name="referrer_id"
              type="professional"
              label="Referrer"
              value={value}
              onChange={setValue}
              required={required}
              first={{ ids: ["p2"], title: "This client's own" }}
              beforeChoose={async () => {
                await hold
                if (refuse) throw new UserMessage("Not this one.")
              }}
            />
            <ButtonRow main={<Button kind="main" type="submit">Go</Button>} />
          </SaveForm>
        </SidePanel>
      </div>
    )
  }

  // --- choose ---
  let close = await show(<Page />)
  await type(document.querySelector<HTMLInputElement>("#note"), "typed first")
  assert.equal(words("referrer_id"), "Choose a professional")
  await press(box("referrer_id"))
  assert.equal(dialogs().length, 2)
  assert.deepEqual(names(), ["Dr Ben Lee", "Dr Ana Ash", "Kim Oak"], "the client's own come first")
  assert.match(top().textContent ?? "", /This client's own.*Everyone else/)
  await search("bay psych")
  assert.deepEqual(names(), ["Dr Ana Ash"], "searches the line underneath, in any order")
  await search("nobody")
  assert.match(top().textContent ?? "", /No professionals match/)
  await search("")
  const before = heard
  await press(row("Dr Ana Ash"))
  assert.equal(dialogs().length, 1, "choosing returns to the form")
  assert.equal(words("referrer_id"), "Dr Ana AshPsychiatrist, Bay Rooms")
  assert.equal(document.querySelector<HTMLInputElement>("#note")?.value, "typed first", "nothing typed is lost")
  assert.equal(heard, before + 1, "the form hears the choice, once")
  assert.ok(document.activeElement === box("referrer_id"), "focus returns to the box")

  // --- the chosen one is marked; searching is not typing in the form ---
  await press(box("referrer_id"))
  assert.equal(row("Dr Ana Ash").getAttribute("aria-current"), "true")
  await search("lee")
  assert.equal(heard, before + 1)
  await press(find("button", "Back"))
  assert.equal(words("referrer_id"), "Dr Ana AshPsychiatrist, Bay Rooms", "Back changes nothing")

  // --- a refusal stays on the list and says why ---
  refuse = true
  await press(box("referrer_id"))
  await press(row("Kim Oak"))
  assert.equal(dialogs().length, 2)
  assert.match(top().textContent ?? "", /Not this one/)
  refuse = false
  await press(find("button", "Back"))

  // --- a choice on its way can't be backed out of, so nothing changes afterwards ---
  let release = () => {}
  hold = new Promise((resolve) => (release = resolve))
  await press(box("referrer_id"))
  await press(row("Kim Oak"))
  await press(find("button", "Back"))
  assert.equal(dialogs().length, 2, "leaving waits for the choice")
  release()
  await wait()
  hold = null
  assert.equal(dialogs().length, 1)
  assert.equal(words("referrer_id"), "Kim Oak")

  // --- a form that can't load says so ---
  offline = true
  await press(box("referrer_id"))
  await press(button("+ Add professional"))
  assert.match(top().textContent ?? "", /load the form/)
  assert.equal(/Loading/.test(top().textContent ?? ""), false)
  offline = false
  await press(find("button", "Back"))
  await press(find("button", "Back"))

  // --- clear ---
  await press(button("Clear", dialogs()[0]!))
  assert.equal(words("referrer_id"), "Choose a professional")
  assert.ok(document.activeElement === box("referrer_id"), "focus stays on the field")
  assert.ok(button("Clear", dialogs()[0]!) === undefined)

  // --- add someone new, with a new organisation, never more than one step on top ---
  await press(box("referrer_id"))
  await search("Pat New")
  await press(button("+ Add professional"))
  assert.equal(dialogs().length, 2, "the form takes the list's place")
  assert.equal(inTop("first_name")?.value, "Pat", "starts with the name searched for")
  assert.equal(inTop("last_name")?.value, "New")
  await press(inTop("organisation_0")!)
  assert.equal(dialogs().length, 3)
  assert.equal(top().parentElement?.querySelector('[aria-label="Dismiss"]')?.className, "absolute inset-0", "covers the second panel, nothing darker behind")
  await press(button("+ Add organisation"))
  await type(inTop("organisation_name"), "New Rooms")
  await press(button("Save"))
  assert.equal(dialogs().length, 2, "saving the organisation returns to the professional")
  assert.equal(words("organisation_0"), "New Rooms")
  assert.equal(inTop("first_name")?.value, "Pat", "the professional's words are kept")
  await press(button("Save"))
  assert.equal(dialogs().length, 1, "saved means chosen, with no details in between")
  assert.equal(words("referrer_id"), "Pat New")
  assert.match(saved[0] ?? "", /new-org/)
  assert.equal(sent.length, 0, "saving in the panel never saves the form behind it")

  await tap(button("Go"))
  await wait()
  assert.deepEqual(sent, ["new-pro"], "the id goes with the form")
  await close()

  // --- required ---
  sent = []
  close = await show(<Page required />)
  await tap(button("Go"))
  await wait()
  assert.deepEqual(sent, [], "an empty required one refuses the save")
  assert.match(document.body.textContent ?? "", /Choose a professional\./)
  assert.ok(document.activeElement === box("referrer_id"))
  await press(box("referrer_id"))
  await press(row("Kim Oak"))
  assert.ok(!document.querySelector('[id="referrer_id-error"]'))
  assert.ok(button("Clear") === undefined, "a required one can't be cleared")
  await tap(button("Go"))
  await wait()
  assert.deepEqual(sent, ["p3"])
  await close()

  // --- already chosen, locked, and one that can't be found ---
  close = await show(<Page start="p2" />)
  await wait()
  assert.equal(words("referrer_id"), "Dr Ben LeeGeneral practitioner")
  await close()
  close = await show(
    <SaveForm>
      <RecordPicker id="who" name="who" type="professional" label="Who" locked defaultValue="p2" />
      <RecordPicker id="gone" type="professional" label="Gone" defaultValue="nobody" />
    </SaveForm>,
  )
  await wait()
  assert.equal(document.querySelector<HTMLInputElement>("#who")?.value, "Dr Ben Lee")
  assert.equal(document.querySelector<HTMLInputElement>("#who")?.readOnly, true)
  assert.equal(document.querySelector<HTMLInputElement>('[name="who"]')?.value, "p2")
  assert.equal(words("gone"), "No longer on the list")
  await close()

  console.log("record-picker.dom.selftest.tsx: ok")
}

void main().catch((error) => {
  console.error(error)
  process.exit(1)
})
