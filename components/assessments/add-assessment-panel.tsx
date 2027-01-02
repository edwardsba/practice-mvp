"use client"

import { useEffect, useRef, useState } from "react"

import { startBackgroundInterviewAction } from "@/app/clients/[client_id]/background/actions"
import { ImportSageSrPanel } from "@/components/assessments/import-sage-sr-panel"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { MultiChoiceField, SearchField } from "@/components/shared/fields"
import { usePageMove } from "@/components/shared/leaving"
import { EmptyLine, StatusLine } from "@/components/shared/messages"
import { SendEmailPanel } from "@/components/shared/send-email-panel/send-email-panel"
import { SidePanel } from "@/components/shared/side-panel"
import { whatNext, type AddAssessmentRow } from "@/lib/assessments/add-assessment-rows"
import { loadAddAssessment } from "@/lib/assessments/load-add-assessment"
import type { AssessmentNote } from "@/lib/navigation/panel-url"
import { couldNot, emptyList, LOADING, STARTING } from "@/lib/ui/message-words"
import { panelTextLinkLook } from "@/lib/ui/button-look"

type Loaded = NonNullable<Awaited<ReturnType<typeof loadAddAssessment>>>

/** The interview is ours to write; an assessment's own name keeps its capitals. */
const midSentence = (row: AddAssessmentRow) => ("interview" in row.start! ? "background interview" : row.name)

/**
 * AS-7: every assessment is added here. What first, then how: send it to the client, or
 * start it now. `preselect` ticks some, with commas between their codes.
 */
export function AddAssessmentPanel({
  clientId,
  preselect,
  note,
  onClose,
}: {
  clientId: string
  preselect: string | null
  /** Opened from a session note, what is started goes with that note. */
  note: AssessmentNote | null
  onClose: () => void
}) {
  const move = usePageMove()
  const bodyRef = useRef<HTMLDivElement>(null)
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [ticked, setTicked] = useState<string[]>([])
  const [starting, setStarting] = useState(false)
  const [onTop, setOnTop] = useState<"send" | "report" | null>(null)

  // The address is read afresh each time the page is drawn, so compare what it says.
  const forNote = JSON.stringify(note)
  useEffect(() => {
    let current = true
    loadAddAssessment(clientId, JSON.parse(forNote) as AssessmentNote | null)
      .then((found) => {
        if (!current) return
        if (!found) return setError(couldNot("find", { object: "this client", tryAgain: false }))
        setLoaded(found)
        const wanted = (preselect ?? "").toLowerCase().split(",")
        setTicked(
          found.groups
            .flatMap((group) => group.rows)
            .filter((row) => wanted.includes(row.code.toLowerCase()) && (row.canSend || row.start))
            .map((row) => row.code)
        )
      })
      .catch(() => {
        if (current) setError(couldNot("load", "the assessments"))
      })
    return () => {
      current = false
    }
  }, [clientId, preselect, forNote])

  useEffect(() => {
    // Only the first it opened with: a tick must not move the page.
    if (loaded && preselect) {
      bodyRef.current?.querySelector("input:checked")?.scrollIntoView({ block: "center" })
    }
  }, [loaded, preselect])

  const rows = loaded?.groups.flatMap((group) => group.rows) ?? []
  const next = whatNext(ticked.flatMap((code) => rows.find((row) => row.code === code) ?? []))
  const wanted = search.trim().toLowerCase()
  const groups = (loaded?.groups ?? [])
    .map((group) => ({ ...group, rows: group.rows.filter((row) => row.name.toLowerCase().includes(wanted)) }))
    .filter((group) => group.rows.length > 0)

  async function start(row: AddAssessmentRow) {
    if (!row.start || starting) return
    if ("href" in row.start) return void move.instead(row.start.href)
    setStarting(true)
    setError(null)
    const result = await startBackgroundInterviewAction(clientId).catch(() => null)
    if (!result || result.error || !result.interviewId) {
      setStarting(false)
      setError(result?.error ?? couldNot("start", "the background interview"))
      return
    }
    void move.instead(`/clients/${clientId}/background/interview`)
  }

  const send = loaded?.send
  return (
    <>
      <SidePanel
        title="Add assessment"
        summary={loaded?.clientName}
        onDismiss={onClose}
        saving={starting}
        error={error}
        bodyRef={bodyRef}
        footer={
          loaded ? (
            <div className="space-y-3">
              <StatusLine>{next.words}</StatusLine>
              {next.start || next.send ? (
                <ButtonRow
                  pending={starting}
                  main={
                    next.send ? (
                      <Button kind="main" type="button" onClick={() => setOnTop("send")}>
                        Send to client
                      </Button>
                    ) : (
                      <Button
                        kind="main"
                        type="button"
                        pending={starting}
                        pendingWords={STARTING}
                        onClick={() => void start(next.start!)}
                      >
                        {`${next.start!.resume ? "Resume" : "Start"} ${midSentence(next.start!)}`}
                      </Button>
                    )
                  }
                  secondary={
                    next.send && next.start ? (
                      <Button kind="secondary" type="button" onClick={() => void start(next.start!)}>
                        Start now
                      </Button>
                    ) : undefined
                  }
                />
              ) : null}
            </div>
          ) : undefined
        }
      >
        {!loaded ? (
          error ? null : <StatusLine>{LOADING}</StatusLine>
        ) : (
          <div className="space-y-6">
            <SearchField
              id="assessment_search"
              label="Search by name"
              placeholder="Search by name"
              value={search}
              onChange={setSearch}
            />
            {groups.length === 0 ? (
              <EmptyLine>{emptyList("assessments match", { yet: false })}</EmptyLine>
            ) : (
              groups.map((group) => (
                <MultiChoiceField
                  key={group.title}
                  id={`assessments_${group.title.replaceAll(" ", "_").toLowerCase()}`}
                  label={group.title}
                  values={ticked}
                  onChange={setTicked}
                  options={group.rows.map((row) => ({
                    value: row.code,
                    label: row.name,
                    hint: row.hint,
                    disabled: !row.canSend && !row.start,
                  }))}
                />
              ))
            )}
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{loaded.attachment}</p>
              <button type="button" className={panelTextLinkLook} onClick={() => setOnTop("report")}>
                Import a SAGE-SR or NetSCID-5 report
              </button>
            </div>
          </div>
        )}
      </SidePanel>
      {send?.templateVariables ? (
        <SendEmailPanel
          kind="communication"
          open={onTop === "send"}
          onOpenChange={(open) => setOnTop(open ? "send" : null)}
          practiceId={send.practiceId}
          clientId={send.clientId}
          clientEmail={send.clientEmail}
          practitionerProfileId={send.practitionerProfileId}
          templateVariables={send.templateVariables}
          appointmentId={loaded?.appointmentId ?? undefined}
          defaultAssessments={send.defaultAssessments.map((item) => ({ ...item, selected: ticked.includes(item.code) }))}
          initialTemplateKey="send_assessment"
          onSendComplete={({ sent }) => {
            if (sent) onClose()
          }}
        />
      ) : null}
      {onTop === "report" ? <ImportSageSrPanel clientId={clientId} onClose={() => setOnTop(null)} /> : null}
    </>
  )
}
