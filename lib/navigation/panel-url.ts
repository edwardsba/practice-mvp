
/**
 * The address that opens the side panel over a page (PN-2): `?panel=edit-claim&id=…`.
 * `PanelHost`, in the app's frame, reads it on every page. Only record ids, a day, a time
 * and which kind go in it: never a name or anything written.
 */

/** Everything that opens in the record panel, as it is written in an address. */
export type PanelRecord =
  | "appointment"
  | "client"
  | "professional"
  | "organisation"
  | "claim"
  | "funding-approval"
  | "approval-type"
  | "practice"
  | "practitioner"
  | "membership"
  | "appointment-type"
  | "report-type"

export type PanelName = PanelRecord | `new-${PanelRecord}` | `edit-${PanelRecord}`

/** What a new record starts with. */
export type PanelStart = {
  client_id?: string
  claim_id?: string
  /** A referral, or a funding approval. */
  kind?: "referral" | "approval"
  /** An appointment's day and time. The calendar keeps `date` as its own. */
  date?: string
  time?: string
}

export const PANEL_START_KEYS = ["client_id", "claim_id", "kind", "date", "time"] as const
const PANEL_ONLY_KEYS = ["panel", "id", "client_id", "claim_id", "kind", "time", "preselect", "for_note", "for_new"] as const

type Query = URLSearchParams | string | undefined

function withQuery(pathname: string, params: URLSearchParams): string {
  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}

/** What an address says a new record starts with. Older links wrote `clientId` and `claimId`. */
export function readStart(current: URLSearchParams): PanelStart {
  const start = Object.fromEntries(PANEL_START_KEYS.map((key) => [key, current.get(key) || undefined]))
  return {
    ...start,
    client_id: start.client_id ?? (current.get("clientId") || undefined),
    claim_id: start.claim_id ?? (current.get("claimId") || undefined),
  }
}

/** Opens `panel` over `pathname`, keeping what else is in its address. */
export function panelHref(
  pathname: string,
  panel: PanelName,
  options: { id?: string; start?: PanelStart; current?: Query } = {}
): string {
  const params = stripPanel(options.current)
  params.set("panel", panel)
  if (options.id) params.set("id", options.id)
  for (const key of PANEL_START_KEYS) {
    const value = options.start?.[key]
    if (value) params.set(key, value)
  }
  return withQuery(pathname, params)
}

/** The session note that what is started goes with. `newNote`: nothing about it is saved yet (DP-12). */
export type AssessmentNote = { id: string; newNote?: { appointmentId: string | null } }

const ADD_ASSESSMENT = "add-assessment"

/** Opens Add assessment for a client over `pathname` (AS-7). `preselect` ticks some, by their fixed codes. */
export function addAssessmentHref(
  pathname: string,
  clientId: string,
  options: { preselect?: string | readonly string[]; note?: AssessmentNote; current?: Query } = {}
): string {
  const params = stripPanel(options.current)
  params.set("panel", ADD_ASSESSMENT)
  params.set("client_id", clientId)
  const ticked = [options.preselect ?? []].flat().join(",")
  if (ticked) params.set("preselect", ticked)
  if (options.note) params.set("for_note", options.note.id)
  if (options.note?.newNote) params.set("for_new", options.note.newNote.appointmentId ?? "1")
  return withQuery(pathname, params)
}

export function readAddAssessment(
  current: URLSearchParams
): { clientId: string; preselect: string | null; note: AssessmentNote | null } | null {
  const clientId = current.get("client_id")
  if (current.get("panel") !== ADD_ASSESSMENT || !clientId) return null
  const id = current.get("for_note")
  const isNew = current.get("for_new")
  return {
    clientId,
    preselect: current.get("preselect"),
    note: id ? { id, newNote: isNew ? { appointmentId: isNew === "1" ? null : isNew } : undefined } : null,
  }
}

const BACKGROUND = "background"

/** Opens a client's Background over `pathname`, to read or bring up to date (DP-14). */
export function backgroundPanelHref(pathname: string, clientId: string, current?: Query): string {
  const params = stripPanel(current)
  params.set("panel", BACKGROUND)
  params.set("client_id", clientId)
  return withQuery(pathname, params)
}

export function readBackground(current: URLSearchParams): { clientId: string } | null {
  const clientId = current.get("client_id")
  return current.get("panel") === BACKGROUND && clientId ? { clientId } : null
}

const AGREEMENT_NEEDED = "agreement-needed"

/** Asks what to do about the agreement before a session note is started (CP-14). */
export function agreementNeededHref(pathname: string, clientId: string, appointmentId: string | null): string {
  const params = new URLSearchParams({ panel: AGREEMENT_NEEDED, client_id: clientId })
  if (appointmentId) params.set("for_new", appointmentId)
  return withQuery(pathname, params)
}

export function readAgreementNeeded(
  current: URLSearchParams
): { clientId: string; appointmentId: string | null } | null {
  const clientId = current.get("client_id")
  if (current.get("panel") !== AGREEMENT_NEEDED || !clientId) return null
  return { clientId, appointmentId: current.get("for_new") }
}

const EMAIL = "email"

/** Opens one email from the Communications list over `pathname`, to read (PG-12). */
export function emailHref(pathname: string, communicationId: string, current?: Query): string {
  const params = stripPanel(current)
  params.set("panel", EMAIL)
  params.set("id", communicationId)
  return withQuery(pathname, params)
}

export function readEmail(current: URLSearchParams): { communicationId: string } | null {
  const communicationId = current.get("id")
  return current.get("panel") === EMAIL && communicationId ? { communicationId } : null
}

function stripPanel(current: Query): URLSearchParams {
  const params = new URLSearchParams(typeof current === "string" ? current : current?.toString())
  for (const key of PANEL_ONLY_KEYS) params.delete(key)
  return params
}

/** The page under the panel. */
export function withoutPanel(pathname: string, current: Query): string {
  return withQuery(pathname, stripPanel(current))
}

/**
 * True when `href` opens a side panel over the page we are on. The page under it must not
 * move (PN-2), so it is opened without going to the top.
 */
export function opensOverThisPage(href: string, pathname: string | null): boolean {
  const [path, query = ""] = href.replace(/#.*$/, "").split("?")
  return (path === "" || path === pathname) && new URLSearchParams(query).has("panel")
}

/** What an address asks for, or null. */
export function readPanel(
  current: URLSearchParams
): { mode: "add"; record: PanelRecord } | { mode: "view" | "edit"; record: PanelRecord; id: string } | null {
  const [, verb, record] = /^(?:(new|edit)-)?([a-z-]+)$/.exec(current.get("panel") ?? "") ?? []
  if (!record || !isPanelRecord(record)) return null
  if (verb === "new") return { mode: "add", record }
  const id = current.get("id")
  if (!id && !ONE_OF_A_KIND.has(record)) return null
  return { mode: verb === "edit" ? "edit" : "view", record, id: id ?? record }
}

/** There is one of each for the person signed in, so its address needs no id. */
const ONE_OF_A_KIND: ReadonlySet<PanelRecord> = new Set(["practice", "practitioner"])

const PANEL_RECORDS: Record<PanelRecord, true> = {
  appointment: true,
  client: true,
  professional: true,
  organisation: true,
  claim: true,
  "funding-approval": true,
  "approval-type": true,
  practice: true,
  practitioner: true,
  membership: true,
  "appointment-type": true,
  "report-type": true,
}

function isPanelRecord(value: string): value is PanelRecord {
  return Object.hasOwn(PANEL_RECORDS, value)
}

