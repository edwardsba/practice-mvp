"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

import { ClientCollectionNotice } from "@/components/assessments/client-collection-notice"
import { ClientThankYou } from "@/components/assessments/client-thank-you"
import { RadioOptionList } from "@/components/assessments/form/radio-option-list"
import { Button } from "@/components/ui/button"
import type { BatteryNavContext } from "@/lib/assessments/battery-nav"
import {
  currentQuestionnaireUrl,
  extractTokenFromQuestionnairePath,
  readBatteryForwardUrl,
  readBatteryPreviousUrl,
  writeBatteryForwardUrl,
  writeBatteryPreviousUrl,
} from "@/lib/assessments/battery-session"
import type {
  QuestionnaireData,
  QuestionnaireQuestion,
} from "@/lib/assessments/load-questionnaire"
import { cn } from "@/lib/utils"

type SubmitResponse = {
  success?: boolean
  error?: string
  nextUrl?: string
  batteryComplete?: boolean
}

export function QuestionnaireForm({
  token,
  practiceName,
  assessmentName,
  instructionText,
  questions,
  carriedResponses,
  submittedResponses,
  contextNote,
  conditionalSkip,
  batteryNextToken,
  batteryNav,
}: QuestionnaireData & {
  token: string
  batteryNextToken?: string
  batteryNav: BatteryNavContext
}) {
  const router = useRouter()
  const [responses, setResponses] = useState<Record<string, string>>(() => ({
    ...carriedResponses,
    ...submittedResponses,
  }))
  const [previousUrl, setPreviousUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [unansweredIds, setUnansweredIds] = useState<Set<string>>(new Set())

  useEffect(() => {
    // Carried-forward defaults apply first, then any previously submitted answers
    // loaded from the server when returning to an earlier battery step (PV-4).
    /* eslint-disable react-hooks/set-state-in-effect -- sync state when token changes */
    setResponses({ ...carriedResponses, ...submittedResponses })
    setPreviousUrl(readBatteryPreviousUrl(token))
    setError(null)
    setSubmitted(false)
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [token, carriedResponses, submittedResponses])

  const gateValue = conditionalSkip ? responses[conditionalSkip.triggerElementId] : undefined

  useEffect(() => {
    if (!conditionalSkip) return
    const defaults = conditionalSkip.skippedDefaults

    if (gateValue === conditionalSkip.triggerValue) {
      /* eslint-disable react-hooks/set-state-in-effect -- conditional skip gate */
      setResponses((prev) => ({ ...prev, ...defaults }))
      /* eslint-enable react-hooks/set-state-in-effect */
    } else if (gateValue !== undefined) {
      setResponses((prev) => {
        const hasAnyDefaults = Object.keys(defaults).some((id) => prev[id] !== undefined)
        if (!hasAnyDefaults) return prev
        const next = { ...prev }
        for (const id of Object.keys(defaults)) delete next[id]
        return next
      })
    }
    // Only re-run when the trigger question's own answer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gateValue])

  function setAnswer(elementId: string, value: string) {
    setResponses((prev) => ({ ...prev, [elementId]: value }))
    setUnansweredIds((prev) => {
      if (!prev.has(elementId)) return prev
      const next = new Set(prev)
      next.delete(elementId)
      return next
    })
  }

  function validateResponses() {
    const unanswered = questions.filter(
      (q) => q.isRequired && !responses[q.elementId]
    )
    if (unanswered.length > 0) {
      setUnansweredIds(new Set(unanswered.map((q) => q.elementId)))
      setError("Please answer the highlighted question(s) below.")
      const firstElement = document.getElementById(
        `question-${unanswered[0].elementId}`
      )
      firstElement?.scrollIntoView({ behavior: "smooth", block: "center" })
      return false
    }
    setUnansweredIds(new Set())
    return true
  }

  function rememberBatteryNavigation(nextUrl: string) {
    const nextToken = extractTokenFromQuestionnairePath(nextUrl)
    if (!nextToken) return

    const currentUrl = currentQuestionnaireUrl()
    writeBatteryPreviousUrl(nextToken, currentUrl)
    writeBatteryForwardUrl(token, nextUrl)
  }

  async function submitCurrentStep() {
    setError(null)
    if (!validateResponses()) return

    setLoading(true)
    try {
      const payload: {
        token: string
        responses: Record<string, string>
        batteryNextToken?: string
      } = { token, responses }

      if (batteryNextToken) {
        payload.batteryNextToken = batteryNextToken
      }

      const response = await fetch("/api/assessments/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const data = (await response.json()) as SubmitResponse

      if (!response.ok || !data.success) {
        setError(data.error ?? "Unable to submit your responses. Please try again.")
        return
      }

      const forwardUrl = readBatteryForwardUrl(token)
      const navigateUrl = forwardUrl ?? data.nextUrl

      if (navigateUrl) {
        if (!forwardUrl && data.nextUrl) {
          rememberBatteryNavigation(data.nextUrl)
        }

        router.push(navigateUrl)
        router.refresh()
        return
      }

      setSubmitted(true)
    } catch {
      setError("Unable to submit your responses. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  function handlePrevious() {
    const targetUrl = previousUrl ?? readBatteryPreviousUrl(token)
    if (!targetUrl) return

    setError(null)
    router.push(targetUrl)
    router.refresh()
  }

  async function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    await submitCurrentStep()
  }

  const showPrevious = batteryNav.isBatteryStep && Boolean(previousUrl)
  const showNext =
    batteryNav.isBatteryStep && !batteryNav.isLastInBattery
  const submitLabel = showNext ? "Next Page →" : "Submit"

  const visibleQuestions =
    conditionalSkip && gateValue === conditionalSkip.triggerValue
      ? questions.filter((q) => !(q.elementId in conditionalSkip.skippedDefaults))
      : questions

  if (submitted) {
    return <ClientThankYou practiceName={practiceName} />
  }

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-8 pb-16">
      <header className="mb-8 space-y-3">
        {practiceName ? (
          <p className="text-sm text-muted-foreground">{practiceName}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight">{assessmentName}</h1>
        {instructionText.trim() ? (
          <p className="text-base leading-relaxed text-muted-foreground">
            {instructionText}
          </p>
        ) : null}
        <ClientCollectionNotice />
        {contextNote ? (
          <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm leading-snug">
            <span className="font-medium">Based on your earlier answers, </span>
            this section is about: {contextNote}
          </div>
        ) : null}
      </header>

      <form onSubmit={handleFormSubmit} className="space-y-8">
        {visibleQuestions.map((question, index) => (
          <QuestionBlock
            key={question.elementId}
            index={index + 1}
            question={question}
            value={responses[question.elementId]}
            onValueChange={(value) => setAnswer(question.elementId, value)}
            hasError={unansweredIds.has(question.elementId)}
            isCarriedForward={Boolean(carriedResponses[question.elementId])}
          />
        ))}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <div
          className={cn(
            "flex gap-3",
            showPrevious ? "justify-between" : "justify-end"
          )}
        >
          {showPrevious ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handlePrevious}
              disabled={loading}
            >
              ← Previous
            </Button>
          ) : null}
          <Button
            type="submit"
            size="lg"
            disabled={loading}
            className={showPrevious ? undefined : "w-full"}
          >
            {loading ? "Submitting…" : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  )
}

function QuestionBlock({
  index,
  question,
  value,
  onValueChange,
  hasError,
  isCarriedForward,
}: {
  index: number
  question: QuestionnaireQuestion
  value?: string
  onValueChange: (value: string) => void
  hasError: boolean
  isCarriedForward: boolean
}) {
  const labelId = `question-label-${question.elementId}`

  return (
    <div
      id={`question-${question.elementId}`}
      role="group"
      aria-labelledby={labelId}
      className={cn(
        "space-y-3 rounded-xl border bg-card p-4 shadow-sm",
        hasError ? "border-destructive" : ""
      )}
    >
      <p id={labelId} className="text-base leading-snug font-medium">
        <span className="text-muted-foreground">{index}. </span>
        {question.questionText}
        {question.isRequired ? (
          <span className="text-destructive"> *</span>
        ) : null}
      </p>
      {isCarriedForward ? (
        <p className="text-sm text-muted-foreground italic">
          You already told us this — feel free to update it if anything&apos;s changed.
        </p>
      ) : null}
      <RadioOptionList
        options={question.options}
        value={value}
        onValueChange={onValueChange}
        required
      />
      {hasError ? (
        <p className="text-sm text-destructive">This question is required</p>
      ) : null}
    </div>
  )
}
