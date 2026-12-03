"use client"

import { useMemo, useState } from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { saveMedicationSupervisionAction } from "@/app/clients/[client_id]/background/actions"
import { ensureMedicalContactAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { ChoiceButtons } from "@/components/client-background/fields"
import { SidePanel } from "@/components/shared/side-panel"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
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
import { formatMedicalContactLabel } from "@/lib/medical-contacts/rules"
import { isSectionFormDirty, sectionSaveHighlightClass } from "@/lib/ui/section-form-panel"
import { cn } from "@/lib/utils"

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
]

/**
 * Shared Medication supervision row for Interview section 4 and Background page.
 * Shows "Yes · supervised by Dr A", "No", or grey italic "Not recorded".
 * Tapping opens the shared Medical supervision section form.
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
  buttonRef?: React.RefObject<HTMLButtonElement | null>
}) {
  const value = formatMedicationSupervisionValue(medication, professionals)
  const ariaLabel = value
    ? `Edit Medication, ${value}`
    : "Edit Medication, not recorded"

  return (
    <div
      className={cn(
        "space-y-1 py-2.5 transition-colors duration-300",
        highlighted && cn("px-2", sectionSaveHighlightClass(true))
      )}
    >
      <p className="text-xs text-muted-foreground">Medication</p>
      <button
        ref={buttonRef}
        type="button"
        className="flex min-h-11 w-full items-center rounded-sm text-left text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={ariaLabel}
        onClick={onOpen}
      >
        {value ? (
          <span className="underline decoration-muted-foreground/50 decoration-1 underline-offset-4">
            {value}
          </span>
        ) : (
          <span className="italic text-muted-foreground underline decoration-muted-foreground/50 decoration-1 underline-offset-4">
            Not recorded
          </span>
        )}
      </button>
    </div>
  )
}

/**
 * Shared "Medical supervision" section form (FM-12, FM-13):
 * records whether the client is currently taking medication and who supervises it.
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

  // Client's treating professionals, plus any already-chosen supervisor so nothing saved is hidden.
  const selectableProfessionals = useMemo(() => {
    const byId = new Map<string, ProfessionalOption>()
    for (const pro of contacts) byId.set(pro.professionalId, pro)
    for (const id of draft.supervisingProfessionalIds) {
      if (byId.has(id)) continue
      const found = professionals.find((row) => row.professionalId === id)
      if (found) byId.set(found.professionalId, found)
    }
    return [...byId.values()]
  }, [contacts, draft.supervisingProfessionalIds, professionals])

  const availableToAdd = useMemo(() => {
    const existing = new Set(contacts.map((row) => row.professionalId))
    return professionals.filter((row) => !existing.has(row.professionalId))
  }, [contacts, professionals])

  function toggleSupervisor(professionalId: string, checked: boolean) {
    setDraft((current) => {
      const nextIds = checked
        ? [...new Set([...current.supervisingProfessionalIds, professionalId])]
        : current.supervisingProfessionalIds.filter((id) => id !== professionalId)
      return { ...current, supervisingProfessionalIds: nextIds }
    })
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
    toggleSupervisor(pendingProfessionalId, true)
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
            <ChoiceButtons
              id="med_currently_taking"
              label="Currently taking any medication?"
              value={draft.takingMedication ?? ""}
              options={YES_NO_OPTIONS}
              onChange={(next) => {
                const takingMedication: TakingMedicationAnswer | null =
                  next === "yes" || next === "no" ? next : null
                setDraft((current) => ({
                  takingMedication,
                  supervisingProfessionalIds:
                    takingMedication === "yes" ? current.supervisingProfessionalIds : [],
                }))
              }}
            />

            {draft.takingMedication === "yes" ? (
              <div className="space-y-3 border-l-2 border-muted pl-4">
                <p className="text-sm font-medium">Supervising professional</p>
                {selectableProfessionals.length === 0 ? (
                  <p className="text-sm italic text-muted-foreground">
                    No treating professionals recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectableProfessionals.map((professional) => {
                      const checked = draft.supervisingProfessionalIds.includes(
                        professional.professionalId
                      )
                      const id = `med_supervisor_${professional.professionalId}`
                      return (
                        <label
                          key={professional.professionalId}
                          htmlFor={id}
                          className={cn(
                            "flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm",
                            checked ? "border-primary bg-primary/5" : "border-input"
                          )}
                        >
                          <Checkbox
                            id={id}
                            checked={checked}
                            onCheckedChange={(state) =>
                              toggleSupervisor(professional.professionalId, state === true)
                            }
                          />
                          <span className="min-w-0 flex-1 break-words">
                            {formatMedicalContactLabel(professional)}
                          </span>
                        </label>
                      )
                    })}
                  </div>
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
              <div className="space-y-2">
                <Label htmlFor="med_add_professional">Treating professional</Label>
                <select
                  id="med_add_professional"
                  className="h-11 w-full rounded-md border bg-transparent px-3 text-base lg:h-9 lg:text-sm"
                  value={pendingProfessionalId}
                  onChange={(event) => setPendingProfessionalId(event.target.value)}
                >
                  <option value="">Select…</option>
                  {availableToAdd.map((professional) => (
                    <option
                      key={professional.professionalId}
                      value={professional.professionalId}
                    >
                      {professionalOptionLabel(professional)}
                    </option>
                  ))}
                </select>
              </div>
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
