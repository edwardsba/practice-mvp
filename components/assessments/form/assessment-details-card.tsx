"use client"

import { useRef, useState } from "react"

import { DateField } from "@/components/shared/date-fields"
import { LockedField } from "@/components/shared/fields"
import { OpensArrow, RecordSummary } from "@/components/shared/details"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import {
  IMPORTED_DATE_SAVE_FAILED_MESSAGE,
  validateImportedAssessmentDate,
} from "@/lib/assessments/imported-date"
import { todayDateInput } from "@/lib/dates/practice-time"
import { formatDate } from "@/lib/dates/format"

/**
 * Practitioner details card (AT-4): client name + date as text, in the one
 * section card, so it matches every other panel on the page (PG-4).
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

  const dateLabel = formatDate(assessmentDate) || assessmentDate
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
      <SectionCards>
        <SectionCard
          onOpen={editable ? openPanel : undefined}
          openLabel={`Assessment details: change date. ${clientName}, ${dateLabel}`}
          openButtonRef={openButtonRef}
        >
          <div className="flex items-center gap-2">
            <RecordSummary name={clientName} facts={facts} />
            {editable ? <OpensArrow /> : null}
          </div>
        </SectionCard>
      </SectionCards>

      {editable && open ? (
        <SidePanel
          title="Assessment details"
          onDismiss={() => setOpen(false)}
          returnFocusRef={openButtonRef}
          dirty={dirty}
          saving={saving}
          error={saveError}
          footer={
            <SidePanelFooter
              saving={saving}
              error={saveError}
              onSave={() => {
                void handleSave()
              }}
            />
          }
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
          </div>
        </SidePanel>
      ) : null}
    </>
  )
}
