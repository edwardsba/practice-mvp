/**
 * Client link sessions (PV-11). Pure helpers — no database.
 * Opening /q/[token] swaps the raw token for a session cookie; only the
 * SHA-256 hash of the cookie value is stored.
 */

import { createHash, randomBytes } from "crypto"

export const CLIENT_LINK_SESSION_COOKIE = "__Host-cl_session"

export const CLIENT_LINK_SESSION_TTL_MS = 24 * 60 * 60 * 1000

export type ClientLinkSessionCookieOptions = {
  httpOnly: true
  secure: true
  sameSite: "lax"
  path: "/"
  expires: Date
}

/** Cookie flags required by PV-11. Expires when the session does. */
export function clientLinkSessionCookieOptions(
  expiresAt: Date
): ClientLinkSessionCookieOptions {
  return {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  }
}

/** 32 random bytes, hex. The raw value is the cookie; only its hash is stored. */
export function newClientLinkSessionValue(): string {
  return randomBytes(32).toString("hex")
}

export function hashClientLinkSession(rawValue: string): string {
  return createHash("sha256").update(rawValue).digest("hex")
}

/** 24 hours after opening, or the link expiry if that is sooner. */
export function clientLinkSessionExpiry(
  openedAt: Date,
  linkExpiresAt: Date
): Date {
  const dayLater = new Date(openedAt.getTime() + CLIENT_LINK_SESSION_TTL_MS)
  return dayLater.getTime() < linkExpiresAt.getTime() ? dayLater : linkExpiresAt
}

export type ClientLinkChainRow = {
  assessmentAccessLinkId: string
  nextAccessLinkId: string | null
  accessStatus: string
}

/**
 * Start at the session's entry link, follow next_access_link_id, and stop at
 * the first step that is not submitted. Returns null when every step is submitted
 * or the chain cannot be followed.
 */
export function currentClientLinkStepId(
  entryAccessLinkId: string,
  rowsById: ReadonlyMap<string, ClientLinkChainRow> | Record<string, ClientLinkChainRow>
): string | null {
  const get = (id: string): ClientLinkChainRow | undefined => {
    if (rowsById instanceof Map) return rowsById.get(id)
    return (rowsById as Record<string, ClientLinkChainRow>)[id]
  }

  let currentId: string | null = entryAccessLinkId
  const seen = new Set<string>()

  while (currentId) {
    if (seen.has(currentId)) return null
    seen.add(currentId)
    const row = get(currentId)
    if (!row) return null
    if (row.accessStatus !== "submitted") {
      return row.assessmentAccessLinkId
    }
    currentId = row.nextAccessLinkId
  }

  return null
}

const ACCESS_LINK_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * True only when the page named the current step: expected is a uuid and
 * equals the current step's access link id.
 */
export function submitStepMatches(
  expected: unknown,
  current: string
): boolean {
  if (typeof expected !== "string") return false
  const value = expected.trim()
  if (!value || !ACCESS_LINK_ID_RE.test(value)) return false
  return value === current
}

/** True when a later step in the chain is still unsubmitted. */
export function chainHasLaterUnsubmittedStep(
  fromNextAccessLinkId: string | null,
  rowsById: ReadonlyMap<string, ClientLinkChainRow> | Record<string, ClientLinkChainRow>
): boolean {
  if (!fromNextAccessLinkId) return false
  return currentClientLinkStepId(fromNextAccessLinkId, rowsById) !== null
}

export const CLIENT_LINK_SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
} as const

export function applyClientLinkSecurityHeaders(headers: Headers): void {
  headers.set("Cache-Control", CLIENT_LINK_SECURITY_HEADERS["Cache-Control"])
  headers.set("Referrer-Policy", CLIENT_LINK_SECURITY_HEADERS["Referrer-Policy"])
  headers.set("X-Robots-Tag", CLIENT_LINK_SECURITY_HEADERS["X-Robots-Tag"])
}

/**
 * CSRF check: the request Origin must match the app's own origin.
 * Missing Origin is rejected.
 */
export function requestOriginMatchesApp(request: Request): boolean {
  const origin = request.headers.get("origin")
  if (!origin) return false

  const allowed = new Set<string>()

  try {
    allowed.add(new URL(request.url).origin)
  } catch {
    // Ignore an unparseable request URL.
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (appUrl) {
    try {
      allowed.add(new URL(appUrl).origin)
    } catch {
      // Ignore an unparseable app URL.
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host")
  const host = (forwardedHost ?? request.headers.get("host") ?? "")
    .split(",")[0]
    ?.trim()
  const forwardedProto = request.headers.get("x-forwarded-proto")
  const proto = (
    forwardedProto ??
    (request.url.startsWith("https:") ? "https" : "http")
  )
    .split(",")[0]
    ?.trim()
  if (host && proto) {
    allowed.add(`${proto}://${host}`)
  }

  return allowed.has(origin)
}

export function readClientLinkSessionCookie(
  cookieHeader: string | null
): string | null {
  if (!cookieHeader) return null
  const parts = cookieHeader.split(";")
  for (const part of parts) {
    const trimmed = part.trim()
    const eq = trimmed.indexOf("=")
    if (eq <= 0) continue
    const name = trimmed.slice(0, eq)
    if (name !== CLIENT_LINK_SESSION_COOKIE) continue
    const value = trimmed.slice(eq + 1).trim()
    return value || null
  }
  return null
}
