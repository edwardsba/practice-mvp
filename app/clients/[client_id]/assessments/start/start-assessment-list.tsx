"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { usePageMove } from "@/components/shared/leaving"

import { startBackgroundInterviewAction } from "@/app/clients/[client_id]/background/actions"
import { StartAssessmentRow } from "@/app/clients/[client_id]/assessments/start/start-assessment-row"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { STARTING, couldNot } from "@/lib/ui/message-words"
import {
  BACKGROUND_INTERVIEW_START_CODE,
  startActionButtonLabel,
} from "@/lib/assessments/start-list"
import { cn } from "@/lib/utils"

export type StartAssessmentListItem = {
  assessmentCode: string
  assessmentName: string
  enabled: boolean
  href?: string
  status?: string | null
  disabledNote?: string
}

/**
 * Shared Start assessment list (AS-7):
 * - Without `?preselect=`: tap any row to start it (Background interview starts/resumes).
 * - With a valid `?preselect=`: row shows selected and scrolls into view; tapping any
 *   other enabled row switches selection; a fixed bottom bar shows one primary button.
 */
export function StartAssessmentList({
  clientId,
  practitionerRows,
  clientRows,
  backgroundInterviewInProgress,
  initialPreselect,
}: {
  clientId: string
  practitionerRows: StartAssessmentListItem[]
  clientRows: StartAssessmentListItem[]
  backgroundInterviewInProgress: boolean
  initialPreselect: string | null
}) {
  const move = usePageMove()
  const selectableMode = initialPreselect != null
  const [selectedCode, setSelectedCode] = useState<string | null>(initialPreselect)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedRowRef = useRef<HTMLLIElement | null>(null)

  const allRows = useMemo(
    () => [...practitionerRows, ...clientRows],
    [practitionerRows, clientRows]
  )
  const selectedRow = useMemo(
    () =>
      selectedCode
        ? allRows.find((row) => row.assessmentCode === selectedCode && row.enabled) ?? null
        : null,
    [allRows, selectedCode]
  )

  useEffect(() => {
    if (!selectableMode) return
    const frame = requestAnimationFrame(() => {
      selectedRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
    })
    return () => cancelAnimationFrame(frame)
  }, [selectableMode])

  async function launchBackgroundInterview() {
    if (pending) return
    if (backgroundInterviewInProgress) {
      move.ask(`/clients/${clientId}/background/interview`)
      return
    }
    setPending(true)
    setError(null)
    const result = await startBackgroundInterviewAction(clientId)
    if (result.error || !result.interviewId) {
      setPending(false)
      setError(result.error ?? couldNot("start", "the background interview"))
      return
    }
    move.ask(`/clients/${clientId}/background/interview`)
  }

  async function launchRow(row: StartAssessmentListItem) {
    if (!row.enabled || pending) return
    if (row.assessmentCode === BACKGROUND_INTERVIEW_START_CODE) {
      await launchBackgroundInterview()
      return
    }
    if (row.href) {
      move.ask(row.href)
    }
  }

  function renderRow(row: StartAssessmentListItem) {
    const isSelected = selectableMode && selectedCode === row.assessmentCode
    const isBgInterview = row.assessmentCode === BACKGROUND_INTERVIEW_START_CODE

    if (!row.enabled) {
      return (
        <StartAssessmentRow
          key={row.assessmentCode}
          name={row.assessmentName}
          badge={row.disabledNote ?? "Coming soon"}
        />
      )
    }

    if (selectableMode) {
      return (
        <StartAssessmentRow
          key={row.assessmentCode}
          rowRef={isSelected ? selectedRowRef : undefined}
          name={row.assessmentName}
          status={row.status}
          selected={isSelected}
          selectableMode
          disabled={pending}
          onClick={() => {
            setError(null)
            setSelectedCode(row.assessmentCode)
          }}
        />
      )
    }

    if (isBgInterview) {
      return (
        <StartAssessmentRow
          key={row.assessmentCode}
          name={row.assessmentName}
          status={row.status}
          disabled={pending}
          error={error}
          onClick={() => void launchBackgroundInterview()}
        />
      )
    }

    return (
      <StartAssessmentRow
        key={row.assessmentCode}
        name={row.assessmentName}
        status={row.status}
        href={row.href}
      />
    )
  }

  const buttonLabel = selectedRow
    ? startActionButtonLabel({
        assessmentCode: selectedRow.assessmentCode,
        assessmentName: selectedRow.assessmentName,
        backgroundInterviewInProgress,
      })
    : null

  return (
    <div className={cn(selectableMode && "pb-24")}>
      <section className="mb-8 space-y-3">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Practitioner assessments
        </h2>
        <ul className="divide-y rounded-lg border">
          {practitionerRows.map(renderRow)}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Client questionnaires (completed with the client)
        </h2>
        <ul className="divide-y rounded-lg border">
          {clientRows.map(renderRow)}
        </ul>
      </section>

      {selectableMode && selectedRow && buttonLabel ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto max-w-3xl">
            <ButtonRow
              pending={pending}
              error={error}
              main={
                <Button
                  kind="main"
                  type="button"
                  disabled={pending}
                  pending={pending}
                  pendingWords={STARTING}
                  onClick={() => void launchRow(selectedRow)}
                >
                  {buttonLabel}
                </Button>
              }
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
