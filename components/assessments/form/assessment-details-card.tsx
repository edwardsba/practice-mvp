"use client"

import { useId, useRef, useState } from "react"

import { DateField } from "@/components/shared/date-fields"
import { LockedField } from "@/components/shared/fields"
import { RecordCard } from "@/components/shared/details"
import { SidePanel } from "@/components/shared/side-panel"
import {
  IMPORTED_DATE_SAVE_FAILED_MESSAGE,
  validateImportedAssessmentDate,
} from "@/lib/assessments/imported-date"
import { formatNavDate } from "@/lib/navigation/labels"
import { todayDateInput } from "@/lib/dates/practice-time"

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

  const facts = [dateLabel, completedByLabel].filter(
    (fact): fact is string => Boolean(fact)
  )

  return (
    <>
      <div id={titleId}>
        <RecordCard
          name={clientName}
          facts={facts}
          onOpen={editable ? openPanel : undefined}
          buttonRef={editable ? openButtonRef : undefined}
          ariaLabel={
            editable
              ? `Assessment details: change date. ${clientName}, ${dateLabel}`
              : undefined
          }
        />
      </div>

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
            <LockedField id="assessment_details_client" label="Client" value={clientName} />
            <DateField
              id="assessment_details_date"
              label={dateFieldLabel}
              value={draftDate}
              max={todayDateInput()}
              error={dateError}
              onChange={(next) => {
                setDraftDate(next)
                setDirty(true)
                if (dateError) setDateError(null)
                if (saveError) setSaveError(null)
              }}
            />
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
