"use client"

import { useRouter } from "next/navigation"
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
import { FormActions } from "@/components/assessments/form/form-actions"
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
import type { SavePractitionerAssessmentState } from "@/lib/assessments/save-practitioner-assessment"
import {
  REQUIRED_QUESTION_ERROR,
  SUBMIT_SEND_FAILED_MESSAGE,
  SUBMIT_SIGNED_OUT_MESSAGE,
  requiredAnswerCountMessage,
} from "@/lib/assessments/submit-error-copy"
import { confirmWithWarningsTitle } from "@/lib/client-background/interview-warnings"

function discardAnswersCopy() {
  return {
    title: "Discard your answers?",
    description: "You have unsaved answers. Discard them, or keep editing.",
    confirmLabel: "Discard",
  }
}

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
      map.set(
        error.elementKey,
        error.message === "This question is required."
          ? REQUIRED_QUESTION_ERROR
          : error.message
      )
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
      setErrors(
        validateAnswers(elements, next).map((error) => ({
          ...error,
          message:
            error.message === "This question is required."
              ? REQUIRED_QUESTION_ERROR
              : error.message,
        }))
      )
    }
    if (submitError) setSubmitError(null)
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
          const message = result.error
          if (/sign\s*in|session|authenticated|logged\s*in/i.test(message)) {
            setSubmitError(SUBMIT_SIGNED_OUT_MESSAGE)
          } else if (result.fieldErrors?.length) {
            setErrors(
              result.fieldErrors.map((error) => ({
                ...error,
                message:
                  error.message === "This question is required."
                    ? REQUIRED_QUESTION_ERROR
                    : error.message,
              }))
            )
            setSubmitError(requiredAnswerCountMessage(result.fieldErrors.length))
          } else {
            setSubmitError(message)
          }
          setDirty(true)
        }
      } catch {
        setSubmitError(SUBMIT_SEND_FAILED_MESSAGE)
        setDirty(true)
      }
    })
  }

  function handleSubmit() {
    const fieldErrors = validateAnswers(elements, answers).map((error) => ({
      ...error,
      message:
        error.message === "This question is required."
          ? REQUIRED_QUESTION_ERROR
          : error.message,
    }))
    if (fieldErrors.length > 0) {
      setErrors(fieldErrors)
      setSubmitError(requiredAnswerCountMessage(fieldErrors.length))
      const firstKey = fieldErrors[0]?.elementKey
      if (firstKey) {
        requestAnimationFrame(() => {
          const el = document.getElementById(`question-${firstKey}`)
          el?.scrollIntoView({ behavior: "smooth", block: "center" })
          const focusable = el?.querySelector<HTMLElement>(
            "input, textarea, button, [tabindex]"
          )
          focusable?.focus()
        })
      }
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
        <FormActions
          errorMessage={countLine}
          primaryLabel="Submit"
          primaryPendingLabel="Submitting…"
          pending={pending}
          onPrimary={handleSubmit}
          secondaryLabel="Cancel"
          onSecondary={() => requestLeave(cancelHref)}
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
