/**
 * DB-free: intake link match ranking.
 */

import assert from "node:assert/strict"

import {
  PROFESSIONAL_BEST_MATCH_THRESHOLD,
  rankByScore,
  scoreProfessionalMatch,
} from "@/lib/client-background/intake-link-match"

const candidates = [
  {
    label: "Dr Michelle Lee, Junction Medical",
    firstName: "Michelle",
    lastName: "Lee",
    organisation: "Junction Medical",
  },
  {
    label: "Sam Other",
    firstName: "Sam",
    lastName: "Other",
    organisation: "Elsewhere",
  },
  {
    label: "Leeanne Smith",
    firstName: "Leeanne",
    lastName: "Smith",
    organisation: "North Clinic",
  },
]

const ranked = rankByScore(candidates, (row) =>
  scoreProfessionalMatch("Dr Lee", "Junction Medical", row)
)
assert.equal(ranked[0]?.label, "Dr Michelle Lee, Junction Medical")
assert.equal(ranked[0]?.bestMatch, true)

const unrelated = rankByScore(candidates, (row) =>
  scoreProfessionalMatch("Jordan Blake", "", row)
)
assert.equal(
  unrelated.some((row) => row.score >= PROFESSIONAL_BEST_MATCH_THRESHOLD),
  false
)
assert.equal(unrelated[0]?.bestMatch, false)

console.log("intake-link-match.selftest.ts: ok")
