"use client"

import type { TriStateAnswer } from "@/lib/client-background/types"
import { cn } from "@/lib/utils"

export function AnswerTag({ answer }: { answer: TriStateAnswer | null }) {
  if (answer == null) return <span className="text-xs text-muted-foreground">Not answered</span>
  const label = answer === "yes" ? "Yes" : answer === "no" ? "No" : "Not asked"
  const tone =
    answer === "yes"
      ? "bg-neutral-900 text-white"
      : answer === "no"
        ? "bg-neutral-200 text-neutral-700"
        : "border border-dashed border-neutral-400 text-neutral-600"
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-md px-2 py-0.5 text-xs font-medium", tone)}>
      {label}
    </span>
  )
}
