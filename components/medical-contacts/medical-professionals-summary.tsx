"use client"

import type { ReactNode } from "react"
import { PlusCircle } from "lucide-react"

import { medicalContactFactLines } from "@/lib/client-background/interview-section-1-4-facts"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import { resolveMainMedicalContact } from "@/lib/medical-contacts/rules"
import { cn } from "@/lib/utils"

export type MedicalProfessionalSummaryLine = {
  id: string
  professionalId: string
  name: string
  organisationName: string | null
  phone: string | null
  isMain: boolean
}

const mutedEmptyClass = "italic text-muted-foreground"
const valueLineClass =
  "underline decoration-muted-foreground/50 decoration-1 underline-offset-4"

function LinedValue({
  label,
  children,
  onOpen,
  empty,
}: {
  label: string
  children: ReactNode
  onOpen?: () => void
  empty?: boolean
}) {
  const body = (
    <div className={cn("text-sm", empty && mutedEmptyClass, !empty && valueLineClass)}>
      {children}
    </div>
  )
  return (
    <div className="space-y-1 py-2.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      {onOpen ? (
        <button
          type="button"
          className="flex min-h-11 w-full flex-col justify-center rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onOpen}
        >
          {body}
        </button>
      ) : (
        body
      )}
    </div>
  )
}

function formatPrescribingDoctor(
  medication: MedicationSupervisionRecord | null | undefined,
  contacts: MedicalProfessionalSummaryLine[]
): { text: string; empty: boolean } {
  const ids = medication?.supervisingProfessionalIds ?? []
  if (ids.length > 0) {
    const byId = new Map(contacts.map((row) => [row.professionalId, row] as const))
    const names = ids
      .map((id) => byId.get(id)?.name.trim())
      .filter((name): name is string => Boolean(name))
    if (names.length > 0) return { text: names.join(", "), empty: false }
  }
  if (medication?.takingMedication === "no") {
    return { text: "No medication", empty: true }
  }
  return { text: "Not recorded", empty: true }
}

/**
 * Main GP and Prescribing doctor lines, then Other professionals (DT-6).
 */
export function MedicalProfessionalsSummary({
  contacts,
  medication,
  onOpen,
  onAdd,
  addLabel = "Add treating professional",
}: {
  contacts: MedicalProfessionalSummaryLine[]
  medication: MedicationSupervisionRecord | null | undefined
  onOpen?: () => void
  onAdd?: () => void
  addLabel?: string
}) {
  const main = resolveMainMedicalContact(contacts)
  const supervisorIds = new Set(medication?.supervisingProfessionalIds ?? [])
  const prescribing = formatPrescribingDoctor(medication, contacts)
  const others = contacts.filter(
    (row) =>
      row.professionalId !== main?.professionalId &&
      !supervisorIds.has(row.professionalId)
  )

  return (
    <div className="divide-y">
      <LinedValue
        label="Main GP"
        onOpen={onOpen}
        empty={!main}
      >
        {main
          ? [main.name, main.organisationName?.trim()].filter(Boolean).join(" · ")
          : "Not recorded"}
      </LinedValue>
      <LinedValue label="Prescribing doctor" onOpen={onOpen} empty={prescribing.empty}>
        {prescribing.text}
      </LinedValue>
      <div className="space-y-1 py-2.5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Other professionals
        </p>
        {others.length === 0 ? (
          <p className={cn("min-h-11 text-sm", mutedEmptyClass)}>None</p>
        ) : (
          <ul className="space-y-2">
            {others.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full flex-col justify-center rounded-sm text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={onOpen}
                >
                  {medicalContactFactLines({
                    name: row.name,
                    organisationName: row.organisationName,
                    phone: row.phone,
                  }).map((line) => (
                    <span key={line} className={valueLineClass}>
                      {line}
                    </span>
                  ))}
                </button>
              </li>
            ))}
          </ul>
        )}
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
    </div>
  )
}
