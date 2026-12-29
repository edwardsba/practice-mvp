import "server-only"

import { createHash } from "node:crypto"

import { and, desc, eq, inArray, isNull } from "drizzle-orm"

import { agreementAcceptances, agreementVersions, clients, communications } from "@/db/schema"
import { agreementPdfFilename } from "@/lib/agreement/format"
import {
  AgreementAcceptanceNotFoundError,
  isAgreementAcceptanceId,
} from "@/lib/agreement/pdf-download-error"
import { ensureAgreementPdfStored } from "@/lib/agreement/store-agreement-pdf"
import type { AuditDownloadKind } from "@/lib/audit/events"
import type { SignedIn } from "@/lib/audit/record-opened"
import { emailedTimes, recordAudit } from "@/lib/audit/record"
import { formatDate } from "@/lib/dates/format"
import { db } from "@/lib/db"
import {
  DOCUMENT_NAMES,
  type DocumentKind,
  type DocumentPage,
  type DocumentVersion,
} from "@/lib/documents/kinds"
import { readPdf, storePdf } from "@/lib/documents/pdf-store"
import { DOCUMENT_RULES, type Prepared } from "@/lib/documents/rules"
import {
  currentOf,
  draftOf,
  findVersion,
  isDraft,
  loadVersions,
  savedAtIs,
  VERSIONED,
  type VersionedKind,
  type VersionRow,
} from "@/lib/documents/versions"
import { logError } from "@/lib/log-error"
import { saveTogether } from "@/lib/save-together"
import { finaliseFirst, pdfCouldNotBeMade, savedWhileFinalising } from "@/lib/ui/message-words"
import { UserMessage } from "@/lib/ui/user-message"

/**
 * One path for every document (DP-11). Finalising freezes it and makes its PDF,
 * once. Viewing, downloading and sending only ever use that PDF.
 */

export type DocumentPdf = {
  pdf: Buffer
  filename: string
  clientId: string
  downloaded: AuditDownloadKind
}

const sha256Hex = (buffer: Buffer) => createHash("sha256").update(buffer).digest("hex")
const isVersioned = (kind: DocumentKind): kind is VersionedKind => kind in VERSIONED
const notFound = (kind: DocumentKind) => {
  const name = DOCUMENT_NAMES[kind]
  return new UserMessage(`${name[0]!.toUpperCase()}${name.slice(1)} not found.`)
}

/** When it was finalised. Plans saved by the older app have only their save time. */
const finalisedOn = (version: VersionRow) => version.finalisedAt ?? version.createdAt

/**
 * The PDF of a finalised document: the one that was stored. A document finalised
 * before PDFs were always made gets its one PDF here, the first time it's needed.
 */
export async function documentPdf(
  kind: DocumentKind,
  id: string,
  practiceId: string
): Promise<DocumentPdf> {
  if (!isVersioned(kind)) return agreementPdf(id, practiceId)

  const version = await findVersion(kind, id, practiceId)
  if (!version) throw notFound(kind)
  if (isDraft(version)) throw new UserMessage(finaliseFirst(DOCUMENT_NAMES[kind]))

  const { downloaded, prepare } = DOCUMENT_RULES[kind]
  const prepared = await prepare(version, practiceId, false)
  const path = version.pdfPath ?? (await storeMissing(kind, version, prepared))
  return {
    pdf: await readPdf(kind, path),
    filename: prepared.filename,
    clientId: version.clientId,
    downloaded,
  }
}

/**
 * Keeps the PDF, and what it was made from, so a later change can be noticed.
 * Two requests at once keep one PDF: the first to save its name.
 */
async function storeMissing(kind: VersionedKind, version: VersionRow, made: Prepared): Promise<string> {
  const path = await storePdf(kind, version, await made.draw())
  const columns = VERSIONED[kind]
  await db
    .update(columns.table)
    .set({ pdfStoragePath: path, ...frozenColumn(made) } as never)
    .where(and(eq(columns.id, version.id), isNull(columns.pdfPath)))
  const [saved] = await db
    .select({ path: columns.pdfPath })
    .from(columns.table)
    .where(eq(columns.id, version.id))
    .limit(1)
  return (saved?.path as string | null) ?? path
}

const frozenColumn = ({ frozen }: Prepared) => (frozen === undefined ? {} : { frozenJson: frozen })

/** What a preview showed: when the draft was saved, and what it shows from elsewhere. */
const seenOf = (version: VersionRow, { frozen }: Prepared) =>
  `${version.updatedAt.toISOString()} ${sha256Hex(Buffer.from(JSON.stringify(frozen ?? null)))}`

/** The one PDF of an acceptance, checked against its fingerprint (CP-12). */
async function agreementPdf(id: string, practiceId: string): Promise<DocumentPdf> {
  if (!isAgreementAcceptanceId(id)) throw notFound("agreement")
  let stored: Awaited<ReturnType<typeof ensureAgreementPdfStored>>
  try {
    stored = await ensureAgreementPdfStored(id, practiceId)
  } catch (error) {
    if (error instanceof AgreementAcceptanceNotFoundError) throw notFound("agreement")
    logError("Failed to prepare an agreement PDF", error)
    throw new UserMessage(pdfCouldNotBeMade())
  }
  if (sha256Hex(stored.buffer) !== stored.pdfSha256) {
    throw new UserMessage("This PDF doesn't match its record.")
  }
  return {
    pdf: stored.buffer,
    filename: agreementPdfFilename(stored.versionNumber, stored.acceptedAt),
    clientId: stored.clientId,
    downloaded: { eventType: "agreement.pdf_downloaded", entityType: "agreement_acceptance" },
  }
}

/** What the preview shows: a draft drawn from what is saved, or the stored PDF. */
export async function previewPdf(
  kind: DocumentKind,
  id: string,
  practiceId: string
): Promise<{ pdf: Buffer; clientId: string; seen: string }> {
  if (isVersioned(kind)) {
    const version = await findVersion(kind, id, practiceId)
    if (!version) throw notFound(kind)
    if (isDraft(version)) {
      const prepared = await DOCUMENT_RULES[kind].prepare(version, practiceId, true)
      return {
        pdf: await prepared.draw(),
        clientId: version.clientId,
        seen: seenOf(version, prepared),
      }
    }
  }
  const { pdf, clientId } = await documentPdf(kind, id, practiceId)
  return { pdf, clientId, seen: "" }
}

/**
 * Finalises a draft (DP-11). Its PDF is made and stored first, so a document is
 * never finalised without one. `seen` is what the preview showed: if the draft, or
 * anything it shows, has changed since, nothing is finalised.
 */
export async function finaliseVersion(
  context: SignedIn,
  kind: VersionedKind,
  id: string,
  seen: string
): Promise<{ clientId: string }> {
  const { practiceId, userId } = context
  const version = await findVersion(kind, id, practiceId)
  if (!version) throw notFound(kind)
  if (!isDraft(version)) return { clientId: version.clientId }

  const rule = DOCUMENT_RULES[kind]
  const prepared = await rule.prepare(version, practiceId, false)
  if (seenOf(version, prepared) !== seen) throw new UserMessage(savedWhileFinalising())
  const pdfStoragePath = await storePdf(kind, version, await prepared.draw())
  const columns = VERSIONED[kind]

  await saveTogether(async (tx) => {
    const now = new Date()
    const statusField = kind === "report" || kind === "sage_sr_report" ? "reportStatus" : "status"
    const currentField = kind === "crisis_plan" || kind === "treatment_plan" ? "isActive" : "isCurrentVersion"

    const [done] = await tx
      .update(columns.table)
      .set({
        [statusField]: "finalised",
        [currentField]: true,
        finalisedAt: now,
        updatedAt: now,
        pdfStoragePath,
        ...frozenColumn(prepared),
      } as never)
      .where(
        and(
          eq(columns.id, id),
          eq(columns.practiceId, practiceId),
          eq(columns.status, "draft"),
          savedAtIs(columns.updatedAt, version.updatedAt)
        )
      )
      .returning({ id: columns.id })
    if (!done) {
      const now = await findVersion(kind, id, practiceId, tx)
      // Finalised at the same moment somewhere else: there is nothing left to do.
      if (now && !isDraft(now)) return
      throw new UserMessage(savedWhileFinalising())
    }

    const versions = await loadVersions(kind, version, practiceId, tx)
    const others = versions.filter((other) => other.id !== id)
    if (others.length > 0) {
      await tx
        .update(columns.table)
        .set({ [currentField]: false } as never)
        .where(
          inArray(
            columns.id,
            others.map((other) => other.id)
          )
        )
    }
    await rule.alongside?.(tx, version, currentOf(kind, others))
    await recordAudit(tx, {
      ...rule.finalised,
      practiceId,
      userId,
      clientId: version.clientId,
      entityId: id,
    })
  })
  return { clientId: version.clientId }
}

type Send = { documentId: string; to: string | null; at: Date }

/** Every email that carried one of these, newest first. */
async function loadSends(ids: string[], practiceId: string): Promise<Send[]> {
  if (ids.length === 0) return []
  const [kept, logged] = await Promise.all([
    db
      .select({
        documentId: communications.documentId,
        to: communications.toEmail,
        clientEmail: clients.email,
        at: communications.sentAt,
      })
      .from(communications)
      .innerJoin(clients, eq(clients.clientId, communications.clientId))
      .where(
        and(
          eq(communications.practiceId, practiceId),
          eq(communications.status, "sent"),
          inArray(communications.documentId, ids)
        )
      )
      .orderBy(desc(communications.sentAt)),
    // Emails sent before a copy named its document: known to have gone, not to whom.
    emailedTimes(db, practiceId, ids),
  ])
  const firstNamed = new Map(kept.map((send) => [send.documentId!, send.at]))
  return [
    ...kept.map((send) => ({
      documentId: send.documentId!,
      to: sameAddress(send.to, send.clientEmail) ? "client" : send.to,
      at: send.at,
    })),
    ...logged
      .filter((send) => {
        const first = firstNamed.get(send.entityId)
        return !first || +send.at < +first - 60_000
      })
      .map((send) => ({ documentId: send.entityId, to: null, at: send.at })),
  ]
}

const sameAddress = (a: string, b: string | null) =>
  Boolean(b) && a.trim().toLowerCase() === b!.trim().toLowerCase()

function sentWords(sends: Send[]): string {
  if (sends.length === 0) return "Not sent"
  const seen = new Set<string>()
  const parts: string[] = []
  for (const send of sends) {
    const to = send.to ?? ""
    if (seen.has(to)) continue
    seen.add(to)
    parts.push(`${to ? `to ${to}` : ""}${to ? ", " : ""}${formatDate(send.at)}`)
  }
  return `Sent ${parts.join("; ")}`
}

/** What a document's page needs to know, whichever kind it is. Null when it isn't there. */
export async function loadDocumentPage(
  kind: VersionedKind,
  id: string,
  practiceId: string
): Promise<DocumentPage | null> {
  const version = await findVersion(kind, id, practiceId)
  if (!version) return null
  const rule = DOCUMENT_RULES[kind]
  const versions = await loadVersions(kind, version, practiceId)
  const current = currentOf(kind, versions)
  const draft = draftOf(versions)
  const finalised = versions.filter((other) => !isDraft(other))
  const sends = rule.sends
    ? await loadSends(
        finalised.map((other) => other.id),
        practiceId
      )
    : []

  const sentOf = (other: VersionRow) =>
    rule.sends ? sentWords(sends.filter((send) => send.documentId === other.id)) : null
  const replacedOn = (other: VersionRow) => {
    if (other.id === current?.id) return null
    const next = finalised[finalised.findIndex((row) => row.id === other.id) + 1]
    return next ? formatDate(finalisedOn(next)) : null
  }
  const isCurrent = current?.id === version.id
  const changes =
    isCurrent && !draft && rule.changes ? await rule.changes(version, practiceId) : []

  return {
    kind,
    id,
    clientId: version.clientId,
    status: isDraft(version)
      ? "draft"
      : !isCurrent
        ? "replaced"
        : changes.length > 0
          ? "update_needed"
          : "finalised",
    versionNumber: version.versionNumber,
    savedAt: version.updatedAt.toISOString(),
    summary: isDraft(version)
      ? `Saved ${formatDate(version.updatedAt)}`
      : `Version ${version.versionNumber} · Finalised ${formatDate(finalisedOn(version))}`,
    sent: isDraft(version) ? null : sentOf(version),
    replacedOn: isDraft(version) ? null : replacedOn(version),
    changes,
    current: current && !isCurrent ? { id: current.id, versionNumber: current.versionNumber } : null,
    draftId: draft && draft.id !== id ? draft.id : null,
    otherVersions: finalised
      .filter((other) => other.id !== id)
      .reverse()
      .map(
        (other): DocumentVersion => ({
          id: other.id,
          versionNumber: other.versionNumber,
          date: formatDate(finalisedOn(other)),
          replacedOn: replacedOn(other),
          sent: sentOf(other),
        })
      ),
  }
}

/** A client's older acceptances. Each is a record of its own, not a version of one (CP-12). */
export async function loadPreviousAgreements(
  clientId: string,
  practiceId: string
): Promise<DocumentVersion[]> {
  const rows = await db
    .select({
      id: agreementAcceptances.agreementAcceptanceId,
      versionNumber: agreementVersions.versionNumber,
      acceptedAt: agreementAcceptances.acceptedAt,
    })
    .from(agreementAcceptances)
    .innerJoin(
      agreementVersions,
      eq(agreementVersions.agreementVersionId, agreementAcceptances.agreementVersionId)
    )
    .where(
      and(eq(agreementAcceptances.clientId, clientId), eq(agreementAcceptances.practiceId, practiceId))
    )
    .orderBy(desc(agreementAcceptances.acceptedAt))
  return rows.slice(1).map((row, index) => ({
    id: row.id,
    versionNumber: row.versionNumber,
    date: formatDate(row.acceptedAt),
    replacedOn: formatDate(rows[index]!.acceptedAt),
    sent: null,
  }))
}
