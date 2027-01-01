import { Link } from "@/components/shared/page-link"
import { ChevronLeft, ChevronRight, Plus } from "lucide-react"

import {
  buildCalendarUrl,
  formatCalendarPeriodLabel,
  newAppointmentUrl,
  shiftAnchorDate,
  type CalendarView,
} from "@/lib/calendar/dates"
import { todayDateString } from "@/lib/appointments/format"
import {
  calendarControlActiveLook,
  calendarControlLook,
  calendarIconLook,
  calendarPlusLook,
  calendarViewActiveLook,
  calendarViewIdleLook,
  calendarViewLook,
} from "@/lib/ui/button-look"
import { cn } from "@/lib/utils"

const VIEW_LABELS: Record<CalendarView, string> = {
  day: "Day",
  week: "Week",
  month: "Month",
}

const VIEW_OPTIONS: CalendarView[] = ["day", "week", "month"]

export function CalendarControls({
  view,
  anchorDate,
  clientId,
}: {
  view: CalendarView
  anchorDate: string
  clientId?: string
}) {
  const previousDate = shiftAnchorDate(anchorDate, view, -1)
  const nextDate = shiftAnchorDate(anchorDate, view, 1)
  const today = todayDateString()
  const periodLabel = formatCalendarPeriodLabel(view, anchorDate)

  return (
    <>
      <div className="space-y-2 sm:hidden">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-medium">{periodLabel}</p>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href={buildCalendarUrl(view, previousDate, "week", clientId)}
              aria-label="Previous period"
              className={calendarIconLook}
            >
              <ChevronLeft />
            </Link>
            <Link href={buildCalendarUrl(view, today, "week", clientId)} className={calendarControlLook}>
              Today
            </Link>
            <Link
              href={buildCalendarUrl(view, nextDate, "week", clientId)}
              aria-label="Next period"
              className={calendarIconLook}
            >
              <ChevronRight />
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border bg-background p-0.5">
            {VIEW_OPTIONS.map((option) => {
              const isActive = view === option
              return (
                <Link
                  key={option}
                  href={buildCalendarUrl(option, anchorDate, "week", clientId)}
                  className={cn(
                    calendarViewLook,
                    isActive ? calendarViewActiveLook : calendarViewIdleLook,
                  )}
                >
                  {VIEW_LABELS[option]}
                </Link>
              )
            })}
          </div>
          <Link
            href={newAppointmentUrl(anchorDate, undefined, clientId, {
              view,
              date: anchorDate,
            })}
            aria-label="New appointment"
            className={calendarPlusLook}
          >
            <Plus />
          </Link>
        </div>
      </div>

      <div className="hidden space-y-4 sm:block">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {VIEW_OPTIONS.map((option) => {
              const isActive = view === option
              return (
                <Link
                  key={option}
                  href={buildCalendarUrl(option, anchorDate, "week", clientId)}
                  className={isActive ? calendarControlActiveLook : calendarControlLook}
                >
                  {VIEW_LABELS[option]}
                </Link>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href={buildCalendarUrl(view, previousDate, "week", clientId)} className={calendarControlLook}>
              Previous
            </Link>
            <Link href={buildCalendarUrl(view, today, "week", clientId)} className={calendarControlLook}>
              Today
            </Link>
            <Link href={buildCalendarUrl(view, nextDate, "week", clientId)} className={calendarControlLook}>
              Next
            </Link>
          </div>
        </div>

        <p className="text-sm font-medium text-muted-foreground">{periodLabel}</p>
      </div>
    </>
  )
}
