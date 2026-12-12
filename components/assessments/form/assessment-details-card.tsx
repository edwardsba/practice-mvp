"use client"

import { useId, useRef, useState } from "react"

import { SidePanel } from "@/components/shared/side-panel"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  IMPORTED_DATE_SAVE_FAILED_MESSAGE,
  validateImportedAssessmentDate,
} from "@/lib/assessments/imported-date"
import { formatNavDate } from "@/lib/navigation/labels"
import { todayDateInput } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

/**
 * Practitioner details card (AT-4): client name + date as text.
 * On forms: tap opens Assessment details in the shared SidePanel (FM-13).
 * On results: read-only except Imported (AT-17), which saves via onSaveDateAsync.
 */
export function AssessmentDetailsCard({
  clientName,
  assessmentDate,
  onAssessmentDateChange,
  onSaveDateAsync,
  readOnly = false,
  dateFieldLabel = "Date",
  completedByLabel,
}: {
  clientName: string
  /** yyyy-MM-dd */
  assessmentDate: string
  onAssessmentDateChange?: (next: string) => void
  /** Async save for Imported results (AT-17). Returns an error message on failure. */
  onSaveDateAsync?: (next: string) => Promise<{ error?: string } | void>
  /** Non-tappable card (results that are not Imported). */
  readOnly?: boolean
  dateFieldLabel?: string
  /** Results pages only: "Completed by client" or "Completed by practitioner". */
  completedByLabel?: string
}) {
  const [open, setOpen] = useState(false)
  const [draftDate, setDraftDate] = useState(assessmentDate)
  const [dateError, setDateError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const openButtonRef = useRef<HTMLButtonElement | null>(null)
  const titleId = useId()

  const dateLabel = formatNavDate(assessmentDate) || assessmentDate
  const editable = !readOnly

  function openPanel() {
    setDraftDate(assessmentDate)
    setDateError(null)
    setSaveError(null)
    setDirty(false)
    setOpen(true)
  }

  async function handleSave() {
    const error = validateImportedAssessmentDate(draftDate)
    if (error) {
      setDateError(error)
      return
    }

    if (onSaveDateAsync) {
      setSaving(true)
      setSaveError(null)
      try {
        const result = await onSaveDateAsync(draftDate)
        if (result?.error) {
          setSaveError(result.error)
          return
        }
        setDirty(false)
        setOpen(false)
      } catch {
        setSaveError(IMPORTED_DATE_SAVE_FAILED_MESSAGE)
      } finally {
        setSaving(false)
      }
      return
    }

    onAssessmentDateChange?.(draftDate)
    setDirty(false)
    setOpen(false)
  }

  const cardBody = (
    <>
      <span id={titleId} className="text-sm font-medium">
        {clientName}
      </span>
      <span className="text-sm text-muted-foreground">{dateLabel}</span>
      {completedByLabel ? (
        <span className="text-sm text-muted-foreground">{completedByLabel}</span>
      ) : null}
    </>
  )

  return (
    <>
      {editable ? (
        <button
          ref={openButtonRef}
          type="button"
          onClick={openPanel}
          aria-labelledby={titleId}
          aria-label={`Assessment details: change date. ${clientName}, ${dateLabel}`}
          className={cn(
            "flex min-h-11 w-full flex-col items-start gap-0.5 rounded-xl border bg-card px-4 py-3 text-left shadow-sm",
            "hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )}
        >
          {cardBody}
        </button>
      ) : (
        <div
          aria-labelledby={titleId}
          className="flex min-h-11 w-full flex-col items-start gap-0.5 rounded-xl border bg-card px-4 py-3 text-left shadow-sm"
        >
          {cardBody}
        </div>
      )}

      {editable && open ? (
        <SidePanel
          variant="section-form"
          title="Assessment details"
          onDismiss={() => setOpen(false)}
          returnFocusRef={openButtonRef}
          dirty={dirty}
          saving={saving}
          onSave={() => {
            void handleSave()
          }}
          saveLabel="Save"
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Client</p>
              <p className="text-sm font-medium">{clientName}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="assessment_details_date">{dateFieldLabel}</Label>
              <Input
                id="assessment_details_date"
                type="date"
                value={draftDate}
                max={todayDateInput()}
                onChange={(event) => {
                  setDraftDate(event.target.value)
                  setDirty(true)
                  if (dateError) setDateError(null)
                  if (saveError) setSaveError(null)
                }}
                className={cn("min-h-11", dateError && "border-destructive")}
                aria-invalid={Boolean(dateError)}
              />
              {dateError ? (
                <p className="text-sm text-destructive" role="alert">
                  {dateError}
                </p>
              ) : null}
            </div>
            {saveError ? (
              <p className="text-sm text-destructive" role="alert">
                {saveError}
              </p>
            ) : null}
          </div>
        </SidePanel>
      ) : null}
    </>
  )
}
