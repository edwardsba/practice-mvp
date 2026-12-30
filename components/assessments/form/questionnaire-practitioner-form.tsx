"use client"

import { SUBMITTING } from "@/lib/ui/message-words"

import { unstable_rethrow } from "next/navigation"
import {
  Suspense,
  useMemo,
  useState,
  useTransition,
  type ComponentProps,
} from "react"

import { AssessmentDetailsCard } from "@/components/assessments/form/assessment-details-card"
import { AssessmentHeader } from "@/components/assessments/form/assessment-header"
import { AssessmentInstructions } from "@/components/assessments/form/assessment-instructions"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { useUnsaved } from "@/components/shared/leaving"
import {
  QuestionPanel,
  QuestionnaireNote,
} from "@/components/assessments/form/question-panel"
import { ConfirmPrefilledDialog } from "@/components/shared/confirm-prefilled-dialog"
import { BackButton } from "@/components/ui/back-button"
import {
  ConfirmDialog,
} from "@/components/ui/confirm-dialog"
import type { PageRegistryKey } from "@/lib/navigation/page-registry"
import { useBackTarget } from "@/lib/navigation/use-back-target"
import {
  prefilledConfirmDialogCopy,
  prefilledElementKeys,
  unansweredOptionalChoiceWarnings,
  validateAnswers,
  visibleElementKeys,
  type FormAnswers,
  type FormElement,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import { assignQuestionNumbers } from "@/lib/assessments/question-numbers"
import {
  interpretSaveFailure,
  requiredAnswerCountMessage,
  scrollAndFocusQuestion,
  withRequiredQuestionErrors,
  SUBMIT_SEND_FAILED_MESSAGE,
} from "@/lib/assessments/practitioner-form-shared"
import type { SavePractitionerAssessmentState } from "@/lib/assessments/save-practitioner-assessment"
import { confirmWithWarningsTitle } from "@/lib/client-background/interview-warnings"

export function QuestionnairePractitionerForm(
  props: ComponentProps<typeof QuestionnairePractitionerFormInner>
) {
  return (
    <Suspense fallback={null}>
      <QuestionnairePractitionerFormInner {...props} />
    </Suspense>
  )
}

function QuestionnairePractitionerFormInner({
  mode,
  clientId,
  clientName,
  assessmentCode,
  displayName,
  instructions,
  elements,
  initialAnswers,
  initialAssessmentDate,
  sessionNoteId,
  startedFrom,
  saveAction,
}: {
  mode: "new" | "edit"
  clientId: string
  clientName: string
  assessmentCode: string
  /** Nickname (AT-2). */
  displayName: string
  instructions: string | null
  elements: FormElement[]
  initialAnswers: FormAnswers
  initialAssessmentDate: string
  sessionNoteId: string | null
  /** The blank note it was started from, which no list can lead back to (DP-12). */
  startedFrom?: string
  saveAction: (
    prev: SavePractitionerAssessmentState,
    formData: FormData
  ) => Promise<SavePractitionerAssessmentState>
}) {
  const page: PageRegistryKey =
    mode === "edit"
      ? "/clients/[client_id]/assessments/edit/[instance_id]"
      : "/clients/[client_id]/assessments/new/[assessment_code]"
  const navData = { clientId, clientName, assessmentCode }
  const backTarget = useBackTarget(page, navData)
  const cancelHref = startedFrom ?? backTarget?.href ?? `/clients/${clientId}/assessments`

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
  useUnsaved(dirty)
  const [prefillDialogOpen, setPrefillDialogOpen] = useState(false)
  const [warningDialogOpen, setWarningDialogOpen] = useState(false)
  const [pending, startTransition] = useTransition()

  const numbers = useMemo(() => assignQuestionNumbers(elements), [elements])
  const visible = useMemo(
    () => visibleElementKeys(elements, answers),
    [elements, answers]
  )
  const prefilledKeys = useMemo(
    () => new Set(prefilledElementKeys(elements, answers, confirmedKeys)),
    [elements, answers, confirmedKeys]
  )
  const saveWarnings = useMemo(
    () => unansweredOptionalChoiceWarnings(elements, answers),
    [elements, answers]
  )

  const orderedVisible = useMemo(
    () =>
      elements
        .filter((el) => visible.has(el.elementKey))
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [elements, visible]
  )

  const errorByKey = useMemo(() => {
    const map = new Map<string, string>()
    for (const error of errors) {
      map.set(error.elementKey, error.message)
    }
    return map
  }, [errors])

  function confirmElement(elementKey: string) {
    setConfirmedKeys((prev) => {
      if (prev.has(elementKey)) return prev
      const next = new Set(prev)
      next.add(elementKey)
      return next
    })
  }

  function updateAnswers(elementKey: string, values: string[]) {
    const next = { ...answers, [elementKey]: values }
    setAnswers(next)
    setDirty(true)
    if (errors.length > 0) {
      setErrors(withRequiredQuestionErrors(validateAnswers(elements, next)))
    }
    if (submitError) setSubmitError(null)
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
      validateAnswers(elements, answers)
    )
    if (fieldErrors.length > 0) {
      setErrors(fieldErrors)
      setSubmitError(requiredAnswerCountMessage(fieldErrors.length))
      const firstKey = fieldErrors[0]?.elementKey
      if (firstKey) scrollAndFocusQuestion(firstKey)
      return
    }

    const stillPrefilled = prefilledElementKeys(elements, answers, confirmedKeys)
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
    return prefilledConfirmDialogCopy({
      count: keys.length,
      sectionBadges: [],
    })
  }, [elements, answers, confirmedKeys])

  const countLine =
    errors.length > 0 ? requiredAnswerCountMessage(errors.length) : submitError

  return (
    <div className="pb-8">
      <div className="mb-4 space-y-3">
        <BackButton
          page={page}
          data={navData}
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

      <div className="mt-4 space-y-4">
        {orderedVisible.map((element) => {
          if (element.elementType === "note") {
            return (
              <QuestionnaireNote
                key={element.elementKey}
                text={element.questionText}
              />
            )
          }
          const number = numbers.get(element.elementKey)
          if (!number) return null
          return (
            <QuestionPanel
              key={element.elementKey}
              element={element}
              numberShort={number.short}
              values={answers[element.elementKey] ?? []}
              onChange={(next) => updateAnswers(element.elementKey, next)}
              onActivate={() => confirmElement(element.elementKey)}
              error={errorByKey.has(element.elementKey)}
              errorMessage={errorByKey.get(element.elementKey)}
              disabled={pending}
              prefilled={prefilledKeys.has(element.elementKey)}
            />
          )
        })}
      </div>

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
            <Button kind="secondary" href={cancelHref}>
              Cancel
            </Button>
          }
        />
      </div>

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
