/**
 * DT-6 treating professionals: who is shown, in order, with which role.
 * Renders the shared cards only (no database).
 */

import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import {
  MAIN_GP_AND_PRESCRIBER_ROLE,
  MAIN_GP_ROLE,
  NO_MEDICATION,
  OTHER_PROFESSIONAL_ROLE,
  PRESCRIBING_DOCTOR_ROLE,
  TreatingProfessionals,
  treatingProfessionalCards,
} from "@/components/medical-contacts/treating-professionals"
import type { TreatingProfessional } from "@/lib/medical-contacts/treating-professionals"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"

function person(
  id: string,
  name: string,
  extra: Partial<TreatingProfessional> = {}
): TreatingProfessional {
  return {
    id,
    professionalId: id,
    name,
    isMain: false,
    organisationName: "Northside Clinic",
    phone: "0290001111",
    notes: "Tuesday mornings",
    ...extra,
  }
}

function medication(
  id: string | null,
  taking: MedicationSupervisionRecord["takingMedication"] = "yes"
): MedicationSupervisionRecord {
  return { takingMedication: taking, supervisingProfessionalId: id }
}

const all = "all" as const

const none = treatingProfessionalCards([], medication(null), all)
assert.deepEqual(
  none.map((card) => [card.role, card.missing]),
  [
    [MAIN_GP_ROLE, "not-recorded"],
    [PRESCRIBING_DOCTOR_ROLE, "not-recorded"],
  ]
)
console.log("ok — no professionals")

const mainOnly = treatingProfessionalCards(
  [person("gp", "Dr Chen", { isMain: true })],
  medication(null),
  all
)
assert.equal(mainOnly[0]?.role, MAIN_GP_ROLE)
assert.equal(mainOnly[0]?.name, "Dr Chen")
assert.equal(mainOnly[1]?.role, PRESCRIBING_DOCTOR_ROLE)
assert.equal(mainOnly[1]?.missing, "not-recorded")
assert.equal(mainOnly.length, 2)
console.log("ok — main GP only")

const prescriberOnly = treatingProfessionalCards(
  [person("rx", "Dr Patel")],
  medication("rx"),
  all
)
assert.equal(prescriberOnly[0]?.missing, "not-recorded")
assert.equal(prescriberOnly[1]?.role, PRESCRIBING_DOCTOR_ROLE)
assert.equal(prescriberOnly[1]?.name, "Dr Patel")
console.log("ok — prescribing doctor only")

const both = treatingProfessionalCards(
  [person("same", "Dr Chen", { isMain: true })],
  medication("same"),
  all
)
assert.equal(both.length, 1)
assert.equal(both[0]?.role, MAIN_GP_AND_PRESCRIBER_ROLE)
assert.equal(both[0]?.name, "Dr Chen")
console.log("ok — the same person as both shows once")

const onePrescriber = treatingProfessionalCards(
  [person("a", "Dr Chen", { isMain: true }), person("b", "Dr Patel"), person("c", "Dr Singh")],
  medication("b"),
  all
)
assert.deepEqual(
  onePrescriber.map((card) => [card.role, card.name]),
  [
    [MAIN_GP_ROLE, "Dr Chen"],
    [PRESCRIBING_DOCTOR_ROLE, "Dr Patel"],
    [OTHER_PROFESSIONAL_ROLE, "Dr Singh"],
  ]
)
console.log("ok — one prescribing doctor")

const noneTaken = treatingProfessionalCards([], medication(null, "no"), all)
assert.equal(noneTaken[1]?.name, NO_MEDICATION)
assert.equal(noneTaken[1]?.missing, "no-medication")
console.log("ok — no medication")

const others = treatingProfessionalCards(
  [
    person("gp", "Dr Chen", { isMain: true }),
    person("rx", "Dr Patel"),
    person("physio", "Sam Lee"),
    person("psych", "Alex Ng"),
  ],
  medication("rx"),
  all
)
assert.deepEqual(
  others.map((card) => card.role),
  [MAIN_GP_ROLE, PRESCRIBING_DOCTOR_ROLE, OTHER_PROFESSIONAL_ROLE, OTHER_PROFESSIONAL_ROLE]
)
assert.equal(others[2]?.name, "Sam Lee")
assert.equal(others[3]?.name, "Alex Ng")
console.log("ok — several others")

const contactsOnly = treatingProfessionalCards(
  [
    person("gp", "Dr Chen", { isMain: true }),
    person("rx", "Dr Patel"),
    person("physio", "Sam Lee"),
  ],
  medication("rx"),
  "contacts"
)
assert.deepEqual(
  contactsOnly.map((card) => [card.role, card.name]),
  [
    [MAIN_GP_ROLE, "Dr Chen"],
    [OTHER_PROFESSIONAL_ROLE, "Dr Patel"],
    [OTHER_PROFESSIONAL_ROLE, "Sam Lee"],
  ]
)
assert.equal(
  treatingProfessionalCards([], medication(null, "no"), "contacts").some((card) => card.missing === "no-medication"),
  false
)
console.log("ok — client details never says who prescribes, or whether there is medication")

const notes = treatingProfessionalCards(
  [person("gp", "Dr Chen", { isMain: true })],
  medication(null),
  all
)
assert.deepEqual(notes[0]?.facts, ["Northside Clinic", "(02) 9000 1111", "Tuesday mornings"])
assert.equal(notes[0]?.contactId, "gp", "a tap opens the client's own record of them")
assert.equal(
  notes[0]?.facts.some((fact) => fact?.includes("Supervises")),
  false
)
console.log("ok — every page shows the clinic, the phone and the note")

const html = renderToStaticMarkup(
  createElement(TreatingProfessionals, {
    contacts: [person("gp", "Dr Chen", { isMain: true })],
    medication: medication(null, "no"),
    scope: "all",
  })
)
assert.match(html, new RegExp(MAIN_GP_ROLE))
assert.match(html, /Dr Chen/)
assert.match(html, /Northside Clinic/)
assert.match(html, new RegExp(NO_MEDICATION))
assert.doesNotMatch(html, /Supervises medication/)
console.log("ok — cards render role, name and organisation")

console.log("treating-professionals.selftest.ts: ok")
