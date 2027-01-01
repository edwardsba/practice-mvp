"use server"

import { randomUUID } from "node:crypto"

import { and, eq } from "drizzle-orm"

import { clients } from "@/db/schema"
import { clientNeedsAgreement } from "@/lib/agreement/load"
import { recordEvent } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { clientNameToGreet } from "@/lib/clients/client-name"
import { db } from "@/lib/db"
import { loadClientSendSetup } from "@/lib/email/client-send-setup"
import { isUuid } from "@/lib/is-uuid"
import { loadOnboarding } from "@/lib/onboarding/load"
import { missingFromPractice } from "@/lib/practice/in-practice"
import { newSessionNoteHref } from "@/lib/session-notes/new-note-href"

/** What the Agreement needed panel shows (CP-14). `accepted`: nothing is in the way any more. */
export async function loadAgreementNeeded(clientId: string) {
  const context = await requirePractitionerContext()
  if (!isUuid(clientId)) return null
  const [client] = await db
    .select({ firstName: clients.firstName, preferredName: clients.preferredName, email: clients.email })
    .from(clients)
    .where(and(eq(clients.clientId, clientId), eq(clients.practiceId, context.practiceId), eq(clients.isActive, true)))
    .limit(1)
  if (!client) return null
  const [needed, onboarding, send] = await Promise.all([
    clientNeedsAgreement(clientId, context.practiceId),
    loadOnboarding(clientId, context.practiceId),
    loadClientSendSetup({
      clientId,
      practiceId: context.practiceId,
      practitionerProfileId: context.practitionerProfileId,
      client,
    }),
  ])
  return {
    accepted: !needed,
    firstName: clientNameToGreet(client),
    outstanding: {
      send,
      codes: onboarding?.codes.includes("INTAKE") ? ["INTAKE", "AGREEMENT"] : ["AGREEMENT"],
      welcomeFor: null,
    },
  }
}

/** Start without the agreement: for this one note, and recorded. Gives the note's address. */
export async function startWithoutAgreement(
  clientId: string,
  appointmentId: string | null
): Promise<{ href: string } | { error: string }> {
  const context = await requirePractitionerContext()
  const missing = await missingFromPractice(context.practiceId, { client: clientId, appointment: appointmentId })
  if (missing) return { error: missing }
  const id = randomUUID()
  await recordEvent({
    practiceId: context.practiceId,
    userId: context.userId,
    clientId,
    eventType: "session_note.started_without_agreement",
    entityType: "session_note",
    entityId: id,
  })
  return { href: newSessionNoteHref(clientId, { appointmentId, id }) }
}
