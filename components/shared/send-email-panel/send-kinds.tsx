"use client"

/**
 * One registry entry per send kind (PN-7).
 * Load and send logic is moved from the former send modals; endpoints and
 * request bodies stay the same.
 */

import type { ReactNode, RefObject } from "react"

import { pickInitialCommunicationTemplate } from "@/components/shared/send-email-panel/initial-template"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { getAppointmentEmailTemplateVariables } from "@/lib/actions/appointments"
import {
  getEmailTemplateById,
  getEmailTemplatesForDropdown,
} from "@/lib/actions/email-templates"
import {
  selectedBatteryCodes,
  type BatteryAssessmentChip,
} from "@/lib/assessments/battery-defaults"
import { BACKGROUND_ASSESSMENT_CODE } from "@/lib/background-questionnaire/types"
import type { QuestionnaireLinkApiResponse } from "@/lib/email/link-response"
import {
  DEFAULT_CRISIS_PLAN_MESSAGE,
  DEFAULT_CRISIS_PLAN_SUBJECT,
  getDefaultCrisisPlanEmailDraft,
  type CrisisPlanEmailVariables,
} from "@/lib/email/crisis-plan-templates"
import {
  DEFAULT_REPORT_MESSAGE,
  DEFAULT_REPORT_SUBJECT,
  getDefaultReportEmailDraft,
  type ReportEmailVariables,
} from "@/lib/email/report-templates"
import {
  BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY,
  buildAdHocHtmlEmailBody,
  buildResolvedEmailBodies,
  DEFAULT_BACKGROUND_QUESTIONNAIRE_BUTTON_LABEL,
  DEFAULT_WELCOME_BUTTON_LABEL,
  EMAIL_TEMPLATE_VARIABLE_CHIPS,
  formatQuestionnaireExpiryDate,
  QUESTIONNAIRE_LINK_VARIABLE,
  resolveTemplate,
  unfilledTemplatePlaceholders,
  WELCOME_SEND_ASSESSMENT_CODES,
  WELCOME_TEMPLATE_KEY,
  type QuestionnaireEmailTemplateVariables,
} from "@/lib/email/templates"
import {
  DEFAULT_TREATMENT_PLAN_MESSAGE,
  DEFAULT_TREATMENT_PLAN_SUBJECT,
  getDefaultTreatmentPlanEmailDraft,
  type TreatmentPlanEmailVariables,
} from "@/lib/email/treatment-plan-templates"
import { cn } from "@/lib/utils"

export type SendKindId =
  | "communication"
  | "treatment_plan"
  | "report"
  | "crisis_plan"
  | "pre_session"

export type AssessmentChip = {
  code: string
  label: string
  selected: boolean
}

export type TemplateDropdownOption = {
  emailTemplateId: string
  name: string
  templateKey: string | null
}

export type LoadedTemplate = {
  emailTemplateId: string
  templateKey: string | null
  name: string
  subject: string
  message: string
  defaultCc: string | null
  defaultBcc: string | null
  hasActionButton: boolean
  actionButtonLabel: string | null
}

export type ReferrerEmailAddressOption = {
  label: string
  value: string
}

export type SendDraft = {
  to: string
  cc: string
  bcc: string
  subject: string
  message: string
}

export type SendKindFields = SendDraft & {
  sending: boolean
  templateOptions: TemplateDropdownOption[]
  selectedTemplateId: string
  loadedTemplate: LoadedTemplate | null
  loadingTemplates: boolean
  assessmentChips: AssessmentChip[]
  addressOptions: ReferrerEmailAddressOption[]
}

export type CommunicationSendData = {
  practiceId: string
  clientId: string
  clientEmail: string | null
  practitionerProfileId: string
  templateVariables: QuestionnaireEmailTemplateVariables
  defaultAssessments?: AssessmentChip[]
  initialTemplateKey?: string
  appointmentId?: string
}

export type TreatmentPlanSendData = {
  to: string
  treatmentPlanId: string
  templateVariables: TreatmentPlanEmailVariables
}

export type ReportSendData = {
  reportId: string
  defaultTo: string
  addressOptions: ReferrerEmailAddressOption[]
  templateVariables: ReportEmailVariables
  sendEndpoint?: string
}

export type CrisisPlanSendData = {
  to: string
  crisisPlanId: string
  templateVariables: CrisisPlanEmailVariables
}

export type PreSessionSendData = {
  appointmentId: string
}

export type SendKindData =
  | ({ kind: "communication" } & CommunicationSendData)
  | ({ kind: "treatment_plan" } & TreatmentPlanSendData)
  | ({ kind: "report" } & ReportSendData)
  | ({ kind: "crisis_plan" } & CrisisPlanSendData)
  | ({ kind: "pre_session" } & PreSessionSendData)

export type CommunicationSendComplete = {
  sent: boolean
  email: string
}

export type PlanOrReportSendComplete = {
  sent: boolean
}

export type PreSessionSendComplete = {
  sent: boolean
  skipped?: boolean
  reason?: "opted_out" | "no_email"
  error?: string
}

export type SendCompleteResult =
  | CommunicationSendComplete
  | PlanOrReportSendComplete
  | PreSessionSendComplete

export type LoadKindResult =
  | {
      status: "ready"
      draft: SendDraft
      extra?: Partial<SendKindFields>
    }
  | { status: "skipped"; reason: "opted_out" | "no_email" }
  | { status: "failed"; error: string }

export type SendKindResult =
  | { outcome: "sent"; result: SendCompleteResult }
  | { outcome: "failed"; error: string; result: SendCompleteResult }
  | { outcome: "skipped"; result: PreSessionSendComplete }

export type SendKindEntry = {
  id: SendKindId
  title: string
  usesCcBcc: boolean
  toEditable: boolean
  attachmentLine: string | null
  load: (data: SendKindData) => Promise<LoadKindResult>
  send: (
    data: SendKindData,
    fields: SendKindFields
  ) => Promise<SendKindResult>
  canSend: (data: SendKindData, fields: SendKindFields) => boolean
  hideSendUntilReady: boolean
}

const SELECT_CLASS =
  "flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 py-1 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"

function emptyDraft(to = ""): SendDraft {
  return { to, cc: "", bcc: "", subject: "", message: "" }
}

export function templateKeepsQuestionnaireLink(templateKey: string | null) {
  return (
    templateKey === "send_assessment" ||
    templateKey === "diagnostic_battery" ||
    templateKey === BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY ||
    templateKey === WELCOME_TEMPLATE_KEY
  )
}

export function communicationHasUnfilledVariables(
  subject: string,
  message: string
): boolean {
  return (
    unfilledTemplatePlaceholders(subject).length > 0 ||
    unfilledTemplatePlaceholders(message).length > 0
  )
}

async function communicationVariablesFor(
  data: CommunicationSendData
): Promise<QuestionnaireEmailTemplateVariables> {
  if (!data.appointmentId) return data.templateVariables
  const appointmentVariables = await getAppointmentEmailTemplateVariables(
    data.appointmentId
  )
  if (!appointmentVariables) return data.templateVariables
  return { ...data.templateVariables, ...appointmentVariables }
}

export { pickInitialCommunicationTemplate }

export function applyLoadedCommunicationTemplate(
  template: LoadedTemplate,
  templateVariables: QuestionnaireEmailTemplateVariables
): Pick<SendDraft, "subject" | "message" | "cc" | "bcc"> {
  return {
    subject: resolveTemplate(template.subject, {
      ...templateVariables,
      questionnaire_link: "",
    }),
    message: resolveTemplate(template.message, {
      ...templateVariables,
      questionnaire_link: templateKeepsQuestionnaireLink(template.templateKey)
        ? QUESTIONNAIRE_LINK_VARIABLE
        : "",
    }),
    cc: template.defaultCc?.trim() ?? "",
    bcc: template.defaultBcc?.trim() ?? "",
  }
}

export function toggleAssessmentChip(
  chips: AssessmentChip[],
  code: string
): AssessmentChip[] {
  const selectedCount = chips.filter((item) => item.selected).length
  const target = chips.find((item) => item.code === code)
  if (!target) return chips
  if (target.selected && selectedCount <= 1) return chips
  return chips.map((item) =>
    item.code === code ? { ...item, selected: !item.selected } : item
  )
}

export function skipMessage(reason: "opted_out" | "no_email") {
  if (reason === "opted_out") {
    return "Not sent — this client has opted out of pre-session questionnaires."
  }
  return "Not sent — this client has no email address on file."
}

async function loadCommunication(
  data: SendKindData
): Promise<LoadKindResult> {
  if (data.kind !== "communication") {
    return { status: "failed", error: "Unable to prepare email." }
  }
  const toEmail = data.clientEmail?.trim() ?? ""
  const chips = data.defaultAssessments?.map((item) => ({ ...item })) ?? []
  try {
    const options = await getEmailTemplatesForDropdown(data.practiceId)
    const defaultOption = pickInitialCommunicationTemplate(
      options,
      data.initialTemplateKey
    )
    if (!defaultOption) {
      return {
        status: "ready",
        draft: emptyDraft(toEmail),
        extra: {
          templateOptions: options,
          selectedTemplateId: "",
          loadedTemplate: null,
          assessmentChips: chips,
        },
      }
    }
    const template = await getEmailTemplateById(
      data.practiceId,
      defaultOption.emailTemplateId
    )
    if (!template) {
      return {
        status: "ready",
        draft: emptyDraft(toEmail),
        extra: {
          templateOptions: options,
          selectedTemplateId: defaultOption.emailTemplateId,
          loadedTemplate: null,
          assessmentChips: chips,
        },
      }
    }
    const loaded: LoadedTemplate = {
      emailTemplateId: template.emailTemplateId,
      templateKey: template.templateKey,
      name: template.name,
      subject: template.subject,
      message: template.message,
      defaultCc: template.defaultCc,
      defaultBcc: template.defaultBcc,
      hasActionButton: template.hasActionButton,
      actionButtonLabel: template.actionButtonLabel,
    }
    const templateVariables = await communicationVariablesFor(data)
    const applied = applyLoadedCommunicationTemplate(loaded, templateVariables)
    return {
      status: "ready",
      draft: { to: toEmail, ...applied },
      extra: {
        templateOptions: options,
        selectedTemplateId: defaultOption.emailTemplateId,
        loadedTemplate: loaded,
        assessmentChips: chips,
      },
    }
  } catch {
    return { status: "failed", error: "Unable to prepare email." }
  }
}

async function loadTreatmentPlan(data: SendKindData): Promise<LoadKindResult> {
  if (data.kind !== "treatment_plan") {
    return { status: "failed", error: "Unable to prepare email." }
  }
  try {
    const response = await fetch("/api/email/template?key=treatment_plan")
    const payload = (await response.json()) as {
      subject?: string
      message?: string
    }
    const vars = data.templateVariables
    return {
      status: "ready",
      draft: {
        ...emptyDraft(data.to),
        subject: resolveTemplate(
          payload.subject ?? DEFAULT_TREATMENT_PLAN_SUBJECT,
          vars
        ),
        message: resolveTemplate(
          payload.message ?? DEFAULT_TREATMENT_PLAN_MESSAGE,
          vars
        ),
      },
    }
  } catch {
    const draft = getDefaultTreatmentPlanEmailDraft(data.templateVariables)
    return {
      status: "ready",
      draft: {
        ...emptyDraft(data.to),
        subject: draft.subject,
        message: draft.message,
      },
    }
  }
}

async function loadReport(data: SendKindData): Promise<LoadKindResult> {
  if (data.kind !== "report") {
    return { status: "failed", error: "Unable to prepare email." }
  }
  try {
    const response = await fetch("/api/email/template?key=report")
    const payload = (await response.json()) as {
      subject?: string
      message?: string
    }
    return {
      status: "ready",
      draft: {
        ...emptyDraft(data.defaultTo),
        subject: resolveTemplate(
          payload.subject ?? DEFAULT_REPORT_SUBJECT,
          data.templateVariables
        ),
        message: resolveTemplate(
          payload.message ?? DEFAULT_REPORT_MESSAGE,
          data.templateVariables
        ),
      },
      extra: { addressOptions: data.addressOptions },
    }
  } catch {
    const draft = getDefaultReportEmailDraft(data.templateVariables)
    return {
      status: "ready",
      draft: {
        ...emptyDraft(data.defaultTo),
        subject: draft.subject,
        message: draft.message,
      },
      extra: { addressOptions: data.addressOptions },
    }
  }
}

async function loadCrisisPlan(data: SendKindData): Promise<LoadKindResult> {
  if (data.kind !== "crisis_plan") {
    return { status: "failed", error: "Unable to prepare email." }
  }
  try {
    const response = await fetch("/api/email/template?key=crisis_plan")
    const payload = (await response.json()) as {
      subject?: string
      message?: string
    }
    const vars = data.templateVariables
    return {
      status: "ready",
      draft: {
        ...emptyDraft(data.to),
        subject: resolveTemplate(
          payload.subject ?? DEFAULT_CRISIS_PLAN_SUBJECT,
          vars
        ),
        message: resolveTemplate(
          payload.message ?? DEFAULT_CRISIS_PLAN_MESSAGE,
          vars
        ),
      },
    }
  } catch {
    const draft = getDefaultCrisisPlanEmailDraft(data.templateVariables)
    return {
      status: "ready",
      draft: {
        ...emptyDraft(data.to),
        subject: draft.subject,
        message: draft.message,
      },
    }
  }
}

type PrepareResult =
  | {
      status: "ready"
      to: string
      subject: string
      message: string
    }
  | { status: "skipped"; reason: "opted_out" | "no_email" }
  | { status: "failed"; error: string }

async function loadPreSession(data: SendKindData): Promise<LoadKindResult> {
  if (data.kind !== "pre_session") {
    return { status: "failed", error: "Unable to prepare email." }
  }
  try {
    const response = await fetch("/api/session-notes/battery-email/prepare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appointmentId: data.appointmentId }),
    })
    const payload = (await response.json()) as PrepareResult & {
      error?: string
    }
    if (payload.status === "ready") {
      return {
        status: "ready",
        draft: {
          to: payload.to,
          cc: "",
          bcc: "",
          subject: payload.subject,
          message: payload.message,
        },
      }
    }
    if (payload.status === "skipped") {
      return { status: "skipped", reason: payload.reason }
    }
    if (payload.status === "failed") {
      return { status: "failed", error: payload.error }
    }
    return { status: "failed", error: "Unable to prepare email." }
  } catch {
    return { status: "failed", error: "Unable to prepare email." }
  }
}

async function createQuestionnaireLink(
  data: CommunicationSendData,
  codes: string[]
): Promise<QuestionnaireLinkApiResponse> {
  const response = await fetch("/api/assessments/create-battery", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: data.clientId,
      practitioner_profile_id: data.practitionerProfileId,
      assessment_codes: codes,
    }),
  })
  const payload = (await response.json()) as QuestionnaireLinkApiResponse & {
    error?: string
  }
  if (!response.ok) {
    throw new Error(
      payload.error ?? "Unable to create pre-session questionnaire link."
    )
  }
  return payload
}

async function createBackgroundQuestionnaireLink(
  data: CommunicationSendData
): Promise<QuestionnaireLinkApiResponse> {
  const response = await fetch("/api/assessments/create-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: data.clientId,
      practitioner_profile_id: data.practitionerProfileId,
      assessment_code: BACKGROUND_ASSESSMENT_CODE,
    }),
  })
  const payload = (await response.json()) as QuestionnaireLinkApiResponse & {
    error?: string
  }
  if (!response.ok) {
    throw new Error(
      payload.error ?? "Unable to create background questionnaire link."
    )
  }
  return payload
}

async function createDiagnosticBatteryLink(
  data: CommunicationSendData
): Promise<QuestionnaireLinkApiResponse> {
  const response = await fetch("/api/assessments/create-diagnostic-battery", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: data.clientId,
      practitioner_profile_id: data.practitionerProfileId,
    }),
  })
  const payload = (await response.json()) as QuestionnaireLinkApiResponse & {
    error?: string
  }
  if (!response.ok) {
    throw new Error(
      payload.error ?? "Unable to create diagnostic assessment link."
    )
  }
  return payload
}

async function sendWithQuestionnaireLink(
  data: CommunicationSendData,
  fields: SendKindFields,
  linkData: QuestionnaireLinkApiResponse,
  fallbackButtonLabel: string
): Promise<SendKindResult> {
  const loadedTemplate = fields.loadedTemplate
  const toEmail = fields.to.trim()
  if (!loadedTemplate) {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }

  const appointmentVariables = await communicationVariablesFor(data)
  const resolvedVariables: QuestionnaireEmailTemplateVariables = {
    ...appointmentVariables,
    ...linkData.templateVariables,
    expiry_date: formatQuestionnaireExpiryDate(new Date(linkData.expires_at)),
  }

  const buttonLabel =
    loadedTemplate.actionButtonLabel?.trim() || fallbackButtonLabel

  const {
    subject: resolvedSubject,
    htmlBody,
    textBody,
  } = buildResolvedEmailBodies(
    fields.message,
    fields.subject,
    linkData.link,
    resolvedVariables,
    buttonLabel
  )

  if (communicationHasUnfilledVariables(resolvedSubject, textBody)) {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }

  const response = await fetch("/api/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      to: toEmail,
      cc: fields.cc.trim() || undefined,
      bcc: fields.bcc.trim() || undefined,
      subject: resolvedSubject,
      htmlBody,
      textBody,
      messageText: fields.message,
      templateType: loadedTemplate.templateKey ?? "generic",
      assessmentAccessLinkId: linkData.assessmentAccessLinkId,
    }),
  })

  const payload = (await response.json()) as {
    sent?: boolean
    error?: string
  }

  if (!response.ok || !payload.sent) {
    return {
      outcome: "failed",
      error: payload.error ?? "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }

  return { outcome: "sent", result: { sent: true, email: toEmail } }
}

async function sendAdHocCommunication(
  data: CommunicationSendData,
  fields: SendKindFields
): Promise<SendKindResult> {
  const loadedTemplate = fields.loadedTemplate
  const toEmail = fields.to.trim()
  if (!loadedTemplate) {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }

  const templateType = loadedTemplate.templateKey ?? "generic"
  const resolvedSubject = resolveTemplate(fields.subject, {
    ...data.templateVariables,
    questionnaire_link: "",
  })
  const htmlBody = buildAdHocHtmlEmailBody(fields.message)
  const textBody = fields.message.replace(/\n{3,}/g, "\n\n")

  const response = await fetch("/api/email/send", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      to: toEmail,
      cc: fields.cc.trim() || undefined,
      bcc: fields.bcc.trim() || undefined,
      subject: resolvedSubject,
      htmlBody,
      textBody,
      messageText: fields.message,
      templateType,
      clientId: data.clientId,
    }),
  })

  const payload = (await response.json()) as {
    sent?: boolean
    error?: string
  }

  if (!response.ok || !payload.sent) {
    return {
      outcome: "failed",
      error: payload.error ?? "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }

  return { outcome: "sent", result: { sent: true, email: toEmail } }
}

async function sendCommunication(
  data: SendKindData,
  fields: SendKindFields
): Promise<SendKindResult> {
  if (data.kind !== "communication") {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, email: "" },
    }
  }
  const toEmail = fields.to.trim()
  if (!toEmail || !fields.loadedTemplate) {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }

  const templateKey = fields.loadedTemplate.templateKey ?? null

  try {
    if (templateKey === "send_assessment") {
      return await sendWithQuestionnaireLink(
        data,
        fields,
        await createQuestionnaireLink(
          data,
          selectedBatteryCodes(fields.assessmentChips as BatteryAssessmentChip[])
        ),
        "Complete Questionnaire"
      )
    }
    if (templateKey === WELCOME_TEMPLATE_KEY) {
      return await sendWithQuestionnaireLink(
        data,
        fields,
        await createQuestionnaireLink(data, [...WELCOME_SEND_ASSESSMENT_CODES]),
        DEFAULT_WELCOME_BUTTON_LABEL
      )
    }
    if (templateKey === "diagnostic_battery") {
      return await sendWithQuestionnaireLink(
        data,
        fields,
        await createDiagnosticBatteryLink(data),
        "Complete Diagnostic Assessment"
      )
    }
    if (templateKey === BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY) {
      return await sendWithQuestionnaireLink(
        data,
        fields,
        await createBackgroundQuestionnaireLink(data),
        DEFAULT_BACKGROUND_QUESTIONNAIRE_BUTTON_LABEL
      )
    }
    if (
      fields.loadedTemplate.hasActionButton &&
      templateKey !== "send_assessment" &&
      templateKey !== "diagnostic_battery" &&
      templateKey !== BACKGROUND_QUESTIONNAIRE_TEMPLATE_KEY &&
      templateKey !== WELCOME_TEMPLATE_KEY
    ) {
      // Generic action-button templates need a link source wired in code.
      return await sendAdHocCommunication(data, fields)
    }
    return await sendAdHocCommunication(data, fields)
  } catch (error) {
    return {
      outcome: "failed",
      error: error instanceof Error ? error.message : "Unable to send email.",
      result: { sent: false, email: toEmail },
    }
  }
}

async function sendTreatmentPlan(
  data: SendKindData,
  fields: SendKindFields
): Promise<SendKindResult> {
  if (data.kind !== "treatment_plan") {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false },
    }
  }
  try {
    const response = await fetch(
      `/api/treatment-plans/${data.treatmentPlanId}/send-email`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: data.to,
          subject: fields.subject,
          message: fields.message,
        }),
      }
    )
    const payload = (await response.json()) as { sent?: boolean; error?: string }
    if (!response.ok || !payload.sent) {
      return {
        outcome: "failed",
        error: payload.error ?? "Unable to send email.",
        result: { sent: false },
      }
    }
    return { outcome: "sent", result: { sent: true } }
  } catch {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false },
    }
  }
}

async function sendReport(
  data: SendKindData,
  fields: SendKindFields
): Promise<SendKindResult> {
  if (data.kind !== "report") {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false },
    }
  }
  try {
    const response = await fetch(
      data.sendEndpoint ?? `/api/reports/${data.reportId}/send-email`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: fields.to,
          subject: fields.subject,
          message: fields.message,
        }),
      }
    )
    const payload = (await response.json()) as { sent?: boolean; error?: string }
    if (!response.ok || !payload.sent) {
      return {
        outcome: "failed",
        error: payload.error ?? "Unable to send email.",
        result: { sent: false },
      }
    }
    return { outcome: "sent", result: { sent: true } }
  } catch {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false },
    }
  }
}

async function sendCrisisPlan(
  data: SendKindData,
  fields: SendKindFields
): Promise<SendKindResult> {
  if (data.kind !== "crisis_plan") {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false },
    }
  }
  try {
    const response = await fetch("/api/crisis-plan/send-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: data.to,
        subject: fields.subject,
        message: fields.message,
        crisisPlanId: data.crisisPlanId,
      }),
    })
    const payload = (await response.json()) as { sent?: boolean; error?: string }
    if (!response.ok || !payload.sent) {
      return {
        outcome: "failed",
        error: payload.error ?? "Unable to send email.",
        result: { sent: false },
      }
    }
    return { outcome: "sent", result: { sent: true } }
  } catch {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false },
    }
  }
}

async function sendPreSession(
  data: SendKindData,
  fields: SendKindFields
): Promise<SendKindResult> {
  if (data.kind !== "pre_session") {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, error: "Unable to send email." },
    }
  }
  try {
    const response = await fetch("/api/session-notes/battery-email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        appointmentId: data.appointmentId,
        subject: fields.subject,
        message: fields.message,
      }),
    })
    const payload = (await response.json()) as {
      sent?: boolean
      skipped?: boolean
      reason?: "opted_out" | "no_email"
      error?: string
    }

    if (payload.skipped && payload.reason) {
      return {
        outcome: "skipped",
        result: { sent: false, skipped: true, reason: payload.reason },
      }
    }

    if (!response.ok || !payload.sent) {
      const error = payload.error ?? "Unable to send email."
      return {
        outcome: "failed",
        error,
        result: { sent: false, error },
      }
    }

    return { outcome: "sent", result: { sent: true } }
  } catch {
    return {
      outcome: "failed",
      error: "Unable to send email.",
      result: { sent: false, error: "Unable to send email." },
    }
  }
}

function canSendCommunication(
  _data: SendKindData,
  fields: SendKindFields
): boolean {
  const hasEmail = Boolean(fields.to.trim())
  const templateKey = fields.loadedTemplate?.templateKey ?? null
  const isAdHoc = templateKey === "ad_hoc"
  const selectedAssessmentCount = fields.assessmentChips.filter(
    (item) => item.selected
  ).length
  return (
    hasEmail &&
    Boolean(fields.loadedTemplate) &&
    (isAdHoc || fields.subject.trim().length > 0) &&
    (isAdHoc || templateKey !== "send_assessment" || selectedAssessmentCount > 0) &&
    (isAdHoc ||
      !communicationHasUnfilledVariables(fields.subject, fields.message))
  )
}

export const SEND_KINDS: Record<SendKindId, SendKindEntry> = {
  communication: {
    id: "communication",
    title: "Send communication",
    usesCcBcc: true,
    toEditable: false,
    attachmentLine: null,
    load: loadCommunication,
    send: sendCommunication,
    canSend: canSendCommunication,
    hideSendUntilReady: false,
  },
  treatment_plan: {
    id: "treatment_plan",
    title: "Send treatment plan to client",
    usesCcBcc: false,
    toEditable: false,
    attachmentLine: "The treatment plan PDF is attached.",
    load: loadTreatmentPlan,
    send: sendTreatmentPlan,
    canSend: () => true,
    hideSendUntilReady: false,
  },
  report: {
    id: "report",
    title: "Send report",
    usesCcBcc: false,
    toEditable: true,
    attachmentLine: "The report PDF is attached.",
    load: loadReport,
    send: sendReport,
    canSend: (_data, fields) => Boolean(fields.to),
    hideSendUntilReady: false,
  },
  crisis_plan: {
    id: "crisis_plan",
    title: "Send crisis plan to client",
    usesCcBcc: false,
    toEditable: false,
    attachmentLine: "The crisis plan PDF is attached.",
    load: loadCrisisPlan,
    send: sendCrisisPlan,
    canSend: () => true,
    hideSendUntilReady: false,
  },
  pre_session: {
    id: "pre_session",
    title: "Send pre-session questionnaire",
    usesCcBcc: false,
    toEditable: false,
    attachmentLine: null,
    load: loadPreSession,
    send: sendPreSession,
    canSend: (_data, fields) => Boolean(fields.to),
    hideSendUntilReady: true,
  },
}

export function sendKindEntry(kind: SendKindId): SendKindEntry {
  return SEND_KINDS[kind]
}

export function emptySendKindFields(): SendKindFields {
  return {
    to: "",
    cc: "",
    bcc: "",
    subject: "",
    message: "",
    sending: false,
    templateOptions: [],
    selectedTemplateId: "",
    loadedTemplate: null,
    loadingTemplates: false,
    assessmentChips: [],
    addressOptions: [],
  }
}

export function sendFieldsDirty(
  current: SendDraft,
  baseline: SendDraft | null
): boolean {
  if (!baseline) return false
  return (
    current.to !== baseline.to ||
    current.cc !== baseline.cc ||
    current.bcc !== baseline.bcc ||
    current.subject !== baseline.subject ||
    current.message !== baseline.message
  )
}

export async function loadCommunicationTemplateById(
  practiceId: string,
  templateId: string
): Promise<LoadedTemplate | null> {
  const template = await getEmailTemplateById(practiceId, templateId)
  if (!template) return null
  return {
    emailTemplateId: template.emailTemplateId,
    templateKey: template.templateKey,
    name: template.name,
    subject: template.subject,
    message: template.message,
    defaultCc: template.defaultCc,
    defaultBcc: template.defaultBcc,
    hasActionButton: template.hasActionButton,
    actionButtonLabel: template.actionButtonLabel,
  }
}

export function SendKindExtraControls({
  kind,
  data,
  fields,
  message,
  messageRef,
  onMessageChange,
  onTemplateChange,
  onToggleAssessment,
  onPickAddress,
}: {
  kind: SendKindId
  data: SendKindData
  fields: SendKindFields
  message: string
  messageRef: RefObject<HTMLTextAreaElement | null>
  onMessageChange: (value: string) => void
  onTemplateChange: (templateId: string) => void
  onToggleAssessment: (code: string) => void
  onPickAddress: (value: string) => void
}): ReactNode {
  if (kind === "communication" && data.kind === "communication") {
    const templateKey = fields.loadedTemplate?.templateKey ?? null
    const showAssessmentChips =
      templateKey === "send_assessment" && fields.assessmentChips.length > 0

    function insertVariable(variable: string) {
      const el = messageRef.current
      if (!el) {
        onMessageChange(message + variable)
        return
      }
      const start = el.selectionStart ?? message.length
      const end = el.selectionEnd ?? message.length
      const next = message.slice(0, start) + variable + message.slice(end)
      onMessageChange(next)
      requestAnimationFrame(() => {
        el.focus()
        const position = start + variable.length
        el.setSelectionRange(position, position)
      })
    }

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email_template">Email Template</Label>
          <select
            id="email_template"
            value={fields.selectedTemplateId}
            onChange={(event) => onTemplateChange(event.target.value)}
            disabled={
              fields.loadingTemplates || fields.templateOptions.length === 0
            }
            className={SELECT_CLASS}
          >
            {fields.templateOptions.length === 0 ? (
              <option value="">No templates available</option>
            ) : (
              fields.templateOptions.map((option) => (
                <option
                  key={option.emailTemplateId}
                  value={option.emailTemplateId}
                >
                  {option.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">Insert variable</p>
          <div className="flex flex-wrap gap-2">
            {EMAIL_TEMPLATE_VARIABLE_CHIPS.map((chip) => (
              <Button
                key={chip.variable}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => insertVariable(chip.variable)}
              >
                {chip.label}
              </Button>
            ))}
          </div>
        </div>

        {showAssessmentChips ? (
          <div className="space-y-2">
            <p className="text-sm font-medium">Assessments</p>
            <div className="flex flex-wrap gap-2">
              {fields.assessmentChips.map((chip) => (
                <Button
                  key={chip.code}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleAssessment(chip.code)}
                  className={cn(
                    chip.selected &&
                      "border-primary bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"
                  )}
                >
                  {chip.label}
                </Button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  if (kind === "report" && fields.addressOptions.length > 0) {
    return (
      <div className="space-y-2">
        <Label htmlFor="report_email_address_picker">
          Known clinic addresses
        </Label>
        <select
          id="report_email_address_picker"
          className={SELECT_CLASS}
          value=""
          onChange={(event) => {
            if (event.target.value) onPickAddress(event.target.value)
          }}
        >
          <option value="">Choose a different address…</option>
          {fields.addressOptions.map((option) => (
            <option key={option.label} value={option.value}>
              {option.label} — {option.value}
            </option>
          ))}
        </select>
      </div>
    )
  }

  return null
}
