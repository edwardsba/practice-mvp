"use client"

import { useState, type ReactNode } from "react"

import { ClientContactDetails } from "@/components/clients/client-contact-details"
import type { ContactDetailsClient } from "@/components/clients/contact-details-form"
import { EmergencyContactsSection } from "@/components/emergency-contacts/emergency-contacts-section"
import { TreatingProfessionalsSection } from "@/components/medical-contacts/treating-professionals-section"
import { CardGroup, CardLine, CardLines, SectionCard } from "@/components/shared/section-card"
import { contactLine, peopleLine } from "@/lib/clients/client-lines"
import type { EmergencyContactRow } from "@/lib/crisis-plans/types"
import { resolveMainMedicalContact } from "@/lib/medical-contacts/rules"
import type { TreatingProfessional } from "@/lib/medical-contacts/treating-professionals"

type Line = "contact" | "people" | "funding"

/**
 * Contact and admin on Client details (PG-14): three lines, each folding open to everything it
 * holds. A receptionist will see this card, so nothing clinical goes in it.
 */
export function ContactAndAdminCard({
  clientId,
  contact,
  emergencyContacts,
  treatingProfessionals,
  fundingSummary,
  funding,
}: {
  clientId: string
  contact: ContactDetailsClient
  emergencyContacts: EmergencyContactRow[]
  treatingProfessionals: TreatingProfessional[]
  fundingSummary: string
  /** Funding and the agreement, drawn by the page. */
  funding: ReactNode
}) {
  const [open, setOpen] = useState<Partial<Record<Line, boolean>>>({})
  const fold = (line: Line) => ({
    open: Boolean(open[line]),
    onOpenChange: (next: boolean) => setOpen((current) => ({ ...current, [line]: next })),
  })
  const mainGp = resolveMainMedicalContact([...treatingProfessionals])?.name ?? null

  return (
    <SectionCard title="Contact and admin">
      <CardLines>
        <CardLine title="Contact details" summary={contactLine(contact)} {...fold("contact")}>
          <ClientContactDetails clientId={clientId} contact={contact} />
        </CardLine>
        <CardLine
          title="Emergency contact and GP"
          summary={peopleLine(emergencyContacts, mainGp)}
          {...fold("people")}
        >
          <CardGroup title="Emergency contacts">
            <EmergencyContactsSection clientId={clientId} contacts={emergencyContacts} />
          </CardGroup>
          <CardGroup title="GP and other professionals">
            <TreatingProfessionalsSection clientId={clientId} contacts={treatingProfessionals} />
          </CardGroup>
        </CardLine>
        <CardLine title="Funding and agreement" summary={fundingSummary} {...fold("funding")}>
          {funding}
        </CardLine>
      </CardLines>
    </SectionCard>
  )
}
