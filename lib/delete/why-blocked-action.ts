"use server"

import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import type { DeleteKind } from "@/lib/delete/delete-kinds"
import { whyBlocked } from "@/lib/delete/delete-record"
import type { WhyBlockedResult } from "@/lib/delete/delete-types"
import { CHECK_FAILED } from "@/lib/delete/delete-wording"
import { DELETE_KIND_LABELS } from "@/lib/delete/delete-kinds"
import { logError } from "@/lib/log-error"

export async function whyBlockedForUi(
  kind: DeleteKind,
  id: string
): Promise<WhyBlockedResult> {
  try {
    const context = await requirePractitionerContext()
    return await db.transaction((tx) =>
      whyBlocked({ kind, id, practiceId: context.practiceId }, tx)
    )
  } catch (error) {
    logError("whyBlocked failed", error)
    return { blockedReason: CHECK_FAILED, nameOnScreen: DELETE_KIND_LABELS[kind] }
  }
}
