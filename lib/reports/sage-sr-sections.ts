import type { SageSrDiagnosticReportContent } from "@/lib/assessment-summary/load-sage-sr-diagnostic-report"

/** Every heading of a SAGE-SR report: its page, its editor and its PDF (DP-13). */
export const SAGE_SR_WORDS = {
  reportDate: "Report date",
  background: "Background",
  core: "Core",
  personality: "Personality",
} as const

/** The parts of the background, in the order they are read. */
export const SAGE_SR_BACKGROUND = {
  opening: "Opening",
  background: "Background",
  adverseChildhoodEvents: "Adverse childhood events",
  currentFunctioning: "Current functioning",
  safetyAndStability: "Safety and stability",
  treatmentEngagement: "Treatment engagement",
} as const

export const SAGE_SR_BACKGROUND_PARTS = Object.keys(SAGE_SR_BACKGROUND) as Array<
  keyof typeof SAGE_SR_BACKGROUND
>

export type SageSrSection = {
  title: string
  /** Said first, in red. */
  warning: string | null
  paragraphs: string[]
}

const said = (texts: (string | null | undefined)[]) =>
  texts.filter((text): text is string => Boolean(text))

/** What its page and its PDF both say, under the introduction and the exclusion clause. */
export function sageSrSections(content: SageSrDiagnosticReportContent): SageSrSection[] {
  const { background, core, personality } = content
  return [
    ...(background
      ? [
          {
            title: SAGE_SR_WORDS.background,
            warning: null,
            paragraphs: said(SAGE_SR_BACKGROUND_PARTS.map((part) => background[part])),
          },
        ]
      : []),
    {
      title: SAGE_SR_WORDS.core,
      warning: core.alertsSentence || null,
      paragraphs: said([
        ...core.paragraphs.map((item) => item.paragraph),
        core.furtherEvaluationSentence,
        core.absentOrMinimalSentence,
      ]),
    },
    ...(personality
      ? [
          {
            title: SAGE_SR_WORDS.personality,
            warning: null,
            paragraphs: said([
              ...personality.paragraphs.map((item) => item.paragraph),
              personality.belowThresholdSentence,
            ]),
          },
        ]
      : []),
  ]
}
