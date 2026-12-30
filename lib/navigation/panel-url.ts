
/**
 * The address that opens the side panel over a page (PN-2): `?panel=edit-claim&id=…`.
 * `PanelHost`, in the app's frame, reads it on every page. Only record ids go in it.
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
const PANEL_ONLY_KEYS = ["panel", "id", "client_id", "claim_id", "kind", "time"] as const

type Query = URLSearchParams | string | undefined

function withQuery(pathname: string, params: URLSearchParams): string {
  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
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

function stripPanel(current: Query): URLSearchParams {
  const params = new URLSearchParams(typeof current === "string" ? current : current?.toString())
  for (const key of PANEL_ONLY_KEYS) params.delete(key)
  return params
}

/** The page under the panel. */
export function withoutPanel(pathname: string, current: Query): string {
  return withQuery(pathname, stripPanel(current))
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

