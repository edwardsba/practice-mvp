"use client"

import { useActionState, useMemo, useState } from "react"

import {
  addMedicalContactAction,
  updateMedicalContactAction,
  type MedicalContactFormState,
} from "@/app/clients/[client_id]/medical-contacts/actions"
import { LockedField, TextField, TickField } from "@/components/shared/fields"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { RecordPicker } from "@/components/shared/record-picker/record-picker"
import { SaveForm } from "@/components/shared/save-form"
import { MAIN_GP_ROLE } from "@/components/medical-contacts/treating-professionals"

export type TreatingProfessionalStart = {
  clientId: string
  /** Already on the list, so not offered again. */
  listedIds: readonly string[]
  isMain: boolean
}

/** A professional who treats this client: who they are, whether they're the main GP, and a note. */
export function TreatingProfessionalForm({
  clientId,
  saved,
  listedIds = [],
  startsMain = false,
  onSaved,
}: {
  clientId: string
  saved: { medicalContactId: string; name: string; isMain: boolean; notes: string | null } | null
  listedIds?: readonly string[]
  startsMain?: boolean
  onSaved: (id: string) => void
}) {
  const savedId = saved?.medicalContactId
  const action = useMemo(
    () =>
      savedId
        ? updateMedicalContactAction.bind(null, clientId, savedId)
        : addMedicalContactAction.bind(null, clientId),
    [clientId, savedId]
  )
  const [state, formAction, pending] = useActionState(action, {} as MedicalContactFormState)
  const [professionalId, setProfessionalId] = useState("")
  const [notes, setNotes] = useState(saved?.notes ?? "")
  useSavedRecord(state.success ? state.medicalContactId : undefined, onSaved)

  return (
    <SaveForm action={formAction} className="space-y-4">
      {saved ? (
        <LockedField id="treating_professional" label="Professional" value={saved.name} />
      ) : (
        <RecordPicker
          id="treating_professional"
          type="professional"
          label="Professional"
          name="professional_id"
          required
          value={professionalId}
          onChange={setProfessionalId}
          excludeIds={listedIds}
        />
      )}
      <TickField id="is_main" name="is_main" label={MAIN_GP_ROLE} defaultChecked={saved?.isMain ?? startsMain} />
      <TextField id="notes" name="notes" label="Note (optional)" value={notes} onChange={setNotes} />
      <RecordFormButtons pending={pending} error={state.error} />
    </SaveForm>
  )
}
