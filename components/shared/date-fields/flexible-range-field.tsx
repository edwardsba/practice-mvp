"use client"

import { FlexibleDateField } from "@/components/shared/date-fields/flexible-date-field"
import { FLEXIBLE_RANGE_END_BEFORE_START, isFlexibleRangeValid } from "@/lib/dates/range"

export function FlexibleRangeField({
  id,
  startLabel = "From",
  endLabel = "To",
  start,
  end,
  onStartChange,
  onEndChange,
  mode,
  clientDateOfBirth = null,
  startLegacyAge,
  endLegacyAge,
  disabled = false,
}: {
  id: string
  startLabel?: string
  endLabel?: string
  start: string
  end: string
  onStartChange: (value: string) => void
  onEndChange: (value: string) => void
  mode: "person" | "client-at-event" | "date-only"
  clientDateOfBirth?: string | null
  startLegacyAge?: string
  endLegacyAge?: string
  disabled?: boolean
}) {
  const rangeError = isFlexibleRangeValid(start, end) ? null : FLEXIBLE_RANGE_END_BEFORE_START
  return (
    <div className="min-w-0 space-y-3">
      <FlexibleDateField
        id={`${id}-from`}
        dateLabel={startLabel}
        mode={mode}
        clientDateOfBirth={clientDateOfBirth}
        value={start}
        legacyAge={startLegacyAge}
        disabled={disabled}
        onChange={onStartChange}
      />
      <div className="min-w-0 space-y-1.5">
        <FlexibleDateField
          id={`${id}-to`}
          dateLabel={`${endLabel} (optional)`}
          mode={mode}
          clientDateOfBirth={clientDateOfBirth}
          value={end}
          legacyAge={endLegacyAge}
          disabled={disabled}
          onChange={onEndChange}
        />
        <p className="text-xs text-muted-foreground">{"Leave blank if it's ongoing."}</p>
        {rangeError ? (
          <p className="text-sm text-destructive" role="alert">
            {rangeError}
          </p>
        ) : null}
      </div>
    </div>
  )
}
