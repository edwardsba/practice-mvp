/**
 * DB-free: client link session cookie, expiry, and current-step walk (PV-11).
 */

import assert from "node:assert/strict"

import {
  CLIENT_LINK_SESSION_COOKIE,
  clientLinkSessionCookieOptions,
  clientLinkSessionExpiry,
  currentClientLinkStepId,
  submitStepMatches,
  type ClientLinkChainRow,
} from "@/lib/assessments/client-link-session"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

check("cookie name", CLIENT_LINK_SESSION_COOKIE, "__Host-cl_session")

const expires = new Date("2026-12-15T00:00:00.000Z")
const options = clientLinkSessionCookieOptions(expires)
check("cookie httpOnly", options.httpOnly, true)
check("cookie secure", options.secure, true)
check("cookie sameSite", options.sameSite, "lax")
check("cookie path", options.path, "/")
check("cookie expires with the session", options.expires.getTime(), expires.getTime())
check(
  "cookie has no domain",
  Object.prototype.hasOwnProperty.call(options, "domain"),
  false
)

const opened = new Date("2026-12-14T00:00:00.000Z")
const laterLink = new Date("2026-12-20T00:00:00.000Z")
check(
  "session lasts 24 hours when the link lasts longer",
  clientLinkSessionExpiry(opened, laterLink).toISOString(),
  "2026-12-15T00:00:00.000Z"
)

const soonerLink = new Date("2026-12-14T02:00:00.000Z")
check(
  "session expiry is capped at link expiry",
  clientLinkSessionExpiry(opened, soonerLink).toISOString(),
  soonerLink.toISOString()
)

function row(
  id: string,
  next: string | null,
  status: string
): ClientLinkChainRow {
  return {
    assessmentAccessLinkId: id,
    nextAccessLinkId: next,
    accessStatus: status,
  }
}

check(
  "single link",
  currentClientLinkStepId("a", { a: row("a", null, "active") }),
  "a"
)

check(
  "three-step chain with the first submitted",
  currentClientLinkStepId("a", {
    a: row("a", "b", "submitted"),
    b: row("b", "c", "active"),
    c: row("c", null, "active"),
  }),
  "b"
)

check(
  "all submitted gives none",
  currentClientLinkStepId("a", {
    a: row("a", "b", "submitted"),
    b: row("b", "c", "submitted"),
    c: row("c", null, "submitted"),
  }),
  null
)

check(
  "a step appended mid-chain",
  currentClientLinkStepId("a", {
    a: row("a", "x", "submitted"),
    x: row("x", "b", "active"),
    b: row("b", "c", "active"),
    c: row("c", null, "active"),
  }),
  "x"
)

const stepA = "11111111-1111-4111-8111-111111111111"
const stepB = "22222222-2222-4222-8222-222222222222"
check("equal step ids match", submitStepMatches(stepA, stepA), true)
check("different step ids do not match", submitStepMatches(stepB, stepA), false)
check("missing step id does not match", submitStepMatches(undefined, stepA), false)
check("empty step id does not match", submitStepMatches("", stepA), false)
check("non-uuid step id does not match", submitStepMatches("step-1", stepA), false)

console.log("client-link-session.selftest.ts: ok")
