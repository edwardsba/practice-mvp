/**
 * DB-free: Link panel "+ Add new" prefill (PN-6, FM-10).
 * Test data only — no client identifiers.
 */

import assert from "node:assert/strict"

import {
  buildOrganisationIntakePrefill,
  buildProfessionalIntakePrefill,
  namePartsForIntakePrefill,
} from "@/lib/client-background/intake-link-prefill"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check("Dr Lee → title Dr, first empty, last Lee", namePartsForIntakePrefill("Dr Lee"), {
  title: "Dr",
  firstName: "",
  lastName: "Lee",
})
check("Lee → first empty, last Lee", namePartsForIntakePrefill("Lee"), {
  title: null,
  firstName: "",
  lastName: "Lee",
})
check(
  "Dr Sarah Smith → Dr, Sarah, Smith",
  namePartsForIntakePrefill("Dr Sarah Smith"),
  {
    title: "Dr",
    firstName: "Sarah",
    lastName: "Smith",
  }
)
check("Dr alone → both names empty", namePartsForIntakePrefill("Dr"), {
  title: "Dr",
  firstName: "",
  lastName: "",
})

const professions = [
  { professionId: "prof-physio", professionName: "Physiotherapist" },
  { professionId: "prof-gp", professionName: "General Practitioner" },
]

const organisations = [
  { organisationId: "org-clinic", organisationName: "City Medical Centre" },
]

const leeParts = namePartsForIntakePrefill("Dr Lee")
const unmatched = buildProfessionalIntakePrefill({
  title: leeParts.title,
  firstName: leeParts.firstName,
  lastName: leeParts.lastName,
  role: "Physiotherapist",
  clinic: "Bondi Physio",
  professions,
  organisations,
})

check("Dr Lee title", unmatched.title, "Dr")
check("Dr Lee first name empty", unmatched.firstName, "")
check("Dr Lee last name", unmatched.lastName, "Lee")
check("Physiotherapist profession id", unmatched.professionId, "prof-physio")
check("unmatched clinic leaves organisation empty", unmatched.organisationLinks, [
  {
    organisationId: "",
    medicareProviderNumber: "",
    directSecureMessaging: "",
    directPhone: "",
    directEmail: "",
  },
])
check(
  "unmatched clinic help text",
  unmatched.organisationHelpText,
  "The client wrote: Bondi Physio"
)

const samParts = namePartsForIntakePrefill("Sam Taylor")
const caseMatch = buildProfessionalIntakePrefill({
  title: samParts.title,
  firstName: samParts.firstName,
  lastName: samParts.lastName,
  role: "physiotherapist",
  clinic: "city medical centre",
  professions,
  organisations,
})

check(
  "profession matches case-insensitively",
  caseMatch.professionId,
  "prof-physio"
)
check(
  "organisation matches with different case",
  caseMatch.organisationLinks[0]?.organisationId,
  "org-clinic"
)
check("matched clinic has no help text", caseMatch.organisationHelpText, null)
check("two-word name keeps first and last", {
  firstName: caseMatch.firstName,
  lastName: caseMatch.lastName,
}, {
  firstName: "Sam",
  lastName: "Taylor",
})

const planManager = buildOrganisationIntakePrefill("  Acme Plan Managers  ")
check("plan-manager prefill uses the typed name", planManager, {
  organisationName: "Acme Plan Managers",
})

console.log("intake-link-prefill.selftest.ts: ok")
