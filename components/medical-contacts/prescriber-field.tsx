"use client"


import { usePageMove } from "@/components/shared/leaving"
import { ensureMedicalContactAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { RecordPicker } from "@/components/shared/record-picker/record-picker"
import type { ProfessionalOption } from "@/lib/client-background/professionals"
import { UserMessage } from "@/lib/ui/user-message"

/**
 * Who prescribes or supervises a client's medication. The client's own treating professionals
 * come first in the list. Choosing anyone else adds them to the client's treating professionals.
 */
export function PrescriberField({
  clientId,
  id = "prescriber_professional_id",
  label = "Prescribed or supervised by",
  value,
  freeTextFallback,
  medicalContacts,
  onChange,
}: {
  clientId: string
  id?: string
  label?: string
  value: string | null
  /** A name typed before professionals were chosen from the list. */
  freeTextFallback?: string
  medicalContacts: readonly ProfessionalOption[]
  onChange: (professionalId: string | null) => void
}) {
  const move = usePageMove()
  const own = medicalContacts.map((row) => row.professionalId)

  return (
    <RecordPicker
      id={id}
      type="professional"
      label={label}
      value={value ?? ""}
      emptyWords={freeTextFallback?.trim() || undefined}
      first={{ ids: own, title: "This client's treating professionals" }}
      beforeChoose={async (professionalId) => {
        if (own.includes(professionalId)) return
        const result = await ensureMedicalContactAction(clientId, professionalId)
        if (result.error) throw new UserMessage(result.error)
        move.refresh()
      }}
      onChange={(next) => onChange(next || null)}
    />
  )
}
