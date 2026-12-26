import * as React from "react"

import { fieldLongBoxLook, fieldLongExpandedLook, fieldLongInlineLook } from "@/lib/ui/field-look"
import { cn } from "@/lib/utils"

function Textarea({
  fullHeight,
  "aria-invalid": ariaInvalid,
  ...props
}: React.ComponentProps<"textarea"> & { fullHeight?: "inline" | "expanded" }) {
  const invalid = ariaInvalid === true || ariaInvalid === "true"
  const className =
    fullHeight === "inline"
      ? fieldLongInlineLook
      : cn(fieldLongBoxLook({ error: invalid }), fullHeight === "expanded" && fieldLongExpandedLook)
  return <textarea data-slot="textarea" aria-invalid={ariaInvalid} className={className} {...props} />
}

export { Textarea }
