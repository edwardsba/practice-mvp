"use client"

import { useState } from "react"
import { createPortal } from "react-dom"

import { usePageMove } from "@/components/shared/leaving"
import { MedicalSupervisionPanel } from "@/components/client-background/medical-supervision-panel"
import type { TreatingProfessionalStart } from "@/components/medical-contacts/treating-professional-form"
import { TreatingProfessionals } from "@/components/medical-contacts/treating-professionals"
import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import type { MedicationSupervisionRecord } from "@/lib/client-background/types"
import type { TreatingProfessional } from "@/lib/medical-contacts/treating-professionals"

type Open = { id: string } | { add: "main" | "other" } | "medication" | null

/**
 * A client's treating professionals, to read and change, in the interview and on Client
 * details (DT-6). Tapping a person opens their own form. Without `medication`, nothing here
 * says who prescribes.
 */
export function TreatingProfessionalsSection({
  clientId,
  contacts,
  medication,
  onMedicationSaved,
}: {
  clientId: string
  contacts: readonly TreatingProfessional[]
  medication?: MedicationSupervisionRecord
  onMedicationSaved?: (medication: MedicationSupervisionRecord) => void
}) {
  const move = usePageMove()
  const [open, setOpen] = useState<Open>(null)
  const close = () => {
    setOpen(null)
    move.refresh()
  }
  const prefill = (isMain: boolean): TreatingProfessionalStart => ({
    clientId,
    listedIds: contacts.map((contact) => contact.professionalId),
    isMain,
  })

  return (
    <>
      <TreatingProfessionals
        contacts={contacts}
        medication={medication}
        scope={medication ? "all" : "contacts"}
        onOpenContact={(id) => setOpen({ id })}
        onOpenMissing={(role) => setOpen(role === "prescriber" ? "medication" : { add: "main" })}
        onAdd={() => setOpen({ add: "other" })}
      />
      {open === "medication" && medication ? (
        <MedicalSupervisionPanel
          clientId={clientId}
          medication={medication}
          medicalContacts={contacts.flatMap((contact) => contact.professional ?? [])}
          onSaved={onMedicationSaved}
          onClose={() => setOpen(null)}
        />
      ) : open && open !== "medication"
        ? createPortal(
            "id" in open ? (
              <RecordPanel mode="edit" recordType="treating_professional" id={open.id} onClose={close} />
            ) : (
              <RecordPanel
                mode="add"
                recordType="treating_professional"
                prefill={prefill(open.add === "main")}
                onAdded={close}
                onClose={close}
              />
            ),
            document.body
          )
        : null}
    </>
  )
}
