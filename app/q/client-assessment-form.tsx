"use client"

import { FormCard } from "@/components/shared/section-card"
import { SUBMITTING } from "@/lib/ui/message-words"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { AgreementBody } from "@/components/agreement/agreement-body"
import { ClientThankYou } from "@/components/assessments/client-thank-you"
import { AssessmentFormCore } from "@/components/assessments/form/assessment-form-core"
import { AssessmentHeader } from "@/components/assessments/form/assessment-header"
import { AssessmentInstructions } from "@/components/assessments/form/assessment-instructions"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import type { ClientFormAgreement } from "@/lib/assessments/load-client-form"
import type { BatteryNavContext } from "@/lib/assessments/battery-nav"
import { clientPrimarySubmitLabel } from "@/lib/assessments/client-submit-label"
import {
  DATE_OF_BIRTH_FUTURE_ERROR,
  dateOfBirthIsFuture,
  dateOfBirthNeedsCheck,
  markUnchangedOnFileAnswers,
} from "@/lib/assessments/intake-prefill"
import { todayDateString } from "@/lib/dates/practice-time"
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
import { formatDate } from "@/lib/dates/format"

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
  intakeOnFile,
  agreement,
  batteryNav,
  clientDateOfBirth = null,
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
  intakeOnFile?: {
    medicareLabel: string | null
    ndisLabel: string | null
    dateOfBirth: string | null
  }
  agreement?: ClientFormAgreement
  batteryNav?: BatteryNavContext
  clientDateOfBirth?: string | null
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
  const [medicareChanged, setMedicareChanged] = useState(false)
  const [ndisChanged, setNdisChanged] = useState(false)
  const confirmedDob = useRef(new Set<string>())
  const [dobPrompt, setDobPrompt] = useState<{
    value: string
    submitAfter: boolean
  } | null>(null)
  const dobKept = useRef(false)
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

  const onFileAnsweredKeys = useMemo(() => {
    const keys = new Set<string>()
    if (intakeOnFile?.medicareLabel && !medicareChanged) {
      keys.add("in_medicare_number")
      keys.add("in_medicare_irn")
      keys.add("in_medicare_expiry")
    }
    if (intakeOnFile?.ndisLabel && !ndisChanged) {
      keys.add("in_ndis_number")
    }
    return keys
  }, [intakeOnFile?.medicareLabel, intakeOnFile?.ndisLabel, medicareChanged, ndisChanged])

  const baseSections = useMemo(() => {
    return sectionStatuses(elements, answers, new Set()).map((section) => ({
      ...section,
      letter: letterByGroup.get(section.groupLabel) ?? section.letter,
      title: titleByGroup.get(section.groupLabel) ?? section.title,
      // Client forms (CP-10): left = every visible unanswered question, not only required.
      left: countVisibleUnansweredQuestions(
        elements,
        answers,
        section.groupLabel,
        onFileAnsweredKeys
      ),
    }))
  }, [elements, answers, letterByGroup, titleByGroup, onFileAnsweredKeys])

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
      const nextErrors = withRequiredQuestionErrors(
        validateAnswers(elements, applied.answers)
      ).filter((error) => error.elementKey !== "in_date_of_birth" || error.message !== DATE_OF_BIRTH_FUTURE_ERROR)
      const future = dateOfBirthIsFuture(
        applied.answers.in_date_of_birth?.[0] ?? "",
        todayDateString()
      )
        ? {
            elementKey: "in_date_of_birth",
            message: DATE_OF_BIRTH_FUTURE_ERROR,
          }
        : null
      setErrors(future ? [...nextErrors, future] : nextErrors)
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

  function dobCheck(value: string) {
    if (!elements.some((el) => el.elementKey === "in_date_of_birth")) {
      return null
    }
    if (confirmedDob.current.has(value.trim())) return null
    return dateOfBirthNeedsCheck(
      value,
      intakeOnFile?.dateOfBirth ?? null,
      todayDateString()
    )
  }

  function futureDobError(
    value: string
  ): FormValidationError | null {
    if (!elements.some((el) => el.elementKey === "in_date_of_birth")) {
      return null
    }
    if (!dateOfBirthIsFuture(value, todayDateString())) return null
    return {
      elementKey: "in_date_of_birth",
      message: DATE_OF_BIRTH_FUTURE_ERROR,
    }
  }

  function restoreOnFileDateOfBirth() {
    const held = intakeOnFile?.dateOfBirth?.trim()
    if (!held) return
    updateAnswers(
      { ...answers, in_date_of_birth: [held] },
      "in_date_of_birth"
    )
  }

  function onDateOfBirthBlur(value: string) {
    const future = futureDobError(value)
    if (future) {
      setErrors((current) => [
        ...current.filter((error) => error.elementKey !== "in_date_of_birth"),
        future,
      ])
      return
    }
    const reason = dobCheck(value)
    if (reason) {
      setDobPrompt({ value: value.trim(), submitAfter: false })
    }
  }

  function answersForSubmit(): FormAnswers {
    return markUnchangedOnFileAnswers(answers, {
      medicareOnFile: Boolean(intakeOnFile?.medicareLabel),
      medicareChanged,
      ndisOnFile: Boolean(intakeOnFile?.ndisLabel),
      ndisChanged,
    })
  }

  async function handleSend() {
    const dob = answers.in_date_of_birth?.[0] ?? ""
    const future = futureDobError(dob)
    if (future) {
      const fieldErrors = withRequiredQuestionErrors(
        validateAnswers(elements, answers)
      )
      const combined = [
        future,
        ...fieldErrors.filter(
          (error) => error.elementKey !== "in_date_of_birth"
        ),
      ]
      setErrors(combined)
      setSubmitError(
        fieldErrors.length > 0
          ? requiredAnswerCountMessage(fieldErrors.length)
          : null
      )
      scrollAndFocusQuestion("in_date_of_birth")
      return
    }
    const reason = dobCheck(dob)
    if (reason) {
      setDobPrompt({ value: dob.trim(), submitAfter: true })
      return
    }
    await sendAnswers()
  }

  async function sendAnswers() {
    setSubmitError(null)
    const fieldErrors = withRequiredQuestionErrors(
      validateAnswers(elements, answers)
    )
    const future = futureDobError(answers.in_date_of_birth?.[0] ?? "")
    if (future) fieldErrors.unshift(future)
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
        body: JSON.stringify({
          stepId,
          answers: answersForSubmit(),
          ...(agreement
            ? { agreementVersionId: agreement.versionId }
            : {}),
        }),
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
  const answerableCount = elements.filter(
    (element) => element.elementType !== "note"
  ).length
  const countLine =
    errors.length > 0
      ? answerableCount <= 1
        ? null
        : requiredAnswerCountMessage(errors.length)
      : submitError
  const hasLaterStep = Boolean(
    batteryNav?.isBatteryStep && !batteryNav.isLastInBattery
  )
  const primaryLabel = clientPrimarySubmitLabel(hasLaterStep)

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 pb-16">
      <div className="mb-6 space-y-3">
        <AssessmentHeader
          variant="client"
          practiceName={practiceName}
          title={assessmentName}
          headingRef={headingRef}
        />
        {agreement ? (
          <p className="text-sm text-muted-foreground">
            Version {agreement.versionNumber}
            {agreement.isDraft ? " · Draft, for testing only" : null}
          </p>
        ) : null}
        <AssessmentInstructions instructions={introText} />
      </div>

      {agreement ? (
        <div className="mb-6">
          <AgreementBody blocks={agreement.blocks} />
        </div>
      ) : null}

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
            const key = section.groupLabel || "ungrouped"
            const id = `section-${section.letter}`
            const body = (
              <>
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
                    medicareOnFile={
                      medicareChanged ? null : intakeOnFile?.medicareLabel
                    }
                    ndisOnFile={ndisChanged ? null : intakeOnFile?.ndisLabel}
                    onChangeMedicare={() => setMedicareChanged(true)}
                    onChangeNdis={() => setNdisChanged(true)}
                    onDateBlur={(_key, value) => onDateOfBirthBlur(value)}
                    clientDateOfBirth={clientDateOfBirth}
                  />
                )}
              </>
            )
            return singleSection ? (
              <section key={key} id={id} className="scroll-mt-20 space-y-5">
                {body}
              </section>
            ) : (
              <FormCard key={key} as="section" id={id} spacing="section">
                {body}
              </FormCard>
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
            <FormCard>
              <p className="text-sm text-muted-foreground">
                Not asked, because of an earlier answer.
              </p>
            </FormCard>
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
              medicareOnFile={
                medicareChanged ? null : intakeOnFile?.medicareLabel
              }
              ndisOnFile={ndisChanged ? null : intakeOnFile?.ndisLabel}
              onChangeMedicare={() => setMedicareChanged(true)}
              onChangeNdis={() => setNdisChanged(true)}
              onDateBlur={(_key, value) => onDateOfBirthBlur(value)}
              clientDateOfBirth={clientDateOfBirth}
            />
          )}
        </section>
      ) : null}

      <ConfirmDialog
        open={dobPrompt != null}
        onOpenChange={(open) => {
          if (!open) {
            if (!dobKept.current) restoreOnFileDateOfBirth()
            dobKept.current = false
            setDobPrompt(null)
          }
        }}
        title="Change your date of birth?"
        description={`We have ${formatDate(intakeOnFile?.dateOfBirth) || intakeOnFile?.dateOfBirth || ""} on file. You've entered ${formatDate(dobPrompt?.value) || dobPrompt?.value || ""}.`}
        confirmLabel="Change date"
        cancelLabel="Don't change date"
        tone="default"
        onConfirm={() => {
          dobKept.current = true
          if (dobPrompt) confirmedDob.current.add(dobPrompt.value)
          const shouldSubmit = dobPrompt?.submitAfter === true
          setDobPrompt(null)
          if (shouldSubmit) void sendAnswers()
        }}
      />

      <div className="mt-6 border-t pt-4">
        {isOnePage ? (
          <ButtonRow
            pending={loading}
            error={loading ? null : countLine}
            main={
              <Button
                kind="main"
                type="button"
                pending={loading}
                pendingWords={SUBMITTING}
                onClick={() => void handleSend()}
              >
                {primaryLabel}
              </Button>
            }
          />
        ) : isLast ? (
          <ButtonRow
            pending={loading}
            error={loading ? null : countLine}
            main={
              <Button
                kind="main"
                type="button"
                pending={loading}
                pendingWords={SUBMITTING}
                onClick={() => void handleSend()}
              >
                {primaryLabel}
              </Button>
            }
            secondary={
              isFirst ? undefined : (
                <Button
                  kind="secondary"
                  type="button"
                  disabled={loading}
                  onClick={handleBack}
                >
                  Back
                </Button>
              )
            }
          />
        ) : (
          <ButtonRow
            pending={loading}
            error={loading ? null : countLine}
            main={
              <Button kind="main" type="button" onClick={handleNext}>
                Next
              </Button>
            }
            secondary={
              isFirst ? undefined : (
                <Button
                  kind="secondary"
                  type="button"
                  disabled={loading}
                  onClick={handleBack}
                >
                  Back
                </Button>
              )
            }
          />
        )}
        {agreement ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Not ready to accept? Contact the practice before your appointment.
          </p>
        ) : null}
      </div>
    </div>
  )
}
