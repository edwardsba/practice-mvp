import "server-only"

import { eq } from "drizzle-orm"

import { sageSrDiagnosticReports, sessionNotes } from "@/db/schema"
import type { SignedIn } from "@/lib/audit/record-opened"
import { recordAudit } from "@/lib/audit/record"
import { currentOf, draftOf, findVersion, loadVersions, type DocumentTx } from "@/lib/documents/versions"
import { saveTogether } from "@/lib/save-together"
import { repointAssessmentInstancesToNewVersion } from "@/lib/session-notes/commit"
import { loadSessionNoteForPractice } from "@/lib/session-notes/load"
import { loadSessionNoteViewContext } from "@/lib/session-notes/load-context"
import { InternalError, UserMessage } from "@/lib/ui/user-message"

type Kind = "session_note" | "sage_sr_report"

/**
 * The draft of the next version (DP-11), for a document that is written on the
 * page it is read on. There is one at a time, so this opens it if it's there.
 * The finalised version stays the one in use until the draft is finalised.
 */
export async function startNewVersion(
  context: SignedIn,
  kind: Kind,
  id: string
): Promise<{ id: string; clientId: string }> {
  const { practiceId, userId } = context
  const version = await findVersion(kind, id, practiceId)
  if (!version) throw new UserMessage("Document not found.")
  const { clientId } = version
  // What a note finalised by the older app showed is frozen before its results move.
  const frozen = kind === "session_note" ? await viewToFreeze(id, practiceId) : null

  return saveTogether(async (tx) => {
    await lock(tx, kind, id)
    const versions = await loadVersions(kind, version, practiceId, tx)
    const draft = draftOf(versions)
    if (draft) return { id: draft.id, clientId }
    if (currentOf(versions)?.id !== id) {
      throw new UserMessage("Only the current version can be edited.")
    }
    const newId =
      kind === "session_note"
        ? await copySessionNote(tx, id, version.versionNumber + 1, frozen)
        : await copySageReport(tx, id, version.versionNumber + 1)
    await recordAudit(tx, {
      ...(kind === "session_note"
        ? ({ eventType: "session_note.version_created", entityType: "session_note" } as const)
        : ({ eventType: "report.version_created", entityType: "sage_sr_diagnostic_report" } as const)),
      practiceId,
      userId,
      clientId,
      entityId: newId,
    })
    return { id: newId, clientId }
  })
}

/** Two presses at once wait for each other here, so they open the same draft. */
async function lock(tx: DocumentTx, kind: Kind, id: string) {
  if (kind === "session_note") {
    await tx
      .select({ id: sessionNotes.sessionNoteId })
      .from(sessionNotes)
      .where(eq(sessionNotes.sessionNoteId, id))
      .for("update")
  } else {
    await tx
      .select({ id: sageSrDiagnosticReports.sageSrDiagnosticReportId })
      .from(sageSrDiagnosticReports)
      .where(eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, id))
      .for("update")
  }
}

async function viewToFreeze(id: string, practiceId: string) {
  const note = await loadSessionNoteForPractice(id, practiceId)
  return note && note.status === "finalised" && !note.frozenJson
    ? loadSessionNoteViewContext(note)
    : null
}

async function copySessionNote(
  tx: DocumentTx,
  id: string,
  versionNumber: number,
  frozen: unknown
): Promise<string> {
  if (frozen) {
    await tx.update(sessionNotes).set({ frozenJson: frozen }).where(eq(sessionNotes.sessionNoteId, id))
  }
  const [previous] = await tx.select().from(sessionNotes).where(eq(sessionNotes.sessionNoteId, id))
  if (!previous) throw new InternalError("Session note not found")
  const [draft] = await tx
    .insert(sessionNotes)
    .values({
      clientId: previous.clientId,
      practiceId: previous.practiceId,
      practitionerProfileId: previous.practitionerProfileId,
      appointmentId: previous.appointmentId,
      batteryInstanceId: previous.batteryInstanceId,
      sessionDate: previous.sessionDate,
      sessionTime: previous.sessionTime,
      practitionerNotes: previous.practitionerNotes,
      status: "draft",
      versionNumber,
      isCurrentVersion: false,
      previousVersionId: id,
    })
    .returning({ id: sessionNotes.sessionNoteId })
  // The draft shows the live results. The finalised note keeps its own copy.
  await repointAssessmentInstancesToNewVersion({
    fromSessionNoteId: id,
    toSessionNoteId: draft!.id,
    client: tx,
  })
  return draft!.id
}

async function copySageReport(tx: DocumentTx, id: string, versionNumber: number): Promise<string> {
  const [previous] = await tx
    .select()
    .from(sageSrDiagnosticReports)
    .where(eq(sageSrDiagnosticReports.sageSrDiagnosticReportId, id))
  if (!previous) throw new InternalError("SAGE-SR report not found")
  const [draft] = await tx
    .insert(sageSrDiagnosticReports)
    .values({
      clientId: previous.clientId,
      practiceId: previous.practiceId,
      practitionerProfileId: previous.practitionerProfileId,
      reportDate: previous.reportDate,
      selectedInstancesJson: previous.selectedInstancesJson,
      generatedContentJson: previous.generatedContentJson,
      editedContentJson: previous.editedContentJson,
      reportStatus: "draft",
      versionNumber,
      isCurrentVersion: false,
      previousVersionId: id,
    })
    .returning({ id: sageSrDiagnosticReports.sageSrDiagnosticReportId })
  return draft!.id
}
