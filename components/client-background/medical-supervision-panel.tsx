"use client"

import { useMemo, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { saveMedicationSupervisionAction } from "@/app/clients/[client_id]/background/actions"
import { ensureMedicalContactAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { SingleChoiceField, SelectField } from "@/components/shared/fields"
import { DetailLine, EmptyValue, ValueButton } from "@/components/shared/details"
import { SidePanel } from "@/components/shared/side-panel"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  formatMedicationSupervisionValue,
  sanitizeMedicationSupervision,
} from "@/lib/client-background/medication"
import {
  professionalOptionLabel,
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
  const [pendingProfessionalId, setPendingProfessionalId] = useState("")
  const [addBusy, setAddBusy] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)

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

  async function handleAddProfessional() {
    if (!pendingProfessionalId || addBusy) return
    setAddBusy(true)
    setAddError(null)
    const result = await ensureMedicalContactAction(clientId, pendingProfessionalId)
    setAddBusy(false)
    if (result.error) {
      setAddError(result.error)
      return
    }
    const added = professionals.find((row) => row.professionalId === pendingProfessionalId)
    if (added) {
      setContacts((current) =>
        current.some((row) => row.professionalId === added.professionalId)
          ? current
          : [...current, added]
      )
    }
    selectPrescriber(pendingProfessionalId)
    setPendingProfessionalId("")
    setAddOpen(false)
    router.refresh()
  }

  async function handleSave() {
    if (saving) return
    setSaving(true)
    setError(null)
    const result = await saveMedicationSupervisionAction(clientId, draft)
    setSaving(false)
    if (result.error || !result.medication) {
      setError(result.error ?? "Could not save medical supervision.")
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
          variant="section-form"
          title="Medical supervision"
          dirty={dirty}
          saving={saving}
          onSave={() => void handleSave()}
          onDismiss={onClose}
          returnFocusRef={returnFocusRef}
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
                  <p className="text-sm italic text-muted-foreground">
                    No treating professionals recorded yet.
                  </p>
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

                <button
                  type="button"
                  className="inline-flex min-h-11 items-center text-sm text-primary underline-offset-2 hover:underline"
                  onClick={() => {
                    setAddError(null)
                    setPendingProfessionalId("")
                    setAddOpen(true)
                  }}
                >
                  + Add professional
                </button>
              </div>
            ) : null}

            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </SidePanel>,
        document.body
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add professional</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {availableToAdd.length > 0 ? (
              <SelectField
                id="med_add_professional"
                label="Treating professional"
                value={pendingProfessionalId}
                onChange={setPendingProfessionalId}
                options={availableToAdd.map((professional) => ({
                  value: professional.professionalId,
                  label: professionalOptionLabel(professional),
                }))}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Every professional in the practice is already on this client&apos;s list.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Need someone new?{" "}
              <Link
                href="/contacts/professionals/new"
                className="text-primary hover:underline"
              >
                + Add professional
              </Link>
            </p>
            {addError ? (
              <p className="text-sm text-destructive" role="alert">
                {addError}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </Button>
            {availableToAdd.length > 0 ? (
              <Button
                type="button"
                className="min-h-11"
                disabled={addBusy || !pendingProfessionalId}
                onClick={() => void handleAddProfessional()}
              >
                {addBusy ? "Adding…" : "Add and select"}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
