/**
 * Background's three parts (IV-10) and the lines on Client details (PG-14): what each says, where
 * a link lands, and that nobody's history and no gap can go missing.
 */

import assert from "node:assert/strict"

import {
  BACKGROUND_PARTS,
  backgroundCheckHref,
  backgroundPartHref,
  backgroundPartOfAnchor,
  backgroundPartSummaries,
} from "@/lib/client-background/background-parts"
import {
  buildHistoryTree,
  FAMILY_ORDER,
  gatherHistory,
  HEALTH_ORDER,
  historyByPerson,
  type HistoryTreeNode,
} from "@/lib/client-background/history-tree"
import { HISTORY_QUESTION_KEYS } from "@/lib/client-background/interview-history"
import {
  emptyDemographics,
  emptyEvent,
  type ClientBackgroundData,
  type EventRecord,
  type HistoryIssue,
  type RelationshipRecord,
} from "@/lib/client-background/types"
import { fundingLine, peopleLine, progressLine, riskLine, treatmentPlanLine } from "@/lib/clients/client-lines"

const issue = (issueId: string, title: string, extra: Partial<HistoryIssue> = {}): HistoryIssue => ({
  issueId,
  category: "emotional_problems",
  about: "self",
  relationshipRecordId: null,
  aboutOther: "",
  title,
  treatmentAnswer: "",
  displayOrder: 0,
  ...extra,
})
const event = (eventRecordId: string, type: EventRecord["eventType"], extra: Partial<EventRecord> = {}): EventRecord => ({
  ...emptyEvent(type, 0),
  eventRecordId,
  ...extra,
})
const family = { about: "significant_other" as const }
const mother = { relationshipRecordId: "mum", relationshipToClient: "mother", givenName: "Ada", sex: "Female" } as RelationshipRecord
const aunt = { relationshipRecordId: "aunt", relationshipToClient: "other", givenName: "Bea", sex: "Female" } as unknown as RelationshipRecord

// Every category is in exactly one of the two orders, so none can drop off the page.
assert.deepEqual([...HEALTH_ORDER, ...FAMILY_ORDER].sort(), [...HISTORY_QUESTION_KEYS].sort())

const input = {
  events: [
    event("sh", "self_harm", { title: "Example" }),
    event("fam", "significant_history", { ...family, title: "Moved away", relationshipRecordId: "aunt" }),
    event("who", "self_harm", { ...family, title: "Unplaced" }),
  ],
  issues: [
    issue("dep", "Depression"),
    issue("mum-dep", "Anxiety", { ...family, relationshipRecordId: "mum" }),
    issue("other", "Gambling", { ...family, category: "substance_use", aboutOther: "Neighbour" }),
  ],
  relationships: [mother, aunt],
  dateOfBirth: null,
  screening: { emotional_problems: "yes", substance_use: "no", self_harm: "yes", illness_injury: "yes", traumatic_events: "not_asked" } as const,
}
const tree = buildHistoryTree(input)
const own = gatherHistory(tree.client.children, HEALTH_ORDER)
assert.deepEqual(own.shown.map((node) => node.title), ["Mental health", "Self-harm", "Physical health"])
assert.deepEqual(own.shown[2]!.children, [{ kind: "note", text: "Yes, with no details yet" }], "a yes with no entry is never hidden")
assert.deepEqual(own.none.map((item) => item.title), ["Substance use"])
assert.deepEqual(
  own.toAsk.map((item) => item.title),
  ["Traumatic events", "Other significant events"],
  "not asked, and never answered, are both still to ask: neither looks like a no",
)

const ids = (nodes: HistoryTreeNode[] = []) => nodes.map((node) => ("id" in node ? node.id : ""))
const words = (node: HistoryTreeNode) => (node.kind === "band" ? node.heading : node.kind === "row" ? node.line : "")
const people = historyByPerson(input, new Set(["mum"]))
assert.deepEqual(ids(people.byPerson.get("mum")), ["mum-dep"])
assert.equal(words(people.byPerson.get("mum")![0]!), "Anxiety", "under the person, the name isn't said again")
assert.deepEqual(ids(people.others).sort(), ["fam", "other", "who"], "anyone without a line of their own is still shown")
const other = Object.fromEntries(people.others.map((node) => ["id" in node ? node.id : "", words(node)]))
assert.match(other.other!, /Neighbour/)
assert.match(other.fam!, /Bea/)
assert.match(other.who!, /Needs who/)
const all = historyByPerson(input, new Set(["mum", "aunt"]))
assert.equal([...all.byPerson.values()].flat().length + all.others.length, 4, "nothing is lost or shown twice")

const data = {
  ...input,
  relationshipStatus: { relationshipStatus: "married", relationshipStatusOther: "" },
  relationshipBlocks: [],
  demographics: emptyDemographics(),
  medication: { takingMedication: "yes", supervisingProfessionalId: null },
  relationships: [],
} as unknown as ClientBackgroundData
assert.deepEqual(backgroundPartSummaries(data, input.screening), {
  health: "Depression, Self-harm · Taking medication",
  family: "Married",
  now: "Not recorded",
})
const nothing = { ...data, events: [], issues: [], medication: undefined } as ClientBackgroundData
assert.equal(backgroundPartSummaries(nothing, {}).health, "Not recorded", "never asked isn't None")
const allNo = Object.fromEntries(HEALTH_ORDER.map((key) => [key, "no" as const]))
assert.equal(backgroundPartSummaries(nothing, allNo).health, "None")
assert.equal(backgroundPartSummaries(null, {}).family, "Not recorded")

for (const part of BACKGROUND_PARTS) {
  assert.equal(backgroundPartOfAnchor(`#${backgroundPartHref("c1", part.id).split("#")[1]}`), part.id)
}
for (const [hash, part] of [
  ["#check-medication", "health"],
  ["#check-history", "health"],
  ["#check-history-self_harm", "health"],
  ["#check-history-family_illness", "family"],
  ["#check-relationships-intimate", "family"],
  ["#check-living", "now"],
  ["#check-identity", "now"],
  ["#nope", null],
  ["", null],
] as const) {
  assert.equal(backgroundPartOfAnchor(hash), part, hash)
}
// What a report asks to check is always somewhere that can put it right.
for (const target of ["relationships", "living", "occupation", "history", "identity"]) {
  assert.ok(backgroundPartOfAnchor(`#${backgroundCheckHref("c1", target).split("#")[1]}`), target)
}
assert.equal(backgroundCheckHref("c1", "reason"), "/clients/c1/claims")
assert.equal(backgroundCheckHref("c1", "stressors"), "/clients/c1/assessments")

assert.equal(peopleLine([{ name: "Sam Lee", role: "Partner" }], "Dr Robin Sample · GP"), "Sam Lee (Partner) · GP Dr Robin Sample")
assert.equal(peopleLine([], null), "Not recorded")
assert.equal(fundingLine([{ kind: "empty" }], "needed"), "No funding · Agreement not accepted yet")
const referral = { kind: "unattached_referral", fundingApprovalId: "r", title: "Referral, no claim yet", subtitle: "" } as const
assert.equal(fundingLine([referral, referral], null), "2 referrals with no claim yet", "said once, with how many")
assert.equal(progressLine([{ name: "PHQ-9", first: 18, latest: 9 }, { name: "GAD-7", first: null, latest: 12 }]), "PHQ-9 18 → 9 · GAD-7 12")
assert.equal(progressLine([]), "No scores yet")
assert.equal(treatmentPlanLine(null, true), "Draft, not finalised")
assert.equal(treatmentPlanLine({ diagnosis: "Depression", therapeuticTarget: "Sleep", versionNumber: 2 }, true), "Depression · Sleep")
assert.equal(riskLine(null, null, false), "No ASQ yet · No crisis plan")
assert.match(riskLine({ assessmentDate: "2026-12-01", severity: "Low", score: 1 }, null, true), /^ASQ, Low, .*2026 · Crisis plan is a draft$/)

console.log("background-parts.selftest.ts: ok")
