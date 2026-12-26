import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import type { DeleteKind } from "@/lib/delete/delete-kinds"
import { deleteRecord } from "@/lib/delete/delete-record"
import type { DeleteRecordResult } from "@/lib/delete/delete-types"
import { logError } from "@/lib/log-error"

/** Opens a transaction, runs the shared delete, and returns its result. */
export async function runDelete(input: {
  kind: DeleteKind
  id: string
  practiceId?: string
  acknowledgeExtra?: boolean
  deletionReason?: string
  clientId?: string
  unable: string
}): Promise<DeleteRecordResult> {
  const context = await requirePractitionerContext()
  if (input.practiceId && context.practiceId !== input.practiceId) {
    return { error: "Unauthorized practice access." }
  }
  try {
    return await db.transaction((tx) =>
      deleteRecord(
        {
          kind: input.kind,
          id: input.id,
          practiceId: context.practiceId,
          userId: context.userId,
          acknowledgeExtra: input.acknowledgeExtra,
          deletionReason: input.deletionReason,
          clientId: input.clientId,
        },
        tx
      )
    )
  } catch (error) {
    logError("deleteRecord failed", error)
    return { error: input.unable }
  }
}
