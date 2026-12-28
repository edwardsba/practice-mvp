"use client"

import { useLayoutEffect, useRef, type KeyboardEvent } from "react"

import { getMonthGridDays, getWeekDays, shiftAnchorDate } from "@/lib/calendar/dates"
import { formatDateWithWeekday, formatDayOfMonth, WEEKDAY_LABELS } from "@/lib/dates/format"
import { addDaysToDate } from "@/lib/dates/practice-time"
import {
  monthGridCellLook,
  monthGridDayBlockedLook,
  monthGridDayChosenLook,
  monthGridDayLook,
  monthGridDayMutedLook,
  monthGridDayPlainLook,
  monthGridDayTodayLook,
  monthGridHeadLook,
} from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

/**
 * DT-8: one month of days, Mon to Sun, with the days of the months either
 * side. Knows nothing about forms. The day with keyboard focus is the only one
 * in the tab order; arrows, Page Up/Down and Home/End move it.
 */
export function MonthGrid({
  month,
  selected,
  today,
  focusDate,
  isAllowed,
  onFocusDate,
  onPick,
  labelledBy,
  autoFocus,
}: {
  /** Any `yyyy-MM-dd` in the month to show. */
  month: string
  selected?: string
  today: string
  /** The day that holds keyboard focus. */
  focusDate: string
  isAllowed: (date: string) => boolean
  /** Arrow keys moved focus to this day; the owner shows its month if it's another. */
  onFocusDate: (date: string) => void
  onPick: (date: string) => void
  labelledBy?: string
  /** Move real focus to `focusDate` whenever it changes. */
  autoFocus?: boolean
}) {
  const days = getMonthGridDays(month)
  const weeks = Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7))
  const gridRef = useRef<HTMLTableElement>(null)

  useLayoutEffect(() => {
    if (!autoFocus) return
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-date="${focusDate}"]`)
      ?.focus({ preventScroll: true })
  }, [autoFocus, focusDate, month])

  function onKeyDown(event: KeyboardEvent<HTMLTableElement>) {
    const week = getWeekDays(focusDate)
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDaysToDate(focusDate, -1),
      ArrowRight: () => addDaysToDate(focusDate, 1),
      ArrowUp: () => addDaysToDate(focusDate, -7),
      ArrowDown: () => addDaysToDate(focusDate, 7),
      PageUp: () => shiftAnchorDate(focusDate, "month", -1),
      PageDown: () => shiftAnchorDate(focusDate, "month", 1),
      Home: () => week[0]!,
      End: () => week[6]!,
    }
    const move = moves[event.key]
    if (move) {
      event.preventDefault()
      onFocusDate(move())
      return
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      if (isAllowed(focusDate)) onPick(focusDate)
    }
  }

  return (
    <table
      ref={gridRef}
      role="grid"
      aria-labelledby={labelledBy}
      data-month-grid=""
      className="w-full table-fixed border-collapse"
      onKeyDown={onKeyDown}
    >
      <thead>
        <tr>
          {WEEKDAY_LABELS.map((label) => (
            <th key={label} scope="col" abbr={label} className={monthGridHeadLook}>
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {weeks.map((week) => (
          <tr key={week[0]!.date}>
            {week.map(({ date, inMonth }) => {
              const allowed = isAllowed(date)
              const chosen = date === selected
              const isToday = date === today
              return (
                <td
                  key={date}
                  role="gridcell"
                  data-date={date}
                  data-in-month={inMonth || undefined}
                  tabIndex={date === focusDate ? 0 : -1}
                  aria-label={formatDateWithWeekday(date)}
                  aria-selected={chosen}
                  aria-current={isToday ? "date" : undefined}
                  aria-disabled={allowed ? undefined : true}
                  className={monthGridCellLook}
                  onClick={() => {
                    if (allowed) onPick(date)
                  }}
                  onFocus={() => {
                    if (date !== focusDate) onFocusDate(date)
                  }}
                >
                  <span
                    aria-hidden
                    className={cn(
                      monthGridDayLook,
                      chosen ? monthGridDayChosenLook : isToday ? monthGridDayTodayLook : monthGridDayPlainLook,
                      !chosen && (!inMonth || !allowed) && monthGridDayMutedLook,
                      !allowed && monthGridDayBlockedLook,
                    )}
                  >
                    {formatDayOfMonth(date)}
                  </span>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
