import "server-only"

import { db } from "@/lib/db"
import { InternalError } from "@/lib/ui/user-message"

export type SaveTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * One save, all or nothing: every change and its audit entry use `tx` (PV-12).
 * A save that returns an error keeps nothing, even if it changed something first.
 */
export async function saveTogether<T>(run: (tx: SaveTx) => Promise<T>): Promise<T> {
  const refused: T[] = []
  try {
    return await db.transaction(async (tx) => {
      const result = await run(tx)
      if (result && typeof result === "object" && "error" in result && result.error) {
        refused.push(result)
        throw new InternalError("Save refused")
      }
      return result
    })
  } catch (error) {
    if (refused.length > 0) return refused[0]!
    throw error
  }
}
