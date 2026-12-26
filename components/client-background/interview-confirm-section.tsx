"use client"

import { useState } from "react"

import { Button, ButtonRow } from "@/components/shared/buttons"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { acceptClientChangesButtonLabel } from "@/lib/client-background/interview-client-fields"
import { confirmWithWarningsTitle } from "@/lib/client-background/interview-warnings"

/**
 * Foot of a Background interview section (FM-11: warn, don't block).
 * Confirm is always enabled. Pressing Confirm (or "Accept N client changes and confirm")
 * with open warnings opens the shared ConfirmDialog (PN-5) listing them.
 */
export function InterviewConfirmSection({
  warnings,
  hasUnansweredQuestions = false,
  waitingClientChanges = 0,
  showNothingToRecord,
  confirming = false,
  error,
  onNothingToRecord,
  onConfirm,
}: {
  /** Open warning lines for this section (empty = confirm straight away). */
  warnings: readonly string[]
  /** True when the section still has unanswered question items (for Nothing to record). */
  hasUnansweredQuestions?: boolean
  waitingClientChanges?: number
  showNothingToRecord: boolean
  confirming?: boolean
  error?: string | null
  onNothingToRecord: () => void
  onConfirm: () => void | Promise<void>
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const accepting = waitingClientChanges > 0

  function handleClick() {
    if (warnings.length > 0) {
      setConfirmOpen(true)
      return
    }
    void onConfirm()
  }

  return (
    <div className="space-y-2 border-t pt-4">
      <ButtonRow
        pending={confirming}
        error={
          error ? (
            <p className="text-center text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null
        }
        main={
          <Button
            kind="main"
            type="button"
            pending={confirming}
            pendingWords="Confirming…"
            onClick={handleClick}
          >
            {accepting
              ? acceptClientChangesButtonLabel(waitingClientChanges)
              : "Confirm section"}
          </Button>
        }
        secondary={
          showNothingToRecord && hasUnansweredQuestions && !accepting ? (
            <Button kind="secondary" type="button" onClick={onNothingToRecord}>
              Nothing to record
            </Button>
          ) : undefined
        }
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={confirmWithWarningsTitle(warnings.length)}
        items={warnings}
        confirmLabel="Confirm anyway"
        cancelLabel="Go back"
        tone="default"
        onConfirm={() => onConfirm()}
      />
    </div>
  )
}
