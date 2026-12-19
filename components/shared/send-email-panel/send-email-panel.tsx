"use client"

/**
 * Shared send panel (PN-7). One SidePanel for every email or communication.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { createPortal } from "react-dom"

import {
  applyLoadedCommunicationTemplate,
  communicationHasUnfilledVariables,
  emptySendKindFields,
  loadCommunicationTemplateById,
  sendFieldsDirty,
  sendKindEntry,
  SendKindExtraControls,
  skipMessage,
  toggleAssessmentChip,
  type CommunicationSendComplete,
  type CommunicationSendData,
  type CrisisPlanSendData,
  type PlanOrReportSendComplete,
  type PreSessionSendComplete,
  type PreSessionSendData,
  type ReportSendData,
  type SendDraft,
  type SendKindData,
  type SendKindFields,
  type TreatmentPlanSendData,
} from "@/components/shared/send-email-panel/send-kinds"
import { SidePanel } from "@/components/shared/side-panel"
import { getAppointmentEmailTemplateVariables } from "@/lib/actions/appointments"
import { Button } from "@/components/ui/button"
import {
  ConfirmDialog,
  discardChangesCopy,
} from "@/components/ui/confirm-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

type SharedPanelProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export type SendEmailPanelProps =
  | (SharedPanelProps & {
      kind: "communication"
      onSendComplete: (result: CommunicationSendComplete) => void
    } & CommunicationSendData)
  | (SharedPanelProps & {
      kind: "treatment_plan"
      onSendComplete: (result: PlanOrReportSendComplete) => void
    } & TreatmentPlanSendData)
  | (SharedPanelProps & {
      kind: "report"
      onSendComplete: (result: PlanOrReportSendComplete) => void
    } & ReportSendData)
  | (SharedPanelProps & {
      kind: "crisis_plan"
      onSendComplete: (result: PlanOrReportSendComplete) => void
    } & CrisisPlanSendData)
  | (SharedPanelProps & {
      kind: "pre_session"
      onSendComplete: (result: PreSessionSendComplete) => void
    } & PreSessionSendData)

function kindDataOf(props: SendEmailPanelProps): SendKindData {
  if (props.kind === "communication") {
    return {
      kind: "communication",
      practiceId: props.practiceId,
      clientId: props.clientId,
      clientEmail: props.clientEmail,
      practitionerProfileId: props.practitionerProfileId,
      templateVariables: props.templateVariables,
      defaultAssessments: props.defaultAssessments,
      initialTemplateKey: props.initialTemplateKey,
      appointmentId: props.appointmentId,
    }
  }
  if (props.kind === "treatment_plan") {
    return {
      kind: "treatment_plan",
      to: props.to,
      treatmentPlanId: props.treatmentPlanId,
      templateVariables: props.templateVariables,
    }
  }
  if (props.kind === "report") {
    return {
      kind: "report",
      reportId: props.reportId,
      defaultTo: props.defaultTo,
      addressOptions: props.addressOptions,
      templateVariables: props.templateVariables,
      sendEndpoint: props.sendEndpoint,
    }
  }
  if (props.kind === "crisis_plan") {
    return {
      kind: "crisis_plan",
      to: props.to,
      crisisPlanId: props.crisisPlanId,
      templateVariables: props.templateVariables,
    }
  }
  return { kind: "pre_session", appointmentId: props.appointmentId }
}

function draftOf(fields: SendKindFields): SendDraft {
  return {
    to: fields.to,
    cc: fields.cc,
    bcc: fields.bcc,
    subject: fields.subject,
    message: fields.message,
  }
}

function subscribeNoop() {
  return () => {}
}

function clientMounted() {
  return true
}

function serverMounted() {
  return false
}

export function SendEmailPanel(props: SendEmailPanelProps) {
  const mounted = useSyncExternalStore(
    subscribeNoop,
    clientMounted,
    serverMounted
  )
  if (!props.open || !mounted) return null
  return createPortal(
    <SendEmailPanelBody
      key={`${props.kind}:${JSON.stringify(kindDataOf(props))}`}
      {...props}
    />,
    document.body
  )
}

function SendEmailPanelBody(props: SendEmailPanelProps) {
  const { onOpenChange, kind } = props
  const entry = sendKindEntry(kind)
  const messageRef = useRef<HTMLTextAreaElement>(null)
  const sendLock = useRef(false)
  const [fields, setFields] = useState<SendKindFields>(() => ({
    ...emptySendKindFields(),
    loadingTemplates: kind === "communication",
  }))
  const [baseline, setBaseline] = useState<SendDraft | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [skipReason, setSkipReason] = useState<"opted_out" | "no_email" | null>(
    null
  )
  const [sendError, setSendError] = useState<string | null>(null)
  const [discardOpen, setDiscardOpen] = useState(false)

  const data = kindDataOf(props)
  const dataKey = JSON.stringify(data)

  useEffect(() => {
    let cancelled = false
    const loadData = JSON.parse(dataKey) as SendKindData

    void entry.load(loadData).then((result) => {
      if (cancelled) return
      if (result.status === "ready") {
        const next: SendKindFields = {
          ...emptySendKindFields(),
          ...result.draft,
          ...result.extra,
          sending: false,
          loadingTemplates: false,
        }
        setFields(next)
        setBaseline(result.draft)
        setLoading(false)
        return
      }
      if (result.status === "skipped") {
        setSkipReason(result.reason)
        setLoading(false)
        return
      }
      setLoadError(result.error)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [kind, dataKey, entry])

  const dirty = sendFieldsDirty(draftOf(fields), baseline)
  const canSend =
    !loading && !loadError && !skipReason && entry.canSend(data, fields)
  const showSend = entry.hideSendUntilReady ? canSend : true

  function closePanel() {
    setDiscardOpen(false)
    onOpenChange(false)
  }

  function requestDismiss() {
    if (fields.sending) return
    if (dirty) {
      setDiscardOpen(true)
      return
    }
    closePanel()
  }

  async function handleTemplateChange(templateId: string) {
    if (data.kind !== "communication") return
    setFields((current) => ({ ...current, selectedTemplateId: templateId }))
    const loaded = await loadCommunicationTemplateById(
      data.practiceId,
      templateId
    )
    if (!loaded) return
    let templateVariables = data.templateVariables
    if (data.appointmentId) {
      const appointmentVariables = await getAppointmentEmailTemplateVariables(
        data.appointmentId
      )
      if (appointmentVariables) {
        templateVariables = { ...templateVariables, ...appointmentVariables }
      }
    }
    const applied = applyLoadedCommunicationTemplate(
      loaded,
      templateVariables
    )
    setFields((current) => ({
      ...current,
      selectedTemplateId: templateId,
      loadedTemplate: loaded,
      ...applied,
    }))
  }

  async function handleSend() {
    if (sendLock.current || fields.sending || !canSend) return
    sendLock.current = true
    setFields((current) => ({ ...current, sending: true }))
    setSendError(null)

    const result = await entry.send(data, { ...fields, sending: true })

    if (result.outcome === "failed") {
      setSendError(result.error)
      props.onSendComplete(result.result as never)
      setFields((current) => ({ ...current, sending: false }))
      sendLock.current = false
      return
    }

    onOpenChange(false)
    props.onSendComplete(result.result as never)
    setFields((current) => ({ ...current, sending: false }))
    sendLock.current = false
  }

  const discardCopy = discardChangesCopy()
  const hasEmail = Boolean(fields.to.trim())
  const showForm = !loading && !loadError && !skipReason

  return (
    <>
      <SidePanel
        title={entry.title}
        onDismiss={requestDismiss}
        footer={
          <div className="flex flex-col-reverse gap-2 p-4 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full sm:w-auto"
              disabled={fields.sending}
              onClick={requestDismiss}
            >
              Cancel
            </Button>
            {showSend ? (
              <Button
                type="button"
                className="min-h-11 w-full sm:w-auto"
                disabled={fields.sending || !canSend}
                onClick={() => void handleSend()}
              >
                {fields.sending ? "Sending…" : "Send"}
              </Button>
            ) : null}
          </div>
        }
      >
        <div className="space-y-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading email…</p>
          ) : skipReason ? (
            <p className="text-sm text-destructive" role="alert">
              {skipMessage(skipReason)}
            </p>
          ) : loadError ? (
            <p className="text-sm text-destructive" role="alert">
              {loadError}
            </p>
          ) : showForm ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="send_email_to">To</Label>
                <Input
                  id="send_email_to"
                  type="email"
                  value={fields.to}
                  onChange={(event) =>
                    setFields((current) => ({
                      ...current,
                      to: event.target.value,
                    }))
                  }
                  readOnly={!entry.toEditable}
                  disabled={!entry.toEditable}
                  placeholder={
                    entry.toEditable ? "recipient@example.com" : undefined
                  }
                  className={
                    entry.toEditable
                      ? undefined
                      : "bg-muted text-muted-foreground"
                  }
                />
                {kind === "communication" && !hasEmail ? (
                  <p className="text-sm text-muted-foreground">
                    No email address on file for this client
                  </p>
                ) : null}
              </div>

              {entry.usesCcBcc ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="send_email_cc">CC</Label>
                    <Input
                      id="send_email_cc"
                      type="email"
                      value={fields.cc}
                      onChange={(event) =>
                        setFields((current) => ({
                          ...current,
                          cc: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="send_email_bcc">BCC</Label>
                    <Input
                      id="send_email_bcc"
                      type="email"
                      value={fields.bcc}
                      onChange={(event) =>
                        setFields((current) => ({
                          ...current,
                          bcc: event.target.value,
                        }))
                      }
                      placeholder="Optional"
                    />
                  </div>
                </>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="send_email_subject">Subject</Label>
                <Input
                  id="send_email_subject"
                  value={fields.subject}
                  onChange={(event) =>
                    setFields((current) => ({
                      ...current,
                      subject: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="send_email_message">Message</Label>
                <Textarea
                  id="send_email_message"
                  ref={messageRef}
                  value={fields.message}
                  onChange={(event) =>
                    setFields((current) => ({
                      ...current,
                      message: event.target.value,
                    }))
                  }
                  rows={12}
                  className="font-sans text-sm"
                />
              </div>

              <SendKindExtraControls
                kind={kind}
                data={data}
                fields={fields}
                message={fields.message}
                messageRef={messageRef}
                onMessageChange={(value) =>
                  setFields((current) => ({ ...current, message: value }))
                }
                onTemplateChange={(templateId) => {
                  void handleTemplateChange(templateId)
                }}
                onToggleAssessment={(code) =>
                  setFields((current) => ({
                    ...current,
                    assessmentChips: toggleAssessmentChip(
                      current.assessmentChips,
                      code
                    ),
                  }))
                }
                onPickAddress={(value) =>
                  setFields((current) => ({ ...current, to: value }))
                }
              />

              {kind === "pre_session" ? (
                <p className="text-sm text-muted-foreground">
                  A unique questionnaire link will be created when you send.
                </p>
              ) : null}

              {entry.attachmentLine ? (
                <p className="text-sm text-muted-foreground">
                  {entry.attachmentLine}
                </p>
              ) : null}

              {kind === "communication" &&
              communicationHasUnfilledVariables(
                fields.subject,
                fields.message
              ) ? (
                <p className="text-sm text-muted-foreground">
                  Some email details could not be filled in.
                </p>
              ) : null}

              {sendError ? (
                <p className="text-sm text-destructive" role="alert">
                  {sendError}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
      </SidePanel>

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title={discardCopy.title}
        description={discardCopy.description}
        confirmLabel={discardCopy.confirmLabel}
        tone="destructive"
        onConfirm={() => {
          closePanel()
        }}
      />
    </>
  )
}
