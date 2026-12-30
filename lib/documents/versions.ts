import { and, eq, max, ne, sql, type SQL } from "drizzle-orm"
import type { PgColumn, PgTable } from "drizzle-orm/pg-core"

import {
  crisisPlans,
  sageSrDiagnosticReports,
  sessionNotes,
  simpleReports,
  treatmentPlans,
} from "@/db/schema"
import { db } from "@/lib/db"
import { isUuid } from "@/lib/is-uuid"

export type DocumentTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** One version of a document, whichever table it is in. */
export type VersionRow = {
  id: string
  clientId: string
  versionNumber: number
  status: string
  current: boolean
  previousVersionId: string | null
  finalisedAt: Date | null
  createdAt: Date
  updatedAt: Date
  pdfPath: string | null
}

type Columns = {
  table: PgTable
  id: PgColumn
  clientId: PgColumn
  practiceId: PgColumn
  versionNumber: PgColumn
  status: PgColumn
  current: PgColumn
  /** Left out where every version belongs to the client's one plan. */
  previousVersionId?: PgColumn
  finalisedAt: PgColumn
  createdAt: PgColumn
  updatedAt: PgColumn
  pdfPath: PgColumn
  /** Rows a person deleted are hidden, never listed. */
  shown?: SQL
}

/** The five tables that hold versions. Everything below works on any of them. */
export const VERSIONED = {
  crisis_plan: {
    table: crisisPlans,
    id: crisisPlans.crisisPlanId,
    clientId: crisisPlans.clientId,
    practiceId: crisisPlans.practiceId,
    versionNumber: crisisPlans.versionNumber,
    status: crisisPlans.status,
    current: crisisPlans.isActive,
    finalisedAt: crisisPlans.finalisedAt,
    createdAt: crisisPlans.createdAt,
    updatedAt: crisisPlans.updatedAt,
    pdfPath: crisisPlans.pdfStoragePath,
    shown: ne(crisisPlans.status, "discarded"),
  },
  treatment_plan: {
    table: treatmentPlans,
    id: treatmentPlans.treatmentPlanId,
    clientId: treatmentPlans.clientId,
    practiceId: treatmentPlans.practiceId,
    versionNumber: treatmentPlans.versionNumber,
    status: treatmentPlans.status,
    current: treatmentPlans.isActive,
    finalisedAt: treatmentPlans.finalisedAt,
    createdAt: treatmentPlans.createdAt,
    updatedAt: treatmentPlans.updatedAt,
    pdfPath: treatmentPlans.pdfStoragePath,
    shown: ne(treatmentPlans.status, "discarded"),
  },
  report: {
    table: simpleReports,
    id: simpleReports.simpleReportId,
    clientId: simpleReports.clientId,
    practiceId: simpleReports.practiceId,
    versionNumber: simpleReports.versionNumber,
    status: simpleReports.reportStatus,
    current: simpleReports.isCurrentVersion,
    previousVersionId: simpleReports.previousVersionId,
    finalisedAt: simpleReports.finalisedAt,
    createdAt: simpleReports.createdAt,
    updatedAt: simpleReports.updatedAt,
    pdfPath: simpleReports.pdfStoragePath,
    shown: ne(simpleReports.reportStatus, "deleted"),
  },
  sage_sr_report: {
    table: sageSrDiagnosticReports,
    id: sageSrDiagnosticReports.sageSrDiagnosticReportId,
    clientId: sageSrDiagnosticReports.clientId,
    practiceId: sageSrDiagnosticReports.practiceId,
    versionNumber: sageSrDiagnosticReports.versionNumber,
    status: sageSrDiagnosticReports.reportStatus,
    current: sageSrDiagnosticReports.isCurrentVersion,
    previousVersionId: sageSrDiagnosticReports.previousVersionId,
    finalisedAt: sageSrDiagnosticReports.finalisedAt,
    createdAt: sageSrDiagnosticReports.createdAt,
    updatedAt: sageSrDiagnosticReports.updatedAt,
    pdfPath: sageSrDiagnosticReports.pdfStoragePath,
    shown: ne(sageSrDiagnosticReports.reportStatus, "deleted"),
  },
  session_note: {
    table: sessionNotes,
    id: sessionNotes.sessionNoteId,
    clientId: sessionNotes.clientId,
    practiceId: sessionNotes.practiceId,
    versionNumber: sessionNotes.versionNumber,
    status: sessionNotes.status,
    current: sessionNotes.isCurrentVersion,
    previousVersionId: sessionNotes.previousVersionId,
    finalisedAt: sessionNotes.finalisedAt,
    createdAt: sessionNotes.createdAt,
    updatedAt: sessionNotes.updatedAt,
    pdfPath: sessionNotes.pdfStoragePath,
    shown: eq(sessionNotes.isActive, true),
  },
} as const satisfies Record<string, Columns>

export type VersionedKind = keyof typeof VERSIONED

export const isVersionedKind = (kind: string): kind is VersionedKind => kind in VERSIONED

function picked(columns: Columns) {
  return {
    id: columns.id,
    clientId: columns.clientId,
    versionNumber: columns.versionNumber,
    status: columns.status,
    current: columns.current,
    previousVersionId: columns.previousVersionId ?? sql<null>`null`,
    finalisedAt: columns.finalisedAt,
    createdAt: columns.createdAt,
    updatedAt: columns.updatedAt,
    pdfPath: columns.pdfPath,
  }
}

type Reader = Pick<typeof db, "select">

/** A draft hasn't been saved since it was opened. The database keeps finer time than the app. */
export const savedAtIs = (column: PgColumn, savedAt: Date | string) =>
  eq(sql`date_trunc('milliseconds', ${column})`, new Date(savedAt))

export async function findVersion(
  kind: VersionedKind,
  id: string,
  practiceId: string,
  reader: Reader = db
): Promise<VersionRow | null> {
  if (!isUuid(id)) return null
  const columns: Columns = VERSIONED[kind]
  const [row] = await reader
    .select(picked(columns))
    .from(columns.table)
    .where(and(eq(columns.id, id), eq(columns.practiceId, practiceId), columns.shown))
    .limit(1)
  return (row as VersionRow | undefined) ?? null
}

/** Every version of the same document, this one included, oldest first. */
export async function loadVersions(
  kind: VersionedKind,
  version: Pick<VersionRow, "id" | "clientId">,
  practiceId: string,
  reader: Reader = db
): Promise<VersionRow[]> {
  const columns: Columns = VERSIONED[kind]
  const rows = (await reader
    .select(picked(columns))
    .from(columns.table)
    .where(
      and(eq(columns.clientId, version.clientId), eq(columns.practiceId, practiceId), columns.shown)
    )) as VersionRow[]

  const same = columns.previousVersionId ? sameDocument(rows, version.id) : rows
  return same.sort((a, b) => a.versionNumber - b.versionNumber || +a.createdAt - +b.createdAt)
}

/** Follows the links between versions both ways. */
function sameDocument(rows: VersionRow[], id: string): VersionRow[] {
  const found = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const row of rows) {
      const next = row.previousVersionId
      if (!next) continue
      if (found.has(row.id) !== found.has(next)) {
        found.add(row.id).add(next)
        grew = true
      }
    }
  }
  return rows.filter((row) => found.has(row.id))
}

export const isDraft = (version: Pick<VersionRow, "status">) => version.status === "draft"

/**
 * The finalised version in use. The older app marked a report's or note's draft as
 * the current one, so there the newest finalised version is. A plan that isn't
 * marked is not in use.
 */
export function currentOf(kind: VersionedKind, versions: VersionRow[]): VersionRow | null {
  const finalised = versions.filter((version) => !isDraft(version))
  const linked = "previousVersionId" in VERSIONED[kind]
  return finalised.find((version) => version.current) ?? (linked ? (finalised.at(-1) ?? null) : null)
}

/** The version of the same document that is in use, or null when none is finalised. */
export async function versionInUse(
  kind: VersionedKind,
  version: Pick<VersionRow, "id" | "clientId">,
  practiceId: string,
  reader: Reader = db
): Promise<{ id: string; versionNumber: number } | null> {
  const current = currentOf(kind, await loadVersions(kind, version, practiceId, reader))
  return current ? { id: current.id, versionNumber: current.versionNumber } : null
}

export function draftOf(versions: VersionRow[]): VersionRow | null {
  return versions.find(isDraft) ?? null
}

/** The version a late result belongs to: the draft, or the one in use. Never an older one. */
export async function versionToWorkOn(
  kind: VersionedKind,
  version: Pick<VersionRow, "id" | "clientId">,
  practiceId: string
): Promise<string> {
  const versions = await loadVersions(kind, version, practiceId)
  return (draftOf(versions) ?? currentOf(kind, versions))?.id ?? version.id
}

/** The number a new draft of a client's plan gets. A discarded draft's number is used again. */
export async function nextPlanVersion(
  tx: DocumentTx,
  kind: "crisis_plan" | "treatment_plan",
  clientId: string,
  practiceId: string
): Promise<number> {
  const columns = VERSIONED[kind]
  const [row] = await tx
    .select({ newest: max(columns.versionNumber) })
    .from(columns.table)
    .where(
      and(
        eq(columns.clientId, clientId),
        eq(columns.practiceId, practiceId),
        eq(columns.status, "finalised")
      )
    )
  return Number(row?.newest ?? 0) + 1
}

/** The page a client's plan opens on: the plan in use, or the first draft of one. */
export async function findClientPlan(
  kind: "crisis_plan" | "treatment_plan",
  clientId: string,
  practiceId: string
): Promise<string | null> {
  const versions = await loadVersions(kind, { id: "", clientId }, practiceId)
  return (versions.find((version) => version.current) ?? draftOf(versions))?.id ?? null
}
