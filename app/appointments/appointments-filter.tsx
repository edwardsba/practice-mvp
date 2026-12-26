"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  APPOINTMENT_FILTER_VALUES,
  type AppointmentFilter,
} from "@/lib/appointments/constants"
import {
  filterButtonActiveLook,
  filterButtonIdleLook,
  filterButtonLook,
} from "@/lib/ui/button-look"
import { cn } from "@/lib/utils"

const FILTER_LABELS: Record<AppointmentFilter, string> = {
  upcoming: "Upcoming",
  past: "Past",
  all: "All",
}

export function AppointmentsFilter({
  currentFilter,
}: {
  currentFilter: AppointmentFilter
}) {
  const pathname = usePathname()

  return (
    <div className="flex flex-wrap gap-2">
      {APPOINTMENT_FILTER_VALUES.map((filter) => {
        const isActive = currentFilter === filter
        const href =
          filter === "all" ? pathname : `${pathname}?filter=${filter}`

        return (
          <Link
            key={filter}
            href={href}
            className={cn(
              filterButtonLook,
              isActive ? filterButtonActiveLook : filterButtonIdleLook,
            )}
          >
            {FILTER_LABELS[filter]}
          </Link>
        )
      })}
    </div>
  )
}
