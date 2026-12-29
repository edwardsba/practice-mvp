"use server"

import { recordAudit, recordAuditOnce } from "@/lib/audit/record"
import { messageForUser, UserMessage } from "@/lib/ui/user-message"
import { isDeepStrictEqual } from "node:util"

import { and, eq } from "drizzle-orm"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { clients, sageSrDiagnosticReports } from "@/db/schema"
import { requirePractitionerContext } from "@/lib/auth"
import { runDelete } from "@/lib/delete/run-delete"
import { saveIntoDraft, type WrittenOn } from "@/lib/documents/start-version"
import { db } from "@/lib/db"
import { todayDateString } from "@/lib/appointments/format"
import { alreadyFinalised, changedSinceOpened, couldNot } from "@/lib/ui/message-words"
import {
  loadSageSrDiagnosticReportContentForClient,
  type SageSrDiagnosticReportContent,
  type SageSrDiagnosticReportSelectedInstances,
} from "@/lib/assessment-summary/load-sage-sr-diagnostic-report"
import { resolveSageSrDiagnosticReportContent } from "@/lib/reports/generate-sage-sr-diagnostic-pdf"

/**
 * Server actions for the SAGE-SR Diagnostic Report composer (report-form.tsx's
 * isSageDiagnostic branch) and the saved-report editor. Deliberately separate from
 * report-form-actions.ts, which is entirely simple_reports/ReportSnapshot-shaped.
 * This report type writes to sage_sr_diagnostic_reports instead, per the confirmed
 * "own table, own renderer" design (db/schema/19-sage-sr-diagnostic-reports.ts).
 *
 * Saving creates a draft. Its preview finalises it and stores its PDF, once (DP-11).
 */

async function verifyClient(clientId: string, practiceId: string) {
  const [client] = await db
    .select({ clientId: clients.clientId })
    .from(clients)
    .where(
      and(
        eq(clients.clientId, clientId),
        eq(clients.practiceId, practiceId),
        eq(clients.isActive, true)
      )
    )
    .limit(1)
  return client ?? null
}

function parseSelectedInstances(
  formData: FormData
): { error?: string; values?: SageSrDiagnosticReportSelectedInstances } {
  const core = String(formData.get("sage_core_instance_id") ?? "").trim()
  const background =
    String(formData.get("sage_background_instance_id") ?? "").trim() || null
  const personality =
    String(formData.get("sage_personality_instance_id") ?? "").trim() || null

  if (!core) {
    return { error: "Select a Core module import to build the report from." }
  }

  return { values: { core, background, personality } }
}

function parseEditedContent(
  raw: string
): SageSrDiagnosticReportContent | null {
  try {
    return resolveSageSrDiagnosticReportContent(JSON.parse(raw), null)
  } catch {
    return null
  }
}

/**
 * Fetches a live content preview as the practitioner changes which imports are
 * selected — called directly from report-form.tsx inside a transition, the same
 * plain-async-function pattern as fetchReportResultsForAppointments /
 * fetchReportResultsForRange in reports/actions.ts (not a useActionState form action;
 * nothing is saved here).
 */
export async function fetchSageDiagnosticReportPreview(
  clientId: string,
  selectedInstances: SageSrDiagnosticReportSelectedInstances
): Promise<{ content: SageSrDiagnosticReportContent | null; error?: string }> {
  const context = await requirePractitionerContext()

  const client = await verifyClient(clientId, context.practiceId)
  if (!client) {
    return { content: null, error: "Client not found." }
  }

  const result = await loadSageSrDiagnosticReportContentForClient(
    clientId,
    context.practiceId,
    selectedInstances,
    new Date()
  )
  if (!result.ok) {
    return { content: null, error: result.error }
  }

  return { content: result.content }
}

export interface SaveSageDiagnosticReportDraftState {
  error?: string
  success?: boolean
}

export async function saveSageDiagnosticReportDraftAction(
  clientId: string,
  _prevState: SaveSageDiagnosticReportDraftState,
  formData: FormData
): Promise<SaveSageDiagnosticReportDraftState> {
  const context = await requirePractitionerContext()

  const client = await verifyClient(clientId, context.practiceId)
  if (!client) {
    return { error: "Client not found." }
  }

  const parsed = parseSelectedInstances(formData)
  if (parsed.error || !parsed.values) {
    return { error: parsed.error ?? couldNot("read", "the selected imports") }
  }

  const reportDate =
    String(formData.get("report_date") ?? "").trim() || todayDateString()

  const result = await loadSageSrDiagnosticReportContentForClient(
    clientId,
    context.practiceId,
    parsed.values,
    new Date()
  )
  if (!result.ok) {
    return { error: result.error }
  }

  const editedContent = JSON.parse(
    JSON.stringify(result.content)
  ) as SageSrDiagnosticReportContent

  const inserted = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(sageSrDiagnosticReports)
      .values({
        clientId,
        practiceId: context.practiceId,
        practitionerProfileId: context.practitionerProfileId,
        reportDate,
        selectedInstancesJson: parsed.values,
        generatedContentJson: result.content,
        editedContentJson: editedContent,
        reportStatus: "draft",
      })
      .returning({
        sageSrDiagnosticReportId: sageSrDiagnosticReports.sageSrDiagnosticReportId,
      })

    if (!row) {
      throw new UserMessage(couldNot("create", "the diagnostic report"))
    }

    await recordAudit(tx, {
      practiceId: context.practiceId,
      userId: context.userId,
      clientId,
      eventType: "report.created",
      entityType: "sage_sr_diagnostic_report",
      entityId: row.sageSrDiagnosticReportId,
    })

    return row
  })

  revalidatePath(`/clients/${clientId}`)
  revalidatePath(`/clients/${clientId}/reports`)
  redirect(
    `/clients/${clientId}/reports/sage-sr/${inserted.sageSrDiagnosticReportId}`
  )
}

/** Saves the words of a draft while it's being written. Finalising is on its preview. */
export async function saveSageDiagnosticReportWords(
  on: WrittenOn,
  editedContentJson: string,
  /** The words the server may hold from this page. Anything else was saved somewhere else. */
  knownJson: string[]
): Promise<{ error?: string; id?: string }> {
  const context = await requirePractitionerContext()
  const edited = parseEditedContent(editedContentJson)
  if (!edited) {
    return { error: couldNot("read", "the edited report") }
  }

  try {
    const draft = await saveIntoDraft(context, "sage_sr_report", on, async (tx, { id, clientId }) => {
      const mine = and(
        eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, id),
        eq(sageSrDiagnosticReports.practiceId, context.practiceId)
      )
      const [stored] = await tx.select().from(sageSrDiagnosticReports).where(mine).for("update")
      const now = resolveSageSrDiagnosticReportContent(
        stored?.editedContentJson,
        stored?.generatedContentJson
      )
      if (!knownJson.some((words) => isDeepStrictEqual(now, parseEditedContent(words)))) {
        throw new UserMessage(changedSinceOpened("report"))
      }
      const [saved] = await tx
        .update(sageSrDiagnosticReports)
        .set({ editedContentJson: edited, updatedAt: new Date() })
        .where(and(mine, eq(sageSrDiagnosticReports.reportStatus, "draft")))
        .returning({ id: sageSrDiagnosticReports.sageSrDiagnosticReportId })
      if (!saved) throw new UserMessage(alreadyFinalised("report"))
      await recordAuditOnce(tx, {
        practiceId: context.practiceId,
        userId: context.userId,
        clientId,
        eventType: "report.updated",
        entityType: "sage_sr_diagnostic_report",
        entityId: id,
      })
    })
    revalidatePath(`/clients/${draft.clientId}`, "layout")
    return { id: draft.id }
  } catch (error) {
    return { error: messageForUser(error, couldNot("save", "the report")) }
  }
}

/** Only a draft. It is hidden, and the finalised version stays as it is. */
export async function deleteSageDiagnosticReport(
  reportId: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const result = await runDelete({
    kind: "sage_sr_report",
    id: reportId,
    practiceId,
    unable: couldNot("delete", "the report"),
  })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success || !result.clientId) {
    return { error: result.error ?? couldNot("delete", "the report") }
  }
  revalidatePath(`/clients/${result.clientId}`, "layout")
  redirect(`/clients/${result.clientId}/reports`)
}
