"use client"

import { useEffect, useRef, useState } from "react"

import { DateField } from "@/components/shared/date-fields/date-field"
import { isRangeValid, RANGE_END_BEFORE_START } from "@/lib/dates/range"

export function DateRangeField({
  id,
  startLabel = "Start date",
  endLabel = "End date",
  start,
  end,
  defaultStart,
  defaultEnd,
  onStartChange,
  onEndChange,
  startName,
  endName,
  startRequired,
  endOptional = true,
  endRequired = false,
  disabled,
  startHint,
  endHint,
}: {
  id: string
  startLabel?: string
  endLabel?: string
  start?: string
  end?: string
  defaultStart?: string
  defaultEnd?: string
  onStartChange?: (value: string) => void
  onEndChange?: (value: string) => void
  startName?: string
  endName?: string
  startRequired?: boolean
  /** Default true: a blank end means ongoing. */
  endOptional?: boolean
  endRequired?: boolean
  disabled?: boolean
  startHint?: string
  endHint?: string
}) {
  const [startValue, setStartValue] = useState(defaultStart ?? "")
  const [endValue, setEndValue] = useState(defaultEnd ?? "")
  const endInputRef = useRef<HTMLDivElement>(null)

  const currentStart = start ?? startValue
  const currentEnd = end ?? endValue
  const rangeError = isRangeValid(currentStart, currentEnd) ? null : RANGE_END_BEFORE_START
  const showOptional = endOptional && !endRequired
  const hint =
    endHint ?? (showOptional ? "Leave blank if it's ongoing." : undefined)

  useEffect(() => {
    const input = endInputRef.current?.querySelector("input")
    if (!input) return
    input.setCustomValidity(rangeError ?? "")
  }, [rangeError])

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="min-w-0">
        <DateField
          id={`${id}-start`}
          name={startName}
          label={startLabel}
          value={start}
          defaultValue={start === undefined ? defaultStart : undefined}
          required={startRequired}
          disabled={disabled}
          hint={startHint}
          onChange={(next) => {
            setStartValue(next)
            onStartChange?.(next)
          }}
        />
      </div>
      <div className="min-w-0" ref={endInputRef}>
        <DateField
          id={`${id}-end`}
          name={endName}
          label={endLabel}
          value={end}
          defaultValue={end === undefined ? defaultEnd : undefined}
          required={endRequired}
          optional={showOptional}
          disabled={disabled}
          hint={hint}
          error={rangeError}
          onChange={(next) => {
            setEndValue(next)
            onEndChange?.(next)
          }}
        />
      </div>
    </div>
  )
}
