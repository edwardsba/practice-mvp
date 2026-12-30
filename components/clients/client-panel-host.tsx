"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { usePageMove } from "@/components/shared/leaving"

import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import {
  PANEL_NEW_CLIENT,
  pathWithoutPanelParams,
} from "@/lib/appointments/panel-url"

export function ClientPanelHost({ practiceId }: { practiceId: string }) {
  const router = useRouter()
  const move = usePageMove()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const panel = searchParams.get("panel")

  const close = useCallback(() => {
    move.samePage(pathWithoutPanelParams(pathname, searchParams.toString()))
    router.refresh()
  }, [pathname, router, move, searchParams])

  if (panel !== PANEL_NEW_CLIENT) return null

  return (
    <RecordPanel
      open
      mode="add"
      practiceId={practiceId}
      recordType="client"
      onClose={close}
    />
  )
}
