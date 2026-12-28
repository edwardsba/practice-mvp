import assert from "node:assert/strict"

import {
  buildAnswerSections,
  type AnswerRow,
} from "@/lib/assessments/answer-rows"
import { BACKGROUND_SR_ELEMENTS } from "@/lib/assessments/definitions/background-sr"
import { INTAKE_ELEMENTS } from "@/lib/assessments/definitions/intake"
import { LRAMP_ELEMENTS } from "@/lib/assessments/definitions/lramp"
import {
  STRESSORS_CATEGORIES,
  STRESSORS_ELEMENTS,
  STRESSORS_GROUP_LABEL,
  STRESSORS_RETIRED_KEYS,
} from "@/lib/assessments/definitions/stressors"
import {
  PERSON_LIST_FIELD_KEYS,
  serializeHistoryListEntry,
  serializePersonListEntry,
  type FormListConfig,
} from "@/lib/assessments/form-lists"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

function checkTrue(name: string, value: boolean) {
  assert.equal(value, true, name)
  console.log(`ok — ${name}`)
}

function fillRiskSection(
  answers: FormAnswers,
  prefix: "lramp_c" | "lramp_d",
  count: number,
  value: string
) {
  for (let i = 1; i <= count; i++) {
    answers[`${prefix}${String(i).padStart(2, "0")}`] = [value]
  }
}

/** Matches Ben01-style summary counts: C 4 Yes; D 4 Yes · 1 Somewhat. */
function ben01LikeAnswers(): FormAnswers {
  const answers: FormAnswers = {
    lramp_a1: ["history_at_intake"],
    lramp_a2: ["Client reported increased ideation after argument."],
    lramp_b1: ["yes"],
  }
  fillRiskSection(answers, "lramp_c", 19, "no")
  answers.lramp_c01 = ["yes"]
  answers.lramp_c02 = ["yes"]
  answers.lramp_c03 = ["yes"]
  answers.lramp_c04 = ["yes"]
  fillRiskSection(answers, "lramp_d", 11, "no")
  answers.lramp_d01 = ["yes"]
  answers.lramp_d02 = ["yes"]
  answers.lramp_d03 = ["yes"]
  answers.lramp_d04 = ["yes"]
  answers.lramp_d05 = ["somewhat"]

  answers.lramp_e1 = ["yes"]
  answers.lramp_e2 = ["no"]
  answers.lramp_e3 = ["no"]
  answers.lramp_e4 = ["yes"]
  answers.lramp_e4_techniques = ["validated_emotions", "coached_skills"]
  answers.lramp_e4_other = ["Custom technique note"]
  answers.lramp_e5 = ["yes"]
  answers.lramp_e6 = ["no"]
  answers.lramp_e7 = ["no"]
  answers.lramp_e8 = ["no"]
  answers.lramp_e9 = ["yes"]
  answers.lramp_e9_1 = ["yes"]
  answers.lramp_e9_1_notes = ["Scheduled for Thursday"]
  answers.lramp_e10 = ["no"]
  answers.lramp_e11_1 = ["yes"]
  answers.lramp_e11_2 = ["no"]
  answers.lramp_e11_2_reasons = ["client_refused"]
  answers.lramp_f1 = ["b"]
  answers.lramp_f2 = ["next_individual_session"]
  return answers
}

function b1NoAnswers(): FormAnswers {
  return {
    lramp_a1: ["new_ideation_or_urges"],
    lramp_a2: ["Deferred formal assessment."],
    lramp_b1: ["no"],
    lramp_b2: ["baseline_behaviours"],
    lramp_e1: ["yes"],
    lramp_e2: ["no"],
    lramp_e3: ["no"],
    lramp_e4: ["no"],
    lramp_e5: ["yes"],
    lramp_e6: ["no"],
    lramp_e7: ["no"],
    lramp_e8: ["no"],
    lramp_e9: ["no"],
    lramp_e10: ["no"],
    lramp_e11_1: ["yes"],
    lramp_e11_2: ["yes"],
    lramp_f1: ["a"],
    lramp_f2: ["24_hours"],
  }
}

function answerRows(
  sectionLetter: string,
  sections = buildAnswerSections(LRAMP_ELEMENTS, ben01LikeAnswers())
) {
  const section = sections.find((s) => s.letter === sectionLetter)
  assert.ok(section, `missing section ${sectionLetter}`)
  return section!.rows
}

function answerKeys(rows: AnswerRow[]): string[] {
  return rows
    .filter(
      (r): r is Extract<AnswerRow, { kind: "answer" }> => r.kind === "answer"
    )
    .map((r) => r.elementKey)
}

function subheadings(rows: AnswerRow[]): string[] {
  return rows
    .filter(
      (r): r is Extract<AnswerRow, { kind: "subheading" }> =>
        r.kind === "subheading"
    )
    .map((r) => r.label)
}

// --- B1 = Yes: C order + subheadings ---
{
  const cRows = answerRows("C")
  check("C subheadings in order", subheadings(cRows), [
    "Acute risk factors",
    "Population-specific risk factors",
  ])
  const keys = answerKeys(cRows)
  checkTrue(
    "C01 before C16",
    keys.indexOf("lramp_c01") < keys.indexOf("lramp_c16")
  )
  checkTrue(
    "Acute subheading before C01",
    cRows.findIndex(
      (r) => r.kind === "subheading" && r.label === "Acute risk factors"
    ) <
      cRows.findIndex(
        (r) => r.kind === "answer" && r.elementKey === "lramp_c01"
      )
  )
  checkTrue(
    "Population subheading before C16",
    cRows.findIndex(
      (r) =>
        r.kind === "subheading" &&
        r.label === "Population-specific risk factors"
    ) <
      cRows.findIndex(
        (r) => r.kind === "answer" && r.elementKey === "lramp_c16"
      )
  )
}

// --- Labels, not codes ---
{
  const bRows = answerRows("B")
  const b1 = bRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_b1"
  )
  check("B1 shows Yes label", b1?.answer, { kind: "text", value: "Yes" })
}

// --- Nested depth ---
{
  const eRows = answerRows("E")
  const e91 = eRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_e9_1"
  )
  const e112Reasons = eRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_e11_2_reasons"
  )
  check("E9.1 depth is 1", e91?.depth, 1)
  check("E9.1 full reference", e91?.reference, "E9.1")
  checkTrue(
    "E9.1 question text has no embedded number",
    Boolean(e91?.question && !e91.question.startsWith("E9.1"))
  )
  check("E11.2 reasons depth is 2", e112Reasons?.depth, 2)
  check("E11.2 reasons full reference", e112Reasons?.reference, "E11.4.1")
}

// --- E4 techniques + Other nested under E4 ---
{
  const eRows = answerRows("E")
  const keys = answerKeys(eRows)
  const e4 = keys.indexOf("lramp_e4")
  const tech = keys.indexOf("lramp_e4_techniques")
  const other = keys.indexOf("lramp_e4_other")
  checkTrue("E4 before techniques", e4 >= 0 && e4 < tech)
  checkTrue("techniques before other", tech < other)

  const e4Tech = LRAMP_ELEMENTS.find(
    (el) => el.elementKey === "lramp_e4_techniques"
  )!
  const expectedLabels = e4Tech.options
    .filter((o) =>
      ["validated_emotions", "coached_skills"].includes(o.value)
    )
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((o) => o.label)

  const techRow = eRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_e4_techniques"
  )
  check("E4 techniques labels in option order", techRow?.answer, {
    kind: "list",
    values: expectedLabels,
  })
  const otherRow = eRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_e4_other"
  )
  check("E4 other text_list", otherRow?.answer, {
    kind: "list",
    values: ["Custom technique note"],
  })
  check("E4 techniques depth 1", techRow?.depth, 1)
}

// --- text-list order ---
{
  const answers = ben01LikeAnswers()
  answers.lramp_c_comments = ["alpha", "beta", "gamma"]
  const sections = buildAnswerSections(LRAMP_ELEMENTS, answers)
  const cRows = sections.find((s) => s.letter === "C")!.rows
  const comments = cRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_c_comments"
  )
  check("text_list preserves response order", comments?.answer, {
    kind: "list",
    values: ["alpha", "beta", "gamma"],
  })
}

// --- unanswered optional shows Not answered ---
{
  const answers = ben01LikeAnswers()
  const sections = buildAnswerSections(LRAMP_ELEMENTS, answers)
  const cRows = sections.find((s) => s.letter === "C")!.rows
  const comments = cRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_c_comments"
  )
  check("optional comments Not answered when empty", comments?.answer, {
    kind: "not_answered",
  })
  checkTrue(
    "optional comments still listed",
    Boolean(comments)
  )
}

// --- section heading letter + stripped title ---
{
  const sections = buildAnswerSections(LRAMP_ELEMENTS, ben01LikeAnswers())
  const c = sections.find((s) => s.letter === "C")!
  check("C letter", c.letter, "C")
  checkTrue(
    "C title has no letter prefix",
    !c.title.startsWith("C.")
  )
}

// --- B1 = No: C and D skipped ---
{
  const sections = buildAnswerSections(LRAMP_ELEMENTS, b1NoAnswers())
  const c = sections.find((s) => s.letter === "C")!
  const d = sections.find((s) => s.letter === "D")!
  check("C skipped when B1=No", c.skipped, true)
  check("D skipped when B1=No", d.skipped, true)
  check("C has no rows when skipped", c.rows, [])
  check("D has no rows when skipped", d.rows, [])
  checkTrue("A not skipped", !sections.find((s) => s.letter === "A")!.skipped)
}

// --- date formatting ---
{
  const noPath: FormAnswers = {
    ...b1NoAnswers(),
    lramp_b4: ["ticked"],
    lramp_b4_follow_up: ["2026-11-27"],
  }
  const sections = buildAnswerSections(LRAMP_ELEMENTS, noPath)
  const bRows = sections.find((s) => s.letter === "B")!.rows
  const dateRow = bRows.find(
    (r): r is Extract<AnswerRow, { kind: "answer" }> =>
      r.kind === "answer" && r.elementKey === "lramp_b4_follow_up"
  )
  check("date formatted en-AU short month", dateRow?.answer, {
    kind: "text",
    value: "27 Nov 2026",
  })
}

// --- Stressors-like: inactive retired + notes → refs 1–13 only ---
{
  const yesNo = [
    { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
    { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
  ]
  const retired: FormElement[] = [
    {
      elementKey: "st_work_study",
      elementType: "yes_no",
      questionText: "Work and study",
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      displayOrder: 45,
      isRequired: false,
      parentElementKey: null,
      showWhen: null,
      requiredGroupKey: null,
      helpText: null,
      options: yesNo,
      isActive: false,
    },
    {
      elementKey: "st_legal",
      elementType: "yes_no",
      questionText: "Legal matters, police or accidents",
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      displayOrder: 75,
      isRequired: false,
      parentElementKey: null,
      showWhen: null,
      requiredGroupKey: null,
      helpText: null,
      options: yesNo,
      isActive: false,
    },
    {
      elementKey: "st_friends_note",
      elementType: "text_list",
      questionText: "Note (optional)",
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      displayOrder: 31,
      isRequired: false,
      parentElementKey: "st_friends",
      showWhen: null,
      requiredGroupKey: null,
      helpText: null,
      options: [],
      isActive: false,
    },
  ]
  const withRetired = [...STRESSORS_ELEMENTS, ...retired]
  const answers: FormAnswers = Object.fromEntries(
    STRESSORS_CATEGORIES.map((c) => [c.key, ["no"] as string[]])
  )
  const sections = buildAnswerSections(withRetired, answers)
  const rows = sections[0]!.rows.filter(
    (r): r is Extract<AnswerRow, { kind: "answer" }> => r.kind === "answer"
  )
  check("Stressors refs are 1–13", rows.map((r) => r.reference), [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "11",
    "12",
    "13",
  ])
  for (const key of STRESSORS_RETIRED_KEYS) {
    checkTrue(
      `retired ${key} omitted when unanswered`,
      !rows.some((r) => r.elementKey === key)
    )
  }
  check("no section letter on Stressors", sections[0]!.letter, null)
}

// --- Answered inactive question: unnumbered + (no longer asked) ---
{
  const withRetired: FormElement[] = [
    ...STRESSORS_ELEMENTS,
    {
      elementKey: "st_work_study",
      elementType: "yes_no",
      questionText: "Work and study",
      groupLabel: STRESSORS_GROUP_LABEL,
      subgroupLabel: null,
      displayOrder: 45,
      isRequired: false,
      parentElementKey: null,
      showWhen: null,
      requiredGroupKey: null,
      helpText: null,
      options: [
        { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
        { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
      ],
      isActive: false,
    },
  ]
  const answers: FormAnswers = {
    st_caregivers: ["yes"],
    st_work_study: ["yes"],
    st_money: ["no"],
  }
  const sections = buildAnswerSections(withRetired, answers)
  const rows = sections[0]!.rows.filter(
    (r): r is Extract<AnswerRow, { kind: "answer" }> => r.kind === "answer"
  )
  const retired = rows.find((r) => r.elementKey === "st_work_study")
  check("retired answered has no reference", retired?.reference, null)
  check("retired answered marked noLongerAsked", retired?.noLongerAsked, true)
  check("retired answered shows Yes", retired?.answer, {
    kind: "text",
    value: "Yes",
  })
  const numbered = rows.filter((r) => r.reference != null)
  checkTrue(
    "active rows keep form numbers",
    numbered.every((r) => /^\d+$/.test(r.reference!))
  )
  checkTrue(
    "retired row follows active rows",
    rows.findIndex((r) => r.elementKey === "st_work_study") >
      rows.findIndex((r) => r.elementKey === "st_caregivers")
  )
}

function listQuestion(
  overrides: Partial<FormElement> &
    Pick<FormElement, "elementKey" | "elementType" | "questionText">
): FormElement {
  return {
    groupLabel: null,
    subgroupLabel: null,
    displayOrder: 1,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [],
    listConfig: null,
    ...overrides,
  }
}

function answerLines(rows: AnswerRow[]) {
  return rows.map((row) => {
    if (row.kind === "subheading") {
      return { kind: "subheading" as const, label: row.label, indent: row.indent ?? 0 }
    }
    if (row.kind === "group_end") return { kind: "group_end" as const }
    return {
      kind: "answer" as const,
      question: row.question,
      reference: row.reference,
      answer: row.answer,
      noLongerAsked: row.noLongerAsked === true,
    }
  })
}

function numberedReferences(elements: FormElement[], answers: FormAnswers) {
  return buildAnswerSections(elements, answers).flatMap((section) =>
    section.rows
      .filter(
        (row): row is Extract<AnswerRow, { kind: "answer" }> =>
          row.kind === "answer" && row.reference != null
      )
      .map((row) => `${row.elementKey}=${row.reference}`)
  )
}

function fillShownAnswers(elements: FormElement[]): FormAnswers {
  const answers: FormAnswers = {}
  for (const el of elements) {
    if (el.isActive === false) continue
    if (el.elementType === "note") continue
    if (el.elementType === "yes_no") answers[el.elementKey] = ["yes"]
    else if (el.elementType === "radio" && el.options[0]) {
      answers[el.elementKey] = [el.options[0].value]
    } else if (el.elementType === "checkbox" && el.options[0]) {
      answers[el.elementKey] = [el.options[0].value]
    } else if (el.elementType === "tick") answers[el.elementKey] = ["ticked"]
    else if (el.elementType === "person_list") {
      answers[el.elementKey] = [
        serializePersonListEntry({
          firstName: "Pat",
          lastName: "Lee",
          phone: "0400 000 001",
          role: "Friend",
        }),
      ]
    } else if (el.elementType === "history_list") {
      answers[el.elementKey] = [
        serializeHistoryListEntry({ what: "Example", when: "2019" }),
      ]
    } else if (el.elementType === "text_list") {
      answers[el.elementKey] = ["one", "two"]
    } else answers[el.elementKey] = ["sample"]
  }
  return answers
}

const everyFieldConfig: FormListConfig = {
  itemNoun: "Person",
  fields: [...PERSON_LIST_FIELD_KEYS],
  relationshipChoices: [
    { label: "Partner", value: "partner" },
    { label: "Sibling", value: "sibling" },
  ],
  howEndedChoices: [
    { label: "Separated", value: "separated" },
    { label: "Other", value: "other" },
  ],
}

// --- person list: every field, one entry, no heading ---
{
  const element = listQuestion({
    elementKey: "people",
    elementType: "person_list",
    questionText: "People",
    listConfig: everyFieldConfig,
  })
  const sections = buildAnswerSections([element], {
    people: [
      serializePersonListEntry({
        firstName: "Pat",
        lastName: "Lee",
        age: 41,
        relationship: "partner",
        livesWith: "yes",
        fromYear: 2010,
        toYear: 2020,
        howEnded: "separated",
        phone: "0400 000 001",
        role: "Friend",
        organisation: "Clinic",
      }),
    ],
  })
  check("one person entry has no heading", answerLines(sections[0]!.rows), [
    {
      kind: "answer",
      question: "People",
      reference: "1",
      answer: { kind: "none" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "First name",
      reference: null,
      answer: { kind: "text", value: "Pat" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Last name",
      reference: null,
      answer: { kind: "text", value: "Lee" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Age",
      reference: null,
      answer: { kind: "text", value: "41" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Relationship",
      reference: null,
      answer: { kind: "text", value: "Partner" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Lives with you?",
      reference: null,
      answer: { kind: "text", value: "Yes" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "From year",
      reference: null,
      answer: { kind: "text", value: "2010" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "To year",
      reference: null,
      answer: { kind: "text", value: "2020" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "How it ended",
      reference: null,
      answer: { kind: "text", value: "Separated" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Passed away",
      reference: null,
      answer: { kind: "not_answered" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Phone",
      reference: null,
      answer: { kind: "text", value: "0400 000 001" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Role",
      reference: null,
      answer: { kind: "text", value: "Friend" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Organisation",
      reference: null,
      answer: { kind: "text", value: "Clinic" },
      noLongerAsked: false,
    },
  ])
}

// --- some fields blank ---
{
  const element = listQuestion({
    elementKey: "contacts",
    elementType: "person_list",
    questionText: "Contacts",
    listConfig: {
      itemNoun: "Contact",
      fields: ["firstName", "role", "phone"],
      labels: {
        firstName: "Name",
        role: "Relationship to you",
        phone: "Phone",
      },
    },
  })
  const sections = buildAnswerSections([element], {
    contacts: [serializePersonListEntry({ firstName: "Pat", phone: "0400 000 001" })],
  })
  check("blank list field says Not answered", answerLines(sections[0]!.rows), [
    {
      kind: "answer",
      question: "Contacts",
      reference: "1",
      answer: { kind: "none" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Name",
      reference: null,
      answer: { kind: "text", value: "Pat" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Relationship to you",
      reference: null,
      answer: { kind: "not_answered" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Phone",
      reference: null,
      answer: { kind: "text", value: "0400 000 001" },
      noLongerAsked: false,
    },
  ])
}

// --- several entries get numbered headings ---
{
  const element = listQuestion({
    elementKey: "contacts",
    elementType: "person_list",
    questionText: "Contacts",
    listConfig: {
      itemNoun: "Contact",
      fields: ["firstName", "phone"],
    },
  })
  const sections = buildAnswerSections([element], {
    contacts: [
      serializePersonListEntry({ firstName: "Pat", phone: "0400 000 001" }),
      serializePersonListEntry({ firstName: "Sam" }),
    ],
  })
  check("several person entries have headings", answerLines(sections[0]!.rows), [
    {
      kind: "answer",
      question: "Contacts",
      reference: "1",
      answer: { kind: "none" },
      noLongerAsked: false,
    },
    { kind: "subheading", label: "Contact 1", indent: 1 },
    {
      kind: "answer",
      question: "First name",
      reference: null,
      answer: { kind: "text", value: "Pat" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Phone",
      reference: null,
      answer: { kind: "text", value: "0400 000 001" },
      noLongerAsked: false,
    },
    { kind: "subheading", label: "Contact 2", indent: 1 },
    {
      kind: "answer",
      question: "First name",
      reference: null,
      answer: { kind: "text", value: "Sam" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "Phone",
      reference: null,
      answer: { kind: "not_answered" },
      noLongerAsked: false,
    },
  ])
}

// --- preset entries use the preset title ---
{
  const element = listQuestion({
    elementKey: "parents",
    elementType: "person_list",
    questionText: "Parents",
    listConfig: {
      fields: ["firstName", "relationship", "age"],
      presetEntries: [
        { relationship: "mother", title: "Your mother" },
        { relationship: "father", title: "Your father" },
      ],
    },
  })
  const sections = buildAnswerSections([element], {
    parents: [
      serializePersonListEntry({ firstName: "Pat", relationship: "mother", age: 70 }),
      serializePersonListEntry({ firstName: "Sam", relationship: "father" }),
    ],
  })
  const rows = sections[0]!.rows
  check(
    "preset headings use the preset title",
    rows
      .filter((row) => row.kind === "subheading")
      .map((row) => (row.kind === "subheading" ? row.label : "")),
    ["Your mother", "Your father"]
  )
  checkTrue(
    "preset results hide relationship",
    !rows.some((row) => row.kind === "answer" && row.question === "Relationship")
  )
}

// --- conditional death year ---
{
  const element = listQuestion({
    elementKey: "parents",
    elementType: "person_list",
    questionText: "Parents",
    listConfig: {
      fields: ["firstName", "age", "passedAway", "deathYear"],
    },
  })
  const living = buildAnswerSections([element], {
    parents: [serializePersonListEntry({ firstName: "Pat", age: 70 })],
  })
  check(
    "living entry leaves out the death year",
    living[0]!.rows
      .filter((row) => row.kind === "answer")
      .map((row) => (row.kind === "answer" ? row.question : "")),
    ["Parents", "First name", "Age", "Passed away"]
  )
  const passed = buildAnswerSections([element], {
    parents: [
      serializePersonListEntry({
        firstName: "Pat",
        passedAway: true,
        deathYear: 2019,
      }),
    ],
  })
  check(
    "passed-away entry shows the death year and leaves out age",
    passed[0]!.rows
      .filter((row) => row.kind === "answer")
      .map((row) =>
        row.kind === "answer" ? { question: row.question, answer: row.answer } : null
      ),
    [
      { question: "Parents", answer: { kind: "none" } },
      { question: "First name", answer: { kind: "text", value: "Pat" } },
      { question: "Passed away", answer: { kind: "text", value: "Yes" } },
      {
        question: "Year they passed away (if you know)",
        answer: { kind: "text", value: "2019" },
      },
    ]
  )
}

// --- history entries ---
{
  const element = listQuestion({
    elementKey: "history",
    elementType: "history_list",
    questionText: "History",
    listConfig: { itemNoun: "Entry", labels: { what: "What was it?", when: "When" } },
  })
  const sections = buildAnswerSections([element], {
    history: [
      serializeHistoryListEntry({ what: "Example", when: "2019-03" }),
      serializeHistoryListEntry({ what: "Other" }),
    ],
  })
  check("history entries show each field", answerLines(sections[0]!.rows), [
    {
      kind: "answer",
      question: "History",
      reference: "1",
      answer: { kind: "none" },
      noLongerAsked: false,
    },
    { kind: "subheading", label: "Entry 1", indent: 1 },
    {
      kind: "answer",
      question: "What was it?",
      reference: null,
      answer: { kind: "text", value: "Example" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "When",
      reference: null,
      answer: { kind: "text", value: "Mar 2019" },
      noLongerAsked: false,
    },
    { kind: "subheading", label: "Entry 2", indent: 1 },
    {
      kind: "answer",
      question: "What was it?",
      reference: null,
      answer: { kind: "text", value: "Other" },
      noLongerAsked: false,
    },
    {
      kind: "answer",
      question: "When",
      reference: null,
      answer: { kind: "not_answered" },
      noLongerAsked: false,
    },
  ])
}

// --- no entries ---
{
  const element = listQuestion({
    elementKey: "contacts",
    elementType: "person_list",
    questionText: "Contacts",
    listConfig: { itemNoun: "Contact", fields: ["firstName", "phone"] },
  })
  const sections = buildAnswerSections([element], {})
  check("empty list keeps Not answered on the right", answerLines(sections[0]!.rows), [
    {
      kind: "answer",
      question: "Contacts",
      reference: "1",
      answer: { kind: "not_answered" },
      noLongerAsked: false,
    },
  ])
}

// --- retired list ---
{
  const element = listQuestion({
    elementKey: "old_contacts",
    elementType: "person_list",
    questionText: "Old contacts",
    isActive: false,
    listConfig: { itemNoun: "Contact", fields: ["firstName", "phone"] },
  })
  const current = listQuestion({
    elementKey: "now",
    elementType: "short_text",
    questionText: "Now",
    displayOrder: 2,
  })
  const sections = buildAnswerSections([current, element], {
    now: ["ok"],
    old_contacts: [
      serializePersonListEntry({ firstName: "Pat", phone: "0400 000 001" }),
      serializePersonListEntry({ firstName: "Sam", phone: "0400 000 002" }),
    ],
  })
  const rows = sections[0]!.rows
  const retired = rows.find(
    (row) => row.kind === "answer" && row.elementKey === "old_contacts"
  )
  checkTrue(
    "retired list keeps no longer asked",
    retired?.kind === "answer" && retired.noLongerAsked === true
  )
  check("retired list has no reference", retired?.kind === "answer" ? retired.reference : "x", null)
  check("retired list answer is a question line only", retired?.kind === "answer" ? retired.answer : null, {
    kind: "none",
  })
  check(
    "retired list still uses entry headings and field lines",
    rows
      .filter(
        (row) =>
          row.kind === "subheading" ||
          (row.kind === "answer" && row.elementKey.startsWith("old_contacts:"))
      )
      .map((row) =>
        row.kind === "subheading"
          ? row.label
          : row.kind === "answer"
            ? row.question
            : ""
      ),
    ["Contact 1", "First name", "Phone", "Contact 2", "First name", "Phone"]
  )
  checkTrue(
    "retired list fields have no references",
    rows
      .filter(
        (row) => row.kind === "answer" && row.elementKey.startsWith("old_contacts:")
      )
      .every((row) => row.kind === "answer" && row.reference == null)
  )
}

// --- short lists stay on the right ---
{
  const textList = listQuestion({
    elementKey: "notes",
    elementType: "text_list",
    questionText: "Notes",
  })
  const checks = listQuestion({
    elementKey: "picks",
    elementType: "checkbox",
    questionText: "Picks",
    displayOrder: 2,
    options: [
      { label: "One", value: "one", displayOrder: 1, scoreValue: 0 },
      { label: "Two", value: "two", displayOrder: 2, scoreValue: 0 },
    ],
  })
  const sections = buildAnswerSections([textList, checks], {
    notes: ["alpha", "beta"],
    picks: ["one", "two"],
  })
  check("text_list stays a list on the right", sections[0]!.rows[0], {
    kind: "answer",
    elementKey: "notes",
    depth: 0,
    reference: "1",
    question: "Notes",
    answer: { kind: "list", values: ["alpha", "beta"] },
  })
  check("checkbox stays a list on the right", sections[0]!.rows[1], {
    kind: "answer",
    elementKey: "picks",
    depth: 0,
    reference: "2",
    question: "Picks",
    answer: { kind: "list", values: ["One", "Two"] },
  })
}

// --- references unchanged for every definition ---
{
  const definitions: Array<[string, FormElement[]]> = [
    ["intake", INTAKE_ELEMENTS],
    ["background", BACKGROUND_SR_ELEMENTS],
    ["lramp", LRAMP_ELEMENTS],
    ["stressors", STRESSORS_ELEMENTS],
  ]
  const expectedEmpty: Record<string, string[]> = {
    intake: [
      "in_first_name=A1",
      "in_last_name=A2",
      "in_preferred_name=A3",
      "in_date_of_birth=A4",
      "in_phone=A5",
      "in_email=A6",
      "in_address=A7",
      "in_reminders=A8",
      "in_pre_session=A9",
      "in_funding=B1",
      "in_emergency_contacts=C1",
      "in_medication=D1",
      "in_has_gp=D2",
      "in_other_professionals=D3",
    ],
    background: [
      "bsr_born_in_australia=A1",
      "bsr_atsi=A2",
      "bsr_cultural_background_yn=A3",
      "bsr_language_other=A4",
      "bsr_religion_yn=A5",
      "disability=B1",
      "bsr_access_needs_yn=B2",
      "education_level=C1",
      "currently_studying=C2",
      "study_interrupted=C3",
      "work_status=D1",
      "hard_to_afford=D2",
      "relationship_status=E1",
      "bsr_married_before=E2",
      "bsr_other_past_relationships=E3",
      "bsr_has_children=E4",
      "lives_with=F1",
      "housing_type=F2",
      "housing_security=F3",
      "hist_physical=G1",
      "hist_substance=G2",
      "hist_mental=G3",
      "bsr_fam_physical=H1",
      "fam_substance=H2",
      "fam_mental=H3",
      "bsr_fam_other_events=H4",
    ],
    lramp: [
      "lramp_a1=A1",
      "lramp_a1_other=A1.1",
      "lramp_a2=A2",
      "lramp_b1=B1",
      "lramp_e1=E1",
      "lramp_e2=E2",
      "lramp_e3=E3",
      "lramp_e4=E4",
      "lramp_e5=E5",
      "lramp_e6=E6",
      "lramp_e7=E7",
      "lramp_e7_notes=E7.1",
      "lramp_e8=E8",
      "lramp_e9=E9",
      "lramp_e10=E10",
      "lramp_e11_1=E11",
      "lramp_e12=E12",
      "lramp_f1=F1",
      "lramp_f2=F2",
      "lramp_f2_other=F2.1",
      "lramp_f2_notes=F2.2",
    ],
    stressors: [
      "st_caregivers=1",
      "st_partners_children=2",
      "st_friends=3",
      "st_work=4",
      "st_study=5",
      "st_money=6",
      "st_legal_matters=7",
      "st_police=8",
      "st_accidents=9",
      "st_own_health=10",
      "st_others_health=11",
      "st_loss=12",
      "st_other=13",
    ],
  }
  const expectedFilled: Record<string, string[]> = {
    intake: [
      "in_first_name=A1",
      "in_last_name=A2",
      "in_preferred_name=A3",
      "in_date_of_birth=A4",
      "in_phone=A5",
      "in_email=A6",
      "in_address=A7",
      "in_reminders=A8",
      "in_pre_session=A9",
      "in_funding=B1",
      "in_medicare_number=B2",
      "in_medicare_irn=B3",
      "in_medicare_expiry=B4",
      "in_emergency_contacts=C1",
      "in_medication=D1",
      "in_prescribers=D1.1",
      "in_has_gp=D2",
      "in_gp_first_name=D2.1",
      "in_gp_last_name=D2.2",
      "in_gp_clinic=D2.3",
      "in_other_professionals=D3",
    ],
    background: [
      "bsr_born_in_australia=A1",
      "bsr_atsi=A2",
      "bsr_cultural_background_yn=A3",
      "bsr_cultural_background=A3.1",
      "bsr_language_other=A4",
      "bsr_language=A4.1",
      "bsr_religion_yn=A5",
      "religion=A5.1",
      "disability=B1",
      "bsr_disability_detail=B1.1",
      "bsr_access_needs_yn=B2",
      "access_needs=B2.1",
      "education_level=C1",
      "currently_studying=C2",
      "studying_detail=C2.1",
      "study_interrupted=C3",
      "work_status=D1",
      "job_role=D1.1",
      "hard_to_afford=D2",
      "relationship_status=E1",
      "bsr_married_before=E2",
      "bsr_other_past_relationships=E3",
      "bsr_has_children=E4",
      "lives_with=F1",
      "housing_type=F2",
      "housing_security=F3",
      "hist_physical=G1",
      "hist_substance=G2",
      "hist_mental=G3",
      "bsr_fam_physical=H1",
      "fam_substance=H2",
      "fam_mental=H3",
      "bsr_fam_other_events=H4",
    ],
    lramp: [
      "lramp_a1=A1",
      "lramp_a1_other=A1.1",
      "lramp_a2=A2",
      "lramp_b1=B1",
      "lramp_c01=C1",
      "lramp_c02=C2",
      "lramp_c03=C3",
      "lramp_c04=C4",
      "lramp_c05=C5",
      "lramp_c06=C6",
      "lramp_c07=C7",
      "lramp_c08=C8",
      "lramp_c09=C9",
      "lramp_c10=C10",
      "lramp_c11=C11",
      "lramp_c12=C12",
      "lramp_c13=C13",
      "lramp_c14=C14",
      "lramp_c15=C15",
      "lramp_c16=C16",
      "lramp_c17=C17",
      "lramp_c18=C18",
      "lramp_c19=C19",
      "lramp_c_comments=C20",
      "lramp_d01=D1",
      "lramp_d02=D2",
      "lramp_d03=D3",
      "lramp_d04=D4",
      "lramp_d05=D5",
      "lramp_d06=D6",
      "lramp_d07=D7",
      "lramp_d08=D8",
      "lramp_d09=D9",
      "lramp_d10=D10",
      "lramp_d11=D11",
      "lramp_d_comments=D12",
      "lramp_e1=E1",
      "lramp_e2=E2",
      "lramp_e3=E3",
      "lramp_e3_vulnerability=E3.1",
      "lramp_e3_prompting=E3.2",
      "lramp_e3_behaviour=E3.3",
      "lramp_e3_behaviour_other=E3.4",
      "lramp_e3_consequences=E3.5",
      "lramp_e3_comments=E3.6",
      "lramp_e4=E4",
      "lramp_e4_techniques=E4.1",
      "lramp_e4_other=E4.2",
      "lramp_e5=E5",
      "lramp_e6=E6",
      "lramp_e6_1=E6.1",
      "lramp_e6_1_notes=E6.1.1",
      "lramp_e6_2=E6.2",
      "lramp_e6_2_notes=E6.2.1",
      "lramp_e7=E7",
      "lramp_e7_notes=E7.1",
      "lramp_e8=E8",
      "lramp_e9=E9",
      "lramp_e9_1=E9.1",
      "lramp_e9_1_notes=E9.1.1",
      "lramp_e9_2=E9.2",
      "lramp_e9_2_notes=E9.2.1",
      "lramp_e9_3=E9.3",
      "lramp_e9_3_notes=E9.3.1",
      "lramp_e10=E10",
      "lramp_e10_to=E10.1",
      "lramp_e10_notes=E10.2",
      "lramp_e11_1=E11",
      "lramp_e11_2=E11.4",
      "lramp_e11_2_notes=E11.4.3",
      "lramp_e12=E12",
      "lramp_f1=F1",
      "lramp_f1_a_reasons=F1.1",
      "lramp_f1_a_other=F1.2",
      "lramp_f1_a_notes=F1.3",
      "lramp_f2=F2",
      "lramp_f2_other=F2.1",
      "lramp_f2_notes=F2.2",
    ],
    stressors: [
      "st_caregivers=1",
      "st_partners_children=2",
      "st_friends=3",
      "st_work=4",
      "st_study=5",
      "st_money=6",
      "st_legal_matters=7",
      "st_police=8",
      "st_accidents=9",
      "st_own_health=10",
      "st_others_health=11",
      "st_loss=12",
      "st_other=13",
    ],
  }
  for (const [name, elements] of definitions) {
    check(
      `${name} empty references unchanged`,
      numberedReferences(elements, {}),
      expectedEmpty[name]
    )
    check(
      `${name} filled references unchanged`,
      numberedReferences(elements, fillShownAnswers(elements)),
      expectedFilled[name]
    )
  }
}

console.log("answer-rows.selftest.ts: ok")
