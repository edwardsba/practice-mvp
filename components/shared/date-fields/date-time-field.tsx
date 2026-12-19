"use client"

import { DateField } from "@/components/shared/date-fields/date-field"
import { TimeField } from "@/components/shared/date-fields/time-field"

export function DateTimeField({
  id,
  dateLabel = "Date",
  timeLabel = "Time",
  date,
  time,
  onDateChange,
  onTimeChange,
  intervalMinutes,
  dateName,
  timeName,
  required,
  timeOptional,
  disabled,
  dateError,
  timeError,
}: {
  id: string
  dateLabel?: string
  timeLabel?: string
  date: string
  time: string
  onDateChange: (value: string) => void
  onTimeChange: (value: string) => void
  intervalMinutes: number
  dateName?: string
  timeName?: string
  required?: boolean
  timeOptional?: boolean
  disabled?: boolean
  dateError?: string | null
  timeError?: string | null
}) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="min-w-0">
        <DateField
          id={`${id}-date`}
          name={dateName}
          label={dateLabel}
          value={date}
          required={required}
          disabled={disabled}
          error={dateError}
          onChange={onDateChange}
        />
      </div>
      <div className="min-w-0">
        <TimeField
          id={`${id}-time`}
          name={timeName}
          label={timeLabel}
          value={time}
          intervalMinutes={intervalMinutes}
          required={required && !timeOptional}
          optional={timeOptional}
          allowEmpty={timeOptional}
          emptyLabel={timeOptional ? "No time" : "Select a time"}
          disabled={disabled}
          error={timeError}
          onChange={onTimeChange}
        />
      </div>
    </div>
  )
}
