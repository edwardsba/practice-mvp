"use server"

import { recordView } from "@/lib/audit/record-opened"
import { requirePractitionerContext } from "@/lib/auth"
import { loadBackgroundPage, type BackgroundPageData } from "@/lib/client-background/load-page"
import { isUuid } from "@/lib/is-uuid"

/** The client's Background, for the side panel over a session note. Asked for only when it opens. */
export async function openBackground(clientId: string): Promise<BackgroundPageData | null> {
  const context = await requirePractitionerContext()
  const data = isUuid(clientId) ? await loadBackgroundPage(clientId, context) : null
  if (!data) return null
  recordView(context, {
    clientId,
    eventType: "client_background.viewed",
    entityType: "client",
    entityId: clientId,
  })
  return data
}
