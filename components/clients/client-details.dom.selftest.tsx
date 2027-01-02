/**
 * Client details and Background pressed on a real page in memory (PG-14, IV-10, FM-12): the three
 * contact lines fold open, each form holds only its own group, and a relative's history sits
 * under that person and nowhere twice.
 */

import { show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"

const saved: { action: string; given: unknown[] }[] = []
const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (/contact-details-action|\/actions$/.test(request)) {
    return new Proxy(
      {},
      {
        get: (_target, action) =>
          async (...given: unknown[]) => {
            saved.push({ action: String(action), given })
            return { success: true }
          },
      },
    )
  }
  return load.call(this, request, ...rest)
}
globalThis.requestAnimationFrame ??= ((run: FrameRequestCallback) => setTimeout(() => run(0), 0)) as never
window.HTMLElement.prototype.scrollIntoView = () => {}

const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))
const text = (where: ParentNode = document.body) => (where as HTMLElement).textContent ?? ""
const dialogs = () => [...document.querySelectorAll<HTMLElement>("[role=dialog]")]
function button(words: string, where: ParentNode = document) {
  const found = [...where.querySelectorAll<HTMLElement>("button")].find((el) =>
    (el.getAttribute("aria-label") ?? el.textContent ?? "").includes(words),
  )
  assert.ok(found, `button "${words}"`)
  return found
}
async function press(el: HTMLElement) {
  await tap(el)
  await wait()
}
/** The body a heading opens, and whether it can be seen. */
function bodyOf(heading: HTMLElement) {
  const body = document.getElementById(heading.getAttribute("aria-controls")!)
  assert.ok(body)
  return body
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

async function main() {
  const { ContactAndAdminCard } = await import("@/components/clients/contact-and-admin-card")
  const robin = { id: "m1", professionalId: "p1", name: "Dr Robin Sample · GP", isMain: true }
  const sam = { contactId: "e1", clientId: "c1", practiceId: "practice", role: "Partner", name: "Sam Lee", phone: null, email: null, displayOrder: 0 }
  let close = await show(
    <ContactAndAdminCard
      clientId="c1"
      contact={contact}
      emergencyContacts={[sam]}
      treatingProfessionals={[robin]}
      fundingSummary="No funding"
      funding={<p>Funding here</p>}
    />,
  )
  const lines = ["Contact Details", "Emergency Contact and GP", "Funding and Agreement"]
  for (const words of lines) {
    const heading = button(words)
    assert.equal(heading.getAttribute("aria-expanded"), "false", `${words} starts closed`)
    assert.ok(bodyOf(heading).hidden)
    await press(heading)
    assert.equal(bodyOf(button(words)).hidden, false, `${words} opens in place`)
  }
  assert.ok(text(button(lines[0]!)).includes("alex@example.test"), "the line says the essentials without opening")
  assert.ok(text(button(lines[1]!)).includes("Sam Lee (Partner) · GP Dr Robin Sample"))
  assert.doesNotMatch(text(), /medication|prescrib|diagnos|notes/i, "nothing clinical, and no notes, where a receptionist will look")

  await press(button("Edit", bodyOf(button(lines[0]!))))
  assert.equal(dialogs().length, 1)
  assert.doesNotMatch(text(dialogs()[0]!), /ethnic|religion|born in australia|gender/i, "contact details only")
  const first = document.getElementById("contact-details-first_name") as HTMLInputElement
  assert.equal(first.value, "Alexandra")
  const { FormData: KeptFormData } = globalThis
  globalThis.FormData = window.FormData
  await press(button("Save"))
  globalThis.FormData = KeptFormData
  const [sent] = saved.splice(0)
  assert.equal(sent?.action, "updateClientContactDetails")
  const form = sent!.given.at(-1) as FormData
  assert.equal(form.get("notes"), "Keep these notes", "saving never wipes the notes")
  assert.equal(form.get("born_in_australia"), null)
  assert.equal(dialogs().length, 0)
  await close()

  const { ClientBackgroundPage } = await import("@/components/client-background/client-background-page")
  const types = await import("@/lib/client-background/types")
  const person = (id: string, name: string, extra: object) => ({
    relationshipRecordId: id,
    givenName: name,
    relationshipToClient: "other",
    sex: "Female",
    displayOrder: 0,
    dateOfBirth: "",
    dateOfDeath: "",
    healthStatus: "",
    livingSituation: "",
    caregiverRelationship: "",
    caregiverRelationshipDetail: "",
    childTypeDetail: "",
    ...extra,
  })
  const block = (id: string, kind: string) => ({
    relationshipBlockId: id,
    kind,
    status: "",
    statusDetail: "",
    startedOn: "",
    endedOn: "",
    displayOrder: 0,
    parentSide: "",
    childrenAnswer: "",
    siblingsAnswer: "",
  })
  const issue = (issueId: string, title: string, extra: object) => ({
    issueId,
    category: "emotional_problems",
    about: "significant_other",
    relationshipRecordId: null,
    aboutOther: "",
    title,
    treatmentAnswer: "",
    displayOrder: 0,
    ...extra,
  })
  const data = {
    clientId: "c1",
    dateOfBirth: "1990-01-02",
    demographics: types.emptyDemographics(),
    relationshipStatus: types.emptyClientRelationshipStatus(),
    relationships: [
      person("mum", "Ada", { relationshipBlockId: "bio", blockRole: "parent", blockRoleType: "mother" }),
      person("gran", "Cleo", { relationshipBlockId: "care", blockRole: "caregiver" }),
    ],
    relationshipBlocks: [block("bio", "biological_parents"), block("care", "caregiver_arrangement")],
    events: [],
    issues: [
      issue("own", "Panic", { about: "self" }),
      issue("mum-1", "Worry", { relationshipRecordId: "mum" }),
      issue("gran-1", "Grief", { relationshipRecordId: "gran" }),
      issue("else", "Stress", { aboutOther: "Neighbour" }),
    ],
  }
  close = await show(
    <ClientBackgroundPage
      clientId="c1"
      clientFirstName="Alexandra"
      data={data as never}
      screening={{ substance_use: "no" }}
      professionals={[]}
    />,
  )
  const parts = ["Health and History", "Family and Relationships", "Life Now"]
  const headings = [...document.querySelectorAll<HTMLElement>("button[aria-expanded]")].filter((el) => el.querySelector("[data-fold-title]"))
  assert.deepEqual(headings.map((el) => el.querySelector("[data-fold-title]")!.textContent), parts)
  assert.ok(headings.every((el) => el.getAttribute("aria-expanded") === "false"))
  for (const heading of headings) await press(heading)
  const [health, familyPart, now] = headings.map(bodyOf) as [HTMLElement, HTMLElement, HTMLElement]

  assert.match(text(health), /Panic/)
  assert.match(text(health), /None: Substance use/)
  assert.match(text(health), /Still to ask: .*Traumatic events/)
  assert.doesNotMatch(text(health), /Worry|Grief|Stress/)
  assert.doesNotMatch(text(), /alex@example|Emergency|Funding|Stressors/i, "those have left Background")

  for (const [name, entry] of [["Ada", "Worry"], ["Cleo", "Grief"]] as const) {
    const under = button(`Add history of ${name}`).closest("li")!
    assert.ok(text(under).includes(entry), `${entry} is under ${name}`)
    assert.equal(text(familyPart).split(entry).length, 2, `${entry} is there once`)
  }
  assert.match(text(familyPart), /History of Other Relatives.*Stress · Neighbour/)

  await press(button("Add history of Ada"))
  await press([...document.querySelectorAll<HTMLElement>("[role=menuitem]")].find((el) => text(el) === "Substance Use")!)
  assert.equal(dialogs().length, 1)
  assert.match(text(dialogs()[0]!), /Ada/, "a relative's plus already knows who it is about")
  await press(button("Close", dialogs()[0]!))
  await press(button("Discard"))
  assert.equal(dialogs().length, 0)

  const groups = ["Work and Money", "Education", "Home", "Gender and Sexuality", "Ethnicity and Religion", "Disability"]
  assert.deepEqual([...now.querySelectorAll("h3")].map((el) => el.textContent), groups)
  assert.equal(now.textContent!.split("Still to ask:").length - 1, groups.length, "a group nobody has asked about says so")
  const ethnicity = document.getElementById("check-ethnicity")!
  await press(ethnicity.querySelector("button")!)
  assert.match(text(dialogs()[0]!), /Ethnicity and Religion/)
  assert.doesNotMatch(text(dialogs()[0]!), /First name|Phone|Address/, "no contact details in it")
  await close()

  console.log("client-details.dom.selftest.tsx: ok")
}

void main().then(
  () => process.exit(0),
  (error) => {
    console.error(error)
    process.exit(1)
  },
)
