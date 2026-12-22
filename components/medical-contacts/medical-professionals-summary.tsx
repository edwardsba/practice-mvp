"use client"

import { PlusCircle } from "lucide-react"

import {
  AnswerList,
  DetailLine,
  DetailList,
  EmptyValue,
  RecordCard,
  ValueButton,
} from "@/components/shared/details"
import { formatAustralianPhone } from "@/lib/format/phone"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import { resolveMainMedicalContact } from "@/lib/medical-contacts/rules"

export type MedicalProfessionalSummaryLine = {
  id: string
  professionalId: string
  name: string
  organisationName: string | null
  phone: string | null
  isMain: boolean
}

function prescribingNames(
  medication: MedicationSupervisionRecord | null | undefined,
  contacts: MedicalProfessionalSummaryLine[]
): string[] {
  const ids = medication?.supervisingProfessionalIds ?? []
  if (ids.length === 0) return []
  const byId = new Map(contacts.map((row) => [row.professionalId, row] as const))
  return ids
    .map((id) => byId.get(id)?.name.trim())
    .filter((name): name is string => Boolean(name))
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
  const names = prescribingNames(medication, contacts)
  const others = contacts.filter(
    (row) =>
      row.professionalId !== main?.professionalId &&
      !supervisorIds.has(row.professionalId)
  )

  const mainValue = main
    ? [main.name, main.organisationName?.trim()].filter(Boolean).join(" · ")
    : null

  return (
    <div>
      <DetailList>
        <DetailLine
          label="Main GP"
          value={
            onOpen ? (
              <ValueButton onClick={onOpen}>
                {mainValue ?? <EmptyValue />}
              </ValueButton>
            ) : (
              mainValue ?? <EmptyValue />
            )
          }
        />
        <DetailLine
          label="Prescribing doctor"
          value={
            onOpen ? (
              <ValueButton onClick={onOpen}>
                {names.length > 0 ? (
                  <AnswerList items={names} />
                ) : medication?.takingMedication === "no" ? (
                  "No medication"
                ) : (
                  <EmptyValue />
                )}
              </ValueButton>
            ) : names.length > 0 ? (
              <AnswerList items={names} />
            ) : medication?.takingMedication === "no" ? (
              "No medication"
            ) : (
              <EmptyValue />
            )
          }
        />
      </DetailList>
      <div className="space-y-2 py-2.5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Other professionals
        </p>
        {others.length === 0 ? (
          <EmptyValue list />
        ) : (
          <ul className="space-y-2">
            {others.map((row) => (
              <li key={row.id}>
                <RecordCard
                  name={row.name.trim() || "Unnamed"}
                  facts={[
                    row.organisationName,
                    row.phone?.trim() ? formatAustralianPhone(row.phone) : null,
                  ]}
                  onOpen={onOpen}
                />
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
