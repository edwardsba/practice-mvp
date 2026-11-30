/**
 * Round AY.8: CP-11 helpful pre-fills and seedEntry (client forms).
 */
import assert from "node:assert/strict"

import {
  applyConditionPrefills,
  dismissConditionPrefillHint,
  emptyConditionPrefillState,
  type FormAnswers,
  type FormElement,
} from "@/lib/assessments/form-rules"
import {
  CONDITION_PREFILL_HINT,
  listCardTitle,
  parseFormListConfig,
  parsePersonListEntry,
  readListCardSeedTitle,
  seededListCardJson,
  serializePersonListEntry,
} from "@/lib/assessments/form-lists"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

function checkTrue(name: string, value: boolean) {
  assert.equal(value, true, name)
  console.log(`ok — ${name}`)
}

const ELEMENTS: FormElement[] = [
  {
    elementKey: "relationship_status",
    elementType: "radio",
    questionText: "Status",
    groupLabel: "Your relationships",
    subgroupLabel: null,
    displayOrder: 10,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [
      { label: "Single", value: "single", displayOrder: 1 },
      { label: "Divorced", value: "divorced", displayOrder: 2 },
      { label: "Separated", value: "separated", displayOrder: 3 },
      { label: "Widowed", value: "widowed", displayOrder: 4 },
    ],
  },
  {
    elementKey: "bsr_has_past_relationships",
    elementType: "yes_no",
    questionText: "Past relationships?",
    groupLabel: "Your relationships",
    subgroupLabel: null,
    displayOrder: 20,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [
      { label: "Yes", value: "yes", displayOrder: 1 },
      { label: "No", value: "no", displayOrder: 2 },
    ],
    listConfig: {
      prefill: {
        when: {
          key: "relationship_status",
          in: ["separated", "divorced", "widowed"],
        },
        value: "yes",
      },
    },
  },
  {
    elementKey: "previous_relationships",
    elementType: "person_list",
    questionText: "Past relationships",
    groupLabel: "Your relationships",
    subgroupLabel: null,
    displayOrder: 30,
    isRequired: false,
    parentElementKey: "bsr_has_past_relationships",
    showWhen: { key: "bsr_has_past_relationships", in: ["yes"] },
    requiredGroupKey: null,
    helpText: null,
    options: [],
    listConfig: {
      addButtonLabel: "+ Add another past relationship",
      itemNoun: "Past relationship",
      fields: ["firstName"],
      seedEntry: {
        when: {
          key: "relationship_status",
          in: ["separated", "divorced", "widowed"],
        },
        title: "Your former partner",
      },
    },
  },
]

check(
  "parse prefill-only list_config",
  parseFormListConfig({
    prefill: {
      when: { key: "relationship_status", in: ["divorced"] },
      value: "yes",
    },
  }),
  {
    prefill: {
      when: { key: "relationship_status", in: ["divorced"] },
      value: "yes",
    },
  }
)

check(
  "parse seedEntry merged with fields",
  parseFormListConfig({
    addButtonLabel: "+ Add another",
    itemNoun: "Past relationship",
    fields: ["firstName"],
    seedEntry: {
      when: { key: "relationship_status", in: ["widowed"] },
      title: "Your former partner",
    },
  })?.seedEntry,
  {
    when: { key: "relationship_status", in: ["widowed"] },
    title: "Your former partner",
  }
)

checkTrue(
  "hint copy matches CP-11",
  CONDITION_PREFILL_HINT ===
    "Filled in from your relationship status. Change it if it's not right."
)

const seeded = seededListCardJson("Your former partner")
check("seeded card stores title", readListCardSeedTitle(seeded), "Your former partner")
check(
  "seeded empty card title",
  listCardTitle("person", {}, { itemNoun: "Past relationship" }, 0, {
    seedTitle: readListCardSeedTitle(seeded),
  }),
  "Your former partner"
)
check(
  "seeded card title follows name once typed",
  listCardTitle(
    "person",
    { firstName: "A" },
    { itemNoun: "Past relationship" },
    0,
    { seedTitle: "Your former partner" }
  ),
  "A"
)
check(
  "seed-title-only parses as blank person",
  parsePersonListEntry(seeded, { fields: ["firstName"] }),
  null
)

// --- fills when unanswered ---

{
  const answers: FormAnswers = { relationship_status: ["divorced"] }
  const result = applyConditionPrefills(ELEMENTS, answers, emptyConditionPrefillState())
  check("prefill sets yes when unanswered", result.answers.bsr_has_past_relationships, [
    "yes",
  ])
  checkTrue(
    "seed adds former-partner card",
    Boolean(
      result.answers.previous_relationships?.[0] &&
        readListCardSeedTitle(result.answers.previous_relationships[0]) ===
          "Your former partner"
    )
  )
  checkTrue(
    "hint keys include prefill and seed",
    result.state.hintKeys.includes("bsr_has_past_relationships") &&
      result.state.hintKeys.includes("previous_relationships")
  )
}

// --- never overwrites No ---

{
  const answers: FormAnswers = {
    relationship_status: ["divorced"],
    bsr_has_past_relationships: ["no"],
  }
  const result = applyConditionPrefills(ELEMENTS, answers, emptyConditionPrefillState())
  check("never overwrites No", result.answers.bsr_has_past_relationships, ["no"])
  check(
    "no seed while list hidden by No",
    result.answers.previous_relationships,
    undefined
  )
}

// --- doesn't seed when cards exist ---

{
  const answers: FormAnswers = {
    relationship_status: ["separated"],
    bsr_has_past_relationships: ["yes"],
    previous_relationships: [serializePersonListEntry({ firstName: "Pat" })],
  }
  const result = applyConditionPrefills(ELEMENTS, answers, emptyConditionPrefillState())
  check(
    "doesn't seed when cards exist",
    result.answers.previous_relationships,
    [serializePersonListEntry({ firstName: "Pat" })]
  )
  check(
    "no seed hint when cards already present",
    result.state.hintKeys.includes("previous_relationships"),
    false
  )
}

// --- doesn't fire for Single ---

{
  const answers: FormAnswers = { relationship_status: ["single"] }
  const result = applyConditionPrefills(ELEMENTS, answers, emptyConditionPrefillState())
  check("doesn't fire for Single (no prefill)", result.answers.bsr_has_past_relationships, undefined)
  check("doesn't fire for Single (no seed)", result.answers.previous_relationships, undefined)
  check("no hints for Single", result.state.hintKeys, [])
}

// --- latch: once per condition change; dismiss hint ---

{
  let state = emptyConditionPrefillState()
  const first = applyConditionPrefills(
    ELEMENTS,
    { relationship_status: ["widowed"] },
    state
  )
  state = first.state
  const second = applyConditionPrefills(ELEMENTS, first.answers, state)
  check(
    "second apply does not re-touch answers",
    second.answers,
    first.answers
  )
  const dismissed = dismissConditionPrefillHint(second.state, "bsr_has_past_relationships")
  check(
    "dismiss removes prefill hint only",
    dismissed.hintKeys,
    ["previous_relationships"]
  )

  // Remove seeded card while still widowed — latch stays; no re-seed.
  const cleared: FormAnswers = {
    ...first.answers,
    previous_relationships: [],
  }
  const afterClear = applyConditionPrefills(ELEMENTS, cleared, dismissed)
  check(
    "no re-seed while condition still held",
    afterClear.answers.previous_relationships,
    []
  )

  // Leave and return to widowed → rising edge seeds again if empty.
  const left = applyConditionPrefills(
    ELEMENTS,
    { ...cleared, relationship_status: ["single"] },
    afterClear.state
  )
  const returned = applyConditionPrefills(
    ELEMENTS,
    { ...left.answers, relationship_status: ["widowed"] },
    left.state
  )
  checkTrue(
    "re-seeds after condition rises again",
    Boolean(
      returned.answers.previous_relationships?.[0] &&
        readListCardSeedTitle(returned.answers.previous_relationships[0]) ===
          "Your former partner"
    )
  )
}

console.log("condition-prefill.selftest.ts: ok")
