"use server"

import { requirePractitionerContext } from "@/lib/auth"
import { db } from "@/lib/db"
import type { DeleteKind } from "@/lib/delete/delete-kinds"
import { whyBlocked } from "@/lib/delete/delete-record"
import type { WhyBlockedResult } from "@/lib/delete/delete-types"

export async function whyBlockedForUi(
  kind: DeleteKind,
  id: string
): Promise<WhyBlockedResult> {
  const context = await requirePractitionerContext()
  return db.transaction((tx) =>
    whyBlocked({ kind, id, practiceId: context.practiceId }, tx)
  )
}
