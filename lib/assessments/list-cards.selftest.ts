/**
 * Round AY.7: client person/history card titles, answered rules, remove confirm (CP-7, CP-10).
 */
import assert from "node:assert/strict"

import {
  EMPTY_LIST_CARD_JSON,
  historyListEntriesAnswered,
  listCardHasTypedContent,
  listCardTitle,
  parseFormListConfig,
  personListEntriesAnswered,
  seededListCardJson,
  serializeHistoryListEntry,
  serializePersonListEntry,
  type FormListConfig,
} from "@/lib/assessments/form-lists"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

const childConfig: FormListConfig = {
  addButtonLabel: "+ Add another child",
  itemNoun: "Child",
  fields: ["firstName"],
  labels: { firstName: "First name or initials" },
}

const historyConfig: FormListConfig = {
  addButtonLabel: "+ Add another",
  itemNoun: "Entry",
  labels: { what: "What was it?", when: "Roughly when?" },
}

const parentConfig: FormListConfig = {
  allowAdd: false,
  fields: ["firstName"],
  presetEntries: [
    { relationship: "mother", title: "Your mother" },
    { relationship: "father", title: "Your father" },
  ],
}

// --- card titles ---

check(
  "untitled person card uses itemNoun + number",
  listCardTitle("person", {}, childConfig, 1),
  "Child 2"
)
check(
  "a limit of one untitled card has no number",
  listCardTitle("person", {}, childConfig, 0, { omitNumber: true }),
  "Child"
)
check(
  "person card title follows first name",
  listCardTitle("person", { firstName: "Sam" }, childConfig, 0),
  "Sam"
)
check(
  "history card title follows what",
  listCardTitle("history", { what: "Asthma" }, historyConfig, 0),
  "Asthma"
)
check(
  "untitled history card uses itemNoun + number",
  listCardTitle("history", {}, historyConfig, 0),
  "Entry 1"
)
check(
  "preset card keeps preset title even when named",
  listCardTitle(
    "person",
    { firstName: "Pat", relationship: "mother" },
    parentConfig,
    0,
    { presetTitle: "Your mother" }
  ),
  "Your mother"
)

// --- answered (CP-10) ---

check(
  "empty auto-added person card is unanswered",
  personListEntriesAnswered([EMPTY_LIST_CARD_JSON], childConfig),
  false
)
check(
  "person cards answered when every card has a first name",
  personListEntriesAnswered(
    [
      serializePersonListEntry({ firstName: "A" }),
      serializePersonListEntry({ firstName: "B" }),
    ],
    childConfig
  ),
  true
)
check(
  "person list unanswered when one card lacks a name",
  personListEntriesAnswered(
    [
      serializePersonListEntry({ firstName: "A" }),
      EMPTY_LIST_CARD_JSON,
    ],
    childConfig
  ),
  false
)
check(
  "empty auto-added history card is unanswered",
  historyListEntriesAnswered([EMPTY_LIST_CARD_JSON]),
  false
)
check(
  "history answered when every card has what",
  historyListEntriesAnswered([
    serializeHistoryListEntry({ what: "Asthma", when: "2010" }),
  ]),
  true
)
check(
  "history unanswered when what blank even if when set",
  historyListEntriesAnswered([serializeHistoryListEntry({ when: "2010" })]),
  false
)
check(
  "preset parents without names unanswered",
  personListEntriesAnswered(
    [
      serializePersonListEntry({ relationship: "mother" }),
      serializePersonListEntry({ relationship: "father" }),
    ],
    parentConfig
  ),
  false
)
check(
  "preset parents with names answered",
  personListEntriesAnswered(
    [
      serializePersonListEntry({ relationship: "mother", firstName: "Pat" }),
      serializePersonListEntry({ relationship: "father", firstName: "Sam" }),
    ],
    parentConfig
  ),
  true
)

// --- remove-with-confirm (pure) ---

check(
  "empty card has no typed content → remove straight away",
  listCardHasTypedContent("person", EMPTY_LIST_CARD_JSON, childConfig),
  false
)
check(
  "CP-11 seed-title-only card has no typed content",
  listCardHasTypedContent(
    "person",
    seededListCardJson("Your former partner"),
    childConfig
  ),
  false
)
check(
  "CP-11 seed title used until name typed",
  listCardTitle("person", {}, childConfig, 0, {
    seedTitle: "Your former partner",
  }),
  "Your former partner"
)
check(
  "named person card has typed content → confirm remove",
  listCardHasTypedContent(
    "person",
    serializePersonListEntry({ firstName: "Sam" }),
    childConfig
  ),
  true
)
check(
  "history with what has typed content",
  listCardHasTypedContent(
    "history",
    serializeHistoryListEntry({ what: "Asthma" }),
    historyConfig
  ),
  true
)
check(
  "history empty card has no typed content",
  listCardHasTypedContent("history", EMPTY_LIST_CARD_JSON, historyConfig),
  false
)
check(
  "preset relationship-only seed is not typed content",
  listCardHasTypedContent(
    "person",
    serializePersonListEntry({ relationship: "mother" }),
    parentConfig
  ),
  false
)

check(
  "parseFormListConfig keeps itemNoun",
  parseFormListConfig({
    addButtonLabel: "+ Add another child",
    itemNoun: "Child",
    fields: ["firstName"],
  })?.itemNoun,
  "Child"
)

console.log("list-cards.selftest: ok")
