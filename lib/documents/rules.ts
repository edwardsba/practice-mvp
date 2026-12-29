import "server-only"

import { and, eq } from "drizzle-orm"

import {
  clients,
  crisisPlans,
  fundingApprovalReportLinks,
  fundingApprovalTypeReports,
  sageSrDiagnosticReports,
  sessionNotes,
  simpleReports,
  treatmentPlans,
} from "@/db/schema"
import type { AuditDownloadKind, AuditEventKind } from "@/lib/audit/events"
import { clientNameOnRecord } from "@/lib/clients/client-name"
import { buildCrisisPlanPdfData } from "@/lib/crisis-plan/build-pdf-data"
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
import { parseReportSnapshot } from "@/lib/reports/snapshot"
import { REPORT_TEMPLATE_LABELS } from "@/lib/reports/templates"
import { buildSessionNotePdfData } from "@/lib/session-notes/build-pdf-data"
import { repointAssessmentInstancesToNewVersion } from "@/lib/session-notes/commit"
import { generateSessionNotePdf } from "@/lib/session-notes/generate-pdf"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { loadSessionNoteViewContext, type SessionNoteViewContext } from "@/lib/session-notes/load-context"
import { buildTreatmentPlanFilename } from "@/lib/treatment-plans/filename"
import { formatTreatmentPlanMedicationLine } from "@/lib/client-background/medication"
import {
  generateTreatmentPlanPdf,
  loadTreatmentPlanLinked,
  type TreatmentPlanLinked,
} from "@/lib/treatment-plans/generate-pdf"
import { rowToTreatmentPlan } from "@/lib/treatment-plans/serialize"
import { UserMessage } from "@/lib/ui/user-message"

/** A document made from what is saved: how to draw it, its file name, and what to freeze. */
export type Prepared = { draw: () => Promise<Buffer>; filename: string; frozen?: unknown }

/** What differs between kinds of document. Everything else is in `documents.ts`. */
export type DocumentRule = {
  finalised: Extract<AuditEventKind, { eventType: `${string}.finalised` }>
  downloaded: AuditDownloadKind
  /** False for a document that never leaves by email. */
  sends: boolean
  prepare: (version: VersionRow, practiceId: string, draft: boolean) => Promise<Prepared>
  /** What it shows that has changed since it was finalised. */
  changes?: (version: VersionRow, practiceId: string) => Promise<string[]>
  /** What else finalising does, in the same save. */
  alongside?: (tx: DocumentTx, version: VersionRow, previous: VersionRow | null) => Promise<void>
}

const missing = () => new UserMessage("Document not found.")

async function clientOf(clientId: string, practiceId: string) {
  const [client] = await db
    .select({
      firstName: clients.firstName,
      lastName: clients.lastName,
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
    sends: true,
    prepare: async (version, practiceId, draft) => {
      const row = await crisisPlanRow(version.id)
      const client = await clientOf(version.clientId, practiceId)
      const frozen = (draft ? null : frozenCrisisPlan(row.frozenJson)) ?? {
        contacts: await loadEmergencyContacts(version.clientId, practiceId),
      }
      const data = await buildCrisisPlanPdfData(
        rowToCrisisPlan(row),
        frozen.contacts,
        clientNameOnRecord(client)
      )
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
    sends: true,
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
    sends: true,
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
        draw: () => generateReportPdf(snapshot, draft),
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
    sends: true,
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
    sends: false,
    prepare: async (version, practiceId, draft) => {
      const note = await loadSessionNoteForPractice(version.id, practiceId)
      if (!note) throw missing()
      const frozen =
        (draft ? null : frozenSessionNote(note.frozenJson)) ??
        (await loadSessionNoteViewContext(note))
      return {
        draw: async () => generateSessionNotePdf(await buildSessionNotePdfData(note, frozen), draft),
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
