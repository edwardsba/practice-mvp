import { and, eq } from "drizzle-orm"

import { clients } from "@/db/schema"
import {
  draftOf,
  loadVersions,
  nextPlanVersion,
  savedAtIs,
  VERSIONED,
  type DocumentTx,
} from "@/lib/documents/versions"
import { changedSinceOpened } from "@/lib/ui/message-words"
import { UserMessage } from "@/lib/ui/user-message"

export type OpenedDraft = { id: string; savedAt: Date | string } | null

type PlanKind = "crisis_plan" | "treatment_plan"

/**
 * Saves a client's plan as a draft (DP-11): the one in progress, or a new one.
 * The finalised plan isn't touched, so it stays in use.
 */
export async function savePlanDraft(
  tx: DocumentTx,
  kind: PlanKind,
  about: { clientId: string; practiceId: string; practitionerProfileId: string },
  columns: Record<string, unknown>,
  /** The draft the form was opened on, and when that was last saved. Null when it starts one. */
  opened: OpenedDraft
): Promise<{ id: string; created: boolean }> {
  const { clientId, practiceId } = about
  const table = VERSIONED[kind]
  // Two saves at once wait for each other here, so there is never a second draft.
  const [client] = await tx
    .select({ id: clients.clientId })
    .from(clients)
    .where(and(eq(clients.clientId, clientId), eq(clients.practiceId, practiceId)))
    .for("no key update")
  if (!client) throw new UserMessage("Client not found.")

  const updatedAt = new Date()
  const draft = draftOf(await loadVersions(kind, { id: "", clientId }, practiceId, tx))
  // A form left open must never write over a draft it didn't start from, or words saved since.
  if ((draft?.id ?? null) !== (opened?.id ?? null)) {
    throw new UserMessage(
      opened
        ? "This draft has been finalised or discarded. Open the plan again to edit it."
        : "A draft of this plan is already being written. Open it from the plan's page."
    )
  }
  if (draft && opened) {
    const [saved] = await tx
      .update(table.table)
      .set({ ...columns, updatedAt } as never)
      .where(
        and(eq(table.id, draft.id), eq(table.status, "draft"), savedAtIs(table.updatedAt, opened.savedAt))
      )
      .returning({ id: table.id })
    if (!saved) throw new UserMessage(changedSinceOpened("plan"))
    return { id: draft.id, created: false }
  }
  const [row] = await tx
    .insert(table.table)
    .values({
      ...columns,
      ...about,
      status: "draft",
      isActive: false,
      versionNumber: await nextPlanVersion(tx, kind, clientId, practiceId),
      updatedAt,
    } as never)
    .returning({ id: table.id })
  return { id: row!.id as string, created: true }
}
