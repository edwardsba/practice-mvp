import assert from "node:assert/strict"

import {
  clientFirstNameOnScreen,
  clientNameMatchesSearch,
  clientNameOnRecord,
  clientNameOnScreen,
  clientNameToGreet,
} from "@/lib/clients/client-name"
import { resolveTemplate } from "@/lib/email/templates"
import { clientNameOnRecord as recordName } from "@/lib/clients/client-name"

const withPreferred = {
  firstName: "Alexandra",
  preferredName: "Alex",
  lastName: "Sample" }
const withoutPreferred = {
  firstName: "Alexandra",
  preferredName: null,
  lastName: "Sample" }
const spacesOnly = {
  firstName: "  Alexandra  ",
  preferredName: "   ",
  lastName: "  Sample  " }
const sameAsFirst = {
  firstName: "Alexandra",
  preferredName: "Alexandra",
  lastName: "Sample" }

assert.equal(clientNameOnScreen(withPreferred), "Alexandra (Alex) Sample")
assert.equal(clientNameOnScreen(withoutPreferred), "Alexandra Sample")
assert.equal(clientNameOnScreen(spacesOnly), "Alexandra Sample")
assert.equal(clientNameOnScreen(sameAsFirst), "Alexandra Sample")
assert.equal(clientFirstNameOnScreen(withPreferred), "Alexandra (Alex)")
assert.equal(clientFirstNameOnScreen(sameAsFirst), "Alexandra")

assert.equal(clientNameToGreet(withPreferred), "Alex")
assert.equal(clientNameToGreet(withoutPreferred), "Alexandra")
assert.equal(clientNameToGreet(spacesOnly), "Alexandra")
assert.equal(clientNameToGreet(sameAsFirst), "Alexandra")
assert.equal(clientNameToGreet({ firstName: "  ", preferredName: "  " }), "there")

assert.equal(clientNameOnRecord(withPreferred), "Alexandra Sample")
assert.equal(clientNameOnRecord(withoutPreferred), "Alexandra Sample")
assert.equal(clientNameOnRecord(spacesOnly), "Alexandra Sample")
assert.equal(clientNameOnRecord(sameAsFirst), "Alexandra Sample")
assert.equal(clientNameOnRecord({ firstName: "Alexandra", lastName: "Sample" }), "Alexandra Sample")
assert.doesNotMatch(clientNameOnScreen(withPreferred), /,/)
assert.doesNotMatch(clientNameOnRecord(withPreferred), /,/)

assert.equal(clientNameMatchesSearch(withPreferred, "alex"), true)
assert.equal(clientNameMatchesSearch(withPreferred, "sample"), true)
assert.equal(clientNameMatchesSearch(withPreferred, "alexandra sample"), true)
assert.equal(clientNameMatchesSearch(withPreferred, "nobody"), false)

const greeting = resolveTemplate("Hi {client_first_name},", {
  client_first_name: clientNameToGreet(withPreferred),
})
assert.equal(greeting, "Hi Alex,")

const reportName = recordName(withPreferred)
assert.equal(reportName, "Alexandra Sample")
assert.equal(reportName.includes("Alex)") || reportName.includes("(Alex)"), false)

console.log("client-name.selftest.ts: ok")
