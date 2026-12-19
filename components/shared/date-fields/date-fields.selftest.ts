import assert from "node:assert/strict"

import {
  clearImpossibleDay,
  dateOfBirthDays,
  dateOfBirthErrorToShow,
  dateOfBirthMonths,
  parseDateOfBirthParts,
  storedDateOfBirth,
} from "@/lib/dates/date-of-birth"
import { monthYearHasExpired } from "@/components/shared/date-fields/month-year-field"
import { yearChoicesForward } from "@/components/shared/date-fields/year-month-day-selects"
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
assert.equal(parseDateOfBirthParts({ day: "4", month: "6", year: "" }, "2026-12-20").status, "partial")

const partialDob = parseDateOfBirthParts({ day: "4", month: "", year: "" }, "2026-12-20")
const emptyDob = parseDateOfBirthParts({ day: "", month: "", year: "" }, "2026-12-20")
const okDob = parseDateOfBirthParts({ day: "4", month: "6", year: "1985" }, "2026-12-20")
assert.equal(dateOfBirthErrorToShow(partialDob, false, false), null)
assert.equal(dateOfBirthErrorToShow(partialDob, true, false), "Enter the year, month and day.")
assert.equal(dateOfBirthErrorToShow(partialDob, true, true), "Enter the year, month and day.")
assert.equal(dateOfBirthErrorToShow(emptyDob, true, false), null)
assert.equal(dateOfBirthErrorToShow(emptyDob, true, true), "Enter the year, month and day.")
assert.equal(dateOfBirthErrorToShow(okDob, false, true), null)
assert.equal(dateOfBirthErrorToShow(okDob, true, false), null)

assert.equal(dateOfBirthDays(2024, 2, "2026-12-20").length, 29)
assert.equal(dateOfBirthDays(2025, 2, "2026-12-20").length, 28)
assert.equal(dateOfBirthDays(2026, 4, "2026-12-20").length, 30)
assert.deepEqual(dateOfBirthMonths(2026, "2026-12-20"), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
assert.equal(dateOfBirthDays(2026, 12, "2026-12-20").at(-1), 20)
assert.equal(dateOfBirthMonths(2026, "2026-06-15").at(-1), 6)
assert.equal(dateOfBirthDays(2026, 6, "2026-06-15").at(-1), 15)
assert.equal(clearImpossibleDay(2026, 2, 31, "2026-12-20"), null)
assert.equal(clearImpossibleDay(2024, 2, 29, "2026-12-20"), 29)
assert.equal(storedDateOfBirth(1985, 6, 4), "1985-06-04")
assert.equal(storedDateOfBirth(1985, 6, null), "")
assert.equal(storedDateOfBirth(1985, null, 4), "")
assert.equal(storedDateOfBirth(null, 6, 4), "")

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

assert.deepEqual(yearChoicesForward(null, 2026), [
  2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036, 2037, 2038,
])
assert.equal(yearChoicesForward(2019, 2026).includes(2019), true)
assert.equal(monthYearHasExpired("2026-11", "2026-12-20"), true)
assert.equal(monthYearHasExpired("2026-12", "2026-12-20"), false)
assert.equal(monthYearHasExpired("2027-01", "2026-12-20"), false)
assert.equal(monthYearHasExpired("", "2026-12-20"), false)

console.log("date-fields.selftest.ts: ok")
