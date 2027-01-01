"use client"

import { useId } from "react"
import { Link } from "@/components/shared/page-link"

import { SelectField } from "@/components/shared/fields"
import { filterButtonActiveLook, filterButtonIdleLook, filterButtonLook } from "@/lib/ui/button-look"
import { cn } from "@/lib/utils"

type Option = { value: string; label: string }

/**
 * LS-7: the one filter over a list. A fixed set of choices is a row of buttons, kept in the
 * address (`hrefOf`) so it survives Back. Choices made from the records grow with them, so
 * they are a dropdown (`onChange`, FD-5). A page can't ask for the other look.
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
  const id = useId()
  if ("onChange" in how) {
    return (
      <div className="max-w-xs">
        <SelectField id={id} label={label} value={value} onChange={how.onChange} options={[...options]} includeEmpty={false} />
      </div>
    )
  }
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const chosen = option.value === value
        return (
          <Link key={option.value} href={how.hrefOf(option.value)} aria-current={chosen || undefined} className={cn(filterButtonLook, chosen ? filterButtonActiveLook : filterButtonIdleLook)}>
            {option.label}
          </Link>
        )
      })}
    </div>
  )
}
