/**
 * What every assessment's result shows (AT-23), from made-up answers and
 * stored scores. Never a total without one, never "null", "NaN" or a blank.
 */

import assert from "node:assert/strict"

import { formatScore } from "@/lib/assessments/format-score"
import {
  resultSummaryLines,
  storedResultSections,
  type ResultSummaryExtras,
} from "@/lib/assessments/result-summaries"
import type { FormAnswers } from "@/lib/assessments/form-rules"

assert.equal(formatScore(14, 27), "14 / 27")
assert.equal(formatScore(0, 27), "0 / 27")
assert.equal(formatScore(null, 27), "—")
assert.equal(formatScore(3, null), "3")

type Sample = {
  extras: ResultSummaryExtras
  answers?: FormAnswers
  /** "label: value", with "group > " in front when it has one. */
  shows?: string[]
}

const total = (score: number, maxScore: number, severity: string | null): Sample => ({
  extras: { scoringEnabled: true, score, maxScore, severity },
  shows: [
    `Total score: ${score} / ${maxScore}`,
    ...(severity ? [`Severity: ${severity}`] : []),
  ],
})
const stored = (structuredScore: unknown, shows: string[]): Sample => ({
  // A maximum with no total is what the old page got wrong.
  extras: { scoringEnabled: true, score: null, maxScore: 99, severity: null, structuredScore },
  shows,
})
const nothing = (scoringEnabled: boolean): Sample => ({
  extras: { scoringEnabled, score: null, severity: null },
  shows: [],
})

const icd = (label: string, icd10Code: string | null) => ({ label, icd10Code })

const SAMPLES: Record<string, Sample> = {
  PHQ9: {
    extras: {
      scoringEnabled: true,
      score: 14,
      maxScore: 27,
      severity: "Moderate",
      functionalImpairment: "Somewhat difficult",
    },
    shows: [
      "Total score: 14 / 27",
      "Severity: Moderate",
      "Functional impairment: Somewhat difficult",
    ],
  },
  GAD7: total(9, 21, "Mild"),
  ASRM: total(6, 20, "Elevated"),
  ASSIST: total(4, 39, "Moderate risk"),
  DES_B: total(11, 32, null),
  PC_PTSD5: total(3, 5, null),
  PHQ15: total(12, 30, "Medium"),
  SCI: total(20, 32, "Possible"),
  AGORAPHOBIA: total(10, 40, "Mild"),
  PANIC_DISORDER: total(10, 40, "Mild"),
  SEPARATION_ANXIETY: total(10, 40, "Mild"),
  SOCIAL_ANXIETY: total(10, 40, "Mild"),
  SPECIFIC_PHOBIA: total(10, 40, "Mild"),
  PSF: {
    extras: {
      scoringEnabled: true,
      score: 6,
      maxScore: 10,
      severity: "Positive 7/10, Negative 1/10",
    },
    shows: ["Positive feedback: 7 / 10", "Negative feedback: 1 / 10"],
  },
  DASS21: stored({ stress: 12, anxiety: 0, depression: null }, [
    "Depression: Not scored",
    "Anxiety: 0 / 42",
    "Stress: 12 / 42",
  ]),
  LEVEL1_XC: stored(
    { depression: 2, anger: 1, mania: 0, anxiety: 3, somatic: 1, suicidal_ideation: 0, psychosis: 0, sleep: 4, memory: null, repetitive_thoughts: 2, dissociation: 0, personality: 1, substance_use: 0 },
    [
      "Depression: 2 / 4",
      "Anger: 1 / 4",
      "Mania: 0 / 4",
      "Anxiety: 3 / 4",
      "Somatic symptoms: 1 / 4",
      "Suicidal ideation: 0 / 4",
      "Psychosis: 0 / 4",
      "Sleep problems: 4 / 4",
      "Memory: Not scored",
      "Repetitive thoughts and behaviours: 2 / 4",
      "Dissociation: 0 / 4",
      "Personality functioning: 1 / 4",
      "Substance use: 0 / 4",
    ]
  ),
  ASRS_PART_A: stored({ hitCount: 4, positive: true }, [
    "Answers in the screening range: 4 / 6",
    "Screen: Positive",
  ]),
  ASRS_PART_B: nothing(true),
  SPECIFIC_DISORDER_SELECTOR: stored(
    { panic: 1, agoraphobia: 0, social_anxiety: 3, separation_anxiety: 2, specific_phobia_cluster: 2, specific_phobia_cluster_label: "Animals" },
    [
      "Panic: 1 / 4",
      "Agoraphobia: 0 / 4",
      "Social anxiety: 3 / 4",
      "Separation anxiety: 2 / 4",
      "Specific phobia: Animals",
    ]
  ),
  SUBSTANCE_USE_L2: stored({ itemScores: { a: 1 }, endorsedCount: 2 }, [
    "Substances used in the last 2 weeks: 2 / 10",
  ]),
  PCL5: {
    extras: {
      scoringEnabled: true,
      score: 41,
      maxScore: 80,
      severity: "Probable PTSD",
      structuredScore: {
        criterionB: { endorsedCount: 5, meetsThreshold: true },
        criterionC: { endorsedCount: 1, meetsThreshold: true },
        criterionD: { endorsedCount: 0, meetsThreshold: false },
      },
    },
    shows: [
      "Total score: 41 / 80",
      "Severity: Probable PTSD",
      "DSM-5 criteria > Criterion B: Met, 5 items",
      "DSM-5 criteria > Criterion C: Met, 1 item",
      "DSM-5 criteria > Criterion D: Not met, 0 items",
      "DSM-5 criteria > Criterion E: Not scored",
    ],
  },
  PID5_FBF: stored(
    {
      facets: { Withdrawal: { rawScore: 7, averageScore: 1.75 }, Anhedonia: { rawScore: null, averageScore: null } },
      domains: { "Negative Affect": 1.6667, Detachment: 0, Antagonism: 0.5, Disinhibition: 1, Psychoticism: null },
      pdComposites: { Avoidant: { rawScore: 20, elevated: true } },
    },
    [
      "Domains (average) > Negative Affect: 1.7 / 3",
      "Domains (average) > Detachment: 0 / 3",
      "Domains (average) > Antagonism: 0.5 / 3",
      "Domains (average) > Disinhibition: 1 / 3",
      "Domains (average) > Psychoticism: Not scored",
      "Personality composites (raw score) > Schizotypal: Not scored",
      "Personality composites (raw score) > Antisocial: Not scored",
      "Personality composites (raw score) > Antisocial with Psychopathy: Not scored",
      "Personality composites (raw score) > Borderline: Not scored",
      "Personality composites (raw score) > Narcissistic: Not scored",
      "Personality composites (raw score) > Avoidant: 20 / 48",
      "Personality composites (raw score) > Obsessive-Compulsive (OCPD): Not scored",
    ]
  ),
  BTP: { extras: { scoringEnabled: false, score: 3, maxScore: 455, severity: null }, shows: [] },
  INTAKE: nothing(false),
  BACKGROUND_SR: nothing(false),
  AGREEMENT: nothing(false),
  SAGE_SR_BACKGROUND: nothing(false),
  // These four keep the lines they had. Their own tests check the words.
  ASQ: { extras: { scoringEnabled: true, score: 1, severity: "Positive screen" }, answers: { asq_q1: ["yes"] } },
  LRAMP: { extras: { scoringEnabled: false } },
  mse: { extras: { scoringEnabled: false, severity: "Within limits" } },
  STRESSORS: { extras: { scoringEnabled: false, assessmentDate: "2026-12-04" }, answers: { st_work: ["yes"] } },
  SAGE_SR_CORE: {
    extras: {
      scoringEnabled: false,
      structuredScore: {
        clinician: {
          alerts: ["Alert one", "Alert two"],
          highConcernDiagnoses: [icd("Condition one", "F00.0"), icd("Condition two", null)],
          furtherEvaluationSymptomsByDiagnosis: [{ diagnosis: "Condition three", icd10Code: "F11.1", symptoms: ["Sign"] }],
          absentOrMinimalDiagnoses: [icd("Condition four", null)],
          endorsedSymptomsByDiagnosis: [{ diagnosis: "Condition one", symptoms: ["Sign", "Other sign"] }],
          metrics: { reliabilityItemsCorrect: "3 of 3", durationMinutes: 24, itemsSkipped: "0" },
        },
        response: { responses: [{ item: "Made-up item", response: "Often" }] },
      },
    },
    shows: [
      "Alerts: Alert one, Alert two",
      "High concern > Condition one: F00.0",
      "High concern > Condition two: Needs a clinical decision",
      "Medium concern > Condition three: F11.1",
      "Completion > Reliability items correct: 3 of 3",
      "Completion > Duration: 24 min",
      "Completion > Items skipped: 0",
      "Codes are ICD-10 and a starting point only. The diagnosis is yours to make.",
    ],
  },
  SAGE_SR_PERSONALITY: {
    extras: {
      scoringEnabled: false,
      criteriaScores: [
        { disorder: "Below", thresholdRequired: 5, totalCriteria: 9, criteriaMet: 1, meetsThreshold: false, criteria: [] },
        { disorder: "Avoidant", thresholdRequired: 4, totalCriteria: 7, criteriaMet: 5, meetsThreshold: true, criteria: [] },
      ],
    },
  },
}

const line = (reference: string, section: string, rating: string, note: string | null = null) => ({
  reference, section, question: `Made-up question ${reference}`, rating, note,
})
const interview = (met: boolean) => ({
  diagnoses: met
    ? [
        { label: "Condition one", specifier: "Made-up specifier", icd10Code: "F00.0" },
        // Made from several parts, so it has no items of its own.
        { label: "Condition three", specifier: null, icd10Code: null },
      ]
    : [],
  items: [
    ...["A1", "A2", "A3", "A6", "A9", "A12"].map((ref) => line(ref, "Current MDE", "Threshold")),
    ...["A13", "A16", "A17"].map((ref) => line(ref, "Current MDE", "Absent")),
    ...(met ? [line("X1", "Condition one", "Threshold", "Made-up note")] : []),
    line("X2", "Condition two", "Subthreshold"),
    line("X3", "Skip Condition four", "No"),
    line("X4", "Condition four", "Absent"),
    line("X5", "Condition five", "Yes"),
  ],
  significantFeatures: ["Condition two"],
  notes: "Made-up interview note",
})
const interviewShows = [
  "Meets the DSM-5 criteria > Condition one: All criteria met",
  "Meets the DSM-5 criteria > Condition three: All criteria met",
  "Mood episodes > Current Major Depressive Episode: 6 of 9 met, needs 5",
  "Does not meet all the criteria > Condition two: Some symptoms present",
  "Codes are ICD-10 and a starting point only. The diagnosis is yours to make.",
]
for (const code of ["NETSCID5", "NETSCID5_PD"]) {
  SAMPLES[code] = { extras: { scoringEnabled: false, structuredScore: interview(true) }, shows: interviewShows }
}

for (const [code, sample] of Object.entries(SAMPLES)) {
  for (const extras of [sample.extras, { ...sample.extras, structuredScore: null }]) {
    const lines = resultSummaryLines(code, sample.answers ?? {}, [], extras)
    for (const line of lines) {
      const text = `${line.label} ${line.value}`
      assert.doesNotMatch(text, /null|NaN|undefined|\[object/, `${code}: ${text}`)
      assert.ok(line.value.trim() || line.comparisonTable || line.group === "Completion", `${code}: "${line.label}" is blank`)
      if (line.label === "Total score") assert.notEqual(extras.score ?? null, null, `${code}: a total with no score`)
    }
  }
  if (sample.shows) {
    const shown = resultSummaryLines(code, sample.answers ?? {}, [], sample.extras).map(
      (line) =>
        `${line.group ? `${line.group} > ` : ""}${line.label ? `${line.label}: ` : ""}${line.value}`
    )
    assert.deepEqual(shown, sample.shows, code)
  }
  console.log("ok —", code)
}

const personality = resultSummaryLines("SAGE_SR_PERSONALITY", {}, [], SAMPLES.SAGE_SR_PERSONALITY!.extras)
assert.deepEqual(
  personality.slice(0, 2).map((line) => [line.group, line.label, line.value]),
  [
    ["Meets the DSM-5-TR threshold", "Avoidant", "5 of 7 met, needs 4"],
    ["Below the threshold", "Below", "1 of 9 met, needs 5"],
  ]
)

assert.deepEqual(
  resultSummaryLines("SAGE_SR_PERSONALITY", {}, [], {
    structuredScore: { interpreted: { traits: [{ trait: "First", concernTier: "high", icd10Code: "F60.6", items: [] }] } },
  }).map((line) => line.value),
  ["Codes are ICD-10 and a starting point only. The diagnosis is yours to make."]
)
assert.deepEqual(resultSummaryLines("BTP", {}, [], { scoringEnabled: true, score: 3, maxScore: 0 }), [])

const titles = (code: string, value: unknown) =>
  storedResultSections(code, value).map((section) => [section.title, Boolean(section.startClosed)])
const core = SAMPLES.SAGE_SR_CORE!.extras.structuredScore as Record<string, unknown>
assert.deepEqual(titles("SAGE_SR_CORE", core), [
  ["Symptoms by diagnosis", true],
  ["Low or no concern", true],
  ["Answers", true],
])
assert.deepEqual(titles("SAGE_SR_CORE", { response: core.response }), [["Answers", true]])
assert.deepEqual(titles("SAGE_SR_CORE", null), [])
assert.deepEqual(
  titles("SAGE_SR_PERSONALITY", {
    interpreted: {
      traits: [
        { trait: "Second", concernTier: "medium", icd10Code: null, items: [] },
        { trait: "First", concernTier: "high", icd10Code: "F60.6", items: [] },
      ],
    },
  }),
  [
    ["First, high concern", true],
    ["Second, medium concern", true],
  ]
)
assert.deepEqual(titles("NETSCID5", interview(true)), [
  ["Condition one", true],
  ["Condition three", true],
  ["Current Major Depressive Episode", true],
  ["Condition two", true],
  ["Not present", true],
  ["Interview notes", true],
  ["Other answers", true],
])
const shownRows = (index: number) =>
  storedResultSections("NETSCID5", interview(true))[index].rows.map((row) =>
    row.kind === "answer"
      ? [row.reference, row.question, row.depth, row.answer.kind === "text" ? row.answer.value : row.answer.kind === "list" ? row.answer.values : null]
      : row.kind
  )
assert.deepEqual(shownRows(0), [
  [null, "ICD-10 code", 0, "F00.0"],
  [null, "Specifier", 0, "Made-up specifier"],
  ["X1", "Made-up question X1", 0, "Threshold"],
  [null, "Note", 1, "Made-up note"],
])
assert.deepEqual(shownRows(3)[0], [null, "Clinically significant features", 0, "Yes"])
// A skip, or a question answered Yes, never makes a disorder "not present".
assert.deepEqual(shownRows(4), [[null, "Disorders and symptoms", 0, ["Condition four"]]])
// Every question is on the page once.
const everyReference = storedResultSections("NETSCID5", interview(true))
  .flatMap((section) => section.rows)
  .flatMap((row) => (row.kind === "answer" && row.reference ? [row.reference] : []))
assert.deepEqual(everyReference.sort(), interview(true).items.map((item) => item.reference).sort())
assert.equal(
  resultSummaryLines("NETSCID5", {}, [], { scoringEnabled: false, structuredScore: interview(false) })[0].value,
  "No disorder met its criteria"
)
assert.deepEqual(titles("NETSCID5", null), [])
assert.deepEqual(
  titles("SAGE_SR_BACKGROUND", {
    interpreted: { sections: [{ section: "Topic", lines: [] }] },
    response: core.response,
  }),
  [
    ["Background information", false],
    ["Answers", true],
  ]
)
assert.deepEqual(titles("PID5_FBF", SAMPLES.PID5_FBF!.extras.structuredScore), [
  ["Facets (average)", true],
])
assert.deepEqual(titles("PHQ9", null), [])

console.log("result-summaries.selftest.ts: ok")
