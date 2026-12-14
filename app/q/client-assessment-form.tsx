"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { ClientThankYou } from "@/components/assessments/client-thank-you"
import { AssessmentFormCore } from "@/components/assessments/form/assessment-form-core"
import { AssessmentHeader } from "@/components/assessments/form/assessment-header"
import { AssessmentInstructions } from "@/components/assessments/form/assessment-instructions"
import { FormActions } from "@/components/assessments/form/form-actions"
import { SectionProgressChips } from "@/components/shared/section-progress-chips"
import { SectionNumberBadge } from "@/components/shared/section-status-pill"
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
  SUBMIT_SEND_FAILED_MESSAGE,
  requiredAnswerCountMessage,
  scrollAndFocusQuestion,
  validateAnswersInGroup,
  withRequiredQuestionErrors,
} from "@/lib/assessments/client-form-shared"
import {
  applyConditionPrefills,
  dismissConditionPrefillHint,
  emptyConditionPrefillState,
  sectionStatuses,
  showSectionProgressBar,
  validateAnswers,
  visibleElementKeys,
  type ConditionPrefillState,
  type FormAnswers,
  type FormElement,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import { assignQuestionNumbers } from "@/lib/assessments/question-numbers"
import { practitionerSectionLabels } from "@/lib/assessments/practitioner-section-letters"
import { UNGROUPED_SECTION_KEY } from "@/lib/assessments/section-presentation"
import { useScrollCurrentSection } from "@/lib/ui/use-scroll-current-section"
import { useScrollToTopOnMount } from "@/lib/ui/use-scroll-to-top-on-mount"

type SubmitResponse = {
  success?: boolean
  next?: boolean
  reload?: boolean
  error?: string
  fieldErrors?: FormValidationError[]
}

/**
 * Client form template (AT-16) — Background questionnaire and future client forms.
 */
export function ClientAssessmentForm({
  stepId,
  practiceName,
  assessmentName,
  introText,
  clientLayout = "paged",
  elements,
  initialAnswers,
}: {
  stepId: string
  practiceName: string
  assessmentName: string
  introText: string
  assessmentCode?: string
  clientLayout?: ClientFormLayout
  clientId?: string
  instanceId?: string
  elements: FormElement[]
  initialAnswers?: FormAnswers
}) {
  const router = useRouter()
  const headingRef = useRef<HTMLHeadingElement>(null)
  useScrollToTopOnMount(headingRef)
  const isOnePage = isOnePageClientLayout(clientLayout)

  const initialApplied = useMemo(
    () =>
      applyConditionPrefills(
        elements,
        initialAnswers ?? {},
        emptyConditionPrefillState()
      ),
    [elements, initialAnswers]
  )
  const [answers, setAnswers] = useState<FormAnswers>(initialApplied.answers)
  const [conditionPrefill, setConditionPrefill] =
    useState<ConditionPrefillState>(initialApplied.state)
  const [errors, setErrors] = useState<FormValidationError[]>([])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [sectionIndex, setSectionIndex] = useState(0)
  const [dirty, setDirty] = useState(false)
  const dirtyRef = useRef(false)

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!dirtyRef.current) return
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [])

  const questionNumbers = useMemo(
    () => assignQuestionNumbers(elements, visibleElementKeys(elements, answers)),
    [elements, answers]
  )
  const at10Sections = useMemo(
    () => practitionerSectionLabels(elements),
    [elements]
  )
  const letterByGroup = useMemo(() => {
    const map = new Map<string, string>()
    for (const section of at10Sections) {
      map.set(section.groupLabel, section.letter)
    }
    return map
  }, [at10Sections])
  const titleByGroup = useMemo(() => {
    const map = new Map<string, string>()
    for (const section of at10Sections) {
      map.set(section.groupLabel, section.title)
    }
    return map
  }, [at10Sections])

  const baseSections = useMemo(() => {
    return sectionStatuses(elements, answers, new Set()).map((section) => ({
      ...section,
      letter: letterByGroup.get(section.groupLabel) ?? section.letter,
      title: titleByGroup.get(section.groupLabel) ?? section.title,
      // Client forms (CP-10): left = every visible unanswered question, not only required.
      left: countVisibleUnansweredQuestions(
        elements,
        answers,
        section.groupLabel
      ),
    }))
  }, [elements, answers, letterByGroup, titleByGroup])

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
    setDirty(true)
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
      setErrors(
        withRequiredQuestionErrors(validateAnswers(elements, applied.answers))
      )
    }
    if (submitError) setSubmitError(null)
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
    setSubmitError(null)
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

  function showFieldErrors(fieldErrors: FormValidationError[]) {
    setErrors(fieldErrors)
    setSubmitError(requiredAnswerCountMessage(fieldErrors.length))
    const firstKey = fieldErrors[0]?.elementKey
    if (firstKey) scrollAndFocusQuestion(firstKey)
  }

  function handleNext() {
    if (!currentSection) return
    const fieldErrors = withRequiredQuestionErrors(
      validateAnswersInGroup(elements, answers, currentSection.groupLabel)
    )
    if (fieldErrors.length > 0) {
      showFieldErrors(fieldErrors)
      return
    }
    setErrors([])
    setSubmitError(null)
    goToSection(safeIndex + 1)
  }

  function handleBack() {
    setErrors([])
    setSubmitError(null)
    goToSection(safeIndex - 1)
  }

  async function handleSend() {
    setSubmitError(null)
    const fieldErrors = withRequiredQuestionErrors(
      validateAnswers(elements, answers)
    )
    if (fieldErrors.length > 0) {
      if (!isOnePage) {
        const firstKey = fieldErrors[0]?.elementKey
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
      showFieldErrors(fieldErrors)
      return
    }

    setErrors([])
    setLoading(true)
    try {
      const response = await fetch("/api/assessments/submit-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stepId, answers }),
      })
      const data = (await response.json()) as SubmitResponse
      if (data.reload) {
        router.replace("/q")
        router.refresh()
        return
      }
      if (!response.ok || !data.success) {
        if (data.fieldErrors?.length) {
          setErrors(withRequiredQuestionErrors(data.fieldErrors))
          setSubmitError(requiredAnswerCountMessage(data.fieldErrors.length))
        } else {
          setSubmitError(data.error?.trim() || SUBMIT_SEND_FAILED_MESSAGE)
        }
        return
      }
      setDirty(false)
      dirtyRef.current = false
      if (data.next) {
        router.replace("/q")
        router.refresh()
        return
      }
      setSubmitted(true)
    } catch {
      setSubmitError(SUBMIT_SEND_FAILED_MESSAGE)
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return <ClientThankYou practiceName={practiceName} />
  }

  const ungrouped = currentSection?.groupLabel === UNGROUPED_SECTION_KEY
  const singleSection = sections.length === 1
  const countLine =
    errors.length > 0 ? requiredAnswerCountMessage(errors.length) : submitError

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 pb-16">
      <div className="mb-6 space-y-3">
        <AssessmentHeader
          variant="client"
          practiceName={practiceName}
          title={assessmentName}
          headingRef={headingRef}
        />
        <AssessmentInstructions instructions={introText} />
      </div>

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
                    subgroupAsCards
                    questionNumbers={questionNumbers}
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
              questionNumbers={questionNumbers}
              conditionHintKeys={conditionHintKeys}
            />
          )}
        </section>
      ) : null}

      <div className="mt-6 border-t pt-4">
        {isOnePage ? (
          <FormActions
            errorMessage={loading ? null : countLine}
            primaryLabel="Submit"
            primaryPendingLabel="Submitting…"
            pending={loading}
            onPrimary={() => void handleSend()}
          />
        ) : isLast ? (
          <FormActions
            errorMessage={loading ? null : countLine}
            primaryLabel="Submit"
            primaryPendingLabel="Submitting…"
            pending={loading}
            onPrimary={() => void handleSend()}
            secondaryLabel="Back"
            onSecondary={isFirst ? undefined : handleBack}
            secondaryDisabled={loading || isFirst}
          />
        ) : (
          <FormActions
            errorMessage={loading ? null : countLine}
            primaryLabel="Next"
            pending={loading}
            onPrimary={handleNext}
            secondaryLabel="Back"
            onSecondary={isFirst ? undefined : handleBack}
            secondaryDisabled={loading || isFirst}
          />
        )}
      </div>
    </div>
  )
}
