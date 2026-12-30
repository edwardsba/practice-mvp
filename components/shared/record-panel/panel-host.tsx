"use client"

import dynamic from "next/dynamic"
import { Suspense } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { usePageMove } from "@/components/shared/leaving"
import {
  PANEL_START_KEYS,
  readPanel,
  withoutPanel,
  type PanelRecord,
} from "@/lib/navigation/panel-url"
import type { RecordTypeId } from "@/components/shared/record-panel/record-type-meta"

// Every form in the app is behind this, so a page fetches it only when a panel opens.
const RecordPanel = dynamic(() =>
  import("@/components/shared/record-panel/record-panel").then((file) => file.RecordPanel)
)

/**
 * The side panel an address asks for, over whichever page it is on (PN-2). It is in the
 * app's frame, once, so a page only links to `panelHref`.
 */
export function PanelHost() {
  return (
    <Suspense fallback={null}>
      <PanelFromAddress />
    </Suspense>
  )
}

function PanelFromAddress() {
  const router = useRouter()
  const move = usePageMove()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const panel = readPanel(searchParams)

  function close() {
    move.samePage(withoutPanel(pathname, searchParams))
    router.refresh()
  }

  function onDeleted(id: string) {
    if (pathname !== `/appointments/${id}`) return close()
    move.samePage("/appointments")
    router.refresh()
  }

  if (!panel) return null

  const recordType = recordTypeOf(panel.record)
  if (panel.mode !== "add") {
    const shared = { recordType, id: panel.id, onClose: close, onDeleted }
    const key = `${panel.mode}-${recordType}-${panel.id}`
    return panel.mode === "edit" ? (
      <RecordPanel key={key} mode="edit" {...shared} />
    ) : (
      <RecordPanel key={key} mode="view" {...shared} />
    )
  }

  const start = Object.fromEntries(
    PANEL_START_KEYS.flatMap((key) => {
      const value = searchParams.get(key)
      return value ? [[key, value]] : []
    })
  )
  return (
    <RecordPanel
      key={`new-${recordType}-${JSON.stringify(start)}`}
      mode="add"
      recordType={recordType}
      prefill={start}
      onClose={close}
      onDeleted={onDeleted}
    />
  )
}

function recordTypeOf(record: PanelRecord): RecordTypeId {
  return record.replaceAll("-", "_") as RecordTypeId
}
