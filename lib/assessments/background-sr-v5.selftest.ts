/**
 * Round BR.6 selftests:
 * 1. One-page layout switch (client_layout) and one-page progress chips (CP-2, CP-10).
 * 2. BACKGROUND_SR v5 element list: removed & added keys, 8 cards in order, bsr_ prefixes,
 *    every Yes / No in cards 1–6 has allowInPerson, no person_list cards, whole-number rule.
 * 3. Universal thank-you screen wording (CP-5) and collection notice (PV-9).
 */

import assert from "node:assert/strict"

import {
  CLIENT_COLLECTION_NOTICE,
  CLIENT_THANK_YOU_HEADING,
  CLIENT_THANK_YOU_LINE_1,
  CLIENT_THANK_YOU_LINE_2,
  clientThankYouContent,
} from "@/lib/assessments/client-form-copy"
import {
  isOnePageClientLayout,
  parseClientFormLayout,
} from "@/lib/assessments/client-layout"
import {
  applyClientVisitSectionStatuses,
  countVisibleUnansweredQuestions,
  markClientSectionVisited,
} from "@/lib/assessments/client-section-status"
import {
  BACKGROUND_SR_CLIENT_LAYOUT,
  BACKGROUND_SR_ELEMENTS,
  BACKGROUND_SR_V5_ADDED_KEYS,
  BACKGROUND_SR_V5_REMOVED_KEYS,
} from "@/lib/assessments/definitions/background-sr"
import {
  sectionStatuses,
  validateAnswers,
  visibleElementKeys,
} from "@/lib/assessments/form-rules"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

// --- 1. One-page layout switch (CP-2, CP-10) ---
check("BACKGROUND_SR layout is one_page", BACKGROUND_SR_CLIENT_LAYOUT, "one_page")
check("parseClientFormLayout('one_page') → one_page", parseClientFormLayout("one_page"), "one_page")
check("parseClientFormLayout('paged') → paged", parseClientFormLayout("paged"), "paged")
check("parseClientFormLayout(null) → paged", parseClientFormLayout(null), "paged")
check("parseClientFormLayout('unknown') → paged", parseClientFormLayout("unknown"), "paged")
check("isOnePageClientLayout('one_page') → true", isOnePageClientLayout("one_page"), true)
check("isOnePageClientLayout('paged') → false", isOnePageClientLayout("paged"), false)

// One-page visited chip transitions: current dark, unvisited grey, visited amber/green
const baseSections = sectionStatuses(BACKGROUND_SR_ELEMENTS, {}, new Set()).map((s) => ({
  ...s,
  left: countVisibleUnansweredQuestions(BACKGROUND_SR_ELEMENTS, {}, s.groupLabel),
}))
check("8 cards in one-page BACKGROUND_SR", baseSections.length, 8)

let visited = markClientSectionVisited([], baseSections[0]!.groupLabel)
const initialChips = applyClientVisitSectionStatuses(baseSections, {
  currentGroupLabel: baseSections[0]!.groupLabel,
  visitedGroupLabels: new Set(visited),
})
check("initial card 1 is current", initialChips[0]!.isCurrent, true)
check("unvisited cards 2..8 are grey (not_started)", initialChips.slice(1).map((c) => c.status), [
  "not_started",
  "not_started",
  "not_started",
  "not_started",
  "not_started",
  "not_started",
  "not_started",
])

// Scroll to card 2: card 1 visited with unanswered → amber; card 2 → current dark
visited = markClientSectionVisited(visited, baseSections[1]!.groupLabel)
const scrolledChips = applyClientVisitSectionStatuses(baseSections, {
  currentGroupLabel: baseSections[1]!.groupLabel,
  visitedGroupLabels: new Set(visited),
})
check("card 1 becomes amber (left) after scrolling away", scrolledChips[0]!.status, "left")
check("card 1 shows unanswered count", scrolledChips[0]!.left, 5)
check("card 2 is current", scrolledChips[1]!.isCurrent, true)
check("card 3 still grey", scrolledChips[2]!.status, "not_started")

// Answer all 5 top-level questions in card 1 (born yes, atsi no, cultural no, language no, religion no)
const card1DoneAnswers = {
  bsr_born_in_australia: ["yes"],
  bsr_atsi: ["no"],
  bsr_cultural_background_yn: ["no"],
  bsr_language_other: ["no"],
  bsr_religion_yn: ["no"],
}
const card1DoneSections = sectionStatuses(BACKGROUND_SR_ELEMENTS, card1DoneAnswers, new Set()).map(
  (s) => ({
    ...s,
    left: countVisibleUnansweredQuestions(BACKGROUND_SR_ELEMENTS, card1DoneAnswers, s.groupLabel),
  })
)
const doneChips = applyClientVisitSectionStatuses(card1DoneSections, {
  currentGroupLabel: card1DoneSections[1]!.groupLabel,
  visitedGroupLabels: new Set(visited),
})
check("completed card 1 turns green (done)", doneChips[0]!.status, "done")
check("completed card 1 left count is 0", doneChips[0]!.left, 0)

// --- 2. BACKGROUND_SR v5 element list ---
const keys = BACKGROUND_SR_ELEMENTS.map((el) => el.elementKey)
const keySet = new Set(keys)
check("all keys unique", keySet.size, keys.length)

// Cards in exact order
const cardTitles: string[] = []
for (const el of BACKGROUND_SR_ELEMENTS) {
  if (el.groupLabel && !cardTitles.includes(el.groupLabel)) {
    cardTitles.push(el.groupLabel)
  }
}
check("8 cards in exact order", cardTitles, [
  "Ethnicity and religion",
  "Disability",
  "Education",
  "Occupation and finance",
  "Relationships",
  "Living situation",
  "Your history",
  "Family history",
])

// Removed keys are gone
for (const removed of BACKGROUND_SR_V5_REMOVED_KEYS) {
  assert.equal(keySet.has(removed), false, `removed key absent: ${removed}`)
}
console.log(`ok — all ${BACKGROUND_SR_V5_REMOVED_KEYS.length} removed v4 keys are absent`)

// Added keys are present and bsr_-prefixed (AS-6)
for (const added of BACKGROUND_SR_V5_ADDED_KEYS) {
  assert.ok(added.startsWith("bsr_"), `new key uses bsr_ prefix: ${added}`)
  assert.equal(keySet.has(added), true, `added key present: ${added}`)
}
console.log(`ok — all ${BACKGROUND_SR_V5_ADDED_KEYS.length} new v5 keys present with bsr_ prefix`)

// No person_list elements, no prefill/seedEntry rules
check(
  "no person_list elements in v5",
  BACKGROUND_SR_ELEMENTS.filter((el) => el.elementType === "person_list").map((el) => el.elementKey),
  []
)
check(
  "no prefill or seedEntry rules in v5",
  BACKGROUND_SR_ELEMENTS.filter((el) => el.listConfig?.prefill || el.listConfig?.seedEntry).map(
    (el) => el.elementKey
  ),
  []
)

// Every yes_no question in cards 1–6 has allowInPerson: true (CP-3)
const cards1To6 = new Set(cardTitles.slice(0, 6))
const yesNoWithoutInPerson = BACKGROUND_SR_ELEMENTS.filter(
  (el) => el.groupLabel && cards1To6.has(el.groupLabel) && el.elementType === "yes_no" && !el.allowInPerson
).map((el) => el.elementKey)
check("every yes_no in cards 1–6 allows in_person", yesNoWithoutInPerson, [])

// Follow-ups show only on the right trigger (No for born_in_australia, Yes for others)
const visibleBornYes = visibleElementKeys(BACKGROUND_SR_ELEMENTS, {
  bsr_born_in_australia: ["yes"],
})
check("born in Australia Yes hides country & age on arrival", [
  visibleBornYes.has("bsr_country_of_birth"),
  visibleBornYes.has("bsr_age_on_arrival"),
], [false, false])

const visibleBornNo = visibleElementKeys(BACKGROUND_SR_ELEMENTS, {
  bsr_born_in_australia: ["no"],
})
check("born in Australia No shows country & age on arrival", [
  visibleBornNo.has("bsr_country_of_birth"),
  visibleBornNo.has("bsr_age_on_arrival"),
], [true, true])

// Whole-number validation on bsr_age_on_arrival
const badAgeErrors = validateAnswers(BACKGROUND_SR_ELEMENTS, {
  bsr_born_in_australia: ["no"],
  bsr_age_on_arrival: ["12.5"],
})
check("non-integer age on arrival rejected", badAgeErrors.map((e) => e.elementKey), [
  "bsr_age_on_arrival",
])
const goodAgeErrors = validateAnswers(BACKGROUND_SR_ELEMENTS, {
  bsr_born_in_australia: ["no"],
  bsr_age_on_arrival: ["12"],
})
check("whole-number age on arrival accepted", goodAgeErrors, [])

// --- 3. Universal thank-you wording (CP-5) & collection notice (PV-9) ---
const thankYou = clientThankYouContent("Harbour Psychology")
check("thank-you practice name", thankYou.practiceName, "Harbour Psychology")
check("thank-you heading", thankYou.heading, "Thank you")
check("thank-you line 1", thankYou.line1, "Your answers have been submitted.")
check("thank-you line 2", thankYou.line2, "You can close this page now.")
const allThankYouText = [
  CLIENT_THANK_YOU_HEADING,
  CLIENT_THANK_YOU_LINE_1,
  CLIENT_THANK_YOU_LINE_2,
]
  .join(" ")
  .toLowerCase()
assert.equal(allThankYouText.includes("psychologist"), false, "thank-you never mentions your psychologist")
console.log("ok — thank-you never mentions your psychologist")

check(
  "collection notice wording (PV-9)",
  CLIENT_COLLECTION_NOTICE,
  "We ask these questions to understand your background and plan your care. Only your psychologist's practice can see your answers. Nothing is sent until you press Submit."
)

console.log("\nbackground-sr-v5.selftest.ts: ok")
