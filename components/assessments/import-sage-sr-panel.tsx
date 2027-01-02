"use client"

import { useState } from "react"
import { createPortal } from "react-dom"

import { usePageMove } from "@/components/shared/leaving"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { ActionWithMessage } from "@/components/shared/messages"
import { IMPORTING, requestNeverReachedServer, working } from "@/lib/ui/message-words"
import { SidePanel } from "@/components/shared/side-panel"

import { logError, logWarning } from "@/lib/log-error"
import { FileField } from "@/components/shared/fields"
import { statusColours } from "@/lib/ui/status-colours"
import { cn } from "@/lib/utils"

/** Human-readable labels for the report kinds the API route can detect. Kept here
 *  rather than imported from lib/sage-sr, since that module's SageSrReportKind type
 *  also includes "unknown" and "narrative_note" which never reach this success path —
 *  a route response only ever carries one of these once `ok: true`. */
const KIND_LABELS: Record<string, string> = {
  core_clinician: "Core Clinician Report",
  core_response: "Core Response Report",
  background: "Background Report",
  background_response: "Background Response Report",
  personality: "Personality Report",
  personality_response: "Personality Response Report",
  netscid_interview: "NetSCID-5",
  netscid_personality: "NetSCID-5 PD",
}

type FileStatus =
  | { state: "pending" }
  | { state: "uploading" }
  | { state: "success"; kind: string; mergedIntoExisting: boolean }
  | { state: "error"; message: string }

interface FileEntry {
  file: File
  status: FileStatus
}

interface ImportSuccessResponse {
  ok: true
  module: string
  kind: string
  assessment_instance_id: string
  merged_into_existing: boolean
}

interface ImportErrorResponse {
  ok?: false
  error: string
  code?: string
}

function isSuccessResponse(
  data: ImportSuccessResponse | ImportErrorResponse
): data is ImportSuccessResponse {
  return data.ok === true
}

/** Opens on top of the Add assessment panel (AS-7). */
export function ImportSageSrPanel({
  clientId,
  onClose,
}: {
  clientId: string
  onClose: () => void
}) {
  const move = usePageMove()
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [importing, setImporting] = useState(false)

  function updateStatus(index: number, status: FileStatus) {
    setEntries((current) =>
      current.map((entry, i) => (i === index ? { ...entry, status } : entry))
    )
  }

  async function handleImport() {
    setImporting(true)

    // Uploaded one at a time, deliberately not in parallel. importSageSrReport merges
    // a new file into an existing same-day instance for the same module by querying
    // for one first — two companion files (e.g. Core Clinician + Core Response)
    // uploaded in the same batch via Promise.all could both run that query before
    // either insert commits, each conclude nothing exists yet, and create two separate
    // instances instead of merging into one. Sequential upload avoids that race
    // entirely, at the cost of total time — acceptable here since this is a low-volume,
    // occasional admin action, not a bulk pipeline.
    for (let i = 0; i < entries.length; i++) {
      updateStatus(i, { state: "uploading" })

      const formData = new FormData()
      formData.append("file", entries[i].file)
      formData.append("client_id", clientId)

      try {
        const res = await fetch("/api/sage-sr/import", {
          method: "POST",
          body: formData,
        })

        // Read as text first rather than res.json() directly — if something upstream
        // (auth redirect, a platform-level error page, a crash before the route's own
        // JSON.stringify) returns a non-JSON body, res.json() throws immediately and
        // all we'd ever see is the generic network-error message below, with no way to
        // tell that apart from an actual dropped connection. Reading as text first lets
        // a bad body show up as its own distinct, diagnosable error state instead.
        const rawText = await res.text()
        let data: ImportSuccessResponse | ImportErrorResponse | null = null
        try {
          data = JSON.parse(rawText) as ImportSuccessResponse | ImportErrorResponse
        } catch {
          data = null
        }

        if (data && res.ok && isSuccessResponse(data)) {
          updateStatus(i, {
            state: "success",
            kind: data.kind,
            mergedIntoExisting: data.merged_into_existing,
          })
        } else if (data && !isSuccessResponse(data)) {
          updateStatus(i, {
            state: "error",
            message: `${data.error}${data.code ? ` (${data.code})` : ""}`,
          })
        } else {
          // Response wasn't JSON at all, or was JSON but not in the expected shape —
          // surface the status code and a snippet of the raw body so this is
          // diagnosable from the dialog alone, without needing Vercel's function logs.
          logWarning(`Report import: unexpected response ${res.status}`)
          updateStatus(i, {
            state: "error",
            message: `Unexpected response (HTTP ${res.status}): ${rawText.slice(0, 200) || "(empty body)"}`,
          })
        }
      } catch (err) {
        logError("Report import: request failed", err)
        updateStatus(i, {
          state: "error",
          message:
            requestNeverReachedServer(),
        })
      }
    }

    setImporting(false)
    // Don't router.refresh() here. Refreshing remounts this server-rendered page
    // and Radix closes the dialog, which wipes the per-file errors before they
    // can be read. Refresh on close instead, after the user has seen the results.
  }

  function handleOpenChange(nextOpen: boolean) {
    if (importing) return // don't let the dialog close mid-upload
    if (!nextOpen) {
      const shouldRefresh = entries.some(
        (entry) =>
          entry.status.state === "success" || entry.status.state === "error"
      )
      onClose()
      if (shouldRefresh) move.refresh()
    }
  }

  async function copyErrors() {
    const lines = entries
      .filter(
        (entry): entry is FileEntry & { status: { state: "error"; message: string } } =>
          entry.status.state === "error"
      )
      .map((entry) => `${entry.file.name}: ${entry.status.message}`)
    await navigator.clipboard.writeText(lines.join("\n"))
  }

  const hasResults = entries.some((entry) => entry.status.state !== "pending")
  const allDone =
    entries.length > 0 &&
    entries.every(
      (entry) =>
        entry.status.state === "success" || entry.status.state === "error"
    )

  if (typeof document === "undefined") return null

  return createPortal(
          <SidePanel
            title="Import a report"
            summary="Choose the PDFs you downloaded from TeleSage. The app works out which report each one is."
            saving={importing}
            onDismiss={() => handleOpenChange(false)}
            footer={
              allDone ? (
                <ButtonRow
                  main={
                    <Button kind="main" type="button" onClick={() => handleOpenChange(false)}>
                      Done
                    </Button>
                  }
                  secondary={
                    entries.some((entry) => entry.status.state === "error") ? (
                      <Button kind="secondary" type="button" onClick={copyErrors}>
                        Copy errors
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <ButtonRow
                  pending={importing}
                  main={
                    <Button
                      kind="main"
                      type="button"
                      disabled={entries.length === 0 || hasResults}
                      pending={importing}
                      pendingWords={IMPORTING}
                      onClick={handleImport}
                    >
                      {`Import ${entries.length || ""} file${entries.length === 1 ? "" : "s"}`.trim()}
                    </Button>
                  }
                  secondary={
                    <Button kind="secondary" type="button" onClick={() => handleOpenChange(false)}>
                      Cancel
                    </Button>
                  }
                />
              )
            }
          >
        <div className="space-y-4">
          <FileField
            id="sage-sr-files"
            label="PDF files"
            hint="NetSCID-5: the Interview Data report that includes the diagnoses, and the PD Report that lists every item. SAGE-SR: any of its six reports."
            accept="application/pdf"
            multiple
            disabled={importing}
            onChange={(files) => {
              const list = Array.from(files ?? [])
              setEntries(list.map((file) => ({ file, status: { state: "pending" } })))
            }}
          />

          {entries.length > 0 ? (
            <ul className="space-y-3 rounded-lg border p-3">
              {entries.map((entry, index) => (
                <li key={`${entry.file.name}-${index}`} className="space-y-1 text-sm">
                  {entry.status.state === "error" ? (
                    <ActionWithMessage
                      control={<div className="truncate font-medium">{entry.file.name}</div>}
                      error={entry.status.message}
                    />
                  ) : (
                    <>
                      <div className="truncate font-medium">{entry.file.name}</div>
                      <div className="text-muted-foreground">
                        {entry.status.state === "pending" ? "Ready to upload" : null}
                        {entry.status.state === "uploading" ? working("Uploading") : null}
                        {entry.status.state === "success" ? (
                          <span className={cn(statusColours.done.text)}>
                            {KIND_LABELS[entry.status.kind] ?? entry.status.kind}
                            {entry.status.mergedIntoExisting
                              ? " — merged"
                              : " — imported"}
                          </span>
                        ) : null}
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
          </SidePanel>,
          document.body
  )
}
