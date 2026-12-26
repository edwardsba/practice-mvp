/**
 * Private button primitive. Only the shared button parts, and the named looks
 * in lib/ui/button-look.ts, import this file. Pages use Button from
 * components/shared/buttons.
 */

import * as React from "react"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

function Button({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean
}) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      className={cn(className)}
      {...props}
    />
  )
}

export { Button }
