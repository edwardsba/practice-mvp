"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { startBackgroundInterviewAction } from "@/app/clients/[client_id]/background/actions"
import { Button } from "@/components/ui/button"

/**
 * Primary action in the Client Background page header (PG-5, IV-10).
 * Always reads "Start background interview" (even when one is in progress; the line
 * under the header handles Resume).
 */
export function StartBackgroundInterviewButton({
  clientId,
  inProgress = false,
}: {
  clientId: string
  inProgress?: boolean
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    if (pending) return
    if (inProgress) {
      router.push(`/clients/${clientId}/background/interview`)
      return
    }
    setPending(true)
    setError(null)
    const result = await startBackgroundInterviewAction(clientId)
    if (result.error || !result.interviewId) {
      setPending(false)
      setError(result.error ?? "Could not start the background interview.")
      return
    }
    router.push(`/clients/${clientId}/background/interview`)
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        className="min-h-11"
        disabled={pending}
        onClick={() => void handleClick()}
      >
        {pending ? "Starting…" : "Start background interview"}
      </Button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
