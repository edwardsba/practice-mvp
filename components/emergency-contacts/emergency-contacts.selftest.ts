/**
 * DP-6 emergency contacts: one card each, role above the name.
 * Renders the shared part only (no database).
 */

import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { EmergencyContacts } from "@/components/emergency-contacts/emergency-contacts"

function html(contacts: Parameters<typeof EmergencyContacts>[0]["contacts"]) {
  return renderToStaticMarkup(createElement(EmergencyContacts, { contacts }))
}

const none = html([])
assert.equal(none, "")
console.log("ok — no contacts")

const one = html([
  {
    contactId: "one",
    role: "Partner",
    name: "Sam Lee",
    phone: "0412345678",
    email: "sam@example.com",
  },
])
assert.match(one, /<ul/)
assert.match(one, /Partner/)
assert.match(one, /Sam Lee/)
assert.match(one, /0412 345 678/)
assert.match(one, /sam@example.com/)
assert.ok(one.indexOf("Partner") < one.indexOf("Sam Lee"))
assert.doesNotMatch(one, /<button/)
console.log("ok — one contact")

const several = html([
  {
    contactId: "one",
    role: "Partner",
    name: "Sam Lee",
    phone: "0412345678",
    email: "sam@example.com",
  },
  {
    contactId: "two",
    role: "Parent",
    name: "Alex Chen",
    phone: "0290001111",
    email: "alex@example.com",
  },
])
assert.equal((several.match(/<li/g) ?? []).length, 2)
assert.match(several, /space-y-2/)
assert.match(several, /Alex Chen/)
console.log("ok — several contacts")

const noRole = html([
  {
    contactId: "one",
    role: null,
    name: "Sam Lee",
    phone: "0412345678",
    email: "sam@example.com",
  },
])
assert.match(noRole, /Sam Lee/)
assert.doesNotMatch(noRole, /text-xs font-normal text-muted-foreground/)
console.log("ok — a contact with no role has no role line")

const noPhone = html([
  {
    contactId: "one",
    role: "Partner",
    name: "Sam Lee",
    phone: null,
    email: "sam@example.com",
  },
])
assert.match(noPhone, /sam@example.com/)
assert.doesNotMatch(noPhone, /0412/)
assert.doesNotMatch(noPhone, / · /)
console.log("ok — no phone")

const noEmail = html([
  {
    contactId: "one",
    role: "Partner",
    name: "Sam Lee",
    phone: "0412345678",
    email: null,
  },
])
assert.match(noEmail, /0412 345 678/)
assert.doesNotMatch(noEmail, /@/)
assert.doesNotMatch(noEmail, / · /)
console.log("ok — no email")

console.log("emergency-contacts.selftest.ts: ok")
