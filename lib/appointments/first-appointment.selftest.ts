/**
 * DB-free: first-appointment rule, welcome template flags, same-day save flags.
 */

import assert from "node:assert/strict"

import {
  appointmentSaveDetailsFlags,
  isFirstAppointmentAmong,
} from "@/lib/appointments/first-appointment-rules"
import {
  EXCLUDED_FROM_MANUAL_SEND_TEMPLATE_KEYS,
  PROTECTED_TEMPLATE_KEYS,
  SYSTEM_LINK_TEMPLATE_KEYS,
  WELCOME_SEND_ASSESSMENT_CODES,
  WELCOME_TEMPLATE_KEY,
} from "@/lib/email/templates"

const currentId = "appt-current"

{
  assert.equal(isFirstAppointmentAmong([], currentId), true)
  console.log("ok — first appointment when none before")
}

{
  assert.equal(
    isFirstAppointmentAmong(
      [{ appointmentId: "appt-cancelled", status: "cancelled" }],
      currentId
    ),
    true
  )
  console.log("ok — first appointment when only a cancelled one before")
}

{
  assert.equal(
    isFirstAppointmentAmong(
      [{ appointmentId: "appt-earlier", status: "scheduled" }],
      currentId
    ),
    false
  )
  console.log("ok — not first when a real appointment is before")
}

{
  assert.equal(PROTECTED_TEMPLATE_KEYS.includes(WELCOME_TEMPLATE_KEY), true)
  assert.equal(SYSTEM_LINK_TEMPLATE_KEYS.includes(WELCOME_TEMPLATE_KEY), true)
  assert.equal(
    EXCLUDED_FROM_MANUAL_SEND_TEMPLATE_KEYS.includes(WELCOME_TEMPLATE_KEY),
    false
  )
  console.log(
    "ok — welcome is protected, has a system link, and can be sent manually"
  )
}

{
  assert.deepEqual([...WELCOME_SEND_ASSESSMENT_CODES], ["INTAKE"])
  console.log("ok — welcome send requests exactly [\"INTAKE\"]")
}

{
  const flags = appointmentSaveDetailsFlags({
    isAdd: true,
    appointmentDate: "2026-12-19",
    today: "2026-12-19",
    isFirstAppointment: true,
    welcomeSentAt: null,
  })
  assert.equal(flags.promptPreSession, false)
  assert.equal(flags.offerWelcome, true)
  console.log(
    "ok — same-day first appointment: promptPreSession false, offerWelcome true"
  )
}
