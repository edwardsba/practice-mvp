"use client"

import { useId, useRef, useState } from "react"

import { SidePanel } from "@/components/shared/side-panel"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatNavDate } from "@/lib/navigation/labels"
import { todayDateInput } from "@/lib/dates/practice-time"
import { cn } from "@/lib/utils"

/**
 * Practitioner details card (AT-4): client name + date as text; tap opens
 * Assessment details in the shared SidePanel (FM-13).
 */
export function AssessmentDetailsCard({
  clientName,
  assessmentDate,
  onAssessmentDateChange,
}: {
  clientName: string
  /** yyyy-MM-dd */
  assessmentDate: string
  onAssessmentDateChange: (next: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [draftDate, setDraftDate] = useState(assessmentDate)
  const [dateError, setDateError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const openButtonRef = useRef<HTMLButtonElement | null>(null)
  const titleId = useId()

  const dateLabel = formatNavDate(assessmentDate) || assessmentDate

  function openPanel() {
    setDraftDate(assessmentDate)
    setDateError(null)
    setDirty(false)
    setOpen(true)
  }

  function validateDate(value: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return "Enter a valid date."
    }
    const today = todayDateInput()
    if (value > today) {
      return "The date can't be in the future."
    }
    return null
  }

  function handleSave() {
    const error = validateDate(draftDate)
    if (error) {
      setDateError(error)
      return
    }
    onAssessmentDateChange(draftDate)
    setDirty(false)
    setOpen(false)
  }

  return (
    <>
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
        <span id={titleId} className="text-sm font-medium">
          {clientName}
        </span>
        <span className="text-sm text-muted-foreground">{dateLabel}</span>
      </button>

      {open ? (
        <SidePanel
          variant="section-form"
          title="Assessment details"
          onDismiss={() => setOpen(false)}
          returnFocusRef={openButtonRef}
          dirty={dirty}
          onSave={handleSave}
          saveLabel="Save"
        >
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Client</p>
              <p className="text-sm font-medium">{clientName}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="assessment_details_date">Date</Label>
              <Input
                id="assessment_details_date"
                type="date"
                value={draftDate}
                max={todayDateInput()}
                onChange={(event) => {
                  setDraftDate(event.target.value)
                  setDirty(true)
                  if (dateError) setDateError(null)
                }}
                className={cn(
                  "min-h-11",
                  dateError && "border-destructive"
                )}
                aria-invalid={Boolean(dateError)}
              />
              {dateError ? (
                <p className="text-sm text-destructive" role="alert">
                  {dateError}
                </p>
              ) : null}
            </div>
          </div>
        </SidePanel>
      ) : null}
    </>
  )
}
