"use client"

import { useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

import { AssessmentHeader } from "@/components/assessments/form/assessment-header"
import { AssessmentInstructions } from "@/components/assessments/form/assessment-instructions"
import { FormActions } from "@/components/assessments/form/form-actions"
import {
  QuestionPanel,
  QuestionnaireNote,
} from "@/components/assessments/form/question-panel"
import { ClientThankYou } from "@/components/assessments/client-thank-you"
import type { ClientQuestionnaireData } from "@/lib/assessments/load-client-questionnaire"
import {
  assignQuestionNumbers,
} from "@/lib/assessments/question-numbers"
import {
  validateAnswers,
  visibleElementKeys,
  type FormAnswers,
  type FormValidationError,
} from "@/lib/assessments/form-rules"
import {
  REQUIRED_QUESTION_ERROR,
  SUBMIT_SEND_FAILED_MESSAGE,
  requiredAnswerCountMessage,
} from "@/lib/assessments/submit-error-copy"
import {
  currentQuestionnaireUrl,
  extractTokenFromQuestionnairePath,
  readBatteryForwardUrl,
  readBatteryPreviousUrl,
  writeBatteryForwardUrl,
  writeBatteryPreviousUrl,
} from "@/lib/assessments/battery-session"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type SubmitResponse = {
  success?: boolean
  error?: string
  nextUrl?: string
  fieldErrors?: FormValidationError[]
}

function mergeInitialAnswers(data: ClientQuestionnaireData): FormAnswers {
  return { ...data.carriedAnswers, ...data.submittedAnswers }
}

/**
 * Client Questionnaire template (AT-14). One page; no privacy box (PV-9 gap).
 */
export function ClientQuestionnaireForm({
  token,
  data,
}: {
  token: string
  data: ClientQuestionnaireData
}) {
  const router = useRouter()
  const [answers, setAnswers] = useState<FormAnswers>(() => mergeInitialAnswers(data))
  const [previousUrl, setPreviousUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errors, setErrors] = useState<FormValidationError[]>([])
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const dirtyRef = useRef(false)

  useEffect(() => {
    dirtyRef.current = dirty
  }, [dirty])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- sync when token / payload changes */
    setAnswers(mergeInitialAnswers(data))
    setPreviousUrl(readBatteryPreviousUrl(token))
    setErrors([])
    setSubmitError(null)
    setSubmitted(false)
    setDirty(false)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [token, data])

  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!dirtyRef.current) return
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [])

  const numbers = useMemo(
    () => assignQuestionNumbers(data.elements),
    [data.elements]
  )

  const gateValue = data.conditionalSkip
    ? answers[data.conditionalSkip.triggerElementKey]?.[0]
    : undefined

  useEffect(() => {
    if (!data.conditionalSkip) return
    const defaults = data.conditionalSkip.skippedDefaults
    if (gateValue === data.conditionalSkip.triggerValue) {
      /* eslint-disable react-hooks/set-state-in-effect -- conditional skip gate */
      setAnswers((prev) => {
        const next = { ...prev }
        for (const [key, value] of Object.entries(defaults)) {
          next[key] = [value]
        }
        return next
      })
      /* eslint-enable react-hooks/set-state-in-effect */
    } else if (gateValue !== undefined) {
      setAnswers((prev) => {
        const hasAny = Object.keys(defaults).some((key) => prev[key] !== undefined)
        if (!hasAny) return prev
        const next = { ...prev }
        for (const key of Object.keys(defaults)) delete next[key]
        return next
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when gate answer changes
  }, [gateValue])

  const visible = useMemo(
    () => visibleElementKeys(data.elements, answers),
    [data.elements, answers]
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

  const orderedVisible = useMemo(
    () =>
      data.elements
        .filter((el) => visible.has(el.elementKey))
        .filter((el) => {
          if (!data.conditionalSkip) return true
          if (gateValue !== data.conditionalSkip.triggerValue) return true
          return !(el.elementKey in data.conditionalSkip.skippedDefaults)
        })
        .sort((a, b) => a.displayOrder - b.displayOrder),
    [data.elements, data.conditionalSkip, visible, gateValue]
  )

  function updateAnswer(elementKey: string, values: string[]) {
    setAnswers((prev) => ({ ...prev, [elementKey]: values }))
    setDirty(true)
    setErrors((prev) => {
      if (prev.length === 0) return prev
      const nextAnswers = { ...answers, [elementKey]: values }
      return validateAnswers(data.elements, nextAnswers).map((error) => ({
        ...error,
        message:
          error.message === "This question is required."
            ? REQUIRED_QUESTION_ERROR
            : error.message,
      }))
    })
    if (submitError && !submitError.includes("weren't sent")) {
      setSubmitError(null)
    }
  }

  function rememberBatteryNavigation(nextUrl: string) {
    const nextToken = extractTokenFromQuestionnairePath(nextUrl)
    if (!nextToken) return
    const currentUrl = currentQuestionnaireUrl()
    writeBatteryPreviousUrl(nextToken, currentUrl)
    writeBatteryForwardUrl(token, nextUrl)
  }

  async function submitLegacy() {
    const responses: Record<string, string> = {}
    for (const el of data.elements) {
      if (el.elementType === "note") continue
      if (!visible.has(el.elementKey)) continue
      if (
        data.conditionalSkip &&
        gateValue === data.conditionalSkip.triggerValue &&
        el.elementKey in data.conditionalSkip.skippedDefaults
      ) {
        const id = data.elementIdByKey[el.elementKey]
        if (id) {
          responses[id] = data.conditionalSkip.skippedDefaults[el.elementKey]
        }
        continue
      }
      const id = data.elementIdByKey[el.elementKey]
      const value = answers[el.elementKey]?.[0]
      if (id && value !== undefined) responses[id] = value
    }

    const payload: {
      token: string
      responses: Record<string, string>
      batteryNextToken?: string
    } = { token, responses }
    if (data.batteryNextToken) payload.batteryNextToken = data.batteryNextToken

    const response = await fetch("/api/assessments/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    const body = (await response.json()) as SubmitResponse
    if (!response.ok || !body.success) {
      setSubmitError(body.error?.trim() || SUBMIT_SEND_FAILED_MESSAGE)
      return
    }

    setDirty(false)
    dirtyRef.current = false

    const forwardUrl = readBatteryForwardUrl(token)
    const navigateUrl = forwardUrl ?? body.nextUrl
    if (navigateUrl) {
      if (!forwardUrl && body.nextUrl) rememberBatteryNavigation(body.nextUrl)
      router.push(navigateUrl)
      router.refresh()
      return
    }
    setSubmitted(true)
  }

  async function submitShared() {
    const response = await fetch("/api/assessments/submit-form", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, answers }),
    })
    const body = (await response.json()) as SubmitResponse
    if (!response.ok || !body.success) {
      if (body.fieldErrors?.length) {
        setErrors(
          body.fieldErrors.map((error) => ({
            ...error,
            message:
              error.message === "This question is required."
                ? REQUIRED_QUESTION_ERROR
                : error.message,
          }))
        )
        setSubmitError(requiredAnswerCountMessage(body.fieldErrors.length))
      } else {
        setSubmitError(body.error?.trim() || SUBMIT_SEND_FAILED_MESSAGE)
      }
      return
    }
    setDirty(false)
    dirtyRef.current = false
    setSubmitted(true)
  }

  async function handleSubmit() {
    setSubmitError(null)
    const fieldErrors = validateAnswers(data.elements, answers).map((error) => ({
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
    setErrors([])
    setLoading(true)
    try {
      if (data.useSharedSubmit) {
        await submitShared()
      } else {
        await submitLegacy()
      }
    } catch {
      setSubmitError(SUBMIT_SEND_FAILED_MESSAGE)
    } finally {
      setLoading(false)
    }
  }

  function handlePrevious() {
    const targetUrl = previousUrl ?? readBatteryPreviousUrl(token)
    if (!targetUrl) return
    setSubmitError(null)
    router.push(targetUrl)
    router.refresh()
  }

  if (submitted) {
    return <ClientThankYou practiceName={data.practiceName} />
  }

  const showPrevious =
    data.batteryNav.isBatteryStep && Boolean(previousUrl)
  const showNext =
    data.batteryNav.isBatteryStep && !data.batteryNav.isLastInBattery
  const primaryLabel = showNext ? "Next Page →" : "Submit"

  const countLine =
    errors.length > 0 ? requiredAnswerCountMessage(errors.length) : submitError

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 pb-16">
      <div className="mb-8 space-y-3">
        <AssessmentHeader
          variant="client"
          practiceName={data.practiceName}
          title={data.title}
        />
        <AssessmentInstructions instructions={data.instructions} />
        {data.contextNote ? (
          <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm leading-snug">
            <span className="font-medium">Based on your earlier answers, </span>
            this section is about: {data.contextNote}
          </div>
        ) : null}
      </div>

      <div className="space-y-4">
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
              onChange={(next) => updateAnswer(element.elementKey, next)}
              error={errorByKey.has(element.elementKey)}
              errorMessage={errorByKey.get(element.elementKey)}
              disabled={loading}
              prefilled={Boolean(
                data.carriedAnswers[element.elementKey] &&
                  !data.submittedAnswers[element.elementKey]
              )}
            />
          )
        })}
      </div>

      <div className="mt-8 space-y-3 border-t pt-4">
        {showPrevious ? (
          <div className={cn("flex gap-3", "justify-between")}>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={handlePrevious}
              disabled={loading}
            >
              ← Previous
            </Button>
            <FormActions
              className="flex-1"
              errorMessage={countLine}
              primaryLabel={primaryLabel}
              pending={loading}
              onPrimary={() => void handleSubmit()}
            />
          </div>
        ) : (
          <FormActions
            errorMessage={countLine}
            primaryLabel={primaryLabel}
            pending={loading}
            onPrimary={() => void handleSubmit()}
          />
        )}
      </div>
    </div>
  )
}
