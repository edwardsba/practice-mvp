"use client"

import { useState, useTransition } from "react"

import { testAppointmentAutomations } from "@/app/appointments/actions"
import { Button } from "@/components/shared/buttons"
import { ActionWithMessage } from "@/components/shared/messages"
import { automationsRan, RUNNING } from "@/lib/ui/message-words"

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
        setMessage(
          automationsRan(
            result.result.reminders_sent,
            result.result.batteries_sent,
            result.result.errors,
          )
        )
      }
    })
  }

  return (
    <ActionWithMessage
      pending={pending}
      error={isError ? message : null}
      status={!isError ? message : null}
      control={
        <Button kind="secondary" type="button" onClick={handleClick} disabled={pending} pending={pending} pendingWords={RUNNING}>
          Test automations
        </Button>
      }
    />
  )
}
