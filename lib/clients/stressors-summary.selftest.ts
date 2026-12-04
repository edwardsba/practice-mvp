import assert from "node:assert/strict"

import { formatStressorsSummary } from "@/lib/clients/stressors-summary"

assert.equal(formatStressorsSummary(null), "None recorded")
assert.equal(formatStressorsSummary(undefined), "None recorded")

assert.equal(
  formatStressorsSummary({
    assessmentDate: "2026-12-04",
    answers: {},
  }),
  "4 Dec 2026 · None"
)

assert.equal(
  formatStressorsSummary({
    assessmentDate: "2026-12-04",
    answers: { st_money: ["no"], st_friends: ["no"] },
  }),
  "4 Dec 2026 · None"
)

assert.equal(
  formatStressorsSummary({
    assessmentDate: "2026-12-04",
    answers: {
      st_work_study: ["yes"],
      st_work_study_note: ["Deadline pressure"],
      st_money: ["no"],
    },
  }),
  "4 Dec 2026 · 1 stressor"
)

assert.equal(
  formatStressorsSummary({
    assessmentDate: new Date("2026-11-28T01:00:00.000Z"),
    answers: {
      st_caregivers: ["yes"],
      st_money: ["yes"],
      st_own_health: ["yes"],
      st_friends: ["no"],
    },
  }),
  "28 Nov 2026 · 3 stressors"
)

console.log("stressors-summary.selftest.ts: ok")
