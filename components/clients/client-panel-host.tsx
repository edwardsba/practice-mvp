"use client"

import { useCallback } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import {
  PANEL_NEW_CLIENT,
  pathWithoutPanelParams,
} from "@/lib/appointments/panel-url"

export function ClientPanelHost({ practiceId }: { practiceId: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const panel = searchParams.get("panel")

  const close = useCallback(() => {
    router.replace(pathWithoutPanelParams(pathname, searchParams.toString()))
    router.refresh()
  }, [pathname, router, searchParams])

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
