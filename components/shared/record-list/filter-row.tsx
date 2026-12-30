"use client"

import Link from "next/link"

import { filterButtonActiveLook, filterButtonIdleLook, filterButtonLook } from "@/lib/ui/button-look"
import { cn } from "@/lib/utils"

type Option = { value: string; label: string }

/**
 * LS-7: the one row of filters over a list. `hrefOf` when the filter is in the address,
 * so it survives Back; `onChange` when the list is already here.
 */
export function FilterRow({
  label,
  options,
  value,
  ...how
}: {
  label: string
  options: readonly Option[]
  value: string
} & ({ hrefOf: (value: string) => string } | { onChange: (value: string) => void })) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const chosen = option.value === value
        return "hrefOf" in how ? (
          <Link key={option.value} href={how.hrefOf(option.value)} aria-current={chosen || undefined} className={cn(filterButtonLook, chosen ? filterButtonActiveLook : filterButtonIdleLook)}>
            {option.label}
          </Link>
        ) : (
          <button
            key={option.value}
            type="button"
            aria-pressed={chosen}
            className={cn(filterButtonLook, chosen ? filterButtonActiveLook : filterButtonIdleLook)}
            onClick={() => how.onChange(option.value)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
