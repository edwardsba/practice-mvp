/**
 * DB-free: Link panel "+ Add new" prefill (PN-6, FM-10).
 * Test data only — no client identifiers.
 */

import assert from "node:assert/strict"

import {
  buildOrganisationIntakePrefill,
  buildProfessionalIntakePrefill,
} from "@/lib/client-background/intake-link-prefill"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const professions = [
  { professionId: "prof-physio", professionName: "Physiotherapist" },
  { professionId: "prof-gp", professionName: "General Practitioner" },
]

const organisations = [
  { organisationId: "org-clinic", organisationName: "City Medical Centre" },
]

const unmatched = buildProfessionalIntakePrefill({
  name: "Dr Lee",
  role: "Physiotherapist",
  clinic: "Bondi Physio",
  professions,
  organisations,
})

check("Dr Lee title", unmatched.title, "Dr")
check("Dr Lee first name", unmatched.firstName, "Lee")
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

const caseMatch = buildProfessionalIntakePrefill({
  name: "Sam Taylor",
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

const planManager = buildOrganisationIntakePrefill("  Acme Plan Managers  ")
check("plan-manager prefill uses the typed name", planManager, {
  organisationName: "Acme Plan Managers",
})

console.log("intake-link-prefill.selftest.ts: ok")
