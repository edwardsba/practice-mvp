"use client"

import { useActionState, useMemo, useState } from "react"

import {
  createEmergencyContact,
  updateEmergencyContact,
  type EmergencyContactFormState,
} from "@/app/clients/[client_id]/emergency-contacts/actions"
import { TextField } from "@/components/shared/fields"
import { RecordFormButtons } from "@/components/shared/record-panel/record-form-buttons"
import { useSavedRecord } from "@/components/shared/record-panel/use-saved-record"
import { SaveForm } from "@/components/shared/save-form"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"

export function EmergencyContactForm({
  clientId,
  saved,
  onSaved,
}: {
  clientId: string
  saved: EmergencyContactRow | null
  onSaved: (id: string) => void
}) {
  const savedId = saved?.contactId
  const action = useMemo(
    () =>
      savedId ? updateEmergencyContact.bind(null, clientId, savedId) : createEmergencyContact.bind(null, clientId),
    [clientId, savedId]
  )
  const [state, formAction, pending] = useActionState(action, {} as EmergencyContactFormState)
  const [role, setRole] = useState(saved?.role ?? "")
  const [name, setName] = useState(saved?.name ?? "")
  const [phone, setPhone] = useState(saved?.phone ?? "")
  const [email, setEmail] = useState(saved?.email ?? "")
  useSavedRecord(state.success ? state.contactId : undefined, onSaved)

  return (
    <SaveForm action={formAction} className="space-y-4">
      <TextField id="role" name="role" label="Role" value={role} onChange={setRole} placeholder="e.g. Partner" />
      <TextField id="name" name="name" label="Name" required value={name} onChange={setName} />
      <TextField id="phone" name="phone" label="Phone" value={phone} onChange={setPhone} />
      <TextField id="email" name="email" label="Email" type="email" value={email} onChange={setEmail} />
      <RecordFormButtons pending={pending} error={state.error} />
    </SaveForm>
  )
}
