import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { runDelete } from "@/lib/delete/run-delete"
import { DOCUMENT_NAMES, documentHref } from "@/lib/documents/kinds"
import type { VersionedKind } from "@/lib/documents/versions"
import { couldNot } from "@/lib/ui/message-words"

/** Where a client's documents of each kind are listed. A plan has no list. */
const LISTS: Record<VersionedKind, (clientId: string) => string> = {
  crisis_plan: (clientId) => `/clients/${clientId}`,
  treatment_plan: (clientId) => `/clients/${clientId}`,
  report: (clientId) => `/clients/${clientId}/reports`,
  sage_sr_report: (clientId) => `/clients/${clientId}/reports`,
  session_note: (clientId) => `/clients/${clientId}/session-notes`,
}

/**
 * Deletes a draft document, whichever kind it is (DP-11), then opens the version that
 * stays in use. Without one, the list it was in.
 */
export async function deleteDraft(
  kind: VersionedKind,
  id: string,
  practiceId: string
): Promise<{ success?: boolean; error?: string; blockedReason?: string }> {
  const unable = couldNot("delete", `the ${DOCUMENT_NAMES[kind]}`)
  const result = await runDelete({ kind, id, practiceId, unable })
  if (result.blockedReason) return { blockedReason: result.blockedReason }
  if (!result.success || !result.clientId) return { error: result.error ?? unable }
  const { clientId } = result
  revalidatePath(`/clients/${clientId}`, "layout")
  if (kind === "session_note") revalidatePath("/session-notes", "layout")
  const stays = result.draftOf?.stays
  redirect(stays ? documentHref(kind, clientId, stays.id) : LISTS[kind](clientId))
}
