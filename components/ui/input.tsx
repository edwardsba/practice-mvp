import * as React from "react"

import { fieldBoxLook, fieldDateLook } from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

const DATE_TIME_TYPES = new Set(["date", "time", "datetime-local"])

function Input({ className: _className, type, "aria-invalid": ariaInvalid, ...props }: React.ComponentProps<"input">) {
  void _className
  const dateTime = typeof type === "string" && DATE_TIME_TYPES.has(type)
  const invalid = ariaInvalid === true || ariaInvalid === "true"
  return (
    <input
      {...props}
      type={type}
      data-slot="input"
      aria-invalid={ariaInvalid}
      className={cn(fieldBoxLook({ error: invalid }), dateTime && fieldDateLook)}
    />
  )
}

export { Input }
