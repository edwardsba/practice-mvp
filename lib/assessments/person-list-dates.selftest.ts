import assert from "node:assert/strict"

import {
  flexibleDateToPersonAge,
  flexibleDateToYearNumber,
  personAgeToFlexibleDate,
  storedAgeRoundTrips,
  yearNumberToFlexibleDate,
} from "@/lib/assessments/person-list-dates"

const afterJuly = "2026-12-21"
const beforeJuly = "2026-06-15"

assert.equal(personAgeToFlexibleDate(30, afterJuly), "1996")
assert.equal(flexibleDateToPersonAge("1996", afterJuly), 30)
assert.equal(storedAgeRoundTrips(30, afterJuly), true)

// Year-only ages use 1 July, so a stored age can fail to round-trip before July.
assert.equal(personAgeToFlexibleDate(30, beforeJuly), "1996")
assert.equal(flexibleDateToPersonAge("1996", beforeJuly), 29)
assert.equal(storedAgeRoundTrips(30, beforeJuly), false)

assert.equal(flexibleDateToPersonAge("1996-03-01", afterJuly), 30)
assert.equal(flexibleDateToPersonAge("", afterJuly), undefined)
assert.equal(personAgeToFlexibleDate(undefined, afterJuly), "")

assert.equal(yearNumberToFlexibleDate(2010), "2010")
assert.equal(yearNumberToFlexibleDate(undefined), "")
assert.equal(flexibleDateToYearNumber("2010-03"), 2010)
assert.equal(flexibleDateToYearNumber(""), undefined)

console.log("person-list-dates.selftest.ts: ok")
