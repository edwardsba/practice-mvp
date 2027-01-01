import assert from "node:assert/strict"

import { handBackPlace } from "@/lib/onboarding/hand-back"
import { onboardingOf, type OnboardingFacts } from "@/lib/onboarding/steps"

const at = (day: string) => new Date(`${day}T01:00:00Z`)
const fresh: OnboardingFacts = {
  today: "2027-01-05",
  welcomeSentAt: null,
  hasSessionNote: false,
  intake: null,
  needsAgreement: true,
  acceptedBefore: false,
  claims: [],
}
const medicare = { claimId: "c1", typeCode: "medicare", endDate: null, approvals: [] }
const says = (facts: Partial<OnboardingFacts>) =>
  onboardingOf({ ...fresh, ...facts })?.steps.map((step) => `${step.name}: ${step.detail} (${step.status})`.replace("  ", " ") + ``) ?? null

// Just added, nothing sent.
assert.deepEqual(says({}), [
  "Welcome email: (not_sent)",
  "Intake: (not_sent)",
  "Agreement: Follows the intake (needed)",
])
assert.deepEqual(onboardingOf(fresh)?.codes, ["INTAKE", "AGREEMENT"])

// Waiting for the client, then a link that ended.
const sent = { welcomeSentAt: at("2027-01-04"), intake: { submittedAt: null, linkEndsAt: at("2027-01-11"), resultId: null } }
assert.deepEqual(says(sent)?.slice(0, 2), ["Welcome email: Sent 4 Jan 2027 (sent)", "Intake: Link ends 11 Jan 2027 (waiting)"])
assert.equal(says({ ...sent, today: "2027-01-12" })?.[1], "Intake: Link ended 11 Jan 2027 (link_ended)")

// The intake is in, and Medicare needs a referral.
const done = { ...sent, intake: { submittedAt: at("2027-01-05"), linkEndsAt: at("2027-01-11"), resultId: "r" } }
assert.deepEqual(says({ ...done, claims: [medicare] })?.slice(1), [
  "Intake: Completed 5 Jan 2027 (completed)",
  "Agreement: Not accepted yet (needed)",
  "Referral: Medicare needs one (needed)",
])
assert.equal(says({ ...done, welcomeSentAt: null })?.[0], "Intake: Completed 5 Jan 2027 (completed)", "no welcome is needed any more")
assert.deepEqual(onboardingOf({ ...fresh, ...done })?.codes, ["AGREEMENT"])

// Only the referral is left, then an approval in use, one that ended, and another funder.
const accepted = { ...done, needsAgreement: false, acceptedBefore: true }
const withClaim = (claim: Partial<OnboardingFacts["claims"][number]>) => ({ ...accepted, claims: [{ ...medicare, ...claim }] })
assert.equal(says(withClaim({}))?.length, 3)
assert.deepEqual(onboardingOf({ ...fresh, ...withClaim({}) })?.codes, [])
assert.equal(says(withClaim({ approvals: [{ approvalStatus: "active", endDate: null }] })), null)
assert.notEqual(says(withClaim({ approvals: [{ approvalStatus: "active", endDate: "2026-12-31" }] })), null)
assert.notEqual(says(withClaim({ approvals: [{ approvalStatus: "exhausted", endDate: null }] })), null)
assert.equal(says(withClaim({ typeCode: "ndis" })), null)
assert.equal(says(withClaim({ endDate: "2026-12-31" })), null, "the claim itself has ended")
assert.equal(says(accepted), null, "everything is done")

// Someone already being seen: only what is really outstanding, and a referral alone never brings it back.
const seen = { ...fresh, hasSessionNote: true }
assert.deepEqual(says({ ...seen }), ["Agreement: Not accepted yet (needed)"])
assert.equal(says({ ...seen, needsAgreement: false }), null, "never sent an intake, so none is waited for")
assert.equal(says({ ...seen, ...withClaim({}), hasSessionNote: true }), null)
assert.equal(says({ ...seen, needsAgreement: true, acceptedBefore: true }), null, "a newer agreement is the Agreement card's")

// Signing in again only ever leads to an appointment's or a client's own page.
const id = "100f2b7e-55ad-4ff7-b7e4-a4fa60e4433e"
assert.equal(handBackPlace(`/appointments/${id}`), `/appointments/${id}`)
for (const bad of [null, "", "/dashboard", "//evil.example", `https://evil.example/clients/${id}`, `/clients/${id}/../x`, `/clients/${id}?x=1`]) {
  assert.equal(handBackPlace(bad), null, String(bad))
}
console.log("steps.selftest.ts: ok")
