"use client"

import { useState, useTransition } from "react"

import { updateSessionNoteDateTime } from "@/app/session-notes/actions"
import { DateTimeField } from "@/components/shared/date-fields"
import { Button } from "@/components/ui/button"
import { formatDateForInput } from "@/lib/appointments/format"
import { formatTimeForInput } from "@/lib/dates/time"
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
      <div className="flex items-center gap-2">
        <p className="text-sm text-muted-foreground">{display}</p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setDate(formatDateForInput(currentDate))
            setTime(currentTime ? formatTimeForInput(currentTime) : "")
            setError(null)
            setEditing(true)
          }}
        >
          Edit
        </Button>
      </div>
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
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending}
          onClick={() => {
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
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  )
}
