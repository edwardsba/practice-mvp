/**
 * PN.4.1 taps: a failed save keeps every answer, and Save sends once.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}
if (typeof globalThis.cancelAnimationFrame !== "function") {
  globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id)
}

import assert from "node:assert/strict"
import Module from "node:module"
import { useActionState, useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import {
  FileField,
  LongTextField,
  MultiChoiceField,
  NumberField,
  SelectField,
  SingleChoiceField,
  TextField,
  TickField,
} from "@/components/shared/fields"
import { DateField, TimeField } from "@/components/shared/date-fields"
import { ListField } from "@/components/shared/fields"
import { SaveForm } from "@/components/shared/save-form"
import { SidePanel } from "@/components/shared/side-panel"

type SaveMode = "fail" | "ok"
let mode: SaveMode = "fail"
const sent: FormData[] = []
let calls = 0
let release: (() => void) | null = null

async function recordAction(formData: FormData) {
  calls += 1
  sent.push(formData)
  if (release) await new Promise<void>((resolve) => {
    const previous = release
    release = () => {
      previous?.()
      resolve()
    }
  })
  if (mode === "fail") return { error: "Couldn’t save. Try again." }
  return { success: true }
}

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("edit/actions")) {
    return {
      updateClientContactDetails: async (
        _clientId: string,
        _notes: boolean,
        _prev: unknown,
        formData: FormData,
      ) => recordAction(formData),
    }
  }
  if (request.includes("clients/actions") || request.endsWith("/clients/actions")) {
    return {
      createClient: async (_prev: unknown, formData: FormData) => recordAction(formData),
    }
  }
  if (request.includes("background/actions")) {
    return {
      savePersonalDetailsAction: async (_id: string, input: { contact: { commsOptOut: boolean } }) => {
        calls += 1
        sent.push(new FormData())
        if (mode === "fail") return { error: "Couldn’t save. Try again." }
        return {
          contact: input.contact,
          identity: {
            bornInAustralia: null,
            countryOfBirth: "",
            ageOnArrival: null,
            aboriginalTorresStrait: null,
            culturalBackgroundYesNo: null,
            raceEthnicity: "",
            languageOtherThanEnglish: null,
            primaryLanguage: "",
            religionYesNo: null,
            religion: "",
            sex: "",
            genderIdentity: "",
            pronouns: "",
            sexualOrientation: "",
            sexualOrientationOther: "",
            disability: null,
            disabilityDetail: "",
            accessibilityNeeds: "",
          },
        }
      },
    }
  }
  if (request.includes("practitioner/actions")) {
    return {
      updatePractitionerProfile: async (_prev: unknown, formData: FormData) => recordAction(formData),
    }
  }
  if (request.includes("appointment-types") || request.includes("lib/actions/appointment")) {
    return {
      upsertAppointmentType: async () => recordAction(new FormData()),
    }
  }
  if (request.includes("email-templates")) {
    return {
      upsertEmailTemplate: async () => recordAction(new FormData()),
      deleteEmailTemplate: async () => ({}),
    }
  }
  if (request.includes("emergency-contacts")) {
    return {
      updateEmergencyContact: async () => recordAction(new FormData()),
    }
  }
  if (request.includes("membership")) {
    return {
      upsertMembership: async () => recordAction(new FormData()),
    }
  }
  if (request.includes("practice/actions")) {
    return {
      updatePractice: async (_prev: unknown, formData: FormData) => recordAction(formData),
    }
  }
  if (request.includes("report-types")) {
    return {
      upsertReportType: async () => recordAction(new FormData()),
    }
  }
  if (request.includes("actions/contacts")) {
    return {
      saveProfessionAction: async (_p: string, _id: unknown, _prev: unknown, formData: FormData) =>
        recordAction(formData),
    }
  }
  if (request.includes("lib/actions/funding") || request.includes("actions/funding")) {
    return {
      upsertFundingApproval: async (_prev: unknown, formData: FormData) => recordAction(formData),
      upsertClaimType: async (_prev: unknown, formData: FormData) => recordAction(formData),
      upsertFundingApprovalType: async () => recordAction(new FormData()),
      createUnplacedReferrerPerson: async () => ({
        relationshipRecordId: "rel-1",
      }),
    }
  }
  if (request.includes("lib/actions/appointments") || request.includes("actions/appointments")) {
    return {
      findClientsWithSameContact: async () => ({ emailMatches: [], phoneMatches: [] }),
    }
  }
  return load.call(this, request, ...rest)
}

async function wait(ms = 40) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

async function typeInto(id: string, value: string) {
  const { act } = await import("react")
  const field = document.getElementById(id) as HTMLInputElement | HTMLTextAreaElement | null
  assert.ok(field, id)
  await act(async () => {
    const proto =
      field instanceof HTMLTextAreaElement
        ? Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")
        : Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")
    proto?.set?.call(field, value)
    field.dispatchEvent(new Event("input", { bubbles: true }))
    field.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

async function submitSave() {
  const save = [...document.querySelectorAll("button")].find((button) => button.textContent?.trim() === "Save")
  assert.ok(save, "Save")
  await tap(save)
  await wait(60)
}

function tickNamed(label: string) {
  const row = [...document.querySelectorAll("label, [role=checkbox], button")].find((node) =>
    (node.textContent ?? "").includes(label),
  )
  assert.ok(row, label)
  return row as HTMLElement
}

function FieldHarness({ action }: { action: (data: FormData) => Promise<unknown> }) {
  const [state, formAction, pending] = useActionState(async (_prev: unknown, data: FormData) => action(data), {})
  const [text, setText] = useState("Ann")
  const [long, setLong] = useState("Note")
  const [num, setNum] = useState("1")
  const [choice, setChoice] = useState("a")
  const [many, setMany] = useState<string[]>(["a"])
  const [tick, setTick] = useState(false)
  const [date, setDate] = useState("2026-01-02")
  const [time, setTime] = useState("09:00")
  const [list, setList] = useState(["one"])
  return (
    <SaveForm action={formAction} className="space-y-3">
      <TextField id="t" label="Text" name="text" value={text} onChange={setText} />
      <LongTextField id="l" label="Long" name="long" value={long} onChange={setLong} />
      <NumberField id="n" label="Number" name="num" value={num} onChange={setNum} />
      <SelectField id="s" label="Choice" name="choice" value={choice} onChange={setChoice}>
        <option value="a">A</option>
        <option value="b">B</option>
      </SelectField>
      <SingleChoiceField
        id="r"
        label="Radio"
        name="radio"
        value={choice}
        onChange={setChoice}
        options={[
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ]}
      />
      <MultiChoiceField
        id="m"
        label="Many"
        values={many}
        onChange={setMany}
        options={[
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ]}
      />
      <TickField id="k" label="Tick" name="tick" checked={tick} value="on" onChange={setTick} />
      <DateField id="d" label="Date" name="date" value={date} onChange={setDate} />
      <TimeField id="tm" label="Time" name="time" value={time} onChange={setTime} intervalMinutes={15} />
      <ListField id="li" label="List" name="list" values={list} onChange={setList} />
      <FileField id="f" label="File" name="file" />
      <ButtonRow
        pending={pending}
        error={(state as { error?: string }).error}
        main={
          <Button kind="main" type="submit">
            Save
          </Button>
        }
      />
    </SaveForm>
  )
}

const contact = {
  firstName: "Alexandra",
  preferredName: "Alex",
  lastName: "Sample",
  dateOfBirth: "1990-01-02",
  email: "alex@example.test",
  phone: "0400000000",
  address: "1 Example Street",
  notes: "Keep these notes",
  commsOptOut: false,
  reminderOptOut: false,
  preSessionOptOut: false,
  postSessionOptOut: false,
  adminCommsOptOut: false,
  onlineBookingPermitted: true,
}

const identity = {
  sex: "",
  genderDiffersFromSex: false,
  genderIdentity: "",
  pronounsOther: "",
  pronouns: "",
  sexualOrientation: "" as const,
  sexualOrientationOther: "",
  disability: null,
  disabilityDetail: "",
  accessibilityNeeds: "",
  bornInAustralia: null,
  countryOfBirth: "",
  ageOnArrival: null,
  aboriginalTorresStrait: null,
  culturalBackgroundYesNo: null,
  raceEthnicity: "",
  languageOtherThanEnglish: null,
  primaryLanguage: "",
  religionYesNo: null,
  religion: "",
}

async function main() {
  mode = "fail"
  calls = 0
  sent.length = 0
  let close = await show(<FieldHarness action={recordAction} />)
  await typeInto("t", "Bea")
  await typeInto("l", "Longer")
  await typeInto("n", "4")
  const select = document.getElementById("s") as HTMLSelectElement
  const { act } = await import("react")
  await act(async () => {
    select.value = "b"
    select.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await tap(tickNamed("Tick"))
  const file = document.getElementById("f") as HTMLInputElement
  const picked = new File(["hello"], "note.txt", { type: "text/plain" })
  await act(async () => {
    Object.defineProperty(file, "files", { value: [picked], configurable: true })
    file.dispatchEvent(new Event("change", { bubbles: true }))
  })
  await submitSave()
  assert.equal((document.getElementById("t") as HTMLInputElement).value, "Bea")
  assert.equal((document.getElementById("l") as HTMLTextAreaElement).value, "Longer")
  assert.equal((document.getElementById("n") as HTMLInputElement).value, "4")
  assert.equal((document.getElementById("k") as HTMLInputElement).checked, true)
  assert.equal(sent.at(-1)?.get("text"), "Bea")
  assert.equal(sent.at(-1)?.get("long"), "Longer")
  assert.equal(sent.at(-1)?.get("tick"), "on")
  mode = "ok"
  await submitSave()
  assert.equal(sent.at(-1)?.get("text"), "Bea")
  assert.equal(sent.at(-1)?.get("tick"), "on")
  await close()

  const { ContactDetailsForm } = await import("@/components/clients/contact-details-form")
  mode = "fail"
  calls = 0
  sent.length = 0
  close = await show(
    <ContactDetailsForm clientId="c1" client={contact} showNotes onClose={() => {}} />,
  )
  await wait()
  await tap(tickNamed("Global contact opt-out"))
  await submitSave()
  const opt = document.getElementById("contact-details-comms_opt_out") as HTMLInputElement | null
  assert.equal(opt?.checked, true, "contact details keeps the opt-out tick")
  assert.equal(sent.at(-1)?.get("comms_opt_out"), "on")
  await typeInto("contact-details-first_name", "   ")
  await submitSave()
  assert.ok(document.body.textContent?.includes("First name and last name are required."))
  await close()

  const { ClientRecordForm } = await import("@/components/clients/client-record-form")
  mode = "fail"
  sent.length = 0
  close = await show(
    <SidePanel title="Add client" onDismiss={() => {}}>
      <ClientRecordForm onSaved={() => {}} onCancel={() => {}} onDirtyChange={() => {}} />
    </SidePanel>,
  )
  await wait()
  await typeInto("add-client-first_name", "Lee")
  await typeInto("add-client-last_name", "Ng")
  await tap(find("button", "Show all details"))
  await wait()
  await tap(tickNamed("Global contact opt-out"))
  await submitSave()
  await wait(80)
  assert.equal((document.getElementById("add-client-comms_opt_out") as HTMLInputElement | null)?.checked, true)
  await close()

  const { PersonalDetailsPanel } = await import("@/components/client-background/personal-details-panel")
  mode = "fail"
  close = await show(
    <PersonalDetailsPanel
      clientId="c1"
      contact={contact}
      identity={identity}
      onClose={() => {}}
    />,
  )
  await wait()
  await tap(tickNamed("Global contact opt-out"))
  await submitSave()
  assert.equal((document.getElementById("personal_details-comms_opt_out") as HTMLInputElement | null)?.checked, true)
  await close()

  const { FundingApprovalForm } = await import("@/components/funding/funding-approval-form")
  mode = "fail"
  calls = 0
  sent.length = 0
  close = await show(
    <FundingApprovalForm
      practiceId="p1"
      clients={[{ clientId: "c1", firstName: "Alexandra", preferredName: null, lastName: "Sample" }]}
      approvalTypes={[]}
      claims={[]}
      referrers={[]}
      relationships={[]}
      lockClient
      initialValues={{ clientId: "c1" }}
      initialKind="referral"
      embedded
      onCancel={() => {}}
    />,
  )
  await wait()
  const family = [...document.querySelectorAll("label, button, [role=radio]")].find((node) =>
    (node.textContent ?? "").includes("Family or friend"),
  )
  if (family) await tap(family as HTMLElement)
  await wait()
  const add = [...document.querySelectorAll("button")].find((button) => button.textContent?.includes("Add person"))
  assert.ok(add, "Add person")
  await tap(add)
  await wait()
  await typeInto("new_person_given_name", "Sam")
  const role = document.getElementById("new_person_role") as HTMLSelectElement | null
  if (role) {
    role.value = role.options[1]?.value ?? ""
    role.dispatchEvent(new Event("change", { bubbles: true }))
  }
  const innerSave = [...document.querySelectorAll("button")].filter((button) => button.textContent?.trim() === "Save")
  assert.ok(innerSave.length >= 1)
  const before = calls
  await tap(innerSave[0]!)
  await wait(80)
  assert.equal(calls, before, "adding a person does not submit the funding form")
  await close()

  mode = "fail"
  calls = 0
  let unblock: (() => void) | null = null
  release = () => {}
  close = await show(
    <SaveForm
      action={async (data) => {
        await new Promise<void>((resolve) => {
          unblock = resolve
        })
        return recordAction(data)
      }}
    >
      <TextField id="once" label="Once" name="once" defaultValue="A" />
      <ButtonRow
        main={
          <Button kind="main" type="submit">
            Save
          </Button>
        }
      />
    </SaveForm>,
  )
  const save = find("button", "Save")
  await tap(save)
  await tap(save)
  await wait(20)
  assert.equal(calls, 0)
  ;(unblock as (() => void) | null)?.()
  release = null
  await wait(40)
  assert.equal(calls, 1, "two quick presses send once")
  await close()

  const { PracticeForm } = await import("@/app/practice/practice-form")
  mode = "fail"
  sent.length = 0
  close = await show(
    <PracticeForm
      practice={{
        practiceName: "Harbour",
        locationNickname: null,
        timezone: "Australia/Sydney",
        address: null,
        phone: null,
        fax: null,
        email: null,
        website: null,
        abn: null,
      }}
    />,
  )
  await typeInto("practice_name", "Harbour Rooms")
  await submitSave()
  assert.equal((document.getElementById("practice_name") as HTMLInputElement).value, "Harbour Rooms")
  assert.equal(sent.at(-1)?.get("practice_name"), "Harbour Rooms")
  await close()

  const { OrganisationForm } = await import("@/components/contacts/organisation-form")
  mode = "fail"
  sent.length = 0
  close = await show(
    <OrganisationForm
      action={async (_prev, formData) => {
        await recordAction(formData)
        return { error: "Couldn’t save. Try again." }
      }}
      onCancel={() => {}}
    />,
  )
  await typeInto("organisation_name", "North Clinic")
  await submitSave()
  assert.equal((document.getElementById("organisation_name") as HTMLInputElement).value, "North Clinic")
  await close()

  const { ProfessionsManager } = await import("@/components/contacts/professions-manager")
  mode = "fail"
  close = await show(<ProfessionsManager practiceId="p1" professions={[]} />)
  await typeInto("profession_name", "GP")
  const addProfession = [...document.querySelectorAll("button")].find((button) =>
    button.textContent?.includes("Add profession"),
  )
  assert.ok(addProfession)
  await tap(addProfession)
  await wait(60)
  assert.equal((document.getElementById("profession_name") as HTMLInputElement).value, "GP")
  await close()

  const { ReportTypeForm } = await import("@/components/settings/report-type-form")
  mode = "fail"
  close = await show(<ReportTypeForm practiceId="p1" cancelHref="/settings/report-types" />)
  await typeInto("name", "Letter")
  await submitSave()
  assert.equal((document.getElementById("name") as HTMLInputElement).value, "Letter")
  await close()

  const { ClaimTypesManager } = await import("@/components/funding/claim-types-manager")
  mode = "fail"
  close = await show(<ClaimTypesManager practiceId="p1" claimTypes={[]} />)
  await typeInto("new_claim_type_name", "Medicare")
  const addClaim = [...document.querySelectorAll("button")].find((button) => button.textContent?.includes("Add claim type"))
  assert.ok(addClaim)
  await tap(addClaim)
  await wait(60)
  assert.equal((document.getElementById("new_claim_type_name") as HTMLInputElement).value, "Medicare")
  await close()

  console.log("save-form.pn41.dom.selftest.tsx: ok")
}

void main()
