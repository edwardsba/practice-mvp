"use client"

import { PlusCircle } from "lucide-react"

import { RecordCard } from "@/components/shared/details"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import { resolveMainMedicalContact } from "@/lib/medical-contacts/rules"

export const MAIN_GP_ROLE = "Main GP"
export const PRESCRIBING_DOCTOR_ROLE = "Prescribing doctor"
export const MAIN_GP_AND_PRESCRIBER_ROLE = "Main GP · Prescribing doctor"
export const OTHER_PROFESSIONAL_ROLE = "Other professional"
export const NO_MEDICATION = "No medication"

export type TreatingProfessional = {
  id: string
  professionalId: string
  name: string
  isMain: boolean
  organisationName?: string | null
  phone?: string | null
  notes?: string | null
}

export type TreatingProfessionalCard = {
  key: string
  role: string
  name: string | null
  /** Shown in place of the name when nobody holds the role. */
  missing: "not-recorded" | "no-medication" | null
  professionalId: string | null
  facts: readonly (string | null)[]
}

function phoneFact(phone: string | null | undefined): string | null {
  const formatted = formatAustralianPhone(phone)
  return formatted || null
}

function factsFor(
  person: TreatingProfessional,
  facts: "organisation" | "notes"
): readonly (string | null)[] {
  if (facts === "notes") return [person.notes ?? null]
  return [person.organisationName ?? null, phoneFact(person.phone)]
}

/**
 * Who is shown, in order, and with which role (DT-6).
 * Client details asks for the main GP and prescribing doctors only.
 */
export function treatingProfessionalCards(
  contacts: readonly TreatingProfessional[],
  medication: MedicationSupervisionRecord | null | undefined,
  options: {
    scope: "main-and-prescriber" | "all"
    facts: "organisation" | "notes"
  }
): TreatingProfessionalCard[] {
  const main = resolveMainMedicalContact([...contacts])
  const prescriberIds = medication?.supervisingProfessionalIds ?? []
  const byProfessional = new Map(
    contacts.map((person) => [person.professionalId, person] as const)
  )
  const cards: TreatingProfessionalCard[] = []
  const shown = new Set<string>()

  const mainIsPrescriber =
    main != null && prescriberIds.includes(main.professionalId)

  if (main) {
    cards.push({
      key: main.id,
      role: mainIsPrescriber ? MAIN_GP_AND_PRESCRIBER_ROLE : MAIN_GP_ROLE,
      name: main.name.trim() || null,
      missing: null,
      professionalId: main.professionalId,
      facts: factsFor(main, options.facts),
    })
    shown.add(main.professionalId)
  } else {
    cards.push({
      key: "main-gp-missing",
      role: MAIN_GP_ROLE,
      name: null,
      missing: "not-recorded",
      professionalId: null,
      facts: [],
    })
  }

  let prescriberShown = mainIsPrescriber
  for (const id of prescriberIds) {
    if (shown.has(id)) continue
    const person = byProfessional.get(id)
    if (!person) continue
    cards.push({
      key: person.id,
      role: PRESCRIBING_DOCTOR_ROLE,
      name: person.name.trim() || null,
      missing: null,
      professionalId: person.professionalId,
      facts: factsFor(person, options.facts),
    })
    shown.add(person.professionalId)
    prescriberShown = true
  }

  if (!prescriberShown) {
    cards.push({
      key: "prescriber-missing",
      role: PRESCRIBING_DOCTOR_ROLE,
      name: medication?.takingMedication === "no" ? NO_MEDICATION : null,
      missing: medication?.takingMedication === "no" ? "no-medication" : "not-recorded",
      professionalId: null,
      facts: [],
    })
  }

  if (options.scope === "all") {
    for (const person of contacts) {
      if (shown.has(person.professionalId)) continue
      cards.push({
        key: person.id,
        role: OTHER_PROFESSIONAL_ROLE,
        name: person.name.trim() || null,
        missing: null,
        professionalId: person.professionalId,
        facts: factsFor(person, options.facts),
      })
    }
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
  facts,
  onOpenContact,
  onOpenMissing,
  onAdd,
  addLabel = "Add treating professional",
}: {
  contacts: readonly TreatingProfessional[]
  medication: MedicationSupervisionRecord | null | undefined
  scope: "main-and-prescriber" | "all"
  facts: "organisation" | "notes"
  /** Opens that person's own form. */
  onOpenContact?: (professionalId: string) => void
  /** Opens the same form today's empty role card opened. */
  onOpenMissing?: () => void
  onAdd?: () => void
  addLabel?: string
}) {
  const cards = treatingProfessionalCards(contacts, medication, { scope, facts })

  return (
    <div className="space-y-2">
      <ul className="space-y-2">
        {cards.map((card) => {
          const professionalId = card.professionalId
          const open = professionalId
            ? onOpenContact
              ? () => onOpenContact(professionalId)
              : onOpenMissing
            : onOpenMissing
          return (
            <li key={card.key}>
              <RecordCard
                role={card.role}
                name={card.name ?? (card.missing === "no-medication" ? NO_MEDICATION : undefined)}
                facts={card.facts}
                onOpen={open}
              />
            </li>
          )
        })}
      </ul>
      {onAdd ? (
        <div className="pt-2">
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            onClick={onAdd}
          >
            <PlusCircle className="size-4" aria-hidden />
            {addLabel}
          </button>
        </div>
      ) : null}
    </div>
  )
}
