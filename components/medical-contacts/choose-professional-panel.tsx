"use client"

import { useCallback, useEffect, useState } from "react"

import { currentPracticeIdAction } from "@/app/clients/[client_id]/medical-contacts/actions"
import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import {
  professionalOptionLabel,
  type ProfessionalOption,
} from "@/lib/client-background/professionals"

/** Choose an existing professional, or add one, with the shared record panel (PN-2). */
export function ChooseProfessionalPanel(props: {
  open: boolean
  title: string
  professionals: ProfessionalOption[]
  excludeIds?: readonly string[]
  onChosen: (professionalId: string) => boolean | Promise<boolean>
  onClose: () => void
}) {
  if (!props.open) return null
  return <ChooseProfessionalPanelOpen {...props} />
}

function ChooseProfessionalPanelOpen({
  title,
  professionals,
  excludeIds,
  onChosen,
  onClose,
}: {
  open: boolean
  title: string
  professionals: ProfessionalOption[]
  excludeIds?: readonly string[]
  onChosen: (professionalId: string) => boolean | Promise<boolean>
  onClose: () => void
}) {
  const [practiceId, setPracticeId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void currentPracticeIdAction().then((id) => {
      if (!cancelled) setPracticeId(id)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const excludeKey = (excludeIds ?? []).join(",")
  const search = useCallback(
    async (query: string) => {
      const excluded = new Set(excludeKey ? excludeKey.split(",") : [])
      const needle = query.trim().toLowerCase()
      return professionals
        .filter((row) => !excluded.has(row.professionalId))
        .filter((row) =>
          needle ? professionalOptionLabel(row).toLowerCase().includes(needle) : true
        )
        .map((row) => ({
          id: row.professionalId,
          label: professionalOptionLabel(row),
          bestMatch: false,
        }))
    },
    [professionals, excludeKey]
  )

  if (!practiceId) return null

  return (
    <RecordPanel
      open
      mode="choose"
      practiceId={practiceId}
      recordType="professional"
      title={title}
      search={search}
      onChosen={onChosen}
      onClose={onClose}
    />
  )
}
