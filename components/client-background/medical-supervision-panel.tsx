"use client"

import { useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { useRouter } from "next/navigation"

import { saveMedicationSupervisionAction } from "@/app/clients/[client_id]/background/actions"
import { ensureMedicalContactAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { ChooseProfessionalPanel } from "@/components/medical-contacts/choose-professional-panel"
import { SingleChoiceField } from "@/components/shared/fields"
import { DetailLine, EmptyValue, ValueButton } from "@/components/shared/details"
import { SidePanel, SidePanelFooter } from "@/components/shared/side-panel"
import { AddButton } from "@/components/shared/buttons"
import { EmptyLine } from "@/components/shared/messages"
import { couldNot, emptyList } from "@/lib/ui/message-words"
import { UserMessage } from "@/lib/ui/user-message"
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
import { formatMedicalContactLabel } from "@/lib/medical-contacts/rules"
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
  medicalContacts: initialMedicalContacts,
  professionals,
  returnFocusRef,
  onSaved,
  onClose,
}: {
  clientId: string
  medication: MedicationSupervisionRecord
  medicalContacts: ProfessionalOption[]
  professionals: ProfessionalOption[]
  returnFocusRef?: React.RefObject<HTMLElement | null>
  onSaved?: (medication: MedicationSupervisionRecord) => void
  onClose: () => void
}) {
  const router = useRouter()
  const saved = useMemo(
    () => sanitizeMedicationSupervision(initialMedication),
    [initialMedication]
  )
  const [draft, setDraft] = useState<MedicationSupervisionRecord>(saved)
  const [contacts, setContacts] = useState<ProfessionalOption[]>(initialMedicalContacts)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [addOpen, setAddOpen] = useState(false)

  const dirty = isSectionFormDirty(saved, draft)

  // Client's treating professionals, plus the chosen doctor so nothing saved is hidden.
  const selectableProfessionals = useMemo(() => {
    const byId = new Map<string, ProfessionalOption>()
    for (const pro of contacts) byId.set(pro.professionalId, pro)
    const id = draft.supervisingProfessionalId
    if (id && !byId.has(id)) {
      const found = professionals.find((row) => row.professionalId === id)
      if (found) byId.set(found.professionalId, found)
    }
    return [...byId.values()]
  }, [contacts, draft.supervisingProfessionalId, professionals])

  const availableToAdd = useMemo(() => {
    const existing = new Set(contacts.map((row) => row.professionalId))
    return professionals.filter((row) => !existing.has(row.professionalId))
  }, [contacts, professionals])

  function selectPrescriber(professionalId: string) {
    setDraft((current) => ({
      ...current,
      supervisingProfessionalId: professionalId || null,
    }))
  }

  async function handleAddProfessional(professionalId: string) {
    const result = await ensureMedicalContactAction(clientId, professionalId)
    if (result.error) {
      throw new UserMessage(result.error)
    }
    const added =
      professionals.find((row) => row.professionalId === professionalId) ??
      ({
        professionalId,
        title: null,
        firstName: "Professional",
        lastName: "",
        professionName: null,
      } satisfies ProfessionalOption)
    setContacts((current) =>
      current.some((row) => row.professionalId === added.professionalId)
        ? current
        : [...current, added]
    )
    selectPrescriber(professionalId)
    setAddOpen(false)
    router.refresh()
    return true
  }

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
    router.refresh()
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
                {selectableProfessionals.length === 0 ? (
                  <EmptyLine>{emptyList("treating professionals")}</EmptyLine>
                ) : (
                  <SingleChoiceField
                    id="med_prescribing_doctor"
                    label={PRESCRIBING_DOCTOR_ROLE}
                    value={draft.supervisingProfessionalId ?? ""}
                    options={selectableProfessionals.map((professional) => ({
                      value: professional.professionalId,
                      label: formatMedicalContactLabel(professional),
                    }))}
                    onChange={selectPrescriber}
                  />
                )}

                <AddButton onClick={() => setAddOpen(true)}>
                  + Add professional
                </AddButton>
              </div>
            ) : null}

          </div>
        </SidePanel>,
        document.body
      )}

      <ChooseProfessionalPanel
        open={addOpen}
        title="Add professional"
        professionals={availableToAdd}
        onChosen={(professionalId) => handleAddProfessional(professionalId)}
        onClose={() => setAddOpen(false)}
      />
    </>
  )
}
