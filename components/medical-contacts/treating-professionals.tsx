"use client"

import { AddButton } from "@/components/shared/buttons"
import { RecordCard, RecordCardList } from "@/components/shared/details"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import { resolveMainMedicalContact } from "@/lib/medical-contacts/rules"
import type { TreatingProfessional } from "@/lib/medical-contacts/treating-professionals"

export const MAIN_GP_ROLE = "Main GP"
export const PRESCRIBING_DOCTOR_ROLE = "Prescribing doctor"
export const MAIN_GP_AND_PRESCRIBER_ROLE = "Main GP · Prescribing doctor"
export const OTHER_PROFESSIONAL_ROLE = "Other professional"
export const NO_MEDICATION = "No medication"

export type TreatingProfessionalCard = {
  key: string
  /** The client's own record of them, or null for a role nobody holds. */
  contactId: string | null
  role: string
  name: string | null
  /** Shown in place of the name when nobody holds the role. */
  missing: "not-recorded" | "no-medication" | null
  facts: readonly (string | null)[]
}

function phoneFact(phone: string | null | undefined): string | null {
  const formatted = formatAustralianPhone(phone)
  return formatted || null
}

/** The same on every page: where they work, the phone, and the note when there is one. */
function factsFor(person: TreatingProfessional): readonly (string | null)[] {
  return [person.organisationName ?? null, phoneFact(person.phone), person.notes?.trim() || null]
}

/**
 * `all`: with who prescribes, in the interview. `contacts`: Client details, where the contact
 * details say nothing about medication, because a receptionist will see them (PG-14).
 */
export type TreatingScope = "contacts" | "all"

/** Who is shown, in order, and with which role (DT-6). */
export function treatingProfessionalCards(
  contacts: readonly TreatingProfessional[],
  medication: MedicationSupervisionRecord | null | undefined,
  scope: TreatingScope
): TreatingProfessionalCard[] {
  const main = resolveMainMedicalContact([...contacts])
  const withPrescriber = scope === "all"
  const prescriberId = withPrescriber ? (medication?.supervisingProfessionalId ?? null) : null
  const byProfessional = new Map(
    contacts.map((person) => [person.professionalId, person] as const)
  )
  const cards: TreatingProfessionalCard[] = []
  const shown = new Set<string>()

  const mainIsPrescriber =
    main != null && prescriberId === main.professionalId

  if (main) {
    cards.push({
      key: main.id,
      role: mainIsPrescriber ? MAIN_GP_AND_PRESCRIBER_ROLE : MAIN_GP_ROLE,
      name: main.name.trim() || null,
      missing: null,
      contactId: main.id,
      facts: factsFor(main),
    })
    shown.add(main.professionalId)
  } else {
    cards.push({
      key: "main-gp-missing",
      role: MAIN_GP_ROLE,
      name: null,
      missing: "not-recorded",
      contactId: null,
      facts: [],
    })
  }

  let prescriberShown = mainIsPrescriber
  if (prescriberId && !shown.has(prescriberId)) {
    const person = byProfessional.get(prescriberId)
    if (person) {
      cards.push({
        key: person.id,
        role: PRESCRIBING_DOCTOR_ROLE,
        name: person.name.trim() || null,
        missing: null,
        contactId: person.id,
        facts: factsFor(person),
      })
      shown.add(person.professionalId)
      prescriberShown = true
    }
  }

  if (withPrescriber && !prescriberShown) {
    cards.push({
      key: "prescriber-missing",
      role: PRESCRIBING_DOCTOR_ROLE,
      name: medication?.takingMedication === "no" ? NO_MEDICATION : null,
      missing: medication?.takingMedication === "no" ? "no-medication" : "not-recorded",
      contactId: null,
      facts: [],
    })
  }

  for (const person of contacts) {
    if (shown.has(person.professionalId)) continue
    cards.push({
      key: person.id,
      role: OTHER_PROFESSIONAL_ROLE,
      name: person.name.trim() || null,
      missing: null,
      contactId: person.id,
      facts: factsFor(person),
    })
  }

  return cards
}

/**
 * Treating professionals, one card each (DT-6).
 * Tapping is decided by the place that shows the cards.
 */
export function TreatingProfessionals({
  contacts,
  medication,
  scope,
  onOpenContact,
  onOpenMissing,
  onAdd,
}: {
  contacts: readonly TreatingProfessional[]
  medication: MedicationSupervisionRecord | null | undefined
  scope: TreatingScope
  /** Opens that person's own form. */
  onOpenContact?: (contactId: string) => void
  /** Nobody holds this role: opens the form that sets it. */
  onOpenMissing?: (role: "main" | "prescriber") => void
  onAdd?: () => void
}) {
  const cards = treatingProfessionalCards(contacts, medication, scope)

  return (
    <div className="space-y-2">
      <RecordCardList>
        {cards.map((card) => {
          const { contactId } = card
          const open = contactId
            ? onOpenContact && (() => onOpenContact(contactId))
            : onOpenMissing && (() => onOpenMissing(card.role === PRESCRIBING_DOCTOR_ROLE ? "prescriber" : "main"))
          return (
            <RecordCard
              key={card.key}
              role={card.role}
              name={card.name ?? (card.missing === "no-medication" ? NO_MEDICATION : undefined)}
              facts={card.facts}
              onOpen={open}
            />
          )
        })}
      </RecordCardList>
      {onAdd ? (
        <div className="pt-2">
          <AddButton onClick={onAdd}>+ Add treating professional</AddButton>
        </div>
      ) : null}
    </div>
  )
}
