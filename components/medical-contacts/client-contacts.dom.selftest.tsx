/**
 * A client's treating professionals and emergency contacts (DT-6, DP-6), pressed on a real
 * page in memory: a tap opens that person's own form, one panel deep, and closing it is
 * back on the page.
 */

import { show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"
import Module from "node:module"

const asked: string[] = []
const sent: Record<string, unknown>[] = []
const deleted: unknown[] = []

const loader = Module as unknown as { _load: (request: string, ...rest: unknown[]) => unknown }
const load = loader._load
loader._load = function (this: unknown, request: string, ...rest: unknown[]) {
  if (request.includes("record-panels/load")) {
    return {
      panelPracticeId: async () => "practice",
      loadTreatingProfessional: async (id: string) => {
        asked.push(id)
        return { clientId: "c1", medicalContactId: id, name: "Dr Robin Sample · GP", isMain: true, notes: "Tuesdays" }
      },
      loadEmergencyContact: async (id: string) => {
        asked.push(id)
        return { contactId: id, clientId: "c1", practiceId: "practice", role: "Partner", name: "Sam Lee", phone: null, email: null, displayOrder: 0 }
      },
    }
  }
  if (request.includes("why-blocked-action")) {
    return {
      whyBlockedForUi: async (kind: unknown) => ({
        blockedReason: JSON.stringify(kind).includes("medical_contact") ? "Supervises medication. Change Medical supervision first." : null,
        nameOnScreen: "contact",
      }),
    }
  }
  const keep = (kind: string) => async (...given: unknown[]) => {
    const data = given.at(-1) as FormData
    sent.push({ kind, client: given[0], id: typeof given[1] === "string" ? given[1] : null, ...Object.fromEntries(data) })
    return { success: true, medicalContactId: "saved", contactId: "saved" }
  }
  if (request.includes("emergency-contacts/actions")) {
    return {
      createEmergencyContact: keep("new emergency"),
      updateEmergencyContact: keep("emergency"),
      deleteEmergencyContact: async (...given: unknown[]) => {
        deleted.push(given.slice(0, 2))
        return { success: true }
      },
    }
  }
  if (request.includes("medical-contacts/actions")) {
    return {
      addMedicalContactAction: keep("new professional"),
      updateMedicalContactAction: keep("professional"),
      ensureMedicalContactAction: async () => ({ success: true }),
      deleteMedicalContactAction: async () => ({ blockedReason: "Supervises medication. Change Medical supervision first." }),
    }
  }
  if (request.includes("pickers/actions")) {
    return {
      listPickerRows: async () => ({
        practiceId: "practice",
        rows: [
          { id: "p1", label: "Dr Robin Sample", detail: null },
          { id: "p2", label: "Dr Ada Example", detail: null },
        ],
      }),
      findPickerRow: async (_type: string, id: string) => ({ id, label: "Dr Ada Example", detail: null }),
    }
  }
  if (/\/actions(\/|$|")/.test(request) || request.endsWith("/actions")) return new Proxy({}, { get: () => async () => ({}) })
  return load.call(this, request, ...rest)
}

const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))
const dialogs = () => [...document.querySelectorAll<HTMLElement>("[role=dialog]")]
const says = (words: string) => document.body.textContent?.includes(words) ?? false
function button(words: string, where: ParentNode = document) {
  const found = [...where.querySelectorAll<HTMLElement>("button")].filter((el) =>
    (el.getAttribute("aria-label") ?? el.textContent ?? "").includes(words)
  )
  assert.ok(found.length > 0, `button "${words}"`)
  return found[0]!
}
async function press(el: HTMLElement) {
  await tap(el)
  await wait()
}
const box = (id: string) => document.querySelector<HTMLInputElement>(`[id="${id}"]`)!

async function main() {
  const { MAIN_GP_ROLE, PRESCRIBING_DOCTOR_ROLE } = await import("@/components/medical-contacts/treating-professionals")
  const { TreatingProfessionalsSection } = await import("@/components/medical-contacts/treating-professionals-section")
  const { EmergencyContactsSection } = await import("@/components/emergency-contacts/emergency-contacts-section")
  const robin = {
    id: "m1",
    professionalId: "p1",
    name: "Dr Robin Sample · GP",
    isMain: true,
    organisationName: "Example Medical Centre",
    phone: "0255500100",
    notes: "Tuesdays",
  }
  const nobody = { takingMedication: null, supervisingProfessionalId: null }

  let close = await show(<TreatingProfessionalsSection clientId="c1" contacts={[robin]} medication={nobody} />)
  assert.ok(says("Example Medical Centre") && says("Tuesdays"), "the card has the clinic and the note")
  await press(button("Dr Robin Sample"))
  assert.deepEqual(asked.splice(0), ["m1"])
  assert.equal(dialogs().length, 1, "one tap, one panel")
  assert.ok(says("Edit Treating Professional"))
  assert.ok(box("is_main").checked && box("notes").value === "Tuesdays")
  await press(button("Save"))
  assert.deepEqual(sent.splice(0), [{ kind: "professional", client: "c1", id: "m1", is_main: "on", notes: "Tuesdays" }])
  assert.equal(dialogs().length, 0, "saved, and back on the page")

  await press(button("Dr Robin Sample"))
  await press(button("Delete"))
  assert.ok(says("Supervises medication"), "the prescribing doctor can't be taken off")
  await close()

  // A role nobody holds opens the form that sets it.
  close = await show(<TreatingProfessionalsSection clientId="c1" contacts={[]} medication={nobody} />)
  await press(button(MAIN_GP_ROLE))
  assert.ok(says("Add Treating Professional") && box("is_main").checked, "already ticked as the main GP")
  await press(button("Close"))
  assert.equal(dialogs().length, 0)
  await press(button(PRESCRIBING_DOCTOR_ROLE))
  assert.ok(says("Medical Supervision"))
  await press(button("Close"))
  await press(button("+ Add treating professional"))
  assert.ok(!box("is_main").checked, "nobody is the main GP by default")
  await close()

  // Emergency contacts: the same.
  const sam = { contactId: "e1", clientId: "c1", practiceId: "practice", role: "Partner", name: "Sam Lee", phone: null, email: null, displayOrder: 0 }
  close = await show(<EmergencyContactsSection clientId="c1" contacts={[sam]} />)
  await press(button("Sam Lee"))
  assert.equal(dialogs().length, 1)
  assert.ok(says("Edit Emergency Contact") && box("name").value === "Sam Lee")
  await press(button("Save"))
  assert.equal(sent.splice(0)[0]?.id, "e1")
  assert.equal(dialogs().length, 0)
  await press(button("Sam Lee"))
  await press(button("Delete"))
  await press([...document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"] button')].find((el) => el.textContent?.includes("Delete"))!)
  assert.deepEqual(deleted, [["e1", "practice"]])
  assert.equal(dialogs().length, 0)
  await close()
  close = await show(<EmergencyContactsSection clientId="c1" contacts={[]} />)
  await press(button("+ Add emergency contact"))
  assert.equal(box("name").value, "", "a new one starts empty")
  await close()

  console.log("client-contacts.dom.selftest.tsx: ok")
}

void main().then(() => process.exit(0), (error) => {
  console.error(error)
  process.exit(1)
})
