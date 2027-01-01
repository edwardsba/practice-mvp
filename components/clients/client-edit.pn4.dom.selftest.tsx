/**
 * PN.4 taps: Edit client folding cards and the contact panel.
 */

import { find, show, tap } from "@/lib/testing/real-dom"

if (typeof globalThis.requestAnimationFrame !== "function") {
  globalThis.requestAnimationFrame = (callback: FrameRequestCallback) =>
    setTimeout(() => callback(Date.now()), 0) as unknown as number
}
if (typeof globalThis.cancelAnimationFrame !== "function") {
  globalThis.cancelAnimationFrame = (id: number) => clearTimeout(id)
}
if (typeof window.scrollTo !== "function") {
  window.scrollTo = () => {}
}

import assert from "node:assert/strict"
import Module from "node:module"
import { titleWords } from "@/lib/ui/title-words"

const savedForms: FormData[] = []

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("edit/actions")) {
    return {
      updateClientContactDetails: async (
        _clientId: string,
        _includeNotes: boolean,
        _prev: unknown,
        formData: FormData,
      ) => {
        savedForms.push(formData)
        return { success: true }
      },
    }
  }
  if (request.includes("background/actions")) {
    return {
      saveIdentityAction: async (_id: string, identity: unknown) => ({ identity }),
      saveEducationAction: async (_id: string, education: unknown) => ({ education }),
      saveOccupationAction: async (_id: string, occupation: unknown) => ({ occupation }),
      saveLivingSituationAction: async (_id: string, livingSituation: unknown) => ({ livingSituation }),
      updateBlockMemberAction: async () => ({}),
      savePersonalDetailsAction: async (_id: string, input: { contact: unknown; ethnicity: unknown }) => ({
        contact: input.contact,
        identity: {
          ...(input.ethnicity as object),
          sex: "Female",
          genderIdentity: "",
          pronouns: "",
          sexualOrientation: "",
          sexualOrientationOther: "",
          disability: null,
          disabilityDetail: "",
          accessibilityNeeds: "",
        },
      }),
    }
  }
  if (request.includes("clients/[client_id]/actions")) {
    return { updateClientStatus: async () => ({}) }
  }
  return load.call(this, request, ...rest)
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
  genderIdentity: "",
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

const demographics = {
  identity,
  education: {
    level: "",
    fieldOfStudy: "",
    currentlyStudying: null,
    currentlyStudyingDetail: "",
    disruption: null,
    disruptionDetail: "",
  },
  occupation: {
    workStatus: "" as const,
    workStatusOther: "",
    role: "",
    employer: "",
    previousJobs: [],
    financialConcerns: null,
    financialConcernsDetail: "",
  },
  livingSituation: {
    household: "" as const,
    housingType: "",
    housingStability: "",
    othersInHome: [],
  },
}

async function wait() {
  await new Promise((resolve) => setTimeout(resolve, 50))
}

function openCard(name: string) {
  const ids: Record<string, string> = {
    Details: "edit-panel-details",
    Demographics: "edit-panel-demographics",
    Relationships: "edit-panel-relationships",
    History: "edit-panel-history",
    Emergency: "edit-panel-emergency",
    "Communication preferences": "edit-panel-communication",
  }
  const card = document.getElementById(ids[name] ?? "")
  assert.ok(card, `no card ${name}`)
  return card
}

function editIn(name: string) {
  const button = [...openCard(name).querySelectorAll("button")].find((item) => item.textContent?.trim() === "Edit")
  assert.ok(button, `no Edit in ${name}`)
  return button
}

function heading(name: string) {
  const found = [...document.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")].find((button) =>
    button.textContent?.includes(titleWords(name)),
  )
  assert.ok(found, `no heading ${name}`)
  return found
}

async function press(element: HTMLElement, key: string) {
  const { act } = await import("react")
  await act(async () => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }))
    if (key === "Enter" || key === " ") element.click()
  })
  await wait()
}

async function pressEnter(id: string) {
  const { act } = await import("react")
  const field = document.getElementById(id) as HTMLInputElement
  const form = field.form
  assert.ok(form, "field belongs to a form")
  const save = [...document.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === "Save" && button.getAttribute("form") === form.id,
  )
  assert.ok(save, "Save submits this form")
  const previous = globalThis.FormData
  globalThis.FormData = window.FormData
  await act(async () => {
    form.dispatchEvent(new SubmitEvent("submit", { bubbles: true, cancelable: true, submitter: save }))
  })
  globalThis.FormData = previous
  await wait()
}

async function typeInto(id: string, value: string) {
  const { act } = await import("react")
  const field = document.getElementById(id) as HTMLInputElement | null
  assert.ok(field, id)
  await act(async () => {
    const proto = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")
    proto?.set?.call(field, value)
    field.dispatchEvent(new Event("input", { bubbles: true }))
    field.dispatchEvent(new Event("change", { bubbles: true }))
  })
}

async function main() {
  const { ClientEditCards } = await import("@/components/clients/client-edit-cards")

  function Cards({ openPanel = null }: { openPanel?: "details" | "communication" | "demographics" | null }) {
    return (
      <ClientEditCards
        clientId="c1"
        clientName="Alexandra (Alex) Sample"
        firstName="Alexandra"
        clientStatus="active"
        contact={contact}
        openPanel={openPanel}
        demographics={demographics as never}
        relationships={[]}
        blocks={[]}
        blockAnswers={{} as never}
        relationshipStatus={{ relationshipStatus: "", relationshipStatusOther: "" }}
        dateOfBirth="1990-01-02"
        events={[]}
        screening={{}}
        professionals={[]}
        medicalContacts={[]}
        treatingProfessionals={[]}
        medication={{ takingMedication: null, supervisingProfessionalId: null }}
        issues={[]}
        emergencyContacts={[]}
        communicationSummary="All emails on · Online booking permitted"
      />
    )
  }

  let close = await show(<Cards />)
  for (const name of ["Details", "Demographics", "Relationships", "History", "Emergency", "Communication preferences"]) {
    const button = heading(name)
    assert.equal(button.getAttribute("aria-expanded"), "false")
    await tap(button)
    assert.equal(heading(name).getAttribute("aria-expanded"), "true", `${name} opens by touch`)
    await tap(heading(name))
  }
  await tap(heading("Details"))
  assert.ok(document.body.textContent?.includes("Contact Information"))
  assert.ok(document.body.textContent?.includes("Alexandra"))
  await close()

  close = await show(<Cards />)
  await press(heading("History"), "Enter")
  assert.equal(heading("History").getAttribute("aria-expanded"), "true", "History opens by keyboard")
  await close()

  close = await show(<Cards openPanel="communication" />)
  assert.equal(heading("Communication preferences").getAttribute("aria-expanded"), "true")
  assert.equal(heading("Details").getAttribute("aria-expanded"), "false")
  assert.ok(document.body.textContent?.includes("Global contact opt-out"))
  await close()

  close = await show(<Cards openPanel="details" />)
  await tap(editIn("Details"))
  await wait()
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')
  assert.ok(dialog, "contact panel opens")
  const footer = dialog.querySelector("[data-panel-footer]")
  assert.ok(footer?.textContent?.includes("Save") && footer.textContent.includes("Cancel"))
  assert.equal(dialog.textContent?.includes("Ethnicity"), false)
  assert.equal(dialog.textContent?.includes("Gender"), false)
  await typeInto("contact-details-first_name", "Alexa")
  await pressEnter("contact-details-first_name")
  assert.equal(savedForms.length, 1)
  const sent = savedForms[0]!
  assert.equal(sent.get("first_name"), "Alexa")
  assert.equal(sent.get("notes"), "Keep these notes")
  assert.equal(sent.get("born_in_australia"), null)
  assert.equal([...document.querySelectorAll('[role="dialog"]')].length, 0)
  assert.ok(document.body.textContent?.includes("Alexa"))
  await tap(editIn("Details"))
  await wait()
  assert.equal((document.getElementById("contact-details-first_name") as HTMLInputElement).value, "Alexa")
  await close()

  savedForms.length = 0
  close = await show(<Cards openPanel="communication" />)
  await tap(editIn("Communication preferences"))
  await wait()
  assert.equal(document.getElementById("contact-details-notes"), null)
  assert.ok(document.querySelector("#contact-details-communication"), "opens at communication preferences")
  await pressEnter("contact-details-first_name")
  assert.equal(savedForms.length, 1)
  assert.equal(savedForms[0]!.get("notes"), null, "communication save does not send notes")
  assert.equal(savedForms[0]!.get("first_name"), "Alexandra")
  await close()

  close = await show(<Cards openPanel="demographics" />)
  const groupEdits = [...openCard("Demographics").querySelectorAll("button")].filter((button) => button.textContent?.trim() === "Edit")
  assert.equal(groupEdits.length, 6)
  await tap(groupEdits[1]!)
  await wait()
  assert.ok(document.querySelector('[role="dialog"]')?.textContent?.includes("Gender and Sexuality"))
  await tap(find("button", "Cancel"))
  await wait()
  await tap(groupEdits[3]!)
  await wait()
  assert.ok(document.querySelector('[role="dialog"]')?.textContent?.includes("Education"))
  await tap(find("button", "Cancel"))
  await close()

  close = await show(<Cards openPanel="details" />)
  await tap(editIn("Details"))
  await wait()
  await typeInto("contact-details-last_name", "Changed")
  await tap(find("button", "Close"))
  await wait()
  assert.ok(document.body.textContent?.includes("Discard changes?"))
  assert.ok(find("button", "Keep editing"))
  assert.ok(find("button", "Discard"))
  await close()

  console.log("client-edit.pn4.dom.selftest.tsx: ok")
}

void main()
