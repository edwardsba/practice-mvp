import "server-only"

import { db } from "@/lib/db"

export type SaveTx = Parameters<Parameters<typeof db.transaction>[0]>[0]

class Refused extends Error {
  constructor(readonly result: unknown) {
    super("Refused")
  }
}

/**
 * One save, all or nothing: every change and its audit entry use `tx` (PV-12).
 * A save that returns an error keeps nothing, even if it changed something first.
 */
export async function saveTogether<T>(run: (tx: SaveTx) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(async (tx) => {
      const result = await run(tx)
      if (result && typeof result === "object" && "error" in result && result.error) {
        throw new Refused(result)
      }
      return result
    })
  } catch (error) {
    if (error instanceof Refused) return error.result as T
    throw error
  }
}
