"use client"

import { useState } from "react"
import { createPortal } from "react-dom"

import { SidePanel } from "@/components/shared/side-panel"
import { ConfirmDialog } from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import {
  STRESSORS_CATEGORIES,
  type StressorsCategoryKey,
} from "@/lib/assessments/definitions/stressors"
import {
  buildInterviewStressorsSectionModel,
  type InterviewStressorsState,
} from "@/lib/client-background/interview-stressors"
import { confirmWithWarningsTitle } from "@/lib/client-background/interview-warnings"
import { isSectionFormDirty } from "@/lib/ui/section-form-panel"
import { cn } from "@/lib/utils"

const ynButtonBase =
  "inline-flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-md border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-none sm:px-4"

/**
 * Shared section form panel for Current stressors (FM-12, FM-13, Round ST.2).
 * Lists all ten categories with Yes / No buttons and a Note (optional) box for
 * each Yes. Panel Save saves the section the same as Confirm (FM-8, FM-11).
 */
export function CurrentStressorsPanel({
  initialState,
  onSaveSection,
  onClose,
}: {
  initialState: InterviewStressorsState
  onSaveSection: (
    draft: InterviewStressorsState
  ) => Promise<{ error?: string }>
  onClose: () => void
}) {
  const [draft, setDraft] = useState<InterviewStressorsState>(() => ({
    answers: { ...initialState.answers },
    notes: { ...initialState.notes },
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const dirty = isSectionFormDirty(initialState, draft)
  const warnings = buildInterviewStressorsSectionModel({ state: draft }).warnings

  function setAnswer(key: StressorsCategoryKey, value: "yes" | "no") {
    setDraft((current) => ({
      answers: { ...current.answers, [key]: value },
      notes:
        value === "no"
          ? { ...current.notes, [key]: "" }
          : current.notes,
    }))
  }

  function setNote(key: StressorsCategoryKey, value: string) {
    setDraft((current) => ({
      ...current,
      notes: { ...current.notes, [key]: value },
    }))
  }

  async function commitSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    const result = await onSaveSection(draft)
    setSaving(false)
    if (result.error) {
      setError(result.error)
      return
    }
    onClose()
  }

  function handleSaveClick() {
    if (saving) return
    if (warnings.length > 0) {
      setConfirmOpen(true)
      return
    }
    void commitSave()
  }

  if (typeof document === "undefined") return null

  return createPortal(
    <>
      <SidePanel
        variant="section-form"
        title="Current stressors"
        dirty={dirty}
        saving={saving}
        onSave={handleSaveClick}
        onDismiss={onClose}
      >
        <div className="divide-y pb-4">
          {STRESSORS_CATEGORIES.map((category) => {
            const answer = draft.answers[category.key]
            const noteId = `stressors-panel-note-${category.key}`
            return (
              <div key={category.key} className="space-y-2 py-3 first:pt-0">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm font-medium text-foreground">
                    {category.label}
                  </p>
                  <div
                    role="radiogroup"
                    aria-label={category.label}
                    className="flex gap-1.5"
                  >
                    {(["yes", "no"] as const).map((option) => {
                      const selected = answer === option
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          disabled={saving}
                          className={cn(
                            ynButtonBase,
                            selected
                              ? "border-neutral-900 bg-neutral-900 text-white dark:border-neutral-100 dark:bg-neutral-100 dark:text-neutral-900"
                              : "border-input bg-background text-foreground hover:bg-muted"
                          )}
                          onClick={() => setAnswer(category.key, option)}
                        >
                          {option === "yes" ? "Yes" : "No"}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {answer === "yes" ? (
                  <div className="space-y-1 pl-3 border-l-2 border-muted">
                    <label
                      htmlFor={noteId}
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Note (optional)
                    </label>
                    <Input
                      id={noteId}
                      value={draft.notes[category.key]}
                      disabled={saving}
                      onChange={(event) => setNote(category.key, event.target.value)}
                      className="min-h-11 text-base sm:text-sm"
                    />
                  </div>
                ) : null}
              </div>
            )
          })}
          {error ? (
            <p className="pt-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </SidePanel>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={confirmWithWarningsTitle(warnings.length)}
        items={warnings}
        confirmLabel="Confirm anyway"
        cancelLabel="Go back"
        tone="default"
        onConfirm={() => commitSave()}
      />
    </>,
    document.body
  )
}
