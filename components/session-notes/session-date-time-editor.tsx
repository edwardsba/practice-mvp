"use client"

import { useState, useTransition } from "react"

import { updateSessionNoteDateTime } from "@/app/session-notes/actions"
import { DateTimeField } from "@/components/shared/date-fields"
import { Button, ButtonRow } from "@/components/shared/buttons"
import { CardEditButton } from "@/components/shared/card-corner"
import { CardGroup } from "@/components/shared/section-card"
import { formatDateForInput } from "@/lib/appointments/format"
import { formatTimeForInput } from "@/lib/dates/time"
import { ActionError } from "@/components/shared/messages"
import {
  formatSessionNoteDate,
  formatSessionNoteTime,
} from "@/lib/session-notes/format"

export function SessionDateTimeEditor({
  sessionNoteId,
  sessionDate,
  sessionTime,
  readOnly,
  timeIntervalMinutes,
}: {
  sessionNoteId: string
  sessionDate: string
  sessionTime: string | null
  readOnly: boolean
  timeIntervalMinutes: number
}) {
  const [editing, setEditing] = useState(false)
  const [currentDate, setCurrentDate] = useState(sessionDate)
  const [currentTime, setCurrentTime] = useState(sessionTime)
  const [date, setDate] = useState(formatDateForInput(sessionDate))
  const [time, setTime] = useState(sessionTime ? formatTimeForInput(sessionTime) : "")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const display = (
    <>
      {formatSessionNoteDate(currentDate)}
      {currentTime ? `, ${formatSessionNoteTime(currentTime)}` : ""}
    </>
  )

  if (readOnly) {
    return <p className="text-sm text-muted-foreground">{display}</p>
  }

  if (!editing) {
    return (
      <CardGroup
        title={display}
        corner={
          <CardEditButton
            onClick={() => {
              setDate(formatDateForInput(currentDate))
              setTime(currentTime ? formatTimeForInput(currentTime) : "")
              setError(null)
              setEditing(true)
            }}
          />
        }
      />
    )
  }

  return (
    <div className="flex min-w-0 flex-col items-stretch gap-2">
      <DateTimeField
        id="session"
        date={date}
        time={time}
        intervalMinutes={timeIntervalMinutes}
        timeOptional
        onDateChange={setDate}
        onTimeChange={setTime}
      />
      <ButtonRow
        main={
          <Button kind="main" type="button" disabled={pending} onClick={() => {
            setError(null)
            startTransition(async () => {
              const result = await updateSessionNoteDateTime(
                sessionNoteId,
                date,
                time || null
              )
              if (result.error) {
                setError(result.error)
                return
              }
              setCurrentDate(date)
              setCurrentTime(time || null)
              setEditing(false)
            })
          }}
        >
          {pending ? "Saving…" : "Save"}
        </Button>
        }
        secondary={
          <>
          <Button kind="secondary" type="button" onClick={() => setEditing(false)}>
          Cancel
        </Button>
          </>
        }
      />
      {error ? <ActionError>{error}</ActionError> : null}
    </div>
  )
}
