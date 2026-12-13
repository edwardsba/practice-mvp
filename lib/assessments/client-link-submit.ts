/**
 * Resolve the current client-link step for a submit request (PV-11).
 * The step is identified only from the session cookie.
 */

import { cookies } from "next/headers"

import {
  CLIENT_LINK_SESSION_COOKIE,
  submitStepMatches,
} from "@/lib/assessments/client-link-session"
import {
  accessLinkIsExpired,
  endClientLinkSession,
  laterUnsubmittedStepExists,
  loadAccessLinkForSession,
  loadLiveClientLinkSession,
  recordInvalidClientLink,
  resolveCurrentClientLinkStep,
  type LiveClientLinkSession,
} from "@/lib/assessments/client-link-session-store"

export type SubmitStepResult =
  | {
      ok: true
      session: LiveClientLinkSession
      accessLink: NonNullable<
        Awaited<ReturnType<typeof loadAccessLinkForSession>>
      >
    }
  | { ok: false; status: number; error: string; reload?: boolean }

export async function resolveSubmitStep(
  expectedStepId: unknown
): Promise<SubmitStepResult> {
  const jar = await cookies()
  const rawSession = jar.get(CLIENT_LINK_SESSION_COOKIE)?.value
  const session = await loadLiveClientLinkSession(rawSession)
  if (!session) {
    return {
      ok: false,
      status: 400,
      error: "This link is no longer valid.",
    }
  }

  const stepId = await resolveCurrentClientLinkStep(session.entryAccessLinkId)
  if (stepId && !submitStepMatches(expectedStepId, stepId)) {
    return {
      ok: false,
      status: 409,
      error: "This page is out of date.",
      reload: true,
    }
  }
  if (!stepId) {
    const entry = await loadAccessLinkForSession(
      session.entryAccessLinkId,
      session.practiceId,
      session.clientId
    )
    if (entry) {
      await recordInvalidClientLink(entry, "used")
    }
    return {
      ok: false,
      status: 400,
      error: "This link is no longer valid.",
    }
  }

  const accessLink = await loadAccessLinkForSession(
    stepId,
    session.practiceId,
    session.clientId
  )
  if (!accessLink) {
    return {
      ok: false,
      status: 400,
      error: "This link is no longer valid.",
    }
  }

  if (accessLinkIsExpired(accessLink.expiresAt)) {
    await recordInvalidClientLink(accessLink, "expired")
    return {
      ok: false,
      status: 400,
      error: "This link is no longer valid.",
    }
  }

  if (accessLink.accessStatus === "submitted") {
    await recordInvalidClientLink(accessLink, "used")
    return {
      ok: false,
      status: 400,
      error: "This link has already been used.",
    }
  }

  if (accessLink.accessStatus !== "active") {
    await recordInvalidClientLink(accessLink, "used")
    return {
      ok: false,
      status: 400,
      error: "This link is no longer valid.",
    }
  }

  return { ok: true, session, accessLink }
}

export async function finishClientLinkSubmit(
  session: LiveClientLinkSession,
  accessLinkId: string
): Promise<{ next: boolean }> {
  const next = await laterUnsubmittedStepExists(accessLinkId)
  if (!next) {
    await endClientLinkSession(session.clientLinkSessionId)
  }
  return { next }
}
