/**
 * Every PDF the app makes, with made-up people and words, for selftests only.
 * Call startTestDb() first: a treatment plan reads its practice and client there.
 */

import type { ReportSnapshot } from "@/lib/reports/snapshot"

const NAME = "Alex Example"
const sentence = "This is a made-up sentence that is long enough to run onto a second line of the page, so the test can see it wrap. "
const long = sentence.repeat(9).trim()
const items = (what: string, count: number) =>
  Array.from({ length: count }, (_, index) => `${what} ${index + 1}${index % 3 === 0 ? `, ${sentence.trim()}` : ""}`)

const text = (value: string) => ({ type: "text", text: value })
const paragraph = (value: string) => ({ type: "paragraph", content: value ? [text(value)] : [] })
const heading = (value: string, numbered = false) => ({
  type: "heading",
  attrs: { numbered },
  content: [text(value)],
})
const list = (type: "bulletList" | "orderedList", values: string[]) => ({
  type,
  content: values.map((value) => ({ type: "listItem", content: [paragraph(value)] })),
})

const score = (value: number, day: number) => ({
  assessmentResultId: `result-${day}`,
  date: `2026-11-${String(day).padStart(2, "0")}`,
  score: value,
  maxScore: 27,
  severity: "Moderate",
  functionalImpairmentLabel: "Somewhat difficult",
})

function report(patch: Partial<ReportSnapshot>): ReportSnapshot {
  return {
    reportTitle: "Progress Report",
    templateKey: "progress_report",
    generatedAt: "2026-12-29T00:00:00.000Z",
    reportDate: "2026-12-29",
    client: { firstName: "Alex", lastName: "Example", dateOfBirth: "1990-01-01" },
    practitioner: {
      title: "Dr",
      fullName: "Dr Pat Test\nPsychologist\nMade-up registration",
      displayName: "Dr Pat Test",
      signatureDataUrl: null,
    },
    practice: { practiceName: "Example Psychology", practiceAddress: "1 Test Street, Sampletown, NSW, 2000" },
    recipient: {
      type: "referrer",
      title: "Dr",
      firstName: "Robin",
      lastName: "Sample",
      name: "Dr Robin Sample",
      organisationName: "Sample Medical Centre",
      streetAddress: "2 Test Street, Sampletown, NSW, 2000",
      postalAddress: null,
    },
    fundingApproval: null,
    dateRangeStart: "2026-10-01",
    dateRangeEnd: "2026-12-29",
    phq9Results: [],
    gad7Results: [],
    asqResults: [],
    mseResults: [],
    assistResults: [],
    btpResults: [],
    letterBodyJson: null,
    therapeuticTarget: null,
    behaviouralTargets: [],
    assistEnabled: false,
    suicideAttempts: [],
    crisisPlanDate: null,
    ...patch,
  } as unknown as ReportSnapshot
}

export type PdfExample = { name: string; title: string; clientName: string; pdf: Buffer }

export async function pdfExamples({
  practiceName,
  practiceId,
  clientId,
}: {
  practiceName: string
  practiceId: string
  clientId: string
}): Promise<PdfExample[]> {
  const { generateAgreementPdf } = await import("@/lib/agreement/generate-agreement-pdf")
  const { AGREEMENT_V1_BLOCKS } = await import("@/lib/agreement/versions/v1")
  const { generateCrisisPlanPdf } = await import("@/lib/crisis-plan/pdf-document")
  const { generateReportPdf } = await import("@/lib/reports/generate-pdf")
  const { generateSageSrDiagnosticReportPdf } = await import("@/lib/reports/generate-sage-sr-diagnostic-pdf")
  const { generateSessionNotePdf } = await import("@/lib/session-notes/generate-pdf")
  const { generateTreatmentPlanPdf } = await import("@/lib/treatment-plans/generate-pdf")
  type Plan = Parameters<typeof generateTreatmentPlanPdf>[0]
  type Note = Parameters<typeof generateSessionNotePdf>[0]

  const plan = (patch: Record<string, unknown>) =>
    ({
      treatmentPlanId: "plan",
      clientId,
      practiceId,
      practitionerProfileId: "profile",
      versionNumber: 2,
      isActive: true,
      startDate: "2026-12-01",
      endDate: null,
      diagnosis: null,
      diagnosisReportDate: null,
      therapeuticTarget: null,
      smartGoalsJson: null,
      treatmentModalitiesJson: null,
      treatmentModelJson: null,
      ongoingAssessmentsJson: null,
      suicideAttemptsJson: null,
      medicationSupervisionJson: null,
      supportServicesJson: null,
      createdAt: new Date("2026-12-01T01:00:00Z"),
      updatedAt: new Date("2026-12-01T01:00:00Z"),
      ...patch,
    }) as unknown as Plan
  const planClient = { firstName: "Alex", lastName: "Example", dateOfBirth: "1990-01-01" }

  const note = (context: Partial<Note["context"]>, patch: Partial<Note["note"]> = {}): Note => ({
    practiceName,
    note: {
      clientFirstName: "Alex",
      clientLastName: "Example",
      clientDateOfBirth: "1990-01-01",
      sessionDate: "2026-12-29",
      sessionTime: "09:30:00",
      practitionerNotes: null,
      ...patch,
    },
    context: {
      treatmentPlan: null,
      btpTargets: [],
      assessments: [],
      assistResult: null,
      mseInstance: null,
      lrampInstance: null,
      asqResult: null,
      crisisPlan: null,
      nextAppointment: null,
      practitionerName: "Pat Test",
      practitionerTitle: "Dr",
      practitionerDisplayName: "Dr Pat Test",
      ...context,
    } as Note["context"],
  })

  const added = (other: string[]) => ({ selected: [], other })
  const crisis = (count: number) =>
    generateCrisisPlanPdf({
      practiceName,
      clientName: NAME,
      contacts: Array.from({ length: count }, (_, index) => ({
        contactId: String(index),
        clientId,
        practiceId,
        displayOrder: index,
        role: index % 2 ? null : "Partner",
        name: `Contact ${index + 1}`,
        phone: "0400000000",
        email: index % 2 ? null : "contact@example.com",
      })),
      plan: {
        crisisPlanId: "crisis",
        clientId,
        practiceId,
        versionNumber: 2,
        dateOfPlan: "2026-12-29",
        emergencyNumbersJson: added(items("Number", Math.min(count, 4))),
        doingWellJson: added(items("Sign", count)),
        stayWellJson: added(items("Action", count * 2)),
        becomingUnwellJson: added(items("Sign", count)),
        getBetterJson: added(items("Action", count)),
        unwellJson: added(items("Sign", count)),
        crisisResponseJson: added(items("Action", count)),
      } as unknown as Parameters<typeof generateCrisisPlanPdf>[0]["plan"],
    })

  const agreement = (isDraft: boolean, blocks: typeof AGREEMENT_V1_BLOCKS) =>
    generateAgreementPdf({
      practiceName,
      clientName: NAME,
      title: "Client agreement",
      versionNumber: 1,
      isDraft,
      blocks,
      acceptance: {
        acceptedName: NAME,
        acceptedAt: new Date("2026-12-17T21:21:00Z"),
        acceptanceId: "00000000-0000-4000-8000-000000000001",
        bodySha256: "a".repeat(64),
      },
    })

  const sage = (paragraphs: number, exclusionClause: string) =>
    generateSageSrDiagnosticReportPdf(
      {
        title: "Diagnostic Assessment Report",
        clientName: NAME,
        dateOfBirth: "1990-01-01",
        reportDate: "2026-12-29",
        practiceName,
      },
      {
        introduction: paragraphs ? sentence.trim() : null,
        exclusionClause,
        background: paragraphs ? { opening: long, background: long, currentFunctioning: long } : null,
        core: {
          alertsSentence: paragraphs ? "A made-up alert the reader must not miss." : null,
          paragraphs: Array.from({ length: paragraphs }, () => ({ paragraph: long })),
          furtherEvaluationSentence: null,
          absentOrMinimalSentence: "Made-up sentence about what was absent.",
        },
        personality: paragraphs ? { paragraphs: [{ paragraph: long }], belowThresholdSentence: sentence.trim() } : null,
      } as unknown as Parameters<typeof generateSageSrDiagnosticReportPdf>[1]
    )

  const btp = [3, 17].map((day) => ({
    ...score(0, day),
    targets: [1, 2].map((index) => ({
      elementKey: `btp_${index}`,
      target: `Made-up behavioural target ${index}`,
      score: 7,
      ratingLabel: "Often",
    })),
  }))
  const letter = {
    type: "doc" as const,
    content: [
      paragraph("Dear Robin,"),
      paragraph(sentence.trim()),
      heading("Plain heading"),
      paragraph(long),
      list("bulletList", items("Point", 5)),
      paragraph(""),
      ...Array.from({ length: 12 }, (_, index) => [
        heading(`Section ${index + 1}`, true),
        paragraph("A sentence that leads into the list."),
        list("orderedList", items("Finding", 6)),
      ]).flat(),
    ],
  }

  const examples: Array<[string, string, Promise<Buffer>]> = [
    ["agreement-draft", "Client agreement", agreement(true, AGREEMENT_V1_BLOCKS)],
    [
      "agreement-short",
      "Client agreement",
      agreement(false, [{ type: "paragraph", runs: [{ text: "One " }, { text: "bold", bold: true }, { text: " word." }] }] as typeof AGREEMENT_V1_BLOCKS),
    ],
    ["crisis-plan", "Crisis Plan", crisis(6)],
    ["crisis-plan-long", "Crisis Plan", crisis(40)],
    ["crisis-plan-empty", "Crisis Plan", crisis(0)],
    [
      "session-note",
      "Confidential Session Note",
      generateSessionNotePdf(
        note({
          treatmentPlan: { therapeuticTarget: "A made-up target" } as Note["context"]["treatmentPlan"],
          mseInstance: { sentence: long } as Note["context"]["mseInstance"],
          lrampInstance: {
            submittedAt: new Date("2026-12-29T00:00:00Z"),
            assessmentDate: "2026-12-29",
            summaryLine: "A made-up LRAMP summary line.",
          } as unknown as Note["context"]["lrampInstance"],
          assessments: ["PHQ-9", "GAD-7"].map((name) => ({
            ...score(12, 1),
            code: name,
            name,
          })) as unknown as Note["context"]["assessments"],
          btpTargets: Array.from({ length: 5 }, (_, index) => ({
            target: `Made-up behavioural target ${index + 1}`,
            score: 7,
            ratingLabel: "Often",
          })) as unknown as Note["context"]["btpTargets"],
          crisisPlan: { versionNumber: 3, dateOfPlan: "2026-12-01" } as unknown as Note["context"]["crisisPlan"],
        }, { practitionerNotes: Array.from({ length: 6 }, () => long).join("\n\n") })
      ),
    ],
    ["session-note-empty", "Confidential Session Note", generateSessionNotePdf(note({}, { clientDateOfBirth: null, sessionTime: null }))],
    [
      "treatment-plan",
      "Treatment Plan",
      generateTreatmentPlanPdf(
        plan({
          endDate: "2027-06-01",
          diagnosis: long,
          diagnosisReportDate: "2026-11-01",
          therapeuticTarget: "A made-up target",
          smartGoalsJson: { items: items("Goal", 12) },
          treatmentModalitiesJson: { selected: [], other: items("Approach", 4) },
          ongoingAssessmentsJson: { phq9: true, gad7: true, assist: false },
          supportServicesJson: { selected: ["twelve_step_program", "smart_recovery"], other: ["Another made-up service"] },
        }),
        planClient,
        { medicationLine: "Medication supervised: No", crisisPlan: { crisisPlanId: "crisis", versionNumber: 3, dateOfPlan: "2026-12-01" } }
      ),
    ],
    ["treatment-plan-empty", "Treatment Plan", generateTreatmentPlanPdf(plan({}), planClient, { medicationLine: "Medication supervised: No", crisisPlan: null }, true)],
    [
      "report-letter",
      "Progress Report",
      generateReportPdf(
        report({
          letterBodyJson: letter as ReportSnapshot["letterBodyJson"],
          btpResults: btp as unknown as ReportSnapshot["btpResults"],
          phq9Results: Array.from({ length: 30 }, (_, index) => score(10, (index % 28) + 1)) as ReportSnapshot["phq9Results"],
          fundingApproval: {
            approvalTypeName: "Made-up approval",
            startDate: "2026-10-01",
            appointmentsApproved: 10,
            appointmentsAttended: 4,
            requirementLabel: null,
          },
        })
      ),
    ],
    [
      "report-background",
      "Background Report with a title that goes on for much longer than one line of the page can hold, to test the foot",
      generateReportPdf(
        report({
          reportTitle:
            "Background Report with a title that goes on for much longer than one line of the page can hold, to test the foot",
          templateKey: "background_report",
          recipient: null,
          letterBodyJson: letter as ReportSnapshot["letterBodyJson"],
        })
      ),
    ],
    [
      "report-acknowledgement",
      "Referral Acknowledgement",
      generateReportPdf(report({ reportTitle: "Referral Acknowledgement", templateKey: "referral_acknowledgement" })),
    ],
    ["sage", "Diagnostic Assessment Report", sage(6, long)],
    ["sage-long-notice", "Diagnostic Assessment Report", sage(0, Array.from({ length: 8 }, () => long).join(" "))],
  ]
  return Promise.all(
    examples.map(async ([name, title, pdf]) => ({ name, title, clientName: NAME, pdf: await pdf }))
  )
}
