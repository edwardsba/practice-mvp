/**
 * Round AY.7: client-form chip visit states and visible-unanswered counts (CP-10).
 * Empty auto-added person/history cards leave the page unanswered.
 */
import assert from "node:assert/strict"

import {
  applyClientVisitSectionStatuses,
  countVisibleUnansweredQuestions,
} from "@/lib/assessments/client-section-status"
import {
  EMPTY_LIST_CARD_JSON,
  serializeHistoryListEntry,
  serializePersonListEntry,
  type FormListConfig,
} from "@/lib/assessments/form-lists"
import type { FormAnswers, FormElement } from "@/lib/assessments/form-rules"
import { INTAKE_ELEMENTS } from "@/lib/assessments/definitions/intake"
import { sectionProgressClass } from "@/lib/section-status"
import type { SectionStatus } from "@/lib/section-status"
import { currentProgressChipClass } from "@/lib/ui/status-colours"

function check(name: string, actual: unknown, expected: unknown) {
  assert.deepEqual(actual, expected, name)
  console.log(`ok — ${name}`)
}

function section(
  patch: Partial<SectionStatus> &
    Pick<SectionStatus, "groupLabel" | "letter" | "title" | "status">
): SectionStatus {
  return {
    left: 0,
    toConfirm: 0,
    hasDefaults: false,
    ...patch,
  }
}

function el(
  patch: Partial<FormElement> &
    Pick<FormElement, "elementKey" | "elementType" | "questionText" | "groupLabel">
): FormElement {
  return {
    subgroupLabel: null,
    displayOrder: 1,
    isRequired: false,
    parentElementKey: null,
    showWhen: null,
    requiredGroupKey: null,
    helpText: null,
    options: [],
    ...patch,
  }
}

// --- visit-based chip colours (current wins) ---

const base: SectionStatus[] = [
  section({
    groupLabel: "About you",
    letter: "1",
    title: "About you",
    status: "done",
  }),
  section({
    groupLabel: "Work",
    letter: "2",
    title: "Work",
    status: "done",
  }),
  section({
    groupLabel: "Health",
    letter: "3",
    title: "Health",
    status: "done",
    left: 1,
  }),
  section({
    groupLabel: "Hidden",
    letter: "4",
    title: "Hidden",
    status: "skipped",
  }),
]

{
  const next = applyClientVisitSectionStatuses(base, {
    currentGroupLabel: "About you",
    visitedGroupLabels: new Set(),
  })
  check("current page is marked isCurrent", next[0]?.isCurrent, true)
  check("current page keeps unanswered status kind for aria", next[0]?.status, "done")
  check("unopened page is not_started", next[1]?.status, "not_started")
  check("unopened is not current", next[1]?.isCurrent, false)
  check("unvisited with left still grey until opened", next[2]?.status, "not_started")
  check("skipped unchanged", next[3]?.status, "skipped")
  check(
    "current chip uses dark current style",
    sectionProgressClass(next[0]!),
    currentProgressChipClass
  )
}

{
  const next = applyClientVisitSectionStatuses(base, {
    currentGroupLabel: "Work",
    visitedGroupLabels: new Set(["About you"]),
  })
  check("visited all-answered → done", next[0]?.status, "done")
  check("visited not current", next[0]?.isCurrent, false)
  check("current Work isCurrent", next[1]?.isCurrent, true)
}

{
  const next = applyClientVisitSectionStatuses(base, {
    currentGroupLabel: "About you",
    visitedGroupLabels: new Set(["Health"]),
  })
  check("visited with unanswered → left", next[2]?.status, "left")
  check("visited unanswered keeps count", next[2]?.left, 1)
  check("visited unanswered not current", next[2]?.isCurrent, false)
}

{
  const withLeftOnCurrent = applyClientVisitSectionStatuses(
    [
      section({
        groupLabel: "About you",
        letter: "1",
        title: "About you",
        status: "not_started",
        left: 2,
      }),
    ],
    {
      currentGroupLabel: "About you",
      visitedGroupLabels: new Set(),
    }
  )
  check("current with blanks still isCurrent", withLeftOnCurrent[0]?.isCurrent, true)
  check("current with blanks keeps left for aria", withLeftOnCurrent[0]?.left, 2)
  check(
    "current dark wins over amber",
    sectionProgressClass(withLeftOnCurrent[0]!),
    currentProgressChipClass
  )
}

// --- visible unanswered counting (CP-10) ---

const aboutYou = "About you"

const sex: FormElement = el({
  elementKey: "sex",
  elementType: "radio",
  questionText: "Sex?",
  groupLabel: aboutYou,
  displayOrder: 10,
  options: [
    { label: "Female", value: "Female", displayOrder: 1, scoreValue: 0 },
    { label: "Male", value: "Male", displayOrder: 2, scoreValue: 0 },
  ],
})

const disability: FormElement = el({
  elementKey: "disability",
  elementType: "yes_no",
  questionText: "Disability?",
  groupLabel: aboutYou,
  displayOrder: 20,
  options: [
    { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
    { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
  ],
})

const disabilityDetail: FormElement = el({
  elementKey: "disability_detail",
  elementType: "short_text",
  questionText: "Describe",
  groupLabel: aboutYou,
  displayOrder: 30,
  parentElementKey: "disability",
  showWhen: { key: "disability", in: ["yes"] },
})

const thanksNote: FormElement = el({
  elementKey: "bsr_note",
  elementType: "note",
  questionText: "Thanks. We'll talk in session.",
  groupLabel: aboutYou,
  displayOrder: 40,
})

const parentConfig: FormListConfig = {
  addButtonLabel: "+ Add",
  allowAdd: false,
  fields: ["firstName", "age"],
  presetEntries: [
    { relationship: "mother", title: "Your mother" },
    { relationship: "father", title: "Your father" },
  ],
}

const parents: FormElement = el({
  elementKey: "parents",
  elementType: "person_list",
  questionText: "Your parents",
  groupLabel: aboutYou,
  displayOrder: 50,
  listConfig: parentConfig,
})

const pageElements = [sex, disability, disabilityDetail, thanksNote, parents]

check(
  "empty page: every visible question unanswered (note skipped, detail hidden, presets unanswered)",
  countVisibleUnansweredQuestions(pageElements, {}, aboutYou),
  3 // sex, disability, parents — note ignored; detail hidden
)

check(
  "visited page with one blank visible question",
  countVisibleUnansweredQuestions(
    pageElements,
    {
      sex: ["Female"],
      disability: ["no"],
      parents: [
        serializePersonListEntry({ relationship: "mother", firstName: "Pat" }),
        serializePersonListEntry({ relationship: "father", firstName: "Sam" }),
      ],
    } satisfies FormAnswers,
    aboutYou
  ),
  0
)

{
  const answers: FormAnswers = {
    sex: ["Female"],
    // disability blank
    parents: [
      serializePersonListEntry({ relationship: "mother", firstName: "Pat" }),
      serializePersonListEntry({ relationship: "father", firstName: "Sam" }),
    ],
  }
  check(
    "one blank visible → count 1",
    countVisibleUnansweredQuestions(pageElements, answers, aboutYou),
    1
  )
  const chips = applyClientVisitSectionStatuses(
    [
      section({
        groupLabel: aboutYou,
        letter: "1",
        title: aboutYou,
        status: "not_started",
        left: countVisibleUnansweredQuestions(pageElements, answers, aboutYou),
      }),
    ],
    {
      currentGroupLabel: "Work",
      visitedGroupLabels: new Set([aboutYou]),
    }
  )
  check("visited with one blank → amber left", chips[0]?.status, "left")
  check("visited with one blank → count 1", chips[0]?.left, 1)
}

{
  // disability=no → detail hidden and blank; should not count
  const answers: FormAnswers = {
    sex: ["Female"],
    disability: ["no"],
    parents: [
      serializePersonListEntry({ relationship: "mother", firstName: "Pat" }),
      serializePersonListEntry({ relationship: "father", firstName: "Sam" }),
    ],
  }
  check(
    "page with only hidden questions blank is fully answered",
    countVisibleUnansweredQuestions(pageElements, answers, aboutYou),
    0
  )
  const chips = applyClientVisitSectionStatuses(
    [
      section({
        groupLabel: aboutYou,
        letter: "1",
        title: aboutYou,
        status: "not_started",
        left: countVisibleUnansweredQuestions(pageElements, answers, aboutYou),
      }),
    ],
    {
      currentGroupLabel: "Work",
      visitedGroupLabels: new Set([aboutYou]),
    }
  )
  check("visited with only hidden blank → green", chips[0]?.status, "done")
}

{
  const withNoteOnlyVisibleBlank: FormElement[] = [
    el({
      elementKey: "only_note",
      elementType: "note",
      questionText: "A note",
      groupLabel: aboutYou,
    }),
    el({
      elementKey: "answered",
      elementType: "yes_no",
      questionText: "Done?",
      groupLabel: aboutYou,
      displayOrder: 2,
      options: [
        { label: "Yes", value: "yes", displayOrder: 1, scoreValue: 0 },
        { label: "No", value: "no", displayOrder: 2, scoreValue: 0 },
      ],
    }),
  ]
  check(
    "note never counts as unanswered",
    countVisibleUnansweredQuestions(
      withNoteOnlyVisibleBlank,
      { answered: ["yes"] },
      aboutYou
    ),
    0
  )
}

{
  const seeded = [
    serializePersonListEntry({ relationship: "mother" }),
    serializePersonListEntry({ relationship: "father" }),
  ]
  check(
    "preset entries without first names count as unanswered",
    countVisibleUnansweredQuestions(
      [parents],
      { parents: seeded },
      aboutYou
    ),
    1
  )
  check(
    "preset entries with first names count as answered",
    countVisibleUnansweredQuestions(
      [parents],
      {
        parents: [
          serializePersonListEntry({ relationship: "mother", firstName: "A" }),
          serializePersonListEntry({ relationship: "father", firstName: "B" }),
        ],
      },
      aboutYou
    ),
    0
  )
}

{
  const shortText = el({
    elementKey: "access",
    elementType: "short_text",
    questionText: "Access needs?",
    groupLabel: aboutYou,
  })
  check(
    "blank short_text is unanswered",
    countVisibleUnansweredQuestions([shortText], { access: ["  "] }, aboutYou),
    1
  )
  check(
    "filled short_text is answered",
    countVisibleUnansweredQuestions(
      [shortText],
      { access: ["Large print"] },
      aboutYou
    ),
    0
  )
}

{
  const childrenConfig: FormListConfig = {
    addButtonLabel: "+ Add another child",
    itemNoun: "Child",
    fields: ["firstName"],
  }
  const children = el({
    elementKey: "children",
    elementType: "person_list",
    questionText: "Your children",
    groupLabel: aboutYou,
    listConfig: childrenConfig,
  })
  check(
    "auto-added empty person card is unanswered",
    countVisibleUnansweredQuestions(
      [children],
      { children: [EMPTY_LIST_CARD_JSON] },
      aboutYou
    ),
    1
  )
  check(
    "person card with first name is answered",
    countVisibleUnansweredQuestions(
      [children],
      { children: [serializePersonListEntry({ firstName: "Sam" })] },
      aboutYou
    ),
    0
  )
}

{
  const history = el({
    elementKey: "hist_physical_list",
    elementType: "history_list",
    questionText: "What was it?",
    groupLabel: aboutYou,
    listConfig: { addButtonLabel: "+ Add another", itemNoun: "Entry" },
  })
  check(
    "auto-added empty history card is unanswered",
    countVisibleUnansweredQuestions(
      [history],
      { hist_physical_list: [EMPTY_LIST_CARD_JSON] },
      aboutYou
    ),
    1
  )
  check(
    "history card with what is answered",
    countVisibleUnansweredQuestions(
      [history],
      {
        hist_physical_list: [
          serializeHistoryListEntry({ what: "Asthma", when: "childhood" }),
        ],
      },
      aboutYou
    ),
    0
  )
}

const fundingAnswers: FormAnswers = {
  in_funding: ["medicare", "ndis"],
  in_ndis_managed: ["plan_manager"],
  in_plan_manager: ["A plan manager"],
}
const onFileKeys = new Set([
  "in_medicare_number",
  "in_medicare_irn",
  "in_medicare_expiry",
  "in_ndis_number",
])
check(
  "on-file Medicare and NDIS number fields count as answered",
  countVisibleUnansweredQuestions(
    INTAKE_ELEMENTS,
    fundingAnswers,
    "Funding",
    onFileKeys
  ),
  0
)
check(
  "without answeredKeys the four empty number fields stay unanswered",
  countVisibleUnansweredQuestions(INTAKE_ELEMENTS, fundingAnswers, "Funding"),
  4
)

check(
  "section D with medication No, GP No, and no other professionals has nothing left",
  countVisibleUnansweredQuestions(
    INTAKE_ELEMENTS,
    { in_medication: ["no"], in_has_gp: ["no"] },
    "Your doctors and health professionals"
  ),
  0
)
check(
  "section D with an other-professional card and no name has one left",
  countVisibleUnansweredQuestions(
    INTAKE_ELEMENTS,
    {
      in_medication: ["no"],
      in_has_gp: ["no"],
      in_other_professionals: [
        serializePersonListEntry({ role: "Physiotherapist" }),
      ],
    },
    "Your doctors and health professionals"
  ),
  1
)
check(
  "section C with no emergency contacts has nothing left",
  countVisibleUnansweredQuestions(
    INTAKE_ELEMENTS,
    {},
    "Emergency contacts"
  ),
  0
)
check(
  "a person list without startEmpty and no cards still counts as unanswered",
  countVisibleUnansweredQuestions(
    [
      el({
        elementKey: "people",
        elementType: "person_list",
        questionText: "People",
        groupLabel: "About you",
        listConfig: { fields: ["firstName"] },
      }),
    ],
    {},
    "About you"
  ),
  1
)

console.log("client-section-status.selftest: ok")
