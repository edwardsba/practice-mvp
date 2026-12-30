import "server-only"

import { and, eq } from "drizzle-orm"

import {
  clients,
  crisisPlans,
  fundingApprovalReportLinks,
  fundingApprovalTypeReports,
  sageSrDiagnosticReports,
  simpleReports,
  treatmentPlans,
} from "@/db/schema"
import type { AuditDownloadKind, AuditEventKind } from "@/lib/audit/events"
import { clientNameOnRecord, clientNameToGreet } from "@/lib/clients/client-name"
import { buildCrisisPlanFilename } from "@/lib/crisis-plan/filename"
import { generateCrisisPlanPdf } from "@/lib/crisis-plan/pdf-document"
import { loadEmergencyContacts } from "@/lib/crisis-plans/load"
import { rowToCrisisPlan } from "@/lib/crisis-plans/serialize"
import { db } from "@/lib/db"
import {
  crisisPlanChanges,
  sessionNoteChanges,
  treatmentPlanChanges,
  type FrozenCrisisPlan,
} from "@/lib/documents/changes"
import type { DocumentSend } from "@/lib/documents/kinds"
import type { DocumentTx, VersionedKind, VersionRow } from "@/lib/documents/versions"
import { loadPracticeName } from "@/lib/practice/practice-name"
import { buildReportFilename } from "@/lib/reports/filename"
import { buildSageSrDiagnosticReportFilename } from "@/lib/reports/filename-sage-sr-diagnostic"
import { generateReportPdf } from "@/lib/reports/generate-pdf"
import {
  generateSageSrDiagnosticReportPdf,
  resolveSageSrDiagnosticReportContent,
} from "@/lib/reports/generate-sage-sr-diagnostic-pdf"
import { reportLateResults } from "@/lib/reports/late-results"
import { getReferrerAddresses } from "@/lib/reports/referrer-contact"
import { parseReportSnapshot } from "@/lib/reports/snapshot"
import { REPORT_TEMPLATE_LABELS } from "@/lib/reports/templates"
import { repointAssessmentInstancesToNewVersion } from "@/lib/session-notes/commit"
import { generateSessionNotePdf } from "@/lib/session-notes/generate-pdf"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { loadSessionNoteViewContext, type SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { buildTreatmentPlanFilename } from "@/lib/treatment-plans/filename"
import { formatTreatmentPlanMedicationLine } from "@/lib/client-background/medication"
import {
  generateTreatmentPlanPdf,
  loadTreatmentPlanLinked,
} from "@/lib/treatment-plans/generate-pdf"
import type { TreatmentPlanLinked } from "@/lib/treatment-plans/sections"
import { rowToTreatmentPlan } from "@/lib/treatment-plans/serialize"
import { reportNeedsLetter } from "@/lib/ui/message-words"
import { UserMessage } from "@/lib/ui/user-message"

/** A document made from what is saved: how to draw it, its file name, and what to freeze. */
export type Prepared = { draw: () => Promise<Buffer>; filename: string; frozen?: unknown }

/** What differs between kinds of document. Everything else is in `documents.ts`. */
export type DocumentRule = {
  finalised: Extract<AuditEventKind, { eventType: `${string}.finalised` }>
  downloaded: AuditDownloadKind
  /** How it leaves by email. Left out for a document that never does. */
  email?: DocumentEmail
  prepare: (version: VersionRow, practiceId: string, draft: boolean) => Promise<Prepared>
  /** What it shows that has changed since it was finalised. */
  changes?: (version: VersionRow, practiceId: string) => Promise<string[]>
  /** What else finalising does, in the same save. */
  alongside?: (tx: DocumentTx, version: VersionRow, previous: VersionRow | null) => Promise<void>
}

const missing = () => new UserMessage("Document not found.")

/** Whose email it is sent from. */
export type EmailSender = { practiceId: string; practiceName: string; practitionerName: string }

/** What differs between the emails that documents go in. */
export type DocumentEmail = {
  type: DocumentSend["kind"]
  emailed: Extract<AuditEventKind, { eventType: `${string}.emailed` }>
  /** It only ever goes to the client's own address, so no other is accepted. */
  onlyTo?: true
  /** Said when there is no address, or null when one can be typed in. */
  noAddress: string | null
  load: (
    version: VersionRow,
    sender: EmailSender
  ) => Promise<Pick<DocumentSend, "to" | "addressOptions" | "templateVariables">>
}

/** Nothing is emailed about a client who has been archived. */
async function emailClientOf(clientId: string, practiceId: string) {
  const client = await clientOf(clientId, practiceId)
  if (!client.isActive) throw missing()
  return client
}

/** A plan goes to the client. */
async function planEmail(version: VersionRow, sender: EmailSender) {
  const client = await emailClientOf(version.clientId, sender.practiceId)
  return {
    to: client.email?.trim() ?? "",
    addressOptions: [],
    templateVariables: {
      client_first_name: clientNameToGreet(client),
      practice_name: sender.practiceName,
      practitioner_name: sender.practitionerName,
    },
  }
}

/** A title inside a sentence. SAGE-SR and other initials keep their capitals. */
const inSentence = (title: string) =>
  title.replace(/\S+/g, (word) => (/[A-Z]{2}/.test(word) ? word : word.toLowerCase()))

const reportWords = (client: Client, title: string, recipient: string, sender: EmailSender) => ({
  recipient_name: recipient,
  client_name: clientNameOnRecord(client),
  report_title: title,
  report_title_lower: inSentence(title),
  practice_name: sender.practiceName,
  practitioner_name: sender.practitionerName,
})

/** A report goes to whoever it is written to: the referrer, or the client. */
async function reportEmail(version: VersionRow, sender: EmailSender) {
  const [row] = await db
    .select({
      valuesSnapshotJson: simpleReports.valuesSnapshotJson,
      fundingApprovalId: simpleReports.fundingApprovalId,
      recipientType: simpleReports.recipientType,
    })
    .from(simpleReports)
    .where(eq(simpleReports.simpleReportId, version.id))
    .limit(1)
  const snapshot = parseReportSnapshot(row?.valuesSnapshotJson)
  if (!row || !snapshot) throw missing()
  const client = await emailClientOf(version.clientId, sender.practiceId)
  const toReferrer = row.recipientType === "referrer"
  const addressOptions =
    toReferrer && row.fundingApprovalId
      ? await getReferrerAddresses(row.fundingApprovalId, sender.practiceId)
      : []
  return {
    to:
      row.recipientType === "client"
        ? (client.email?.trim() ?? "")
        : (addressOptions[0]?.value ?? ""),
    addressOptions,
    templateVariables: reportWords(
      client,
      snapshot.reportTitle,
      toReferrer ? snapshot.recipient?.name || "Colleague" : clientNameToGreet(client),
      sender
    ),
  }
}

/** A SAGE-SR report isn't written to anyone, so its address is typed in. */
async function sageSrEmail(version: VersionRow, sender: EmailSender) {
  return {
    to: "",
    addressOptions: [],
    templateVariables: reportWords(
      await emailClientOf(version.clientId, sender.practiceId),
      REPORT_TEMPLATE_LABELS.sage_sr_diagnostic,
      "Colleague",
      sender
    ),
  }
}

type Client = Awaited<ReturnType<typeof clientOf>>

async function clientOf(clientId: string, practiceId: string) {
  const [client] = await db
    .select({
      firstName: clients.firstName,
      preferredName: clients.preferredName,
      lastName: clients.lastName,
      email: clients.email,
      isActive: clients.isActive,
      dateOfBirth: clients.dateOfBirth,
    })
    .from(clients)
    .where(and(eq(clients.clientId, clientId), eq(clients.practiceId, practiceId)))
    .limit(1)
  if (!client) throw missing()
  return client
}

async function crisisPlanRow(id: string) {
  const [row] = await db.select().from(crisisPlans).where(eq(crisisPlans.crisisPlanId, id)).limit(1)
  if (!row) throw missing()
  return row
}

async function treatmentPlanRow(id: string) {
  const [row] = await db
    .select()
    .from(treatmentPlans)
    .where(eq(treatmentPlans.treatmentPlanId, id))
    .limit(1)
  if (!row) throw missing()
  return row
}

export function frozenCrisisPlan(value: unknown): FrozenCrisisPlan | null {
  const contacts = (value as FrozenCrisisPlan | null)?.contacts
  return Array.isArray(contacts) ? { contacts } : null
}

export function frozenTreatmentPlan(value: unknown): TreatmentPlanLinked | null {
  const linked = value as TreatmentPlanLinked | null
  return typeof linked?.medicationLine === "string" ? linked : null
}

/** Dates come back from the database as text. */
export function frozenSessionNote(value: unknown): SessionNoteViewContext | null {
  const context = value as SessionNoteViewContext | null
  if (!Array.isArray(context?.assessments)) return null
  const date = (when: Date | null) => (when ? new Date(when) : null)
  const { asqResult, mseInstance, lrampInstance } = context
  return {
    ...context,
    asqResult: asqResult && { ...asqResult, assessmentDate: new Date(asqResult.assessmentDate) },
    mseInstance: mseInstance && { ...mseInstance, submittedAt: date(mseInstance.submittedAt) },
    lrampInstance: lrampInstance && {
      ...lrampInstance,
      submittedAt: date(lrampInstance.submittedAt),
      assessmentDate: date(lrampInstance.assessmentDate),
    },
  }
}

/** Ticks off the report an approval asked for, in the same save as finalising it. */
async function linkReportToRequirement(
  tx: DocumentTx,
  version: VersionRow,
  previous: VersionRow | null
): Promise<void> {
  const updatedAt = new Date()
  if (previous) {
    await tx
      .update(fundingApprovalReportLinks)
      .set({ simpleReportId: version.id, updatedAt })
      .where(eq(fundingApprovalReportLinks.simpleReportId, previous.id))
  }
  const [asked] = await tx
    .select({
      fundingApprovalId: simpleReports.fundingApprovalId,
      appointmentNumber: fundingApprovalTypeReports.appointmentNumber,
    })
    .from(simpleReports)
    .innerJoin(
      fundingApprovalTypeReports,
      eq(fundingApprovalTypeReports.reportRequirementId, simpleReports.reportRequirementId)
    )
    .where(eq(simpleReports.simpleReportId, version.id))
    .limit(1)
  if (!asked?.fundingApprovalId) return
  await tx
    .update(fundingApprovalReportLinks)
    .set({ simpleReportId: version.id, updatedAt })
    .where(
      and(
        eq(fundingApprovalReportLinks.fundingApprovalId, asked.fundingApprovalId),
        eq(fundingApprovalReportLinks.appointmentNumber, asked.appointmentNumber)
      )
    )
}

export const DOCUMENT_RULES: Record<VersionedKind, DocumentRule> = {
  crisis_plan: {
    finalised: { eventType: "crisis_plan.finalised", entityType: "crisis_plan" },
    downloaded: { eventType: "crisis_plan.pdf_downloaded", entityType: "crisis_plan" },
    email: {
      type: "crisis_plan",
      emailed: { eventType: "crisis_plan.emailed", entityType: "crisis_plan" },
      onlyTo: true,
      noAddress: "No email on file",
      load: planEmail,
    },
    prepare: async (version, practiceId, draft) => {
      const row = await crisisPlanRow(version.id)
      const client = await clientOf(version.clientId, practiceId)
      const frozen = (draft ? null : frozenCrisisPlan(row.frozenJson)) ?? {
        contacts: await loadEmergencyContacts(version.clientId, practiceId),
      }
      const data = {
        practiceName: await loadPracticeName(practiceId),
        clientName: clientNameOnRecord(client),
        plan: rowToCrisisPlan(row),
        contacts: frozen.contacts,
      }
      return {
        draw: () => generateCrisisPlanPdf(data, draft),
        filename: buildCrisisPlanFilename(
          version.versionNumber,
          version.finalisedAt,
          client.lastName,
          client.firstName
        ),
        frozen,
      }
    },
    changes: async (version, practiceId) => {
      const frozen = frozenCrisisPlan((await crisisPlanRow(version.id)).frozenJson)
      return frozen
        ? crisisPlanChanges(frozen, await loadEmergencyContacts(version.clientId, practiceId))
        : []
    },
  },
  treatment_plan: {
    finalised: { eventType: "treatment_plan.finalised", entityType: "treatment_plan" },
    downloaded: { eventType: "treatment_plan.pdf_downloaded", entityType: "treatment_plan" },
    email: {
      type: "treatment_plan",
      emailed: { eventType: "treatment_plan.emailed", entityType: "treatment_plan" },
      onlyTo: true,
      noAddress: "No email on file",
      load: planEmail,
    },
    prepare: async (version, practiceId, draft) => {
      const row = await treatmentPlanRow(version.id)
      const plan = rowToTreatmentPlan(row)
      const client = await clientOf(version.clientId, practiceId)
      const now = await loadTreatmentPlanLinked(version.clientId, practiceId)
      const frozen = (draft ? null : frozenTreatmentPlan(row.frozenJson)) ?? {
        ...now,
        medicationLine: plan.medicationSupervisionJson
          ? formatTreatmentPlanMedicationLine(plan.medicationSupervisionJson)
          : now.medicationLine,
      }
      return {
        draw: () => generateTreatmentPlanPdf(plan, client, frozen, draft),
        filename: buildTreatmentPlanFilename(
          version.versionNumber,
          version.finalisedAt,
          client.lastName,
          client.firstName
        ),
        frozen,
      }
    },
    changes: async (version, practiceId) => {
      const frozen = frozenTreatmentPlan((await treatmentPlanRow(version.id)).frozenJson)
      return frozen
        ? treatmentPlanChanges(frozen, await loadTreatmentPlanLinked(version.clientId, practiceId))
        : []
    },
  },
  report: {
    finalised: { eventType: "report.finalised", entityType: "simple_report" },
    downloaded: { eventType: "report.pdf_downloaded", entityType: "simple_report" },
    email: {
      type: "report",
      emailed: { eventType: "report.emailed", entityType: "simple_report" },
      noAddress: "No recipient address on file",
      load: reportEmail,
    },
    prepare: async (version, practiceId, draft) => {
      const [row] = await db
        .select({
          valuesSnapshotJson: simpleReports.valuesSnapshotJson,
          reportDate: simpleReports.reportDate,
        })
        .from(simpleReports)
        .where(eq(simpleReports.simpleReportId, version.id))
        .limit(1)
      const snapshot = parseReportSnapshot(row?.valuesSnapshotJson)
      if (!snapshot) throw missing()
      const client = await clientOf(version.clientId, practiceId)
      return {
        draw: async () => {
          // The PDF is kept for good, so a report from before letters is never kept without one.
          if (!draft && !snapshot.letterBodyJson) throw new UserMessage(reportNeedsLetter())
          return generateReportPdf(snapshot, draft)
        },
        filename: buildReportFilename(
          snapshot,
          row?.reportDate ?? null,
          client.lastName,
          client.firstName
        ),
      }
    },
    changes: async (version, practiceId) => {
      const [row] = await db
        .select({ valuesSnapshotJson: simpleReports.valuesSnapshotJson })
        .from(simpleReports)
        .where(eq(simpleReports.simpleReportId, version.id))
        .limit(1)
      const snapshot = parseReportSnapshot(row?.valuesSnapshotJson)
      return snapshot ? reportLateResults(snapshot, version.clientId, practiceId) : []
    },
    alongside: linkReportToRequirement,
  },
  sage_sr_report: {
    finalised: { eventType: "report.finalised", entityType: "sage_sr_diagnostic_report" },
    downloaded: { eventType: "report.pdf_downloaded", entityType: "sage_sr_diagnostic_report" },
    email: {
      type: "report",
      emailed: { eventType: "report.emailed", entityType: "sage_sr_diagnostic_report" },
      noAddress: null,
      load: sageSrEmail,
    },
    prepare: async (version, practiceId, draft) => {
      const [row] = await db
        .select()
        .from(sageSrDiagnosticReports)
        .where(eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, version.id))
        .limit(1)
      const content = row
        ? resolveSageSrDiagnosticReportContent(row.editedContentJson, row.generatedContentJson)
        : null
      if (!row || !content) throw missing()
      const client = await clientOf(version.clientId, practiceId)
      const meta = {
        title: REPORT_TEMPLATE_LABELS.sage_sr_diagnostic,
        clientName: clientNameOnRecord(client),
        dateOfBirth: client.dateOfBirth,
        reportDate: row.reportDate,
        practiceName: await loadPracticeName(practiceId),
      }
      return {
        draw: () => generateSageSrDiagnosticReportPdf(meta, content, draft),
        filename: buildSageSrDiagnosticReportFilename(meta, client.lastName, client.firstName),
      }
    },
  },
  session_note: {
    finalised: { eventType: "session_note.finalised", entityType: "session_note" },
    downloaded: { eventType: "session_note.pdf_downloaded", entityType: "session_note" },
    prepare: async (version, practiceId, draft) => {
      const note = await loadSessionNoteForPractice(version.id, practiceId)
      if (!note) throw missing()
      const frozen =
        (draft ? null : frozenSessionNote(note.frozenJson)) ??
        (await loadSessionNoteViewContext(note))
      return {
        draw: async () =>
          generateSessionNotePdf(
            { practiceName: await loadPracticeName(practiceId), note, context: frozen },
            draft
          ),
        filename: `${note.sessionDate}_Confidential_Session_Note_${note.clientLastName}_${note.clientFirstName?.[0] ?? ""}.pdf`,
        frozen,
      }
    },
    changes: async (version, practiceId) => {
      const note = await loadSessionNoteForPractice(version.id, practiceId)
      const frozen = frozenSessionNote(note?.frozenJson)
      return note && frozen ? sessionNoteChanges(frozen, await loadSessionNoteViewContext(note)) : []
    },
    // The results move here from the note this one replaces.
    alongside: async (tx, version, previous) => {
      if (!previous) return
      await repointAssessmentInstancesToNewVersion({
        fromSessionNoteId: previous.id,
        toSessionNoteId: version.id,
        client: tx,
      })
    },
  },
}
