import * as React from "react"

import { fieldBoxLook } from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

function Input({ className: _className, type, "aria-invalid": ariaInvalid, ...props }: React.ComponentProps<"input">) {
  void _className
  const invalid = ariaInvalid === true || ariaInvalid === "true"
  return (
    <input
      {...props}
      type={type}
      data-slot="input"
      aria-invalid={ariaInvalid}
      className={cn(fieldBoxLook({ error: invalid }))}
    />
  )
}

export { Input }
