/**
 * logError writes the name and a short code, never the message (PV-2).
 */

import assert from "node:assert/strict"

import { logError } from "@/lib/log-error"

const lines: string[] = []
const original = console.error
console.error = (...args: unknown[]) => {
  lines.push(args.map(String).join(" "))
}

const failed = new Error("relation clients does not exist")
failed.name = "DatabaseError"
;(failed as Error & { code: string }).code = "42P01"
logError("Save failed", failed)

const resend = { name: "rate_limit_exceeded", message: "Too many requests for client@example.com" }
logError("Send failed", resend)

console.error = original

assert.equal(lines[0], "Save failed DatabaseError 42P01")
assert.doesNotMatch(lines[0] ?? "", /relation|clients/)
assert.equal(lines[1], "Send failed rate_limit_exceeded")
assert.doesNotMatch(lines[1] ?? "", /example|Too many/)
console.log("log-error.selftest.ts: ok")
