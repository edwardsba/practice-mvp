import assert from "node:assert/strict"

import { IN_PERSON_VALUE } from "@/lib/assessments/form-lists"
import { emptyBackgroundSelfReportV2 } from "@/lib/background-questionnaire/parse"
import {
  formTextClientAnswerState,
  personalDetailsClientAnswers,
} from "@/lib/client-background/form-client-answer"
import { emptyIdentity } from "@/lib/client-background/types"

function check(label: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, label)
  console.log(`ok — ${label}`)
}

const blank = emptyIdentity()

// No self-report → no line
check(
  "no self-report → none for all fields",
  personalDetailsClientAnswers(null, blank),
  {
    culturalBackground: { kind: "none" },
    language: { kind: "none" },
    religion: { kind: "none" },
  }
)

// Client answered, nothing on file → purple (empty)
const sr = {
  ...emptyBackgroundSelfReportV2(),
  culturalBackground: "Greek Australian",
  language: "English",
  religion: "Orthodox",
}
check("client answered, nothing on file → empty", personalDetailsClientAnswers(sr, blank), {
  culturalBackground: { kind: "empty", label: "Greek Australian", apply: "Greek Australian" },
  language: { kind: "empty", label: "English", apply: "English" },
  religion: { kind: "empty", label: "Orthodox", apply: "Orthodox" },
})

// Same as form value → green (same)
const matching = {
  ...blank,
  culturalBackgroundYesNo: true,
  raceEthnicity: "Greek Australian",
  languageOtherThanEnglish: true,
  primaryLanguage: "English",
  religionYesNo: true,
  religion: "Orthodox",
}
check("same as form value → same", personalDetailsClientAnswers(sr, matching), {
  culturalBackground: { kind: "same", label: "Greek Australian" },
  language: { kind: "same", label: "English" },
  religion: { kind: "same", label: "Orthodox" },
})

// Different text → yellow (different)
const different = {
  ...blank,
  culturalBackgroundYesNo: true,
  raceEthnicity: "Italian Australian",
  languageOtherThanEnglish: true,
  primaryLanguage: "Italian",
  religionYesNo: true,
  religion: "Catholic",
}
check("different text → different", personalDetailsClientAnswers(sr, different), {
  culturalBackground: { kind: "different", label: "Greek Australian", apply: "Greek Australian" },
  language: { kind: "different", label: "English", apply: "English" },
  religion: { kind: "different", label: "Orthodox", apply: "Orthodox" },
})

// Language rule: "What language do you mainly speak at home?" counts as different ONLY when texts differ.
const noLote = {
  ...blank,
  culturalBackgroundYesNo: false,
  languageOtherThanEnglish: false,
  religionYesNo: false,
}
check(
  "language No with empty text stays empty (not different); cultural/religion No differs from client text",
  personalDetailsClientAnswers(sr, noLote),
  {
    culturalBackground: { kind: "different", label: "Greek Australian", apply: "Greek Australian" },
    language: { kind: "empty", label: "English", apply: "English" },
    religion: { kind: "different", label: "Orthodox", apply: "Orthodox" },
  }
)

// Client skipped or chose in_person → grey
const skippedSr = emptyBackgroundSelfReportV2()
check("client skipped → skipped", personalDetailsClientAnswers(skippedSr, blank), {
  culturalBackground: { kind: "skipped" },
  language: { kind: "skipped" },
  religion: { kind: "skipped" },
})

check(
  "client chose in_person → in_person",
  formTextClientAnswerState({
    hasSelfReport: true,
    clientRaw: IN_PERSON_VALUE,
    formText: "",
  }),
  { kind: "in_person" }
)

console.log("form-client-answer.selftest.ts: ok")
