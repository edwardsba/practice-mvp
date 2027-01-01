import { NextResponse } from "next/server"

import {
  applyClientLinkSecurityHeaders,
  CLIENT_LINK_SESSION_COOKIE,
  clientLinkSessionCookieOptions,
  requestOriginMatchesApp,
} from "@/lib/assessments/client-link-session"
import { createClientLinkSession, findAccessLinkByRawToken } from "@/lib/assessments/client-link-session-store"
import { createBatteryInstance } from "@/lib/assessments/create-battery-instance"
import { recordEvent } from "@/lib/audit/record-opened"
import { getPractitionerContext } from "@/lib/auth"
import { isUuid } from "@/lib/is-uuid"
import { loadOnboarding } from "@/lib/onboarding/load"
import { clientNeedsAgreement } from "@/lib/agreement/load"
import { handBackCookie, HAND_BACK_SECONDS } from "@/lib/onboarding/hand-back"
import { createClient } from "@/lib/supabase/server"
import { couldNot } from "@/lib/ui/message-words"

/**
 * Open here (CP-14): the client fills in what is left of their intake and agreement on
 * the practitioner's own device. The practitioner is signed out of it first, so nothing of
 * the app can be opened until they sign in again.
 */
export async function POST(request: Request) {
  if (!requestOriginMatchesApp(request)) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 })
  }
  const context = await getPractitionerContext()
  if (!context) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })

  const body = (await request.json().catch(() => null)) as { clientId?: unknown; appointmentId?: unknown } | null
  const clientId = String(body?.clientId ?? "")
  const appointmentId = body?.appointmentId ? String(body.appointmentId) : null
  if (!isUuid(clientId) || (appointmentId && !isUuid(appointmentId))) {
    return NextResponse.json({ error: "Client not found." }, { status: 404 })
  }

  // What is left is worked out here. The page doesn't say.
  const onboarding = await loadOnboarding(clientId, context.practiceId)
  const codes: string[] = onboarding?.codes ?? []
  if (codes.length === 0 && (await clientNeedsAgreement(clientId, context.practiceId))) codes.push("AGREEMENT")
  if (codes.length === 0) {
    return NextResponse.json({ error: "There's nothing left for this client to fill in." }, { status: 409 })
  }

  // Checks the client and the appointment are this practice's.
  const created = await createBatteryInstance({
    clientId,
    practiceId: context.practiceId,
    practitionerProfileId: context.practitionerProfileId,
    assessmentCodes: codes,
    userId: context.userId,
    appointmentId,
  })
  if (!created.ok) return NextResponse.json({ error: created.error }, { status: 400 })

  const link = await findAccessLinkByRawToken(created.link.split("/").at(-1)!)
  if (!link) return NextResponse.json({ error: couldNot("open", "the form") }, { status: 500 })
  await recordEvent({
    practiceId: context.practiceId,
    userId: context.userId,
    clientId,
    eventType: "assessment_link.opened_here",
    entityType: "assessment_access_link",
    entityId: link.assessmentAccessLinkId,
  })
  const session = await createClientLinkSession(link)

  // Only now, and never without it: the client must not be handed a signed-in device.
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut({ scope: "local" })
  if (error) return NextResponse.json({ error: couldNot("open", "the form") }, { status: 500 })

  const response = NextResponse.json({ ok: true })
  applyClientLinkSecurityHeaders(response.headers)
  response.cookies.set(
    CLIENT_LINK_SESSION_COOKIE,
    session.rawValue,
    clientLinkSessionCookieOptions(session.expiresAt)
  )
  response.cookies.set(
    handBackCookie(appointmentId ? `/appointments/${appointmentId}` : `/clients/${clientId}`, HAND_BACK_SECONDS)
  )
  return response
}
