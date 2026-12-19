import assert from "node:assert/strict"

import {
  dateOfBirthError,
  dateOfBirthErrorToShow,
  parseDateOfBirthParts,
  parsePastedDateOfBirth,
} from "@/lib/dates/date-of-birth"
import { isFlexibleRangeValid, isRangeValid } from "@/lib/dates/range"
import { timeOptionsForValue } from "@/lib/dates/time"

assert.equal(isRangeValid("2026-02-03", "2026-06-30"), true)
assert.equal(isRangeValid("2026-06-30", "2026-06-30"), true)
assert.equal(isRangeValid("2026-06-30", "2026-02-03"), false)
assert.equal(isRangeValid("2026-02-03", ""), true)
assert.equal(isRangeValid("", "2026-02-03"), true)

assert.deepEqual(parseDateOfBirthParts({ day: "4", month: "6", year: "1985" }, "2026-12-20"), {
  status: "ok",
  value: "1985-06-04",
})
assert.equal(parseDateOfBirthParts({ day: "31", month: "2", year: "1985" }, "2026-12-20").status, "invalid")
assert.equal(
  dateOfBirthError(parseDateOfBirthParts({ day: "31", month: "2", year: "1985" }, "2026-12-20")),
  "That date doesn't exist. Check the day and month."
)
assert.equal(parseDateOfBirthParts({ day: "4", month: "6", year: "" }, "2026-12-20").status, "partial")
assert.equal(
  dateOfBirthError(parseDateOfBirthParts({ day: "4", month: "", year: "1985" }, "2026-12-20")),
  "Enter the day, month and year."
)
assert.deepEqual(parsePastedDateOfBirth("04/06/1985"), { day: "04", month: "06", year: "1985" })
assert.deepEqual(parsePastedDateOfBirth("1985-06-04"), { year: "1985", month: "06", day: "04" })
assert.equal(
  parseDateOfBirthParts(parsePastedDateOfBirth("04/06/1985")!, "2026-12-20").status,
  "ok"
)

const partialDob = parseDateOfBirthParts({ day: "4", month: "", year: "" }, "2026-12-20")
const invalidDob = parseDateOfBirthParts({ day: "31", month: "2", year: "1985" }, "2026-12-20")
const futureDob = parseDateOfBirthParts({ day: "1", month: "1", year: "2099" }, "2026-12-20")
const okDob = parseDateOfBirthParts({ day: "4", month: "6", year: "1985" }, "2026-12-20")
assert.equal(dateOfBirthErrorToShow(partialDob, false), null)
assert.equal(dateOfBirthErrorToShow(partialDob, true), "Enter the day, month and year.")
assert.equal(dateOfBirthErrorToShow(invalidDob, false), "That date doesn't exist. Check the day and month.")
assert.equal(dateOfBirthErrorToShow(futureDob, false), "Date of birth can't be in the future.")
assert.equal(dateOfBirthErrorToShow(okDob, false), null)
assert.equal(dateOfBirthErrorToShow(okDob, true), null)

const booked = timeOptionsForValue(30, "09:15:00")
const offStep = booked.find((option) => option.value === "09:15:00")
assert.ok(offStep)
assert.equal(offStep?.asBooked, true)
assert.equal(offStep?.label, "9:15 am · as booked")
const onStep = timeOptionsForValue(30, "09:30:00").find((option) => option.value === "09:30:00")
assert.equal(onStep?.asBooked, false)
assert.equal(onStep?.label, "9:30 am")

assert.equal(isFlexibleRangeValid("2019", "2019-03"), true)
assert.equal(isFlexibleRangeValid("2020", "2019"), false)
assert.equal(isFlexibleRangeValid("2019-03", "2019"), true)
assert.equal(isFlexibleRangeValid("2020-03", "2020-02"), false)
assert.equal(isFlexibleRangeValid("2019", ""), true)

console.log("date-fields.selftest.ts: ok")
