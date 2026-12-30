import type { StatusConfig } from "@/lib/status"

/**
 * Every kind of document (DP-11). One path for all of them: write, read, preview,
 * finalise, then send or download. A new kind is added here and in `rules.ts`.
 */
export const DOCUMENT_KINDS = [
  "crisis_plan",
  "treatment_plan",
  "report",
  "sage_sr_report",
  "session_note",
  "agreement",
] as const

export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

export function isDocumentKind(value: string): value is DocumentKind {
  return (DOCUMENT_KINDS as readonly string[]).includes(value)
}

/** Its name inside a sentence. */
export const DOCUMENT_NAMES: Record<DocumentKind, string> = {
  crisis_plan: "crisis plan",
  treatment_plan: "treatment plan",
  report: "report",
  sage_sr_report: "report",
  session_note: "session note",
  agreement: "agreement",
}

/**
 * draft: being written. update_needed: finalised and current, but something it
 * shows has changed elsewhere. finalised: up to date. replaced: a newer version
 * was finalised. A finalised version never turns back into a draft.
 */
export type DocumentStatus = "draft" | "update_needed" | "finalised" | "replaced"

export const DOCUMENT_STATUS_CONFIG: Record<DocumentStatus, StatusConfig> = {
  draft: { label: "Draft", variant: "warning" },
  update_needed: { label: "Update needed", variant: "warning" },
  finalised: { label: "Finalised", variant: "success" },
  replaced: { label: "Replaced", variant: "muted" },
}

/** The page a document is read on. */
export function documentHref(kind: DocumentKind, clientId: string, id: string): string {
  switch (kind) {
    case "crisis_plan":
      return `/clients/${clientId}/crisis-plan/${id}`
    case "treatment_plan":
      return `/clients/${clientId}/treatment-plan/${id}`
    case "report":
      return `/clients/${clientId}/reports/${id}`
    case "sage_sr_report":
      return `/clients/${clientId}/reports/sage-sr/${id}`
    case "session_note":
      return `/session-notes/${id}`
    case "agreement":
      return `/clients/${clientId}`
  }
}

/** Written on the page they're read on. The others have an edit page. */
export const isWrittenWhereRead = (kind: DocumentKind) =>
  kind === "session_note" || kind === "sage_sr_report"

/** Where Edit goes. Opening it changes nothing: only Save starts a draft (DP-11). */
export function documentEditHref(kind: DocumentKind, clientId: string, id: string): string {
  const href = documentHref(kind, clientId, id)
  return isWrittenWhereRead(kind) ? `${href}?edit=1` : `${href}/edit`
}

/**
 * On a page that is written where it's read: a draft is always open to write. A
 * finalised one is after Edit, and still nothing is saved.
 */
export function isWriting(
  page: Pick<DocumentPage, "status" | "draftId">,
  edit: string | string[] | undefined
): boolean {
  if (page.status === "draft") return true
  return edit === "1" && page.status !== "replaced" && !page.draftId
}

export function documentPdfHref(kind: DocumentKind, id: string): string {
  return `/api/documents/${kind}/${id}/pdf`
}

/** The documents that leave by email, each as its stored PDF. */
export type SentDocumentKind = Exclude<DocumentKind, "session_note" | "agreement">

export function documentSendHref(kind: SentDocumentKind, id: string): string {
  return `/api/documents/${kind}/${id}/send-email`
}

/** Who a document goes to, and the words its email is filled with. */
export type DocumentSend = {
  /** The email it goes in, and the template that email starts from. */
  kind: "crisis_plan" | "treatment_plan" | "report"
  document: SentDocumentKind
  id: string
  to: string
  /** Other addresses on file for whoever it goes to. */
  addressOptions: { label: string; value: string }[]
  templateVariables: Record<string, string>
  /** Why it can't be sent, such as no email on file. */
  blocked: string | null
}

/** One version, as a page lists it. */
export type DocumentVersion = {
  id: string
  versionNumber: number
  /** When it was finalised. */
  date: string
  replacedOn: string | null
  /** "Sent to client, 29 Dec 2026", or "Not sent". Null for a kind that is never sent. */
  sent: string | null
}

/** What every document's page knows about its document. */
export type DocumentPage = {
  kind: DocumentKind
  id: string
  clientId: string
  status: DocumentStatus
  versionNumber: number
  /** Under the title: its version and when it was finalised, or when the draft was saved. */
  summary: string
  /** When it was last saved, so a form can tell whether it has been since. */
  savedAt: string
  sent: string | null
  replacedOn: string | null
  /** What has changed since it was finalised, one sentence each. */
  changes: string[]
  /** The version in use now, when this isn't it. */
  current: { id: string; versionNumber: number } | null
  /** A newer version being written, when this isn't it. */
  draftId: string | null
  otherVersions: DocumentVersion[]
  /** Nothing is saved yet: its first save creates it (DP-12). */
  isNew?: true
}

/** A document that is being started. Nothing about it is saved. */
export function newDocumentPage(
  kind: DocumentKind,
  { id, clientId }: { id: string; clientId: string }
): DocumentPage {
  return {
    kind,
    id,
    clientId,
    status: "draft",
    versionNumber: 1,
    summary: "Not saved yet",
    savedAt: "",
    sent: null,
    replacedOn: null,
    changes: [],
    current: null,
    draftId: null,
    otherVersions: [],
    isNew: true,
  }
}
