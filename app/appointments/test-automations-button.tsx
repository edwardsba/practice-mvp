"use client"

import { useState, useTransition } from "react"

import { testAppointmentAutomations } from "@/app/appointments/actions"
import { Button } from "@/components/shared/buttons"
import { ActionError, StatusLine } from "@/components/shared/messages"

export function TestAutomationsButton() {
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const [pending, startTransition] = useTransition()

  function handleClick() {
    setMessage(null)
    setIsError(false)
    startTransition(async () => {
      const result = await testAppointmentAutomations()
      if (result.error) {
        setIsError(true)
        setMessage(result.error)
        return
      }

      if (result.result) {
        const errorSummary =
          result.result.errors.length > 0
            ? ` Errors: ${result.result.errors.join(" ")}`
            : ""
        setMessage(
          `Reminders sent: ${result.result.reminders_sent}. Batteries sent: ${result.result.batteries_sent}.${errorSummary}`
        )
      }
    })
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button kind="secondary" type="button" onClick={handleClick} disabled={pending}>
        {pending ? "Running…" : "Test automations"}
      </Button>
      {message ? (
        isError ? <ActionError>{message}</ActionError> : <StatusLine>{message}</StatusLine>
      ) : null}
    </div>
  )
}
