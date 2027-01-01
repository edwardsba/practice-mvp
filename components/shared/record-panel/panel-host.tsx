"use client"

import dynamic from "next/dynamic"
import { Suspense } from "react"
import { usePathname, useSearchParams } from "next/navigation"

import { usePageMove } from "@/components/shared/leaving"
import {
  readAddAssessment,
  readAgreementNeeded,
  readBackground,
  readEmail,
  readPanel,
  readStart,
  withoutPanel,
  type PanelRecord,
} from "@/lib/navigation/panel-url"
import type { RecordTypeId } from "@/components/shared/record-panel/record-type-meta"

// Every form in the app is behind this, so a page fetches it only when a panel opens.
const RecordPanel = dynamic(() =>
  import("@/components/shared/record-panel/record-panel").then((file) => file.RecordPanel)
)

const AddAssessmentPanel = dynamic(() =>
  import("@/components/assessments/add-assessment-panel").then((file) => file.AddAssessmentPanel)
)

const BackgroundPanel = dynamic(() =>
  import("@/components/client-background/background-panel").then((file) => file.BackgroundPanel)
)

const AgreementNeededPanel = dynamic(() =>
  import("@/components/onboarding/agreement-needed-panel").then((file) => file.AgreementNeededPanel)
)

const EmailPanel = dynamic(() =>
  import("@/components/communications/email-panel").then((file) => file.EmailPanel)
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
  const move = usePageMove()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const panel = readPanel(searchParams)

  function close() {
    void move.closePanel(withoutPanel(pathname, searchParams))
  }

  function onDeleted(id: string) {
    // Over the record's own page, which has gone too: on to the list it was in.
    const at = pathname.indexOf(`/${id}`)
    if (at < 0) close()
    else void move.instead(pathname.slice(0, at))
  }

  const adding = readAddAssessment(searchParams)
  if (adding) return <AddAssessmentPanel key={JSON.stringify(adding)} {...adding} onClose={close} />
  const background = readBackground(searchParams)
  if (background) return <BackgroundPanel key={background.clientId} {...background} onClose={close} />
  const agreement = readAgreementNeeded(searchParams)
  if (agreement) return <AgreementNeededPanel key={JSON.stringify(agreement)} {...agreement} onClose={close} />
  const email = readEmail(searchParams)
  if (email) return <EmailPanel key={email.communicationId} {...email} onClose={close} />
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

  const start = readStart(searchParams)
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
