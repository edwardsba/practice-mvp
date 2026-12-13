import { NextResponse } from "next/server"

import {
  CLIENT_LINK_SESSION_COOKIE,
  applyClientLinkSecurityHeaders,
  clientLinkSessionCookieOptions,
} from "@/lib/assessments/client-link-session"
import {
  accessLinkIsExpired,
  chainHasUnsubmittedStep,
  createClientLinkSession,
  findAccessLinkByRawToken,
  recordInvalidClientLink,
} from "@/lib/assessments/client-link-session-store"

function redirectToClientPage(request: Request): NextResponse {
  const response = NextResponse.redirect(new URL("/q", request.url), 303)
  applyClientLinkSecurityHeaders(response.headers)
  return response
}

function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(CLIENT_LINK_SESSION_COOKIE, "", {
    ...clientLinkSessionCookieOptions(new Date(0)),
    maxAge: 0,
  })
}

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params
  const rawToken = token?.trim() ?? ""

  const fail = () => {
    const response = redirectToClientPage(request)
    clearSessionCookie(response)
    return response
  }

  if (!rawToken) {
    return fail()
  }

  const link = await findAccessLinkByRawToken(rawToken)
  if (!link) {
    return fail()
  }

  if (accessLinkIsExpired(link.expiresAt)) {
    await recordInvalidClientLink(link, "expired")
    return fail()
  }

  const hasUnsubmitted = await chainHasUnsubmittedStep(
    link.assessmentAccessLinkId
  )
  if (!hasUnsubmitted) {
    await recordInvalidClientLink(link, "used")
    return fail()
  }

  const session = await createClientLinkSession(link)
  const response = redirectToClientPage(request)
  response.cookies.set(
    CLIENT_LINK_SESSION_COOKIE,
    session.rawValue,
    clientLinkSessionCookieOptions(session.expiresAt)
  )
  return response
}
