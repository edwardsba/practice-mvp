import type { ProfessionalOption } from "@/lib/client-background/professionals"
import { formatMedicalContactLabel, type MedicalContactWithProfessional } from "@/lib/medical-contacts/rules"

/** One of a client's treating professionals, as every page shows them (DT-6). */
export type TreatingProfessional = {
  id: string
  professionalId: string
  /** "Dr Robin Sample · GP" */
  name: string
  professionName?: string | null
  isMain: boolean
  organisationName?: string | null
  phone?: string | null
  notes?: string | null
  professional?: ProfessionalOption
}

export function treatingProfessionalsOf(contacts: readonly MedicalContactWithProfessional[]): TreatingProfessional[] {
  return contacts.map((contact) => ({
    id: contact.medicalContactId,
    professionalId: contact.professionalId,
    name: formatMedicalContactLabel(contact.professional),
    professionName: contact.professional.professionName,
    isMain: contact.isMain,
    organisationName: contact.organisationName ?? null,
    phone: contact.phone ?? null,
    notes: contact.notes,
    professional: contact.professional,
  }))
}
