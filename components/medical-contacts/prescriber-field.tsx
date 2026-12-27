"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"

import { ensureMedicalContactAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { ChooseProfessionalPanel } from "@/components/medical-contacts/choose-professional-panel"
import { SelectField } from "@/components/shared/fields"
import {
  professionalOptionLabel,
  type ProfessionalOption,
} from "@/lib/client-background/professionals"
import { UserMessage } from "@/lib/ui/user-message"

const ADD_VALUE = "__add_medical_contact__"

/**
 * "Prescribed or supervised by" — client's medical contacts only,
 * plus "+ Add medical contact" (adds to the list and selects).
 */
export function PrescriberField({
  clientId,
  value,
  freeTextFallback,
  medicalContacts,
  professionals,
  onChange,
}: {
  clientId: string
  value: string | null
  freeTextFallback?: string
  medicalContacts: ProfessionalOption[]
  /** Full practice professionals list for the add dialog. */
  professionals: ProfessionalOption[]
  onChange: (professionalId: string | null) => void
}) {
  const router = useRouter()
  const [addOpen, setAddOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const contactIds = useMemo(
    () => new Set(medicalContacts.map((row) => row.professionalId)),
    [medicalContacts]
  )

  const available = professionals.filter(
    (row) => !contactIds.has(row.professionalId)
  )

  const selectValue = value ?? ""

  return (
    <div className="space-y-2">
      <SelectField
        id="prescriber_professional_id"
        label="Prescribed or supervised by"
        value={selectValue}
        error={error}
        onChange={(next) => {
          if (next === ADD_VALUE) {
            setAddOpen(true)
            return
          }
          onChange(next || null)
        }}
      >
        <option value="">
          {freeTextFallback?.trim() && !value
            ? freeTextFallback.trim()
            : "Select…"}
        </option>
        {medicalContacts.map((professional) => (
          <option
            key={professional.professionalId}
            value={professional.professionalId}
          >
            {professionalOptionLabel(professional)}
          </option>
        ))}
        <option value={ADD_VALUE}>+ Add medical contact</option>
      </SelectField>

      <ChooseProfessionalPanel
        open={addOpen}
        title="Add medical contact"
        professionals={available}
        onChosen={async (professionalId) => {
          setError(null)
          const result = await ensureMedicalContactAction(clientId, professionalId)
          if (result.error) {
            setError(result.error)
            throw new UserMessage(result.error)
          }
          onChange(professionalId)
          setAddOpen(false)
          router.refresh()
          return true
        }}
        onClose={() => setAddOpen(false)}
      />
    </div>
  )
}
