"use client"

import { CLIENT_COLLECTION_NOTICE } from "@/lib/assessments/client-form-copy"

/**
 * Plain-language collection notice shown under the intro on every client form (PV-9).
 */
export function ClientCollectionNotice() {
  return (
    <div className="rounded-lg border bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
      {CLIENT_COLLECTION_NOTICE}
    </div>
  )
}
