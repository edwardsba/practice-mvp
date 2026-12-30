"use client"

import { useCallback, useMemo } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { usePageMove } from "@/components/shared/leaving"

import { RecordPanel } from "@/components/shared/record-panel/record-panel"
import {
  PANEL_APPOINTMENT,
  PANEL_EDIT_APPOINTMENT,
  PANEL_NEW_APPOINTMENT,
  pathWithoutPanelParams,
} from "@/lib/appointments/panel-url"

export function AppointmentPanelHost({ practiceId }: { practiceId: string }) {
  const router = useRouter()
  const move = usePageMove()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const panel = searchParams.get("panel")
  const id = searchParams.get("id")
  const date = searchParams.get("date") ?? undefined
  const time = searchParams.get("time") ?? undefined
  const clientId = searchParams.get("clientId") ?? undefined

  const prefill = useMemo(
    () => ({
      date,
      time,
      clientId,
    }),
    [clientId, date, time]
  )

  const close = useCallback(() => {
    move.samePage(pathWithoutPanelParams(pathname, searchParams.toString()))
    router.refresh()
  }, [pathname, router, move, searchParams])

  const onDeleted = useCallback(
    (deletedId: string) => {
      if (pathname === `/appointments/${deletedId}`) {
        move.samePage("/appointments")
        router.refresh()
        return
      }
      close()
    },
    [close, pathname, router, move]
  )

  if (panel === PANEL_NEW_APPOINTMENT) {
    return (
      <RecordPanel
        key={`new-${date ?? ""}-${time ?? ""}-${clientId ?? ""}`}
        open
        mode="add"
        practiceId={practiceId}
        recordType="appointment"
        prefill={prefill}
        onClose={close}
        onDeleted={onDeleted}
      />
    )
  }

  if (panel === PANEL_APPOINTMENT && id) {
    return (
      <RecordPanel
        key={`view-${id}`}
        open
        mode="view"
        id={id}
        practiceId={practiceId}
        recordType="appointment"
        onClose={close}
        onDeleted={onDeleted}
      />
    )
  }

  if (panel === PANEL_EDIT_APPOINTMENT && id) {
    return (
      <RecordPanel
        key={`edit-${id}`}
        open
        mode="edit"
        id={id}
        practiceId={practiceId}
        recordType="appointment"
        onClose={close}
        onDeleted={onDeleted}
      />
    )
  }

  return null
}
