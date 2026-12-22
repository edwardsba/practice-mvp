/**
 * DB-free: Intake definition keys, required fields, show-when, and Yes / No options.
 */

import assert from "node:assert/strict"

import {
  INTAKE_ELEMENTS,
  INTAKE_PREFILL_BY_KEY,
} from "@/lib/assessments/definitions/intake"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const keys = INTAKE_ELEMENTS.map((element) => element.elementKey)
check("keys are unique", new Set(keys).size, keys.length)
check(
  "keys use the in_ prefix",
  keys.every((key) => key.startsWith("in_")),
  true
)

check(
  "only first name, last name and date of birth are required",
  INTAKE_ELEMENTS.filter((element) => element.isRequired).map(
    (element) => element.elementKey
  ),
  ["in_first_name", "in_last_name", "in_date_of_birth"]
)

function showWhenOf(key: string) {
  return INTAKE_ELEMENTS.find((element) => element.elementKey === key)?.showWhen
}

check("medicare number shows for medicare", showWhenOf("in_medicare_number"), {
  key: "in_funding",
  in: ["medicare"],
})
check("medicare IRN shows for medicare", showWhenOf("in_medicare_irn"), {
  key: "in_funding",
  in: ["medicare"],
})
check("medicare expiry shows for medicare", showWhenOf("in_medicare_expiry"), {
  key: "in_funding",
  in: ["medicare"],
})
check(
  "medicare expiry is a month and year",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_medicare_expiry")
    ?.elementType,
  "month_year"
)
check(
  "medicare expiry question",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_medicare_expiry")
    ?.questionText,
  "Card expiry"
)
check("NDIS number shows for ndis", showWhenOf("in_ndis_number"), {
  key: "in_funding",
  in: ["ndis"],
})
check("plan management shows for ndis", showWhenOf("in_ndis_managed"), {
  key: "in_funding",
  in: ["ndis"],
})
check("plan manager shows for plan_manager", showWhenOf("in_plan_manager"), {
  key: "in_ndis_managed",
  in: ["plan_manager"],
})
check("insurer shows for insurance claim", showWhenOf("in_claim_insurer"), {
  key: "in_funding",
  in: ["insurance_claim"],
})
check("claim number shows for insurance claim", showWhenOf("in_claim_number"), {
  key: "in_funding",
  in: ["insurance_claim"],
})
check("health fund shows for private health", showWhenOf("in_health_fund"), {
  key: "in_funding",
  in: ["private_health"],
})
check("prescribers show for medication yes", showWhenOf("in_prescribers"), {
  key: "in_medication",
  in: ["yes"],
})
check("GP first name shows when the client has a GP", showWhenOf("in_gp_first_name"), {
  key: "in_has_gp",
  in: ["yes"],
})
check("GP last name shows when the client has a GP", showWhenOf("in_gp_last_name"), {
  key: "in_has_gp",
  in: ["yes"],
})
check("retired GP name kept inactive", INTAKE_ELEMENTS.find((e) => e.elementKey === "in_gp_name")?.isActive, false)
check("GP clinic shows when the client has a GP", showWhenOf("in_gp_clinic"), {
  key: "in_has_gp",
  in: ["yes"],
})
check(
  "section D order",
  INTAKE_ELEMENTS.filter(
    (element) => element.groupLabel === "Your doctors and health professionals"
  ).map((element) => element.elementKey),
  [
    "in_medication",
    "in_prescribers",
    "in_has_gp",
    "in_gp_name",
    "in_gp_first_name",
    "in_gp_last_name",
    "in_gp_clinic",
    "in_other_professionals",
  ]
)
check(
  "section D has the new GP question",
  INTAKE_ELEMENTS.some((element) => element.elementKey === "in_has_gp"),
  true
)
check(
  "section D uses three subgroup cards",
  [
    ...new Set(
      INTAKE_ELEMENTS.filter(
        (element) =>
          element.groupLabel === "Your doctors and health professionals"
      ).map((element) => element.subgroupLabel)
    ),
  ],
  ["Medication", "Your GP", "Other health professionals"]
)
check(
  "prescriber question wording",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_prescribers")
    ?.questionText,
  "Who prescribes your medication?"
)
check(
  "GP help text",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_has_gp")?.helpText,
  "Only fill this in if your GP isn't the doctor who prescribes your medication."
)

check(
  "no intake Yes / No has the in person option",
  INTAKE_ELEMENTS.filter((element) => element.elementType === "yes_no").every(
    (element) => element.allowInPerson !== true
  ),
  true
)

check(
  "Medicare questions are not sub-questions",
  INTAKE_ELEMENTS.filter((element) =>
    ["in_medicare_number", "in_medicare_irn", "in_medicare_expiry"].includes(
      element.elementKey
    )
  ).every(
    (element) =>
      element.parentElementKey == null && element.subgroupLabel === "Medicare"
  ),
  true
)
check(
  "plan manager stays a sub-question of the radio",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_plan_manager")
    ?.parentElementKey,
  "in_ndis_managed"
)
check(
  "intake lists start empty",
  INTAKE_ELEMENTS.filter((element) => element.elementType === "person_list").every(
    (element) => element.listConfig?.startEmpty === true
  ),
  true
)

check(
  "prefill sources are the four client fields",
  INTAKE_PREFILL_BY_KEY,
  {
    in_first_name: "client.first_name",
    in_last_name: "client.last_name",
    in_phone: "client.phone",
    in_email: "client.email",
  }
)


check(
  "prescribers allow one person",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_prescribers")
    ?.listConfig?.maxItems,
  1
)
check(
  "other professionals have no maxItems",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_other_professionals")
    ?.listConfig?.maxItems,
  undefined
)
check(
  "prescribers require last name to add another",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_prescribers")
    ?.listConfig?.requiredForAdd,
  ["lastName"]
)
check(
  "prescribers ask for first and last name",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_prescribers")
    ?.listConfig?.fields,
  ["firstName", "lastName", "role", "organisation"]
)
check(
  "other professionals require last name to add another",
  INTAKE_ELEMENTS.find((element) => element.elementKey === "in_other_professionals")
    ?.listConfig?.requiredForAdd,
  ["lastName"]
)

console.log("intake.selftest.ts: ok")
