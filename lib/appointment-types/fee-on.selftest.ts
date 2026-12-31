import assert from "node:assert/strict"

import { feeOn } from "@/lib/appointment-types/format"

const fee = (total: string, startDate: string, endDate: string | null = null, status = "active") => ({
  total,
  startDate,
  endDate,
  status,
})
const on = (day: string, ...fees: ReturnType<typeof fee>[]) => feeOn(fees, day)?.total ?? null

const old = fee("200", "2024-11-01", "2026-06-30")
const now = fee("250", "2026-07-01")
assert.equal(on("2026-06-30", now, old), "200", "a session before the rise keeps its fee")
assert.equal(on("2026-07-01", old, now), "250")
assert.equal(on("2024-10-31", old, now), null, "before the first fee started")

// A rise entered without ending the old one: the newer start wins from its day.
const open = fee("200", "2024-11-01")
assert.equal(on("2026-06-30", now, open), "200")
assert.equal(on("2026-07-02", open, now), "250")

// Marked inactive after it ended, it still applied then. One with no end was withdrawn.
assert.equal(on("2026-06-01", fee("200", "2024-11-01", "2026-06-30", "inactive"), now), "200")
assert.equal(on("2026-06-01", fee("180", "2024-11-01", null, "inactive"), now), null)
console.log("fee-on.selftest.ts: ok")
