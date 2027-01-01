"use client"

import { useState, type ReactNode } from "react"

import { DocumentTextField } from "@/components/shared/fields"
import { DraftWordsBody, DraftWordsRow, useDraftWords } from "@/components/shared/document/draft-words"
import { saveSageDiagnosticReportWords } from "@/app/clients/[client_id]/reports/sage-sr-diagnostic-report-actions"
import type { SageSrDiagnosticReportContent } from "@/lib/assessment-summary/load-sage-sr-diagnostic-report"
import type { DocumentPage } from "@/lib/documents/kinds"
import {
  SAGE_SR_BACKGROUND,
  SAGE_SR_BACKGROUND_PARTS,
  SAGE_SR_WORDS,
} from "@/lib/reports/sage-sr-sections"
import { documentPaperClass, statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"
import { asTyped, titleWords } from "@/lib/ui/title-words"

function FieldCaption({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-medium tracking-wide text-muted-foreground/80 uppercase">
      {children}
    </p>
  )
}

/**
 * Editable draft view for a SAGE-SR Diagnostic Report. Every prose field the
 * read-only view renders is editable via DocumentTextField (not Tiptap) — the
 * content is already structured as discrete paragraphs, and Ben's instruction
 * was metadata-only / no letter style. Only fields present in the generated
 * content are offered; null sections stay omitted rather than becoming blank
 * authoring slots.
 */
export function SageSrDiagnosticReportEditor({
  page,
  title,
  initialContent,
  cancelHref,
}: {
  page: DocumentPage
  title: string
  initialContent: SageSrDiagnosticReportContent
  cancelHref: string
}) {
  const [content, setContent] = useState<SageSrDiagnosticReportContent>(initialContent)
  const { locked, ...draft } = useDraftWords(page, content, (on, now, known) =>
    saveSageDiagnosticReportWords(on, JSON.stringify(now), known.map((words) => JSON.stringify(words)))
  )

  return (
    <div className="space-y-6">

      <DraftWordsBody locked={locked}>
      <div className={`rounded-xl border ${documentPaperClass} p-8 shadow-sm`}>
        <article className={`report-document mx-auto max-w-3xl space-y-6 ${documentPaperClass} text-foreground`}>
          <h2 className="text-lg font-semibold">{titleWords(asTyped(title))}</h2>
          {initialContent.introduction !== null ? (
            <div>
              <FieldCaption>Introduction</FieldCaption>
              <DocumentTextField
                value={content.introduction ?? ""}
                onChange={(introduction) =>
                  setContent((current) => ({ ...current, introduction }))
                }
                label="Introduction"
              />
            </div>
          ) : null}
          <div>
            <FieldCaption>Exclusion clause</FieldCaption>
            <div className={cn("rounded-lg p-4 text-sm", statusColours.attention.soft)}>
              <DocumentTextField
                value={content.exclusionClause}
                onChange={(exclusionClause) =>
                  setContent((current) => ({ ...current, exclusionClause }))
                }
                label="Exclusion clause"
                kind="attention"
              />
            </div>
          </div>
          {content.background ? (
            <div className="space-y-2">
              <h3 className="font-medium">{titleWords(SAGE_SR_WORDS.background)}</h3>
              {SAGE_SR_BACKGROUND_PARTS.map((field) => {
                if (initialContent.background?.[field] == null) return null
                return (
                  <div key={field}>
                    <FieldCaption>{SAGE_SR_BACKGROUND[field]}</FieldCaption>
                    <DocumentTextField
                      value={content.background?.[field] ?? ""}
                      onChange={(next) =>
                        setContent((current) => ({
                          ...current,
                          background: current.background
                            ? { ...current.background, [field]: next }
                            : current.background,
                        }))
                      }
                      kind="note"
                      label={SAGE_SR_BACKGROUND[field]}
                    />
                  </div>
                )
              })}
            </div>
          ) : null}
          <div className="space-y-2">
            <h3 className="font-medium">{titleWords(SAGE_SR_WORDS.core)}</h3>
            {initialContent.core.alertsSentence ? (
              <div>
                <FieldCaption>Alerts</FieldCaption>
                <DocumentTextField
                  value={content.core.alertsSentence ?? ""}
                  onChange={(alertsSentence) =>
                    setContent((current) => ({
                      ...current,
                      core: { ...current.core, alertsSentence },
                    }))
                  }
                  kind="alert"
                  label="Alerts"
                />
              </div>
            ) : null}
            {content.core.paragraphs.map((paragraph, index) => (
              <div key={paragraph.diagnosis}>
                <FieldCaption>{paragraph.diagnosis}</FieldCaption>
                <DocumentTextField
                  value={paragraph.paragraph}
                  onChange={(next) =>
                    setContent((current) => ({
                      ...current,
                      core: {
                        ...current.core,
                        paragraphs: current.core.paragraphs.map((item, i) =>
                          i === index ? { ...item, paragraph: next } : item
                        ),
                      },
                    }))
                  }
                  kind="note"
                  label={paragraph.diagnosis}
                />
              </div>
            ))}
            {initialContent.core.furtherEvaluationSentence ? (
              <div>
                <FieldCaption>Further evaluation</FieldCaption>
                <DocumentTextField
                  value={content.core.furtherEvaluationSentence ?? ""}
                  onChange={(furtherEvaluationSentence) =>
                    setContent((current) => ({
                      ...current,
                      core: { ...current.core, furtherEvaluationSentence },
                    }))
                  }
                  kind="note"
                  label="Further evaluation"
                />
              </div>
            ) : null}
            {initialContent.core.absentOrMinimalSentence ? (
              <div>
                <FieldCaption>Absent or minimal</FieldCaption>
                <DocumentTextField
                  value={content.core.absentOrMinimalSentence ?? ""}
                  onChange={(absentOrMinimalSentence) =>
                    setContent((current) => ({
                      ...current,
                      core: { ...current.core, absentOrMinimalSentence },
                    }))
                  }
                  kind="note"
                  label="Absent or minimal"
                />
              </div>
            ) : null}
          </div>
          {content.personality ? (
            <div className="space-y-2">
              <h3 className="font-medium">{titleWords(SAGE_SR_WORDS.personality)}</h3>
              {content.personality.paragraphs.map((paragraph, index) => (
                <div key={paragraph.disorder}>
                  <FieldCaption>{paragraph.disorder}</FieldCaption>
                  <DocumentTextField
                    value={paragraph.paragraph}
                    onChange={(next) =>
                      setContent((current) => ({
                        ...current,
                        personality: current.personality
                          ? {
                              ...current.personality,
                              paragraphs: current.personality.paragraphs.map(
                                (item, i) =>
                                  i === index
                                    ? { ...item, paragraph: next }
                                    : item
                              ),
                            }
                          : current.personality,
                      }))
                    }
                    kind="note"
                    label={paragraph.disorder}
                  />
                </div>
              ))}
              {initialContent.personality?.belowThresholdSentence ? (
                <div>
                  <FieldCaption>Below threshold</FieldCaption>
                  <DocumentTextField
                    value={content.personality.belowThresholdSentence ?? ""}
                    onChange={(belowThresholdSentence) =>
                      setContent((current) => ({
                        ...current,
                        personality: current.personality
                          ? { ...current.personality, belowThresholdSentence }
                          : current.personality,
                      }))
                    }
                    kind="note"
                    label="Below threshold"
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </article>
      </div>
      </DraftWordsBody>

      <DraftWordsRow {...draft} page={page} cancelHref={cancelHref} />
    </div>
  )
}
