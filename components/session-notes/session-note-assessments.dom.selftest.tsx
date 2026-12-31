/** The session note's four assessment sections (DP-14, AS-7): what each lists, where each row goes, the yellow lines, and the questionnaires' one line. */

import { show } from "@/lib/testing/real-dom"

import assert from "node:assert/strict"

import type { SessionNoteViewContext } from "@/lib/session-notes/load-context"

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

async function main() {
  const { SessionNoteMentalStatus, SessionNoteMood, SessionNoteRisk, SessionNoteTreatmentPlan } = await import("@/components/session-notes/session-note-assessments")
  const { SessionNoteQuestionnaires } = await import("@/components/session-notes/session-note-questionnaires")
  const { addAssessmentHref } = await import("@/lib/navigation/panel-url")
  const addHref =
    (newNote?: { appointmentId: string | null }) =>
    (preselect: readonly string[] = []) =>
      addAssessmentHref(newNote ? "/clients/c1/session-notes/new" : "/session-notes/n1", "c1", {
        preselect,
        note: { id: "n1", newNote },
        current: newNote ? "note_id=n1" : undefined,
      })
  const card = (context: SessionNoteViewContext, takesResults = true, newNote?: { appointmentId: string | null }) => (
    <>
      {[SessionNoteMood, SessionNoteTreatmentPlan, SessionNoteRisk, SessionNoteMentalStatus].map((Section, index) => (
        <Section
          key={index}
          listPage="/session-notes/[session_note_id]"
          clientId="c1"
          context={context}
          addHref={takesResults ? addHref(newNote) : undefined}
        />
      ))}
    </>
  )

  // Nothing done: every row opens Add assessment with it ticked, for this note.
  let close = await show(card(empty))
  assert.deepEqual(
    links().map((href) => new URL(href, "http://x").searchParams.get("preselect")),
    ["PHQ9", "GAD7", "BTP", "ASQ", "LRAMP", "mse", null]
  )
  assert.ok(links().every((href) => href.startsWith("/session-notes/n1?") && href.includes("for_note=n1")))
  assert.ok(!text().includes("Consider an LRAMP"))
  await close()

  // A note that isn't saved keeps its own id in the address.
  close = await show(card(empty, true, { appointmentId: null }))
  assert.ok(links().every((href) => href.includes("note_id=n1") && href.includes("for_new=1")))
  await close()

  // Done: each opens its own result.
  const done: SessionNoteViewContext = {
    ...empty,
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
  close = await show(card(done))
  for (const code of ["mse", "ASQ", "PHQ9"]) assert.ok(links().includes(`/clients/c1/results/result-${code}`))
  assert.ok(text().includes("Mood low.") && text().includes("14 / 27 · Moderate"))
  assert.ok(text().includes("The ASQ was positive. Consider an LRAMP."))
  await close()

  // Six sections, in the order of a session: these are the first four, with what each lists.
  close = await show(
    card({
      ...done,
      preSession: {
        questionnaires: [],
        receivedAt: null,
        btp: { assessmentResultId: "result-BTP", completedAt: "2026-12-30T02:00:00.000Z" },
        thoughts: null,
      },
      btpTargets: [{ target: "Walk", score: 4, ratingLabel: "Effective most of the time" }],
      assistResult: questionnaire("ASSIST", "ASSIST", 16),
      otherResults: [
        {
          code: "PCL5",
          name: "PTSD PCL-5",
          assessmentResultId: "result-PCL5",
          score: "30 / 80",
          severity: null,
          completedAt: "2026-12-30T02:00:00.000Z",
          parts: [],
        },
        {
          code: "DASS21",
          name: "DASS-21",
          assessmentResultId: "result-DASS21",
          score: "Depression 14",
          severity: null,
          completedAt: "2026-12-30T02:00:00.000Z",
          parts: [{ label: "Depression", value: "14 / 42" }],
        },
      ],
    })
  )
  const said = text()
  const order = [
    "Mood", "PHQ-9", "GAD-7", "DASS-21",
    "Treatment plan", "BTP", "Walk", "ASSIST", "PTSD PCL-5",
    "Risk", "ASQ", "LRAMP", "Crisis plan",
    "Mental status", "MSE",
  ]
  let at = -1
  for (const name of order) {
    const next = said.indexOf(name, at + 1)
    assert.ok(next > at, `${name} is in its place`)
    at = next
  }
  assert.ok(said.includes("4 / 5 · Effective most of the time") && said.includes("Completed Wed, 30 Dec 2026"))
  for (const code of ["BTP", "PCL5", "DASS21"]) assert.ok(links().includes(`/clients/c1/results/result-${code}`))
  const btpCard = [...document.querySelectorAll("li")].find((card) => card.textContent!.startsWith("BTP"))!
  assert.ok(btpCard.querySelector("dl")!.textContent!.includes("Walk"), "the targets are inside the BTP's own card")
  await close()

  // The line goes when the LRAMP is done, when the ASQ is negative, and on a version that takes no results.
  for (const [context, takes] of [
    [{ ...done, lrampInstance: lramp }, true],
    [{ ...done, asqResult: asq(0) }, true],
    [done, false],
  ] as const) {
    close = await show(card(context, takes))
    assert.ok(!text().includes("Consider an LRAMP"))
    await close()
  }

  // An older version is only read: what wasn't done goes nowhere.
  close = await show(card(empty, false))
  assert.deepEqual(links(), [])
  assert.ok(!text().includes("+ Add assessment"))
  await close()

  // The PHQ-9's question 9 is said whenever it was answered, even on a version that is only read.
  close = await show(card({ ...done, preSession: { questionnaires: [], receivedAt: null, btp: null, thoughts: "Several days" } }, false))
  assert.ok(text().includes("PHQ-9, thoughts of being better off dead or self-harm: Several days."))
  await close()

  // --- the questionnaires' one line ---
  const line = (received: string[], link = true) => (
    <SessionNoteQuestionnaires
      context={{
        ...empty,
        preSession: {
          questionnaires: ["BTP", "PHQ-9", "GAD-7"].map((name) => ({
            code: name.replace("-", ""),
            name,
            received: received.includes(name),
          })),
          receivedAt: received.length ? "2026-12-30T02:00:00.000Z" : null,
          btp: null,
          thoughts: null,
        },
      }}
      addHref={link ? addHref() : undefined}
    />
  )
  for (const [received, says, ticked] of [
    [[], "Pre-session questionnaires not received", "BTP,PHQ9,GAD7"],
    [["PHQ-9"], "Pre-session questionnaires: BTP and GAD-7 not received", "BTP,GAD7"],
    [["BTP", "PHQ-9", "GAD-7"], "Pre-session questionnaires received Wed, 30 Dec 2026", null],
  ] as const) {
    close = await show(line([...received]))
    assert.equal(text().trim(), says)
    const [href] = links()
    assert.equal(href ? new URL(href, "http://x").searchParams.get("preselect") : null, ticked)
    await close()
  }
  close = await show(line([], false))
  assert.deepEqual(links(), [])
  await close()
  console.log("session-note-assessments.dom.selftest.tsx: ok")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
