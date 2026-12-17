"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

import {
  addMedicalContactAction,
  deleteMedicalContactAction,
  updateMedicalContactAction,
  type MedicalContactFormState,
} from "@/app/clients/[client_id]/medical-contacts/actions"
import { TappableContactCard } from "@/components/clients/tappable-contact-card"
import { DeleteConfirmationButton } from "@/components/delete-confirmation-button"
import { FormCheckboxField } from "@/components/treatment-plan/form-fields"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  professionalOptionLabel,
  type ProfessionalOption,
} from "@/lib/client-background/professionals"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import {
  formatMedicalContactLabel,
  MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE,
} from "@/lib/medical-contacts/rules"

export type MedicalContactListItem = {
  medicalContactId: string
  professionalId: string
  isMain: boolean
  isResolvedMain: boolean
  notes: string | null
  supervisesLine: string
  professional: ProfessionalOption
}

const emptyState: MedicalContactFormState = {}

export function MedicalContactsSection({
  clientId,
  contacts,
  professionals,
  medication = null,
}: {
  clientId: string
  contacts: MedicalContactListItem[]
  professionals: ProfessionalOption[]
  medication?: MedicationSupervisionRecord | null
}) {
  const router = useRouter()
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<MedicalContactListItem | null>(null)

  const availableToAdd = professionals.filter(
    (professional) =>
      !contacts.some((contact) => contact.professionalId === professional.professionalId)
  )
  const addDisabled = availableToAdd.length === 0

  const mainContact = contacts.find((contact) => contact.isMain) ?? null
  const mainGpDisplay = mainContact
    ? formatMedicalContactLabel(mainContact.professional)
    : "Not recorded"
  const supervisorIds = medication?.supervisingProfessionalIds ?? []
  const supervisorNames = supervisorIds
    .map((id) => {
      const row = contacts.find((contact) => contact.professionalId === id)
      return row ? formatMedicalContactLabel(row.professional) : null
    })
    .filter((name): name is string => Boolean(name))
  const prescribingDisplay =
    supervisorNames.length > 0
      ? supervisorNames.join(", ")
      : medication?.takingMedication === "no"
        ? "No medication"
        : "Not recorded"

  return (
    <div className="space-y-3">
      <div className="space-y-1 text-sm">
        <div className="flex gap-3 border-b border-border/60 py-2">
          <span className="w-[40%] shrink-0 text-muted-foreground">Main GP</span>
          <span
            className={
              mainContact ? "min-w-0 flex-1" : "min-w-0 flex-1 text-muted-foreground"
            }
          >
            {mainGpDisplay}
          </span>
        </div>
        <div className="flex gap-3 border-b border-border/60 py-2">
          <span className="w-[40%] shrink-0 text-muted-foreground">
            Prescribing doctor
          </span>
          <span
            className={
              supervisorNames.length > 0
                ? "min-w-0 flex-1"
                : "min-w-0 flex-1 text-muted-foreground"
            }
          >
            {prescribingDisplay}
          </span>
        </div>
      </div>
      {contacts.length === 0 ? (
        <p className="text-sm text-muted-foreground">None recorded</p>
      ) : (
        <ul className="space-y-3">
          {contacts.map((contact) => {
            const label = formatMedicalContactLabel(contact.professional)
            return (
              <li key={contact.medicalContactId}>
                <TappableContactCard
                  ariaLabel={`Edit ${label}`}
                  onClick={() => setEditing(contact)}
                >
                  <div className="space-y-1">
                    <p className="font-medium">{label}</p>
                    {contact.supervisesLine ? (
                      <p className="text-muted-foreground">
                        {contact.supervisesLine}
                      </p>
                    ) : null}
                    {contact.notes?.trim() ? (
                      <p className="text-muted-foreground">{contact.notes}</p>
                    ) : null}
                  </div>
                </TappableContactCard>
              </li>
            )
          })}
        </ul>
      )}

      {addDisabled ? (
        <span className="inline-block px-1 text-sm text-muted-foreground">
          + Add medical contact
        </span>
      ) : (
        <button
          type="button"
          className="px-1 text-sm text-primary underline-offset-2 hover:underline"
          onClick={() => setAddOpen(true)}
        >
          + Add medical contact
        </button>
      )}
      {addDisabled && professionals.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Every professional is already on this list.
        </p>
      ) : null}

      <MedicalContactDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        clientId={clientId}
        professionals={availableToAdd}
        contact={null}
        onDone={() => router.refresh()}
      />
      <MedicalContactDialog
        key={editing?.medicalContactId ?? "edit"}
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
        clientId={clientId}
        professionals={professionals}
        contact={editing}
        onDone={() => {
          setEditing(null)
          router.refresh()
        }}
      />
    </div>
  )
}

function MedicalContactDialog({
  open,
  onOpenChange,
  clientId,
  professionals,
  contact,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: string
  professionals: ProfessionalOption[]
  contact: MedicalContactListItem | null
  onDone: () => void
}) {
  const action = contact
    ? updateMedicalContactAction.bind(null, clientId, contact.medicalContactId)
    : addMedicalContactAction.bind(null, clientId)

  const [state, formAction, pending] = useActionState(action, emptyState)
  const removalBlocked =
    contact != null && contact.supervisesLine.length > 0
      ? MEDICAL_CONTACT_SUPERVISES_MEDICATION_MESSAGE
      : undefined

  useEffect(() => {
    if (state.success) {
      onOpenChange(false)
      onDone()
    }
  }, [state.success, onOpenChange, onDone])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {contact ? "Edit medical contact" : "Add medical contact"}
          </DialogTitle>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          {contact ? (
            <p className="text-sm font-medium">
              {formatMedicalContactLabel(contact.professional)}
            </p>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="professional_id">Professional</Label>
              <select
                id="professional_id"
                name="professional_id"
                required
                className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"
                defaultValue=""
              >
                <option value="">Select…</option>
                {professionals.map((professional) => (
                  <option
                    key={professional.professionalId}
                    value={professional.professionalId}
                  >
                    {professionalOptionLabel(professional)}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Need someone new?{" "}
                <Link
                  href="/contacts/professionals/new"
                  className="text-primary hover:underline"
                >
                  + Add professional
                </Link>
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="notes">Note (optional)</Label>
            <Input
              id="notes"
              name="notes"
              defaultValue={contact?.notes ?? ""}
            />
          </div>

          <FormCheckboxField
            id="is_main"
            name="is_main"
            label="Main contact"
            defaultChecked={contact?.isMain ?? false}
          />

          {state.error ? (
            <p className="text-sm text-destructive" role="alert">
              {state.error}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-end sm:justify-between">
            {contact ? (
              <div className="[&>div]:mt-0 [&>div]:border-0 [&>div]:pt-0">
                <DeleteConfirmationButton
                  entityName="medical contact"
                  blockedReason={removalBlocked}
                  onDelete={async () => {
                    const result = await deleteMedicalContactAction(
                      clientId,
                      contact.medicalContactId
                    )
                    if (result.error) throw new Error(result.error)
                    onOpenChange(false)
                    onDone()
                  }}
                />
              </div>
            ) : (
              <span />
            )}
            <DialogFooter className="sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save"}
              </Button>
            </DialogFooter>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
