import * as React from "react"

import { fieldLongBoxLook, fieldLongInlineLook } from "@/lib/ui/field-look"

function Textarea({
  fullHeight,
  "aria-invalid": ariaInvalid,
  ...props
}: React.ComponentProps<"textarea"> & { fullHeight?: "inline" | "expanded" }) {
  const invalid = ariaInvalid === true || ariaInvalid === "true"
  const className =
    fullHeight === "inline"
      ? fieldLongInlineLook
      : fieldLongBoxLook({ error: invalid, expanded: fullHeight === "expanded" })
  return <textarea data-slot="textarea" aria-invalid={ariaInvalid} className={className} {...props} />
}

export { Textarea }
