/**
 * FM-10 history entry tick / cross model and year rule (Round AZ.2).
 */

import assert from "node:assert/strict"

import {
  episodeYearFromWhen,
  firstEpisodeFromWhen,
  historyEntryFieldKey,
  historyEntryModel,
  issueHasExtraPractitionerDetail,
  parseHistoryEntryFieldKey,
} from "@/lib/client-background/interview-history-entries"
import type { HistoryIssue } from "@/lib/client-background/types"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
}

check("field key", historyEntryFieldKey("illness_injury", 0), "history.entry.illness_injury.0")
check("parse field key", parseHistoryEntryFieldKey("history.entry.emotional_problems.2"), {
  screeningKey: "emotional_problems",
  index: 2,
})
check("parse answer key rejected", parseHistoryEntryFieldKey("history.illness_injury"), null)

check("year from 2019", episodeYearFromWhen("2019", 2026), 2019)
check("year from about 2005-ish", episodeYearFromWhen("about 2005-ish", 2026), 2005)
check("no year from since childhood", episodeYearFromWhen("since childhood", 2026), null)
check(
  "first episode year",
  firstEpisodeFromWhen("2019", 2026),
  {
    startPrecision: "year",
    startValue: "2019",
    endPrecision: "",
    endValue: "",
    endOngoing: false,
    resolvedOrOngoing: "",
  }
)
check("first episode none", firstEpisodeFromWhen("since childhood", 2026), null)

const issue: HistoryIssue = {
  issueId: "issue-1",
  category: "illness_injury",
  about: "self",
  relationshipRecordId: null,
  aboutOther: "",
  title: "Asthma",
  treatmentAnswer: "",
  displayOrder: 0,
}

check(
  "waiting entry",
  historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "2019" },
    decision: null,
    issues: [],
    category: "illness_injury",
  }).status,
  "waiting"
)

check(
  "ticked entry",
  historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "2019" },
    decision: { choice: "used", at: "2026-12-01T00:00:00.000Z", recordId: "issue-1" },
    issues: [issue],
    category: "illness_injury",
  }),
  {
    fieldKey: "history.entry.illness_injury.0",
    what: "Asthma",
    when: "2019",
    label: "Asthma, 2019",
    state: "settled",
    status: "ticked",
    suffix: "Added",
    recordId: "issue-1",
    isClientChange: false,
  }
)

check(
  "old ticked decision without recordId",
  historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "2019" },
    decision: { choice: "used", at: "2026-12-01T00:00:00.000Z" },
    issues: [issue],
    category: "illness_injury",
  }).recordId,
  "issue-1"
)

check(
  "crossed entry",
  historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "Asthma", when: "" },
    decision: { choice: "kept", at: "2026-12-01T00:00:00.000Z" },
    issues: [],
    category: "illness_injury",
  }).status,
  "crossed"
)

check(
  "already recorded (case-insensitive)",
  historyEntryModel({
    screeningKey: "illness_injury",
    index: 0,
    entry: { what: "asthma", when: "2010" },
    decision: null,
    issues: [issue],
    category: "illness_injury",
  }).status,
  "already_recorded"
)

assert.equal(
  issueHasExtraPractitionerDetail({
    issue,
    linkedEventCount: 1,
    originalWhat: "Asthma",
  }),
  false,
  "tick-only issue needs no confirm"
)
assert.equal(
  issueHasExtraPractitionerDetail({
    issue: { ...issue, title: "Severe asthma" },
    linkedEventCount: 1,
    originalWhat: "Asthma",
  }),
  true,
  "renamed issue needs confirm"
)
assert.equal(
  issueHasExtraPractitionerDetail({
    issue,
    linkedEventCount: 2,
    originalWhat: "Asthma",
  }),
  true,
  "extra events need confirm"
)

console.log("interview-history-entries selftest passed")
