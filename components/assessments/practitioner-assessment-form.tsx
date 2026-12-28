"use client"

import { SUBMITTING } from "@/lib/ui/message-words"

import { unstable_rethrow, useRouter } from "next/navigation"
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
} from "react"

import { AssessmentDetailsCard } from "@/components/assessments/form/assessment-details-card"
import { AssessmentFormCore } from "@/components/assessments/form/assessment-form-core"
import { AssessmentHeader } from "@/components/assessments/form/assessment-header"
import { AssessmentInstructions } from "@/components/assessments/form/assessment-instructions"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { QuestionnairePractitionerForm } from "@/components/assessments/form/questionnaire-practitioner-form"
import { ConfirmPrefilledDialog } from "@/components/shared/confirm-prefilled-dialog"
import { SectionProgressChips } from "@/components/shared/section-progress-chips"
import {
  FoldingCard,
  SectionCard,
  SectionCards,
} from "@/components/shared/section-card"
import { BackButton } from "@/components/ui/back-button"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { useBackTarget } from "@/lib/navigation/use-back-target"
import {
  prefilledConfirmDialogCopy,
  prefilledElementKeys,
  sectionStatuses,
  showSectionProgressBar,
  unansweredOptionalChoiceWarnings,
  validateAnswers,
  type FormAnswers,
  type FormElement,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import { assignQuestionNumbers } from "@/lib/assessments/question-numbers"
import {
  discardAnswersCopy,
  interpretSaveFailure,
  requiredAnswerCountMessage,
  scrollAndFocusQuestion,
  withRequiredQuestionErrors,
  SUBMIT_SEND_FAILED_MESSAGE,
} from "@/lib/assessments/practitioner-form-shared"
import { practitionerSectionLabels } from "@/lib/assessments/practitioner-section-letters"
import type { SavePractitionerAssessmentState } from "@/lib/assessments/save-practitioner-assessment"
import { UNGROUPED_SECTION_KEY } from "@/lib/assessments/section-presentation"
import { confirmWithWarningsTitle } from "@/lib/client-background/interview-warnings"
import { useScrollCurrentSection } from "@/lib/ui/use-scroll-current-section"

export function PractitionerAssessmentForm(
  props: ComponentProps<typeof PractitionerAssessmentFormInner> & {
    template?: string
    instructions?: string | null
  },
) {
  if (props.template === "questionnaire") {
    return (
      <QuestionnairePractitionerForm
        mode={props.mode}
        clientId={props.clientId}
        clientName={props.clientName}
        assessmentCode={props.assessmentCode}
        displayName={props.displayName}
        instructions={props.instructions ?? null}
        elements={props.elements}
        initialAnswers={props.initialAnswers}
        initialAssessmentDate={props.initialAssessmentDate}
        sessionNoteId={props.sessionNoteId}
        saveAction={props.saveAction}
      />
    )
  }

  return (
    <Suspense fallback={null}>
      <PractitionerAssessmentFormInner {...props} />
    </Suspense>
  )
}

/**
 * Practitioner assessment template (AT-15) — LRAMP, MSE.
 */
function PractitionerAssessmentFormInner({
  mode,
  clientId,
  clientName,
  assessmentCode,
  displayName,
  instructions = null,
  elements,
  initialAnswers,
  initialAssessmentDate,
  sessionNoteId,
  clientDateOfBirth = null,
  saveAction,
}: {
  mode: "new" | "edit"
  clientId: string
  clientName: string
  practitionerName?: string
  assessmentCode: string
  /** Nickname (AT-2). */
  displayName: string
  instructions?: string | null
  elements: FormElement[]
  initialAnswers: FormAnswers
  initialAssessmentDate: string
  sessionNoteId: string | null
  clientDateOfBirth?: string | null
  instanceId?: string | null
  saveAction: (
    prev: SavePractitionerAssessmentState,
    formData: FormData,
  ) => Promise<SavePractitionerAssessmentState>
}) {
  const page: PageRegistryKey =
    mode === "edit"
      ? "/clients/[client_id]/assessments/edit/[instance_id]"
      : "/clients/[client_id]/assessments/new/[assessment_code]"
  const navData = { clientId, clientName, assessmentCode }
  const backTarget = useBackTarget(page, navData)
  const cancelHref = backTarget?.href ?? `/clients/${clientId}/assessments`
  const router = useRouter()

  const [answers, setAnswers] = useState<FormAnswers>(initialAnswers)
  const [assessmentDate, setAssessmentDate] = useState(initialAssessmentDate)
  const [confirmedKeys, setConfirmedKeys] = useState<Set<string>>(() => {
    if (mode === "edit") {
      return new Set(elements.map((el) => el.elementKey))
    }
    return new Set()
  })
  const [errors, setErrors] = useState<FormValidationError[]>([])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [prefillDialogOpen, setPrefillDialogOpen] = useState(false)
  const [warningDialogOpen, setWarningDialogOpen] = useState(false)
  const [pendingHref, setPendingHref] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const questionNumbers = useMemo(
    () => assignQuestionNumbers(elements),
    [elements],
  )
  const at10Sections = useMemo(
    () => practitionerSectionLabels(elements),
    [elements],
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
    const statuses = sectionStatuses(elements, answers, confirmedKeys)
    return statuses.map((section) => ({
      ...section,
      letter: letterByGroup.get(section.groupLabel) ?? section.letter,
      title: titleByGroup.get(section.groupLabel) ?? section.title,
    }))
  }, [elements, answers, confirmedKeys, letterByGroup, titleByGroup])

  const stickyHeaderRef = useRef<HTMLDivElement | null>(null)
  const sectionIdAt = useCallback(
    (index: number) => {
      const section = baseSections[index]
      return section ? `section-${section.letter}` : ""
    },
    [baseSections],
  )
  const { currentIndex, pinCurrent, remeasure } = useScrollCurrentSection({
    sectionCount: baseSections.length,
    sectionIdAt,
    headerRef: stickyHeaderRef,
  })
  const sections = useMemo(
    () =>
      baseSections.map((section, index) => ({
        ...section,
        isCurrent: index === currentIndex,
      })),
    [baseSections, currentIndex],
  )
  const showProgress = useMemo(
    () => showSectionProgressBar(elements),
    [elements],
  )
  const prefilledKeys = useMemo(
    () => new Set(prefilledElementKeys(elements, answers, confirmedKeys)),
    [elements, answers, confirmedKeys],
  )
  const saveWarnings = useMemo(
    () => unansweredOptionalChoiceWarnings(elements, answers),
    [elements, answers],
  )

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {}
      const statuses = sectionStatuses(elements, initialAnswers, confirmedKeys)
      statuses.forEach((section, index) => {
        if (mode === "new") {
          initial[section.groupLabel] = index === 0
        } else {
          initial[section.groupLabel] = statuses.length === 1
        }
      })
      return initial
    },
  )

  useEffect(() => {
    requestAnimationFrame(() => remeasure())
  }, [remeasure])

  useEffect(() => {
    requestAnimationFrame(() => remeasure())
  }, [openSections, remeasure])

  function confirmElement(elementKey: string) {
    setConfirmedKeys((prev) => {
      if (prev.has(elementKey)) return prev
      const next = new Set(prev)
      next.add(elementKey)
      return next
    })
  }

  function updateAnswers(next: FormAnswers) {
    setAnswers(next)
    setDirty(true)
    if (errors.length > 0) {
      setErrors(withRequiredQuestionErrors(validateAnswers(elements, next)))
    }
    if (submitError) setSubmitError(null)
  }

  function toggleSection(groupLabel: string) {
    setOpenSections((prev) => ({
      ...prev,
      [groupLabel]: !prev[groupLabel],
    }))
    requestAnimationFrame(() => remeasure())
  }

  function openSectionAndScroll(groupLabel: string, letter: string) {
    const index = baseSections.findIndex(
      (section) => section.groupLabel === groupLabel,
    )
    if (index >= 0) pinCurrent(index)
    setOpenSections((prev) => ({ ...prev, [groupLabel]: true }))
    const el = document.getElementById(`section-${letter}`)
    el?.scrollIntoView({ behavior: "smooth", block: "start" })
    requestAnimationFrame(() => remeasure())
  }

  function requestLeave(href: string) {
    if (!dirty) {
      router.push(href)
      return
    }
    setPendingHref(href)
    setDiscardOpen(true)
  }

  function confirmDiscard() {
    setDiscardOpen(false)
    const href = pendingHref ?? cancelHref
    setPendingHref(null)
    setDirty(false)
    router.push(href)
  }

  function submitSave(finalAnswers: FormAnswers) {
    setSubmitError(null)
    setErrors([])

    const formData = new FormData()
    formData.set("answers_json", JSON.stringify(finalAnswers))
    formData.set("assessment_date", assessmentDate)
    formData.set("assessment_code", assessmentCode)
    if (sessionNoteId) formData.set("session_note_id", sessionNoteId)

    setDirty(false)

    startTransition(async () => {
      try {
        const result = await saveAction({}, formData)
        if (result?.error) {
          const interpreted = interpretSaveFailure(result)
          setSubmitError(interpreted.submitError)
          if (interpreted.fieldErrors.length > 0) {
            setErrors(interpreted.fieldErrors)
          }
          setDirty(true)
        }
      } catch (error) {
        unstable_rethrow(error)
        setSubmitError(SUBMIT_SEND_FAILED_MESSAGE)
        setDirty(true)
      }
    })
  }

  function handleSubmit() {
    const fieldErrors = withRequiredQuestionErrors(
      validateAnswers(elements, answers),
    )
    if (fieldErrors.length > 0) {
      setErrors(fieldErrors)
      setSubmitError(requiredAnswerCountMessage(fieldErrors.length))
      const errorKeys = new Set(fieldErrors.map((e) => e.elementKey))
      const nextOpen: Record<string, boolean> = { ...openSections }
      for (const section of sections) {
        const sectionHasError = elements.some(
          (el) =>
            el.groupLabel === section.groupLabel &&
            errorKeys.has(el.elementKey),
        )
        if (sectionHasError) nextOpen[section.groupLabel] = true
      }
      setOpenSections(nextOpen)
      const firstKey = fieldErrors[0]?.elementKey
      if (firstKey) scrollAndFocusQuestion(firstKey)
      return
    }

    const stillPrefilled = prefilledElementKeys(
      elements,
      answers,
      confirmedKeys,
    )
    if (stillPrefilled.length > 0) {
      setPrefillDialogOpen(true)
      return
    }

    if (saveWarnings.length > 0) {
      setWarningDialogOpen(true)
      return
    }

    submitSave(answers)
  }

  function handlePrefillGoBack() {
    setPrefillDialogOpen(false)
    const nextOpen: Record<string, boolean> = { ...openSections }
    for (const section of sections) {
      if (section.status === "to_confirm") {
        nextOpen[section.groupLabel] = true
      }
    }
    setOpenSections(nextOpen)
  }

  function handlePrefillConfirmAndSave() {
    setPrefillDialogOpen(false)
    const allKeys = new Set(confirmedKeys)
    for (const key of prefilledElementKeys(elements, answers, confirmedKeys)) {
      allKeys.add(key)
    }
    setConfirmedKeys(allKeys)
    submitSave(answers)
  }

  const prefillDialog = useMemo(() => {
    const keys = prefilledElementKeys(elements, answers, confirmedKeys)
    const badges = sections
      .filter((section) => section.status === "to_confirm")
      .map((section) => section.letter)
    return prefilledConfirmDialogCopy({
      count: keys.length,
      sectionBadges: badges,
    })
  }, [elements, answers, confirmedKeys, sections])

  const singleSection = sections.length === 1
  const countLine =
    errors.length > 0 ? requiredAnswerCountMessage(errors.length) : submitError

  return (
    <div className="pb-8">
      <div className="mb-4 space-y-3">
        <BackButton
          page={page}
          data={navData}
          isDirty={dirty}
          discardTitle="Discard your answers?"
          discardDescription="You have unsaved answers. Discard them, or keep editing."
        />
        <AssessmentHeader variant="practitioner" title={displayName} />
        <AssessmentDetailsCard
          clientName={clientName}
          assessmentDate={assessmentDate}
          onAssessmentDateChange={(next) => {
            setAssessmentDate(next)
            setDirty(true)
          }}
        />
        <AssessmentInstructions instructions={instructions} />
      </div>

      {showProgress ? (
        <div
          ref={stickyHeaderRef}
          className="sticky top-0 z-20 -mx-4 border-b bg-background/95 px-4 py-3 backdrop-blur"
        >
          <SectionProgressChips
            sections={sections}
            onSelect={(section) =>
              openSectionAndScroll(section.groupLabel, section.letter)
            }
          />
        </div>
      ) : (
        <div ref={stickyHeaderRef} className="hidden" aria-hidden />
      )}

      {singleSection ? (
        <div className="mt-4">
          <SectionCards>
            <SectionCard>
              <AssessmentFormCore
                elements={elements}
                answers={answers}
                onAnswersChange={updateAnswers}
                onElementActivate={confirmElement}
                prefilledKeys={prefilledKeys}
                errors={errors}
                disabled={pending}
                questionNumbers={questionNumbers}
                clientDateOfBirth={clientDateOfBirth}
              />
            </SectionCard>
          </SectionCards>
        </div>
      ) : (
        <div className="mt-4">
          <SectionCards>
            {sections.map((section) => {
              const ungrouped = section.groupLabel === UNGROUPED_SECTION_KEY
              const open = ungrouped
                ? true
                : Boolean(openSections[section.groupLabel])
              const sectionBody =
                section.status === "skipped" ? (
                  <p className="text-sm text-muted-foreground">
                    Not asked, because of an earlier answer.
                  </p>
                ) : (
                  <AssessmentFormCore
                    elements={elements}
                    groupLabel={ungrouped ? undefined : section.groupLabel}
                    answers={answers}
                    onAnswersChange={updateAnswers}
                    onElementActivate={confirmElement}
                    prefilledKeys={prefilledKeys}
                    errors={errors}
                    disabled={pending}
                    questionNumbers={questionNumbers}
                    clientDateOfBirth={clientDateOfBirth}
                  />
                )
              if (ungrouped) {
                return (
                  <SectionCard
                    key={section.groupLabel || "ungrouped"}
                    id={`section-${section.letter}`}
                  >
                    {sectionBody}
                  </SectionCard>
                )
              }
              return (
                <FoldingCard
                  key={section.groupLabel || "ungrouped"}
                  page={
                    mode === "edit"
                      ? "/clients/[client_id]/assessments/edit/[instance_id]"
                      : "/clients/[client_id]/assessments/new/[assessment_code]"
                  }
                  id={`section-${section.letter}`}
                  title={section.title}
                  letter={section}
                  progress={section}
                  open={open}
                  onOpenChange={() => toggleSection(section.groupLabel)}
                >
                  {sectionBody}
                </FoldingCard>
              )
            })}
          </SectionCards>
        </div>
      )}

      <div className="mt-6 border-t pt-4">
        <ButtonRow
          pending={pending}
          error={pending ? null : countLine}
          main={
            <Button
              kind="main"
              type="button"
              pending={pending}
              pendingWords={SUBMITTING}
              onClick={handleSubmit}
            >
              Submit
            </Button>
          }
          secondary={
            <Button kind="secondary" type="button" onClick={() => requestLeave(cancelHref)}>
              Cancel
            </Button>
          }
        />
      </div>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={(next) => {
          setDiscardOpen(next)
          if (!next) setPendingHref(null)
        }}
        {...discardAnswersCopy()}
        onConfirm={confirmDiscard}
      />

      <ConfirmPrefilledDialog
        open={prefillDialogOpen}
        title={prefillDialog.title}
        body={prefillDialog.body}
        onGoBack={handlePrefillGoBack}
        onConfirmAndSave={handlePrefillConfirmAndSave}
      />

      <ConfirmDialog
        open={warningDialogOpen}
        onOpenChange={setWarningDialogOpen}
        title={confirmWithWarningsTitle(saveWarnings.length)}
        items={saveWarnings}
        confirmLabel="Confirm anyway"
        cancelLabel="Go back"
        tone="default"
        onConfirm={() => submitSave(answers)}
      />
    </div>
  )
}
