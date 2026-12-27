"use client"

import { useMemo, useState } from "react"

import { Button } from "@/components/shared/buttons"
import { DateRangeField } from "@/components/shared/date-fields"
import { RecordList } from "@/components/shared/record-list"
import { SectionCard, SectionCards } from "@/components/shared/section-card"
import { emptyList } from "@/lib/ui/message-words"
import type {
  CompletedAppointment,
  PsfFeedbackSession,
} from "@/lib/assessments/load-psf-feedback"
import { calculatePsfFeedbackTrend } from "@/lib/assessments/psf"

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function inRange(date: string, start: string, end: string) {
  if (start && date < start) return false
  if (end && date > end) return false
  return true
}

function formatTrend(trend: number | null) {
  if (trend === null) return "—"
  const rounded = Math.round(trend * 10) / 10
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

export function FeedbackOverTimeTable({
  clientId,
  sessions,
  completedAppointments,
}: {
  clientId: string
  sessions: PsfFeedbackSession[]
  completedAppointments: CompletedAppointment[]
}) {
  const [dateStart, setDateStart] = useState("")
  const [dateEnd, setDateEnd] = useState("")

  const filteredSessions = useMemo(
    () => sessions.filter((s) => inRange(s.date, dateStart, dateEnd)),
    [sessions, dateStart, dateEnd]
  )

  const filteredCompletedAppointments = useMemo(
    () =>
      completedAppointments.filter((a) => inRange(a.date, dateStart, dateEnd)),
    [completedAppointments, dateStart, dateEnd]
  )

  const sortedSessions = useMemo(
    () =>
      [...filteredSessions].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [filteredSessions]
  )

  const trend = useMemo(
    () => calculatePsfFeedbackTrend(filteredSessions),
    [filteredSessions]
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <DateRangeField
            id="feedback"
            startLabel="From"
            endLabel="To"
            start={dateStart}
            end={dateEnd}
            endRequired
            endOptional={false}
            onStartChange={setDateStart}
            onEndChange={setDateEnd}
          />
        </div>
        {(dateStart || dateEnd) && (
          <Button
            kind="secondary"
            type="button"
            onClick={() => {
              setDateStart("")
              setDateEnd("")
            }}
          >
            Clear range
          </Button>
        )}
      </div>

      <SectionCards>
        <SectionCard>
          <p className="text-sm text-muted-foreground">Feedback trend</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {formatTrend(trend)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Recency-weighted; negative feedback counts more than positive, and
            recent sessions count more than older ones. Higher means more
            concerning.
          </p>
        </SectionCard>
        <SectionCard>
          <p className="text-sm text-muted-foreground">Completion</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {filteredSessions.length} of {filteredCompletedAppointments.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Completed sessions in this range with feedback recorded.
          </p>
        </SectionCard>
      </SectionCards>

      <RecordList
        page="/clients/[client_id]/assessments/feedback"
        empty={emptyList("feedback recorded in this range", { yet: false })}
        columns={[
          { id: "date", label: "Date", part: "name" },
          { id: "positive", label: "Positive", part: "fact" },
          { id: "negative", label: "Negative", part: "fact" },
        ]}
        items={sortedSessions.map((session) => ({
          key: session.assessmentResultId,
          href: `/clients/${clientId}/results/${session.assessmentResultId}`,
          problem: session.negativeFeedback > 0,
          cells: {
            date: formatDate(session.date),
            positive: `${session.positiveFeedback}/10`,
            negative: `${session.negativeFeedback}/10`,
          },
        }))}
      />
    </div>
  )
}
