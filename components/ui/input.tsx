import * as React from "react"

import { cn } from "@/lib/utils"

const DATE_TIME_TYPES = new Set(["date", "time", "datetime-local"])

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const dateTime = typeof type === "string" && DATE_TIME_TYPES.has(type)
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base shadow-xs transition-colors outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-base file:font-medium placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm md:file:text-sm dark:bg-input/30 dark:aria-invalid:ring-destructive/40",
        dateTime &&
          "box-border min-h-11 w-full min-w-0 max-w-full appearance-none text-left",
        className
      )}
      {...props}
    />
  )
}

export { Input }
