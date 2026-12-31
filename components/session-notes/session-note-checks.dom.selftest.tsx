/**
 * The cards round the notes on a session note (DP-14): the questionnaires' one line, last
 * time beside now, where each result goes, and the yellow lines that show with a card closed.
 */

import { show, tap } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import type { SessionNoteProgress, SessionNoteViewContext } from "@/lib/session-notes/load-context"

const questionnaire = (code: string, name: string, score: number | null) => ({
  code,
  name,
  assessmentResultId: score === null ? null : `result-${code}`,
  score,
  maxScore: 27,
  severity: score === null ? null : "Moderate",
  functionalImpairmentLabel: null,
})
const empty = {
  treatmentPlan: null,
  btpTargets: [],
  assessments: [questionnaire("PHQ9", "PHQ-9", null), questionnaire("GAD7", "GAD-7", null)],
  assistResult: null,
  asqResult: null,
  mseInstance: null,
  lrampInstance: null,
  crisisPlan: null,
  nextAppointment: null,
  practitionerName: "",
  practitionerTitle: null,
  practitionerDisplayName: "",
} satisfies SessionNoteViewContext
const asq = (score: number) => ({
  assessmentResultId: "result-ASQ",
  assessmentDate: new Date(),
  score,
  maxScore: 5,
  acuteRiskRating: score ? "Recent no current TOSH" : "No history or TOSH",
})
const lramp = {
  assessmentInstanceId: "i-lramp",
  assessmentResultId: "result-LRAMP",
  submittedAt: new Date(),
  assessmentDate: new Date(),
  summaryLine: "Summary",
}
const text = () => document.body.textContent ?? ""
const links = () => [
  ...new Set([...document.querySelectorAll("a[href]")].map((link) => link.getAttribute("href")!)),
]

const progress: SessionNoteProgress = {
  questionnaires: [
    { code: "BTP", name: "BTP", received: false },
    { code: "PHQ9", name: "PHQ-9", received: false },
    { code: "GAD7", name: "GAD-7", received: false },
  ],
  receivedAt: null,
  last: { PHQ9: { score: 17, maxScore: 27 } },
  targets: [],
  btp: { name: "BTP", assessmentResultId: null, completedAt: null },
  assistCompletedAt: null,
  thoughts: null,
}
const back = (...codes: string[]) => ({
  ...progress,
  receivedAt: "2026-12-30T02:00:00.000Z",
  questionnaires: progress.questionnaires.map((item) => ({ ...item, received: codes.includes(item.code) })),
})
/** What shows without opening anything. */
const seen = () =>
  [...document.querySelectorAll("p, span")]
    .filter((node) => !node.closest("[hidden]"))
    .map((node) => node.textContent)
    .join("|")

async function main() {
  const { SessionNoteMentalState, SessionNoteMood, SessionNoteRisk, SessionNoteTargets } = await import(
    "@/components/session-notes/session-note-checks"
  )
  const { SessionNoteQuestionnaires } = await import("@/components/session-notes/session-note-questionnaires")
  const { addAssessmentHref } = await import("@/lib/navigation/panel-url")
  const cards = (context: SessionNoteViewContext, takesResults = true) => {
    const addHref = takesResults
      ? (preselect: readonly string[] = []) =>
          addAssessmentHref("/session-notes/n1", "c1", { preselect, note: { id: "n1" } })
      : undefined
    const props = { listPage: "/session-notes/[session_note_id]", clientId: "c1", context, addHref } as const
    return (
      <>
        <SessionNoteQuestionnaires context={context} addHref={addHref} />
        <SessionNoteMood {...props} />
        <SessionNoteTargets {...props} />
        <SessionNoteRisk {...props} />
        <SessionNoteMentalState {...props} />
      </>
    )
  }

  // Nothing is back: one link, which ticks them all for this note. Each score opens its own.
  let close = await show(cards({ ...empty, progress }))
  assert.ok(text().includes("Pre-session questionnaires not received"))
  const all = links().find((href) => href.includes("BTP%2CPHQ9%2CGAD7"))
  assert.ok(all?.includes("for_note=n1") && all.includes("panel=add-assessment"))
  for (const code of ["PHQ9", "GAD7", "ASQ", "LRAMP", "mse"]) {
    assert.ok(links().some((href) => href.endsWith(`preselect=${code}&for_note=n1`)), `${code} opens Add assessment`)
  }
  assert.ok(text().includes("17 / 27"), "the last time shows before this time's is in")
  assert.ok(!seen().includes("17 / 27"), "in a card that starts closed")
  await tap([...document.querySelectorAll("button")].find((button) => button.textContent!.startsWith("Mood"))!)
  assert.ok(document.querySelector("table")!.closest("[hidden]") === null, "and opens")
  await close()

  // Some are back: only the missing one is named, and ticked.
  close = await show(cards({ ...empty, progress: back("PHQ9", "GAD7") }))
  assert.ok(text().includes("BTP not received"))
  assert.ok(links().some((href) => href.includes("preselect=BTP&")))
  await close()

  // All back: words with no link.
  const done: SessionNoteViewContext = {
    ...empty,
    progress: {
      ...back("BTP", "PHQ9", "GAD7"),
      targets: [
        { target: "Walk", last: 2, now: 4 },
        { target: "Sleep by eleven", last: 3, now: 3 },
        { target: "Call a friend", last: null, now: 1 },
      ],
      btp: { name: "BTP", assessmentResultId: "result-BTP", completedAt: "2026-12-30T02:00:00.000Z" },
      thoughts: "Several days",
    },
    btpTargets: [
      { target: "Walk", score: 4, ratingLabel: "Effective most of the time" },
      { target: "Sleep by eleven", score: 3, ratingLabel: "Effective about half the time" },
      { target: "Call a friend", score: 1, ratingLabel: "Not effective at all" },
    ],
    assessments: [questionnaire("PHQ9", "PHQ-9", 14), questionnaire("GAD7", "GAD-7", null)],
    asqResult: asq(1),
    mseInstance: {
      assessmentInstanceId: "i-mse",
      assessmentResultId: "result-mse",
      status: "submitted",
      submittedAt: new Date(),
      sentence: "Mood low.",
    },
  }
  close = await show(cards(done))
  assert.ok(text().includes("Pre-session questionnaires received Wed, 30 Dec 2026"))
  assert.ok(!links().some((href) => href.includes("%2C")))
  for (const code of ["mse", "ASQ", "PHQ9", "BTP"]) assert.ok(links().includes(`/clients/c1/results/result-${code}`))
  const rows = [...document.querySelectorAll("tr")].map((row) =>
    [...row.querySelectorAll("th,td")].map((cell) => cell.textContent)
  )
  assert.deepEqual(rows.slice(0, 2), [
    ["Assessment", "Last", "Now"],
    ["PHQ-9", "17 / 27", "14 / 27 · Moderate"],
  ])
  assert.ok(rows.some((row) => row.join("|") === "Walk|2 / 5|4 / 5 · Effective most of the time"))
  assert.ok(rows.some((row) => row.join("|") === "Call a friend|—|1 / 5 · Not effective at all"), "a new target")
  assert.ok(seen().includes("1 up · 1 the same"))
  // Both yellow lines show with the Risk card closed.
  assert.ok(seen().includes("PHQ-9, thoughts of being better off dead or self-harm: Several days."))
  assert.ok(seen().includes("The ASQ was positive. Consider an LRAMP."))
  await close()

  // The LRAMP line goes when it is done, when the ASQ is negative, and on a version that takes no results.
  for (const [context, takes] of [
    [{ ...done, lrampInstance: lramp }, true],
    [{ ...done, asqResult: asq(0) }, true],
    [done, false],
  ] as const) {
    close = await show(cards(context, takes))
    assert.ok(!text().includes("Consider an LRAMP"))
    assert.ok(seen().includes("thoughts of being better off dead"))
    await close()
  }

  // An older version is only read: what wasn't done goes nowhere.
  close = await show(cards({ ...empty, progress }, false))
  assert.deepEqual(links(), [])
  assert.ok(text().includes("Pre-session questionnaires not received"))
  assert.ok(!text().includes("+ Add assessment"))
  await close()

  // One finalised before the page showed the last time still draws, from what it kept.
  close = await show(cards({ ...done, progress: undefined }))
  assert.ok(text().includes("4 / 5 · Effective most of the time") && !text().includes("questionnaires"))
  await close()
  console.log("session-note-checks.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
