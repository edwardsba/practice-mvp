"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { ClientCollectionNotice } from "@/components/assessments/client-collection-notice"
import { ClientThankYou } from "@/components/assessments/client-thank-you"
import { AssessmentFormCore } from "@/components/assessments/form/assessment-form-core"
import { SectionProgressChips } from "@/components/shared/section-progress-chips"
import { SectionNumberBadge } from "@/components/shared/section-status-pill"
import { Button } from "@/components/ui/button"
import {
  isOnePageClientLayout,
  type ClientFormLayout,
} from "@/lib/assessments/client-layout"
import {
  applyClientVisitSectionStatuses,
  countVisibleUnansweredQuestions,
  markClientSectionVisited,
} from "@/lib/assessments/client-section-status"
import {
  applyConditionPrefills,
  dismissConditionPrefillHint,
  emptyConditionPrefillState,
  sectionStatuses,
  showSectionProgressBar,
  validateAnswers,
  type ConditionPrefillState,
  type FormAnswers,
  type FormElement,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import { UNGROUPED_SECTION_KEY } from "@/lib/assessments/section-presentation"
import { problemBorderClass } from "@/lib/ui/status-colours"
import { useScrollCurrentSection } from "@/lib/ui/use-scroll-current-section"
import { cn } from "@/lib/utils"

type SubmitResponse = {
  success?: boolean
  error?: string
  fieldErrors?: FormValidationError[]
}

export function ClientAssessmentForm({
  token,
  practiceName,
  assessmentName,
  introText,
  clientLayout = "paged",
  elements,
}: {
  token: string
  practiceName: string
  assessmentName: string
  introText: string
  assessmentCode?: string
  clientLayout?: ClientFormLayout
  clientId?: string
  instanceId?: string
  elements: FormElement[]
}) {
  const isOnePage = isOnePageClientLayout(clientLayout)

  const initialApplied = useMemo(
    () => applyConditionPrefills(elements, {}, emptyConditionPrefillState()),
    [elements]
  )
  const [answers, setAnswers] = useState<FormAnswers>(initialApplied.answers)
  const [conditionPrefill, setConditionPrefill] =
    useState<ConditionPrefillState>(initialApplied.state)
  const [errors, setErrors] = useState<FormValidationError[]>([])
  const [banner, setBanner] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [sectionIndex, setSectionIndex] = useState(0)

  const baseSections = useMemo(() => {
    // Client forms (CP-10): left = every visible unanswered question, not only required.
    return sectionStatuses(elements, answers, new Set()).map((section) => ({
      ...section,
      left: countVisibleUnansweredQuestions(
        elements,
        answers,
        section.groupLabel
      ),
    }))
  }, [elements, answers])

  const [visitedSectionKeys, setVisitedSectionKeys] = useState<string[]>(() =>
    isOnePage && baseSections[0]?.groupLabel ? [baseSections[0].groupLabel] : []
  )

  const conditionHintKeys = useMemo(
    () => new Set(conditionPrefill.hintKeys),
    [conditionPrefill.hintKeys]
  )
  const showProgress = useMemo(
    () => showSectionProgressBar(elements),
    [elements]
  )

  const stickyHeaderRef = useRef<HTMLDivElement | null>(null)
  const sectionIdAt = useCallback(
    (index: number) => {
      const section = baseSections[index]
      return section ? `section-${section.letter}` : ""
    },
    [baseSections]
  )

  const handleScrollIndexChange = useCallback(
    (nextIndex: number, prevIndex: number) => {
      const prevGroup = baseSections[prevIndex]?.groupLabel
      const nextGroup = baseSections[nextIndex]?.groupLabel
      setVisitedSectionKeys((prev) => {
        let next = markClientSectionVisited(prev, prevGroup)
        next = markClientSectionVisited(next, nextGroup)
        return next
      })
    },
    [baseSections]
  )

  const {
    currentIndex: scrollCurrentIndex,
    pinCurrent,
    remeasure,
  } = useScrollCurrentSection({
    sectionCount: isOnePage ? baseSections.length : 0,
    sectionIdAt,
    headerRef: stickyHeaderRef,
    onIndexChange: isOnePage ? handleScrollIndexChange : undefined,
  })

  useEffect(() => {
    if (!isOnePage) return
    requestAnimationFrame(() => remeasure())
  }, [isOnePage, answers, remeasure])

  const activeIndex = isOnePage ? scrollCurrentIndex : sectionIndex
  const safeIndex = Math.min(
    Math.max(activeIndex, 0),
    Math.max(baseSections.length - 1, 0)
  )
  const currentBase = baseSections[safeIndex] ?? null
  const sections = useMemo(
    () =>
      applyClientVisitSectionStatuses(baseSections, {
        currentGroupLabel: currentBase?.groupLabel ?? null,
        visitedGroupLabels: new Set(visitedSectionKeys),
      }),
    [baseSections, currentBase?.groupLabel, visitedSectionKeys]
  )
  const currentSection = sections[safeIndex] ?? null
  const isFirst = safeIndex <= 0
  const isLast = safeIndex >= sections.length - 1

  function updateAnswers(next: FormAnswers, touchedKey?: string) {
    const dismissed = touchedKey
      ? dismissConditionPrefillHint(conditionPrefill, touchedKey)
      : conditionPrefill
    const applied = applyConditionPrefills(elements, next, dismissed)
    setAnswers(applied.answers)
    setConditionPrefill(applied.state)
    if (isOnePage && touchedKey) {
      const touchedGroup = elements.find(
        (el) => el.elementKey === touchedKey
      )?.groupLabel
      if (touchedGroup) {
        setVisitedSectionKeys((prev) =>
          markClientSectionVisited(prev, touchedGroup)
        )
      }
    }
    if (errors.length > 0) {
      setErrors(validateAnswers(elements, applied.answers))
    }
  }

  function findTouchedKey(next: FormAnswers): string | undefined {
    return elements.find((el) => {
      const before = answers[el.elementKey] ?? []
      const after = next[el.elementKey] ?? []
      if (before.length !== after.length) return true
      return before.some((value, index) => value !== after[index])
    })?.elementKey
  }

  function goToSection(index: number) {
    const leaving = baseSections[safeIndex]
    const target = baseSections[index]
    setBanner(null)
    setErrors([])

    if (isOnePage) {
      setVisitedSectionKeys((prev) => {
        let next = markClientSectionVisited(prev, leaving?.groupLabel)
        next = markClientSectionVisited(next, target?.groupLabel)
        return next
      })
      pinCurrent(index)
      if (target) {
        document
          .getElementById(`section-${target.letter}`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" })
      }
      requestAnimationFrame(() => remeasure())
      return
    }

    setVisitedSectionKeys((prev) =>
      markClientSectionVisited(prev, leaving?.groupLabel)
    )
    setSectionIndex(index)
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" })
    })
  }

  async function handleSend() {
    setBanner(null)
    const fieldErrors = validateAnswers(elements, answers)
    if (fieldErrors.length > 0) {
      setErrors(fieldErrors)
      setBanner(
        `${fieldErrors.length} question${fieldErrors.length === 1 ? "" : "s"} still need an answer`
      )
      const firstKey = fieldErrors[0]?.elementKey
      if (!isOnePage) {
        const sectionWithError = sections.findIndex((section) =>
          elements.some(
            (el) =>
              el.groupLabel === section.groupLabel &&
              el.elementKey === firstKey
          )
        )
        if (sectionWithError >= 0) {
          setSectionIndex(sectionWithError)
        }
      }
      requestAnimationFrame(() => {
        document
          .getElementById(`question-${firstKey}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/assessments/submit-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answers }),
      })
      const data = (await response.json()) as SubmitResponse
      if (!response.ok || !data.success) {
        setBanner(data.error ?? "Couldn't send. Try again.")
        if (data.fieldErrors?.length) {
          setErrors(data.fieldErrors)
        }
        return
      }
      setSubmitted(true)
    } catch {
      setBanner("Couldn't send. Try again.")
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return <ClientThankYou practiceName={practiceName} />
  }

  const ungrouped = currentSection?.groupLabel === UNGROUPED_SECTION_KEY
  const singleSection = sections.length === 1

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 pb-16">
      <header className="mb-6 space-y-3">
        <p className="text-sm text-muted-foreground">{practiceName}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {assessmentName}
        </h1>
        {introText.trim() ? (
          <p className="text-base leading-relaxed text-muted-foreground">
            {introText}
          </p>
        ) : null}
        <ClientCollectionNotice />
      </header>

      {showProgress && sections.length > 0 ? (
        <div
          ref={stickyHeaderRef}
          className="sticky top-0 z-20 -mx-4 border-b bg-background/95 px-4 py-3 backdrop-blur"
        >
          <SectionProgressChips
            sections={sections}
            onSelect={(section) => {
              const index = sections.findIndex(
                (s) => s.groupLabel === section.groupLabel
              )
              if (index >= 0) goToSection(index)
            }}
          />
        </div>
      ) : null}

      {isOnePage ? (
        <div className="mt-4 space-y-4">
          {sections.map((section) => {
            const sectionUngrouped =
              section.groupLabel === UNGROUPED_SECTION_KEY
            return (
              <section
                key={section.groupLabel || "ungrouped"}
                id={`section-${section.letter}`}
                className="scroll-mt-20 space-y-5 rounded-lg border bg-card p-4"
              >
                {sectionUngrouped || singleSection ? null : (
                  <div className="flex items-center gap-3">
                    <SectionNumberBadge section={section} />
                    <h2 className="flex-1 text-base font-semibold">
                      {section.title}
                    </h2>
                  </div>
                )}
                {section.status === "skipped" ? (
                  <p className="text-sm text-muted-foreground">
                    Not asked, because of an earlier answer.
                  </p>
                ) : (
                  <AssessmentFormCore
                    elements={elements}
                    groupLabel={
                      sectionUngrouped ? undefined : section.groupLabel
                    }
                    answers={answers}
                    onAnswersChange={(next) =>
                      updateAnswers(next, findTouchedKey(next))
                    }
                    errors={errors}
                    disabled={loading}
                    listPresentation="cards"
                    subgroupAsCards={false}
                    disableIndent
                    conditionHintKeys={conditionHintKeys}
                  />
                )}
              </section>
            )
          })}
        </div>
      ) : currentSection ? (
        <section
          className="mt-4 space-y-4"
          id={`section-${currentSection.letter}`}
        >
          {ungrouped || singleSection ? null : (
            <div className="flex items-center gap-3">
              <SectionNumberBadge section={currentSection} />
              <h2 className="flex-1 text-sm font-semibold">
                {currentSection.title}
              </h2>
            </div>
          )}
          {currentSection.status === "skipped" ? (
            <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
              Not asked, because of an earlier answer.
            </p>
          ) : (
            <AssessmentFormCore
              elements={elements}
              groupLabel={ungrouped ? undefined : currentSection.groupLabel}
              answers={answers}
              onAnswersChange={(next) =>
                updateAnswers(next, findTouchedKey(next))
              }
              errors={errors}
              disabled={loading}
              listPresentation="cards"
              subgroupAsCards
              conditionHintKeys={conditionHintKeys}
            />
          )}
        </section>
      ) : null}

      {banner ? (
        <p
          className={cn(
            "mt-4 rounded-md border px-3 py-2 text-sm text-destructive",
            problemBorderClass
          )}
          role="alert"
        >
          {banner}
        </p>
      ) : null}

      {isOnePage ? (
        <div className="mt-6">
          <Button
            type="button"
            className="min-h-11 w-full"
            disabled={loading}
            onClick={() => void handleSend()}
          >
            {loading ? "Submitting…" : "Submit"}
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 flex-1"
            disabled={loading || isFirst}
            onClick={() => goToSection(safeIndex - 1)}
          >
            Back
          </Button>
          {isLast ? (
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={loading}
              onClick={() => void handleSend()}
            >
              {loading ? "Submitting…" : "Submit"}
            </Button>
          ) : (
            <Button
              type="button"
              className="min-h-11 flex-1"
              disabled={loading}
              onClick={() => goToSection(safeIndex + 1)}
            >
              Next
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
