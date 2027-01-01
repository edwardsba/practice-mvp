"use client"

import { useMemo, useState } from "react"
import { createPortal } from "react-dom"

import { usePageMove } from "@/components/shared/leaving"
import { saveMedicationSupervisionAction } from "@/app/clients/[client_id]/background/actions"
import { PrescriberField } from "@/components/medical-contacts/prescriber-field"
import { SingleChoiceField } from "@/components/shared/fields"
import { DetailLine, EmptyValue, ValueButton } from "@/components/shared/details"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import { couldNot } from "@/lib/ui/message-words"
import {
  formatMedicationSupervisionValue,
  sanitizeMedicationSupervision,
} from "@/lib/client-background/medication"
import {
  type ProfessionalOption,
} from "@/lib/client-background/professionals"
import type {
  MedicationSupervisionRecord,
  TakingMedicationAnswer,
} from "@/lib/client-background/types"
import { PRESCRIBING_DOCTOR_ROLE } from "@/components/medical-contacts/treating-professionals"
import { isSectionFormDirty, sectionSaveHighlightClass } from "@/lib/ui/section-form-panel"
import { cn } from "@/lib/utils"

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
]

/**
 * Shared Medication row for Interview section 4 and Background page.
 * Shows "Yes · prescribed by Dr A", "No", or the empty value.
 * Tapping opens the shared Medication section form.
 */
export function MedicationSupervisionRow({
  medication,
  professionals,
  onOpen,
  highlighted = false,
  buttonRef,
}: {
  medication: MedicationSupervisionRecord
  professionals: readonly ProfessionalOption[]
  onOpen: () => void
  highlighted?: boolean
  buttonRef?: React.RefObject<HTMLButtonElement | HTMLDivElement | null>
}) {
  const value = formatMedicationSupervisionValue(medication, professionals)
  const ariaLabel = value
    ? `Edit Medication, ${value}`
    : "Edit Medication, not recorded"

  return (
    <div
      className={cn(
        "transition-colors duration-300",
        highlighted && cn("px-2", sectionSaveHighlightClass(true))
      )}
    >
      <DetailLine
        label="Medication"
        value={
          <ValueButton ariaLabel={ariaLabel} onClick={onOpen} buttonRef={buttonRef}>
            {value ? value : <EmptyValue />}
          </ValueButton>
        }
      />
    </div>
  )
}

/**
 * Shared Medication section form (FM-12, FM-13):
 * records whether the client is currently taking medication and the prescribing doctor.
 */
export function MedicalSupervisionPanel({
  clientId,
  medication: initialMedication,
  medicalContacts,
  returnFocusRef,
  onSaved,
  onClose,
}: {
  clientId: string
  medication: MedicationSupervisionRecord
  medicalContacts: ProfessionalOption[]
  returnFocusRef?: React.RefObject<HTMLElement | null>
  onSaved?: (medication: MedicationSupervisionRecord) => void
  onClose: () => void
}) {
  const move = usePageMove()
  const saved = useMemo(
    () => sanitizeMedicationSupervision(initialMedication),
    [initialMedication]
  )
  const [draft, setDraft] = useState<MedicationSupervisionRecord>(saved)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const dirty = isSectionFormDirty(saved, draft)

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    const result = await saveMedicationSupervisionAction(clientId, draft)
    setSaving(false)
    if (result.error || !result.medication) {
      setError(result.error ?? couldNot("save", "the medical supervision"))
      return
    }
    onSaved?.(result.medication)
    onClose()
    move.refresh()
  }

  if (typeof document === "undefined") return null

  return (
    <>
      {createPortal(
        <SidePanel
          title="Medical supervision"
          dirty={dirty}
          saving={saving}
          error={error}
          onDismiss={onClose}
          returnFocusRef={returnFocusRef}
          footer={
            <SidePanelFooter
              saving={saving}
              error={error}
              onSave={() => void handleSave()}
            />
          }
        >
          <div className="space-y-6 pb-4">
            <SingleChoiceField
              id="med_currently_taking"
              label="Currently taking any medication?"
              value={draft.takingMedication ?? ""}
              options={YES_NO_OPTIONS}
              onChange={(next) => {
                const takingMedication: TakingMedicationAnswer | null =
                  next === "yes" || next === "no" ? next : null
                setDraft((current) => ({
                  takingMedication,
                  supervisingProfessionalId:
                    takingMedication === "yes" ? current.supervisingProfessionalId : null,
                }))
              }}
            />

            {draft.takingMedication === "yes" ? (
              <div className="space-y-3 border-l-2 border-muted pl-4">
                <PrescriberField
                  id="med_prescribing_doctor"
                  label={PRESCRIBING_DOCTOR_ROLE}
                  clientId={clientId}
                  value={draft.supervisingProfessionalId}
                  medicalContacts={medicalContacts}
                  onChange={(supervisingProfessionalId) =>
                    setDraft((current) => ({ ...current, supervisingProfessionalId }))
                  }
                />
              </div>
            ) : null}

          </div>
        </SidePanel>,
        document.body
      )}

    </>
  )
}
